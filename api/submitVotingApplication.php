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
        'error' => 'Bitte melde dich mit einem Künstlerprofil an.'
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
$input = is_array($input) ? $input : [];
$votingId = $input['voting_id'] ?? null;
$applicantName = is_string($input['applicant_name'] ?? null)
    ? trim($input['applicant_name'])
    : '';
$genre = is_string($input['genre'] ?? null)
    ? trim($input['genre'])
    : '';
$pitch = is_string($input['pitch'] ?? null)
    ? trim($input['pitch'])
    : '';

$textLength = static function ($value) {
    return function_exists('mb_strlen')
        ? mb_strlen($value, 'UTF-8')
        : strlen($value);
};

if (
    !is_string($votingId)
    || trim($votingId) === ''
    || $applicantName === ''
    || $textLength($applicantName) > 255
    || $genre === ''
    || $textLength($genre) > 128
    || $textLength($pitch) < 10
    || $textLength($pitch) > 500
) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Bitte Künstlername, Genre und einen Pitch mit 10 bis 500 Zeichen angeben.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $profileStmt = $pdo->prepare("
        SELECT name, role, status
        FROM profiles
        WHERE id = :id
        LIMIT 1
    ");
    $profileStmt->execute([':id' => $profileId]);
    $profile = $profileStmt->fetch(PDO::FETCH_ASSOC);

    $role = is_array($profile) ? trim((string) ($profile['role'] ?? '')) : '';
    $normalizedRole = function_exists('mb_strtolower')
        ? mb_strtolower($role, 'UTF-8')
        : strtolower($role);
    if (
        !$profile
        || !in_array($normalizedRole, ['artist', 'künstler', 'kuenstler'], true)
        || ($profile['status'] ?? null) === 'deactivated'
    ) {
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Bewerben können sich nur aktive Künstlerprofile.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    advanceVotingPhaseIfDue($pdo, $votingId);

    $pdo->beginTransaction();

    $votingStmt = $pdo->prepare("
        SELECT owner_id, event_type, event_json
        FROM events
        WHERE id = :id
        LIMIT 1
        FOR UPDATE
    ");
    $votingStmt->execute([':id' => $votingId]);
    $voting = $votingStmt->fetch(PDO::FETCH_ASSOC);
    $votingData = $voting
        ? json_decode($voting['event_json'] ?? '', true)
        : null;

    if (
        !$voting
        || $voting['event_type'] !== 'voting'
        || !is_array($votingData)
        || ($votingData['status'] ?? null) !== 'application_open'
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting nimmt aktuell keine Bewerbungen an.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ((string) $voting['owner_id'] === (string) $profileId) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Du kannst dich nicht bei deinem eigenen Voting bewerben.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    try {
        $applicationDeadline = new DateTimeImmutable(
            (string) ($votingData['applicationEndsAt'] ?? '')
        );
    } catch (Throwable $dateError) {
        $applicationDeadline = null;
    }

    if (
        !$applicationDeadline
        || $applicationDeadline <= new DateTimeImmutable('now', new DateTimeZone('UTC'))
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Die Bewerbungsfrist für dieses Voting ist abgelaufen.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $existingStmt = $pdo->prepare("
        SELECT id, status
        FROM voting_applications
        WHERE voting_id = :voting_id
          AND applicant_profile_id = :applicant_profile_id
        LIMIT 1
        FOR UPDATE
    ");
    $existingStmt->execute([
        ':voting_id' => $votingId,
        ':applicant_profile_id' => $profileId
    ]);
    $existingApplication = $existingStmt->fetch(PDO::FETCH_ASSOC);

    if ($existingApplication && $existingApplication['status'] === 'submitted') {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Du hast dich für dieses Voting bereits beworben.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($existingApplication) {
        $reactivate = $pdo->prepare("
            UPDATE voting_applications
            SET applicant_name = :applicant_name,
                genre = :genre,
                pitch = :pitch,
                status = 'submitted'
            WHERE id = :id
              AND applicant_profile_id = :applicant_profile_id
              AND status = 'withdrawn'
        ");
        $reactivate->execute([
            ':applicant_name' => $applicantName,
            ':genre' => $genre,
            ':pitch' => $pitch,
            ':id' => $existingApplication['id'],
            ':applicant_profile_id' => $profileId
        ]);

        if ($reactivate->rowCount() !== 1) {
            throw new RuntimeException('Die zurückgezogene Bewerbung konnte nicht reaktiviert werden.');
        }

        $applicationId = $existingApplication['id'];
    } else {
        $insert = $pdo->prepare("
            INSERT INTO voting_applications (
                voting_id,
                applicant_profile_id,
                applicant_name,
                genre,
                pitch,
                status
            ) VALUES (
                :voting_id,
                :applicant_profile_id,
                :applicant_name,
                :genre,
                :pitch,
                'submitted'
            )
        ");
        $insert->execute([
            ':voting_id' => $votingId,
            ':applicant_profile_id' => $profileId,
            ':applicant_name' => $applicantName,
            ':genre' => $genre,
            ':pitch' => $pitch
        ]);

        $applicationId = $pdo->lastInsertId();
    }

    $invitationStmt = $pdo->prepare("
        SELECT id, request_json FROM requests
        WHERE event_id = :voting_id AND requested_profile_id = :profile_id
          AND request_type = 'voting_invitation' AND status = 'pending'
        FOR UPDATE
    ");
    $invitationStmt->execute([':voting_id' => $votingId, ':profile_id' => $profileId]);
    $updateInvitation = $pdo->prepare("
        UPDATE requests SET status = 'accepted', request_json = :request_json, updated_at = :updated_at
        WHERE id = :id AND status = 'pending'
    ");
    foreach ($invitationStmt->fetchAll(PDO::FETCH_ASSOC) as $invitation) {
        $invitationData = json_decode($invitation['request_json'] ?? '', true);
        if (!is_array($invitationData)) throw new RuntimeException('Voting-Einladung enthält ungültige Daten.');
        $invitationData['status'] = 'accepted';
        $invitationData['updatedAt'] = (int) round(microtime(true) * 1000);
        $updateInvitation->execute([
            ':id' => $invitation['id'],
            ':request_json' => json_encode($invitationData, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ':updated_at' => $invitationData['updatedAt']
        ]);
    }

    $applicationStmt = $pdo->prepare("
        SELECT id, voting_id, applicant_profile_id, applicant_name, genre, pitch, created_at, status
        FROM voting_applications
        WHERE id = :id
        LIMIT 1
    ");
    $applicationStmt->execute([':id' => $applicationId]);
    $application = $applicationStmt->fetch(PDO::FETCH_ASSOC);

    $countStmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM voting_applications
        WHERE voting_id = :voting_id AND status = 'submitted'
    ");
    $countStmt->execute([':voting_id' => $votingId]);
    $applicantCount = (int) $countStmt->fetchColumn();

    $pdo->commit();
    echo json_encode([
        'success' => true,
        'application' => $application,
        'applicantCount' => $applicantCount
    ], JSON_UNESCAPED_UNICODE);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($error->getCode() === '23000') {
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Du hast dich für dieses Voting bereits beworben.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    error_log('Voting application submit failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Die Bewerbung konnte nicht gespeichert werden.'
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Voting application submit failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Die Bewerbung konnte nicht gespeichert werden.'
    ], JSON_UNESCAPED_UNICODE);
}
