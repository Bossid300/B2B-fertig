<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
if (!$profileId) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
$input = json_decode(file_get_contents('php://input'), true);
$requestId = is_array($input) ? ($input['request_id'] ?? null) : null;
$status = is_array($input) ? ($input['status'] ?? null) : null;
if ($contentType !== 'application/json' || !is_string($requestId) || trim($requestId) === ''
    || !in_array($status, ['accepted', 'declined'], true)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Ungültige Einladungsantwort.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $lookup = $pdo->prepare("SELECT event_id FROM requests WHERE id = :id AND request_type = 'voting_invitation' LIMIT 1");
    $lookup->execute([':id' => $requestId]);
    $eventId = $lookup->fetchColumn();
    if (!$eventId) {
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Einladung nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $pdo->beginTransaction();
    $eventStmt = $pdo->prepare("SELECT owner_id, event_type, event_json FROM events WHERE id = :id LIMIT 1 FOR UPDATE");
    $eventStmt->execute([':id' => $eventId]);
    $event = $eventStmt->fetch(PDO::FETCH_ASSOC);
    $requestStmt = $pdo->prepare("SELECT * FROM requests WHERE id = :id AND event_id = :event_id AND request_type = 'voting_invitation' LIMIT 1 FOR UPDATE");
    $requestStmt->execute([':id' => $requestId, ':event_id' => $eventId]);
    $request = $requestStmt->fetch(PDO::FETCH_ASSOC);
    if (!$event || $event['event_type'] !== 'voting' || !$request) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Einladung nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ((string) $request['requested_profile_id'] !== (string) $profileId) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Nur der eingeladene Künstler kann antworten.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($request['status'] !== 'pending') {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Diese Einladung ist nicht mehr offen.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($status === 'accepted') {
        $eventData = json_decode($event['event_json'] ?? '', true);
        $deadlineValue = is_array($eventData) ? ($eventData['applicationEndsAt'] ?? null) : null;
        try {
            $deadline = is_string($deadlineValue) && trim($deadlineValue) !== '' ? new DateTimeImmutable($deadlineValue) : null;
        } catch (Exception $error) {
            $deadline = null;
        }
        if (!in_array(($eventData['status'] ?? null), ['draft', 'application_open'], true)
            || !$deadline || $deadline <= new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['success' => false, 'error' => 'Die Bewerbungsphase ist bereits beendet.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $profileStmt = $pdo->prepare("SELECT name, role, status, profile_json FROM profiles WHERE id = :id LIMIT 1");
        $profileStmt->execute([':id' => $profileId]);
        $profile = $profileStmt->fetch(PDO::FETCH_ASSOC);
        $role = trim((string) ($profile['role'] ?? ''));
        $role = function_exists('mb_strtolower') ? mb_strtolower($role, 'UTF-8') : strtolower($role);
        if (!$profile || ($profile['status'] ?? null) === 'deactivated'
            || !in_array($role, ['artist', 'künstler', 'kuenstler'], true)
            || (string) $event['owner_id'] === (string) $profileId) {
            $pdo->rollBack();
            http_response_code(403);
            echo json_encode(['success' => false, 'error' => 'Ein aktives Künstlerprofil ist erforderlich.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $profileData = !empty($profile['profile_json'])
            ? json_decode($profile['profile_json'], true, 512, JSON_THROW_ON_ERROR)
            : [];
        $name = trim((string) ($profile['name'] ?? ''));
        if ($name === '' && is_string($profileData['name'] ?? null)) $name = trim($profileData['name']);
        if ($name === '') {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Bitte ergänze den Namen deines Künstlerprofils.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $genre = is_string($profileData['genre'] ?? null) ? trim($profileData['genre']) : '';
        $genreLength = function_exists('mb_strlen') ? mb_strlen($genre, 'UTF-8') : strlen($genre);
        if ($genreLength > 128) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Das Genre im Künstlerprofil ist zu lang.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $existing = $pdo->prepare("SELECT id, status FROM voting_applications WHERE voting_id = :voting_id AND applicant_profile_id = :profile_id LIMIT 1 FOR UPDATE");
        $existing->execute([':voting_id' => $eventId, ':profile_id' => $profileId]);
        $application = $existing->fetch(PDO::FETCH_ASSOC);
        if ($application && $application['status'] === 'withdrawn') {
            $activate = $pdo->prepare("UPDATE voting_applications SET status = 'submitted' WHERE id = :id AND status = 'withdrawn'");
            $activate->execute([':id' => $application['id']]);
            if ($activate->rowCount() !== 1) throw new RuntimeException('Voting-Kandidat konnte nicht reaktiviert werden.');
        } elseif (!$application) {
            $insert = $pdo->prepare("INSERT INTO voting_applications (voting_id, applicant_profile_id, applicant_name, genre, pitch, status) VALUES (:voting_id, :profile_id, :name, :genre, '', 'submitted')");
            $insert->execute([':voting_id' => $eventId, ':profile_id' => $profileId, ':name' => $name, ':genre' => $genre]);
        } elseif ($application['status'] !== 'submitted') {
            throw new RuntimeException('Ungültiger Bewerbungsstatus.');
        }
    }

    $requestData = json_decode($request['request_json'] ?? '', true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($requestData)) throw new RuntimeException('Ungültige Einladungsdaten.');
    $requestData['status'] = $status;
    $requestData['updatedAt'] = (int) round(microtime(true) * 1000);
    unset($requestData['responseReason']);
    $update = $pdo->prepare("UPDATE requests SET status = :status, request_json = :request_json, updated_at = :updated_at WHERE id = :id AND status = 'pending' AND requested_profile_id = :profile_id");
    $update->execute([
        ':status' => $status,
        ':request_json' => json_encode($requestData, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
        ':updated_at' => $requestData['updatedAt'],
        ':id' => $requestId,
        ':profile_id' => $profileId
    ]);
    if ($update->rowCount() !== 1) throw new RuntimeException('Einladung konnte nicht aktualisiert werden.');
    $pdo->commit();
    echo json_encode(['success' => true, 'request' => $requestData], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('Voting invitation response failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Die Antwort konnte nicht gespeichert werden.'], JSON_UNESCAPED_UNICODE);
}
