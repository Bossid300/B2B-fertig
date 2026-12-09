<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/votingPhase.php';

session_start();

$votingId = $_GET['voting_id'] ?? null;
if (!is_string($votingId) || trim($votingId) === '') {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Voting-ID fehlt.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $eventStmt = $pdo->prepare("
        SELECT id, owner_id, title, venue, event_date, event_type, event_json
        FROM events
        WHERE id = :id
        LIMIT 1
    ");
    $eventStmt->execute([':id' => $votingId]);
    $event = $eventStmt->fetch(PDO::FETCH_ASSOC);
    $eventData = $event
        ? json_decode($event['event_json'] ?? '', true)
        : null;

    if (
        !$event
        || $event['event_type'] !== 'voting'
        || !is_array($eventData)
    ) {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting ist nicht öffentlich verfügbar.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $eventData = advanceVotingPhaseIfDue($pdo, $votingId, $eventData);
    $profileId = $_SESSION['profile_id'] ?? null;
    $isDraft = ($eventData['status'] ?? null) === 'draft';
    $invitationStatus = null;
    if ($isDraft && $profileId !== null) {
        $invitationStmt = $pdo->prepare("
            SELECT status
            FROM requests
            WHERE event_id = :event_id
              AND requested_profile_id = :profile_id
              AND request_type = 'voting_invitation'
              AND status IN ('pending', 'accepted')
            ORDER BY updated_at DESC
            LIMIT 1
        ");
        $invitationStmt->execute([
            ':event_id' => $votingId,
            ':profile_id' => $profileId
        ]);
        $invitationStatus = $invitationStmt->fetchColumn() ?: null;
    }
    $isPrivateInvitation = $isDraft
        && in_array($invitationStatus, ['pending', 'accepted'], true);
    if (
        !is_array($eventData)
        || (!in_array(($eventData['status'] ?? null), ['application_open', 'voting_live', 'finished'], true)
            && !$isPrivateInvitation)
    ) {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Dieses Voting ist nicht öffentlich verfügbar.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $applicantCount = 0;
    if (!$isPrivateInvitation) {
        $countStmt = $pdo->prepare("
            SELECT COUNT(*)
            FROM voting_applications
            WHERE voting_id = :voting_id AND status = 'submitted'
        ");
        $countStmt->execute([':voting_id' => $votingId]);
        $applicantCount = (int) $countStmt->fetchColumn();
    }

    $isOwner = $profileId !== null
        && (string) $event['owner_id'] === (string) $profileId;
    $ownApplication = null;
    $voteCountsByCandidate = [];
    $totalVoteCount = 0;
    $ownVoteCandidateProfileId = null;

    if ($profileId !== null) {
        $ownStmt = $pdo->prepare("
            SELECT id, voting_id, applicant_profile_id, applicant_name, genre, pitch, created_at, status
            FROM voting_applications
            WHERE voting_id = :voting_id
              AND applicant_profile_id = :profile_id
            LIMIT 1
        ");
        $ownStmt->execute([
            ':voting_id' => $votingId,
            ':profile_id' => $profileId
        ]);
        $ownApplication = $ownStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    if (in_array(($eventData['status'] ?? null), ['voting_live', 'finished'], true)) {
        $voteCountsStmt = $pdo->prepare("
            SELECT candidate_profile_id, COUNT(*) AS vote_count
            FROM voting_votes
            WHERE voting_id = :voting_id
            GROUP BY candidate_profile_id
        ");
        $voteCountsStmt->execute([':voting_id' => $votingId]);
        foreach ($voteCountsStmt->fetchAll(PDO::FETCH_ASSOC) as $voteCountRow) {
            $candidateProfileId = (string)$voteCountRow['candidate_profile_id'];
            $voteCountsByCandidate[$candidateProfileId] = (int)$voteCountRow['vote_count'];
            $totalVoteCount += (int)$voteCountRow['vote_count'];
        }

        if ($profileId !== null) {
            $ownVoteStmt = $pdo->prepare("
                SELECT candidate_profile_id
                FROM voting_votes
                WHERE voting_id = :voting_id
                  AND voter_profile_id = :voter_profile_id
                LIMIT 1
            ");
            $ownVoteStmt->execute([
                ':voting_id' => $votingId,
                ':voter_profile_id' => $profileId
            ]);
            $ownVoteCandidateProfileId = $ownVoteStmt->fetchColumn();
            if ($ownVoteCandidateProfileId !== false) {
                $ownVoteCandidateProfileId = (string)$ownVoteCandidateProfileId;
            } else {
                $ownVoteCandidateProfileId = null;
            }
        }
    }

    $voting = array_merge([
        'id' => $event['id'],
        'ownerId' => $event['owner_id'],
        'owner_id' => $event['owner_id'],
        'title' => $event['title'],
        'venue' => $event['venue'],
        'event_date' => $event['event_date'],
        'event_type' => $event['event_type'],
        'type' => $event['event_type']
    ], $eventData);
    $voting['id'] = $event['id'];
    $voting['ownerId'] = $event['owner_id'];
    $voting['owner_id'] = $event['owner_id'];
    $voting['applicantCount'] = $applicantCount;
    if (!$isOwner) {
        unset($voting['checklist']);
    }

    $applications = null;
    if (
        $isOwner
        || in_array(($eventData['status'] ?? null), ['voting_live', 'finished'], true)
    ) {
        $applicationsStmt = $pdo->prepare("
            SELECT id, voting_id, applicant_profile_id, applicant_name, genre, pitch, created_at, status
            FROM voting_applications
            WHERE voting_id = :voting_id AND status = 'submitted'
            ORDER BY created_at ASC, id ASC
        ");
        $applicationsStmt->execute([':voting_id' => $votingId]);
        $applications = $applicationsStmt->fetchAll(PDO::FETCH_ASSOC);
    }

    echo json_encode([
        'success' => true,
        'voting' => $voting,
        'applicantCount' => $applicantCount,
        'voteCountsByCandidate' => (object)$voteCountsByCandidate,
        'totalVoteCount' => $totalVoteCount,
        'ownVoteCandidateProfileId' => $ownVoteCandidateProfileId,
        'ownApplication' => $ownApplication,
        'applications' => $applications,
        'isOwner' => $isOwner,
        'isPrivateInvitation' => $isPrivateInvitation,
        'invitationStatus' => $isPrivateInvitation ? $invitationStatus : null
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    error_log('Voting applications lookup failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Bewerbungen konnten nicht geladen werden.'
    ], JSON_UNESCAPED_UNICODE);
}
