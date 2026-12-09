<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();

$actorId = $_SESSION['profile_id'] ?? null;
if ($actorId === null) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
$input = json_decode(file_get_contents('php://input'), true);
$votingId = is_array($input) ? ($input['voting_id'] ?? null) : null;
$artistId = is_array($input) ? ($input['artist_profile_id'] ?? null) : null;
if ($contentType !== 'application/json' || !is_string($votingId) || trim($votingId) === ''
    || !is_string($artistId) || trim($artistId) === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Voting und Künstlerprofil sind erforderlich.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo->beginTransaction();
    $eventStmt = $pdo->prepare("SELECT id, owner_id, title, event_date, event_type, event_json FROM events WHERE id = :id LIMIT 1 FOR UPDATE");
    $eventStmt->execute([':id' => $votingId]);
    $event = $eventStmt->fetch(PDO::FETCH_ASSOC);
    $eventData = $event ? json_decode($event['event_json'] ?? '', true) : null;
    if (!$event || $event['event_type'] !== 'voting' || !is_array($eventData)
        || (string) $event['owner_id'] !== (string) $actorId) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Nur der Voting-Eigentümer kann Künstler einladen.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    try {
        $deadline = new DateTimeImmutable((string) ($eventData['applicationEndsAt'] ?? ''));
    } catch (Throwable $error) {
        $deadline = null;
    }
    if (!in_array(($eventData['status'] ?? null), ['draft', 'application_open'], true)
        || !$deadline || $deadline <= new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Einladungen sind nur während der Bewerbungsphase möglich.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $profileStmt = $pdo->prepare("SELECT id, name, role, status FROM profiles WHERE id IN (:artist_id, :actor_id)");
    $profileStmt->execute([':artist_id' => $artistId, ':actor_id' => (string) $actorId]);
    $artist = null;
    $actor = null;
    foreach ($profileStmt->fetchAll(PDO::FETCH_ASSOC) as $profile) {
        if ((string) $profile['id'] === $artistId) $artist = $profile;
        if ((string) $profile['id'] === (string) $actorId) $actor = $profile;
    }
    $role = trim((string) ($artist['role'] ?? ''));
    $role = function_exists('mb_strtolower') ? mb_strtolower($role, 'UTF-8') : strtolower($role);
    if (!$artist || (string) $actorId === $artistId || ($artist['status'] ?? null) === 'deactivated'
        || !in_array($role, ['artist', 'künstler', 'kuenstler'], true)) {
        $pdo->rollBack();
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Bitte wähle ein aktives Künstlerprofil aus.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $applicationStmt = $pdo->prepare("SELECT id FROM voting_applications WHERE voting_id = :voting_id AND applicant_profile_id = :artist_id AND status = 'submitted' LIMIT 1");
    $applicationStmt->execute([':voting_id' => $votingId, ':artist_id' => $artistId]);
    $invitationStmt = $pdo->prepare("SELECT id FROM requests WHERE event_id = :voting_id AND requested_profile_id = :artist_id AND request_type = 'voting_invitation' AND status = 'pending' LIMIT 1");
    $invitationStmt->execute([':voting_id' => $votingId, ':artist_id' => $artistId]);
    if ($applicationStmt->fetchColumn() || $invitationStmt->fetchColumn()) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Dieses Profil hat sich bereits beworben oder wurde bereits eingeladen.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $declinedStmt = $pdo->prepare("SELECT id FROM requests WHERE event_id = :voting_id AND requested_profile_id = :artist_id AND requester_profile_id = :owner_id AND request_type = 'voting_invitation' AND status = 'declined' ORDER BY updated_at DESC LIMIT 1 FOR UPDATE");
    $declinedStmt->execute([':voting_id' => $votingId, ':artist_id' => $artistId, ':owner_id' => (string) $actorId]);
    $declinedId = $declinedStmt->fetchColumn();
    $requestId = $declinedId ?: 'VOTE-' . bin2hex(random_bytes(10));
    $now = (int) round(microtime(true) * 1000);
    $eventName = $eventData['promotionData']['title'] ?? $event['title'];
    if (!is_string($eventName) || trim($eventName) === '') $eventName = 'Voting';
    $requesterName = $actor['name'] ?? 'Veranstalter';
    $note = 'Du bist eingeladen, am Voting "' . $eventName . '" teilzunehmen.';
    $request = [
        'requestId' => $requestId,
        'requestType' => 'voting_invitation',
        'eventId' => $votingId,
        'eventName' => $eventName,
        'date' => $event['event_date'] ?? '',
        'requesterProfileId' => (string) $actorId,
        'requesterName' => $requesterName,
        'requestedProfileId' => $artistId,
        'requestedProfileName' => $artist['name'],
        'status' => 'pending',
        'note' => $note,
        'updatedAt' => $now
    ];
    $requestJson = json_encode($request, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    if ($declinedId) {
        $stmt = $pdo->prepare("UPDATE requests SET status = 'pending', note = :note, request_json = :request_json, updated_at = :updated_at WHERE id = :id AND status = 'declined'");
        $stmt->execute([':id' => $requestId, ':note' => $note, ':request_json' => $requestJson, ':updated_at' => $now]);
        if ($stmt->rowCount() !== 1) throw new RuntimeException('Einladung konnte nicht erneut gesendet werden.');
    } else {
        $stmt = $pdo->prepare("INSERT INTO requests (id, request_type, event_id, requester_profile_id, requested_profile_id, status, note, request_json, updated_at) VALUES (:id, 'voting_invitation', :event_id, :requester, :requested, 'pending', :note, :request_json, :updated_at)");
        $stmt->execute([
            ':id' => $requestId,
            ':event_id' => $votingId,
            ':requester' => (string) $actorId,
            ':requested' => $artistId,
            ':note' => $note,
            ':request_json' => $requestJson,
            ':updated_at' => $now
        ]);
    }
    $pdo->commit();
    echo json_encode(['success' => true, 'request' => $request], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('Voting invitation failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Einladung konnte nicht gesendet werden.'], JSON_UNESCAPED_UNICODE);
}
