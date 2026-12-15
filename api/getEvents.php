<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once 'db.php';

require_once("cors.php");
require_once __DIR__ . '/votingPhase.php';
require_once __DIR__ . '/reservationAvailability.php';

session_start();

try {
    $draftScope = ($_GET['scope'] ?? '') === 'voting-drafts';
    $sessionProfileId = $_SESSION['profile_id'] ?? null;

    if ($draftScope && $sessionProfileId === null) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error' => 'Bitte melde dich an, um deine Voting-Entwürfe zu laden.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($draftScope) {
        $stmt = $pdo->prepare("
            SELECT *
            FROM events
            WHERE BINARY owner_id = BINARY :owner_id
            ORDER BY created_at DESC
        ");
        $stmt->execute([':owner_id' => $sessionProfileId]);
    } else {
        $stmt = $pdo->query("
            SELECT *
            FROM events
            ORDER BY created_at DESC
        ");
    }

    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $applicationCounts = [];
    $voteCounts = [];
    $reservedTickets = [];

    if (!$draftScope) {
        $countStmt = $pdo->query("
            SELECT voting_id, COUNT(*) AS application_count
            FROM voting_applications
            WHERE status = 'submitted'
            GROUP BY voting_id
        ");
        foreach ($countStmt->fetchAll(PDO::FETCH_ASSOC) as $countRow) {
            $applicationCounts[(string)$countRow['voting_id']] =
                (int)$countRow['application_count'];
        }

        $voteCountStmt = $pdo->query("
            SELECT voting_id, COUNT(*) AS vote_count
            FROM voting_votes
            GROUP BY voting_id
        ");
        foreach ($voteCountStmt->fetchAll(PDO::FETCH_ASSOC) as $voteCountRow) {
            $voteCounts[(string)$voteCountRow['voting_id']] =
                (int)$voteCountRow['vote_count'];
        }
        $reservationStmt = $pdo->query("
            SELECT BINARY event_id AS event_id, SUM(quantity) AS ticket_count
            FROM gigsda_event_reservations
            WHERE status IN (" . RESERVATION_OCCUPIED_STATUSES_SQL . ")
            GROUP BY BINARY event_id
        ");
        foreach ($reservationStmt->fetchAll(PDO::FETCH_ASSOC) as $reservationRow) {
            $reservedTickets[(string)$reservationRow['event_id']] = (int)$reservationRow['ticket_count'];
        }
    }

    $events = [];
    $finishedWinners = [];

    foreach ($rows as $row) {
        $jsonData = [];

        if (!empty($row['event_json'])) {
            $decoded = json_decode($row['event_json'], true);

            if (is_array($decoded)) {
                $jsonData = $decoded;
            }
        }

        if (
            ($row['event_type'] ?? null) === 'voting'
            && in_array(($jsonData['status'] ?? null), ['application_open', 'voting_live'], true)
        ) {
            $advancedData = advanceVotingPhaseIfDue($pdo, (string)$row['id'], $jsonData);
            if (is_array($advancedData)) {
                $jsonData = $advancedData;
            }
        }

        $isVotingDraft = ($row['event_type'] ?? null) === 'voting'
            && ($jsonData['status'] ?? null) === 'draft';
        $isCancelledVoting = ($row['event_type'] ?? null) === 'voting'
            && ($jsonData['status'] ?? null) === 'cancelled';

        if ($draftScope) {
            if (
                !$isVotingDraft
                || (string)$row['owner_id'] !== (string)$sessionProfileId
            ) {
                continue;
            }
        } elseif ($isVotingDraft || $isCancelledVoting) {
            continue;
        }

        $baseEvent = [
            'id' => $row['id'],
            'ownerId' => $row['owner_id'],
            'owner_id' => $row['owner_id'],
            'title' => $row['title'],
            'name' => $row['title'],
            'venue' => $row['venue'],
            'location' => $row['venue'],
            'date' => $row['event_date'],
            'event_date' => $row['event_date'],
            'type' => $row['event_type'],
            'event_type' => $row['event_type'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at']
        ];

        $event = array_merge(
            $baseEvent,
            $jsonData
        );

        $event['ownerId'] = $row['owner_id'];
        $event['owner_id'] = $row['owner_id'];
        if (($row['event_type'] ?? null) !== 'voting') {
            $availability = reservationAvailability(
                reservationCapacity($jsonData),
                $reservedTickets[(string)$row['id']] ?? 0
            );
            $event['reservationAvailability'] = $availability;
            $event['ticketStatus'] = $availability['status'] ?? '';
            if (isset($event['promotionData']) && is_array($event['promotionData'])) {
                $event['promotionData']['ticketStatus'] = $availability['status'] ?? '';
            }
        }
        if ($sessionProfileId === null || (string)$row['owner_id'] !== (string)$sessionProfileId) {
            unset($event['checklist'], $event['personalTasks']);
        }
        if (($row['event_type'] ?? null) === 'voting') {
            $promotionDeadline = votingPromotionDeadline($jsonData, $row['event_date'] ?? null);
            $event['promotionEditableUntil'] = $promotionDeadline ? $promotionDeadline->format(DATE_ATOM) : null;
        }
        if (
            ($row['event_type'] ?? null) === 'voting'
            && in_array(($event['status'] ?? null), ['application_open', 'voting_live', 'finished'], true)
        ) {
            $event['applicantCount'] =
                $applicationCounts[(string)$row['id']] ?? 0;
            $event['totalVoteCount'] =
                $voteCounts[(string)$row['id']] ?? 0;
            if ($event['status'] === 'finished') {
                $event['winnerName'] = null;
                $event['winnerVoteCount'] = null;
                if (isset($event['winnerCandidateId']) && (string)$event['winnerCandidateId'] !== '') {
                    $finishedWinners[] = [
                        'index' => count($events),
                        'votingId' => (string)$row['id'],
                        'candidateId' => (string)$event['winnerCandidateId']
                    ];
                }
            }
        }

        // Sicherheits-Fallbacks für alte Events ohne event_json
        if (!isset($event['crew'])) {
            $event['crew'] = [];
        }

        if (!isset($event['crewIds'])) {
            $event['crewIds'] = !empty($event['ownerId'])
                ? [$event['ownerId']]
                : [];
        }

        if (!isset($event['acceptedDeals'])) {
            $event['acceptedDeals'] = new stdClass();
        }

        if (!isset($event['riderCenter'])) {
            $event['riderCenter'] = new stdClass();
        }

        if (!isset($event['promotionData'])) {
            $event['promotionData'] = new stdClass();
        }

        if (!isset($event['plannerLocked'])) {
            $event['plannerLocked'] = false;
        }

        if (!isset($event['dealSent'])) {
            $event['dealSent'] = false;
        }

        $events[] = $event;
    }

    if ($finishedWinners) {
        $conditions = [];
        $parameters = [];
        foreach ($finishedWinners as $winner) {
            $conditions[] = '(a.voting_id = ? AND a.applicant_profile_id = ?)';
            $parameters[] = $winner['votingId'];
            $parameters[] = $winner['candidateId'];
        }
        $winnerStmt = $pdo->prepare("
            SELECT a.voting_id, a.applicant_profile_id, a.applicant_name,
                   COUNT(v.id) AS vote_count
            FROM voting_applications AS a
            LEFT JOIN voting_votes AS v
              ON v.voting_id = a.voting_id
             AND v.candidate_profile_id = a.applicant_profile_id
            WHERE a.status = 'submitted' AND (" . implode(' OR ', $conditions) . ")
            GROUP BY a.id, a.voting_id, a.applicant_profile_id, a.applicant_name
        ");
        $winnerStmt->execute($parameters);
        $winnerData = [];
        foreach ($winnerStmt->fetchAll(PDO::FETCH_ASSOC) as $winnerRow) {
            $winnerData[(string)$winnerRow['voting_id']][(string)$winnerRow['applicant_profile_id']] = $winnerRow;
        }
        foreach ($finishedWinners as $winner) {
            $winnerRow = $winnerData[$winner['votingId']][$winner['candidateId']] ?? null;
            if ($winnerRow !== null) {
                $events[$winner['index']]['winnerName'] = $winnerRow['applicant_name'];
                $events[$winner['index']]['winnerVoteCount'] = (int)$winnerRow['vote_count'];
            }
        }
    }

    echo json_encode([
        "success" => true,
        "events" => $events
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "error" => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
