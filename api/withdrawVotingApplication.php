<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/votingPhase.php';

session_start();

$profileId = $_SESSION['profile_id'] ?? null;
if ($profileId === null) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Bitte melde dich an, um deine Bewerbung zurückzuziehen.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($contentType !== 'application/json') {
    http_response_code(415);
    echo json_encode([
        'success' => false,
        'error' => 'JSON erforderlich.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$applicationId = is_array($input) ? ($input['application_id'] ?? null) : null;
if (!is_string($applicationId) && !is_int($applicationId)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Bewerbungs-ID fehlt.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
$applicationId = (string) $applicationId;
if (!preg_match('/^[1-9][0-9]*$/', $applicationId)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Bewerbungs-ID ist ungültig.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $lookupStmt = $pdo->prepare("
        SELECT voting_id
        FROM voting_applications
        WHERE id = :id
        LIMIT 1
    ");
    $lookupStmt->execute([':id' => $applicationId]);
    $applicationLookup = $lookupStmt->fetch(PDO::FETCH_ASSOC);

    if (!$applicationLookup) {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Die Bewerbung wurde nicht gefunden.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    advanceVotingPhaseIfDue($pdo, (string)$applicationLookup['voting_id']);

    $pdo->beginTransaction();

    $votingStmt = $pdo->prepare("
        SELECT event_type, event_json
        FROM events
        WHERE id = :id
        LIMIT 1
        FOR UPDATE
    ");
    $votingStmt->execute([':id' => $applicationLookup['voting_id']]);
    $voting = $votingStmt->fetch(PDO::FETCH_ASSOC);
    $votingData = $voting
        ? json_decode($voting['event_json'] ?? '', true)
        : null;

    if (
        !$voting
        || $voting['event_type'] !== 'voting'
        || !is_array($votingData)
        || !in_array(($votingData['status'] ?? null), ['draft', 'application_open'], true)
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting nimmt aktuell keine Änderungen an Bewerbungen an.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $applicationStmt = $pdo->prepare("
        SELECT id, voting_id, applicant_profile_id, status
        FROM voting_applications
        WHERE id = :id
        LIMIT 1
        FOR UPDATE
    ");
    $applicationStmt->execute([':id' => $applicationId]);
    $application = $applicationStmt->fetch(PDO::FETCH_ASSOC);

    if (!$application) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Die Bewerbung wurde nicht gefunden.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ((string) $application['applicant_profile_id'] !== (string) $profileId) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Du kannst nur deine eigene Bewerbung zurückziehen.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($application['status'] !== 'submitted') {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Diese Bewerbung wurde bereits zurückgezogen.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $update = $pdo->prepare("
        UPDATE voting_applications
        SET status = 'withdrawn'
        WHERE id = :id AND applicant_profile_id = :profile_id AND status = 'submitted'
    ");
    $update->execute([
        ':id' => $applicationId,
        ':profile_id' => $profileId
    ]);

    if ($update->rowCount() !== 1) {
        throw new RuntimeException('Die Bewerbung konnte nicht zurückgezogen werden.');
    }

    $invitationStmt = $pdo->prepare("
        SELECT id, request_json FROM requests
        WHERE event_id = :voting_id AND requested_profile_id = :profile_id
          AND request_type = 'voting_invitation' AND status = 'accepted'
        FOR UPDATE
    ");
    $invitationStmt->execute([':voting_id' => $application['voting_id'], ':profile_id' => $profileId]);
    $updateInvitation = $pdo->prepare("
        UPDATE requests SET status = 'declined', request_json = :request_json, updated_at = :updated_at
        WHERE id = :id AND status = 'accepted'
    ");
    foreach ($invitationStmt->fetchAll(PDO::FETCH_ASSOC) as $invitation) {
        $invitationData = json_decode($invitation['request_json'] ?? '', true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($invitationData)) throw new RuntimeException('Ungültige Einladungsdaten.');
        $invitationData['status'] = 'declined';
        $invitationData['responseReason'] = 'withdrawn';
        $invitationData['updatedAt'] = (int) round(microtime(true) * 1000);
        $updateInvitation->execute([
            ':id' => $invitation['id'],
            ':request_json' => json_encode($invitationData, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ':updated_at' => $invitationData['updatedAt']
        ]);
        if ($updateInvitation->rowCount() !== 1) throw new RuntimeException('Einladung konnte nicht aktualisiert werden.');
    }

    $countStmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM voting_applications
        WHERE voting_id = :voting_id AND status = 'submitted'
    ");
    $countStmt->execute([':voting_id' => $application['voting_id']]);
    $applicantCount = (int) $countStmt->fetchColumn();

    $pdo->commit();
    echo json_encode([
        'success' => true,
        'status' => 'withdrawn',
        'applicantCount' => $applicantCount
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Voting application withdrawal failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Die Bewerbung konnte nicht zurückgezogen werden.'
    ], JSON_UNESCAPED_UNICODE);
}
