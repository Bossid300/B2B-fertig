<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/votingPhase.php';

session_start();

$voterProfileId = $_SESSION['profile_id'] ?? null;
if ($voterProfileId === null) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Bitte melde dich mit einem Profil an, um abzustimmen.'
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
$candidateProfileId = $input['candidate_profile_id'] ?? null;

if (
    !is_string($votingId)
    || trim($votingId) === ''
    || (!is_string($candidateProfileId) && !is_int($candidateProfileId))
    || trim((string)$candidateProfileId) === ''
) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Voting-ID oder Kandidatenprofil fehlt.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
$candidateProfileId = (string)$candidateProfileId;

try {
    advanceVotingPhaseIfDue($pdo, $votingId);

    $pdo->beginTransaction();

    $votingStmt = $pdo->prepare("
        SELECT event_type, event_json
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
        || ($votingData['status'] ?? null) !== 'voting_live'
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting nimmt aktuell keine Stimmen an.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $votingDeadlineValue = $votingData['votingEndsAt'] ?? null;
    if (!is_string($votingDeadlineValue) || trim($votingDeadlineValue) === '') {
        throw new RuntimeException('Voting-Ende fehlt.');
    }
    if (
        new DateTimeImmutable($votingDeadlineValue)
        <= new DateTimeImmutable('now', new DateTimeZone('UTC'))
    ) {
        $pdo->rollBack();
        advanceVotingPhaseIfDue($pdo, $votingId);
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting nimmt aktuell keine Stimmen an.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $profileStmt = $pdo->prepare("
        SELECT status
        FROM profiles
        WHERE id = :id
        LIMIT 1
    ");
    $profileStmt->execute([':id' => $voterProfileId]);
    $voterProfile = $profileStmt->fetch(PDO::FETCH_ASSOC);
    if (!$voterProfile || ($voterProfile['status'] ?? null) === 'deactivated') {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Zum Abstimmen ist ein aktives Profil erforderlich.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $candidateStmt = $pdo->prepare("
        SELECT id
        FROM voting_applications
        WHERE voting_id = :voting_id
          AND applicant_profile_id = :candidate_profile_id
          AND status = 'submitted'
        LIMIT 1
        FOR UPDATE
    ");
    $candidateStmt->execute([
        ':voting_id' => $votingId,
        ':candidate_profile_id' => $candidateProfileId
    ]);
    if (!$candidateStmt->fetch(PDO::FETCH_ASSOC)) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Dieser Kandidat ist für das Voting nicht aktiv.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $voteStmt = $pdo->prepare("
        INSERT INTO voting_votes (
            voting_id,
            candidate_profile_id,
            voter_profile_id
        ) VALUES (
            :voting_id,
            :candidate_profile_id,
            :voter_profile_id
        )
    ");
    $voteStmt->execute([
        ':voting_id' => $votingId,
        ':candidate_profile_id' => $candidateProfileId,
        ':voter_profile_id' => $voterProfileId
    ]);

    $candidateCountStmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM voting_votes
        WHERE voting_id = :voting_id
          AND candidate_profile_id = :candidate_profile_id
    ");
    $candidateCountStmt->execute([
        ':voting_id' => $votingId,
        ':candidate_profile_id' => $candidateProfileId
    ]);
    $candidateVoteCount = (int)$candidateCountStmt->fetchColumn();

    $totalCountStmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM voting_votes
        WHERE voting_id = :voting_id
    ");
    $totalCountStmt->execute([':voting_id' => $votingId]);
    $totalVoteCount = (int)$totalCountStmt->fetchColumn();

    $pdo->commit();
    echo json_encode([
        'success' => true,
        'candidateProfileId' => $candidateProfileId,
        'candidateVoteCount' => $candidateVoteCount,
        'totalVoteCount' => $totalVoteCount
    ], JSON_UNESCAPED_UNICODE);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($error->getCode() === '23000') {
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Du hast bei diesem Voting bereits abgestimmt.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    error_log('Voting vote submission failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Die Stimme konnte nicht gespeichert werden.'
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Voting vote submission failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Die Stimme konnte nicht gespeichert werden.'
    ], JSON_UNESCAPED_UNICODE);
}
