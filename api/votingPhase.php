<?php

function votingPromotionDeadline(array $eventData, ?string $eventDate): ?DateTimeImmutable
{
    $date = $eventDate ?: ($eventData['eventDate'] ?? $eventData['date'] ?? null);
    if (!is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        return null;
    }

    $timezone = new DateTimeZone('Europe/Vienna');
    $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date, $timezone);
    if (!$day || $day->format('Y-m-d') !== $date) {
        return null;
    }

    $promotion = is_array($eventData['promotionData'] ?? null) ? $eventData['promotionData'] : [];
    $endTime = $promotion['endTime'] ?? $eventData['endTime'] ?? $eventData['end_time'] ?? '';
    $startTime = ($promotion['startTime'] ?? '') ?: ($eventData['startTime'] ?? $eventData['start_time'] ?? '');
    if ($endTime === '') {
        return $day->modify('+1 day');
    }
    if (!is_string($endTime) || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $endTime)) {
        return null;
    }
    $end = $day->setTime((int)substr($endTime, 0, 2), (int)substr($endTime, 3, 2), (int)substr($endTime, 6, 2));
    if (
        is_string($startTime)
        && preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $startTime)
        && strcmp(substr($endTime, 0, 5), substr($startTime, 0, 5)) < 0
    ) {
        $end = $end->modify('+1 day');
    }

    return $end;
}

function advanceVotingPhaseIfDue(PDO $pdo, string $eventId, ?array $knownEventData = null): ?array
{
    $eventData = $knownEventData;

    if ($eventData === null) {
        $eventStmt = $pdo->prepare("
            SELECT event_type, event_json
            FROM events
            WHERE id = :id
            LIMIT 1
        ");
        $eventStmt->execute([':id' => $eventId]);
        $event = $eventStmt->fetch(PDO::FETCH_ASSOC);

        if (!$event || $event['event_type'] !== 'voting') {
            return null;
        }

        $eventData = json_decode($event['event_json'] ?? '', true);
    }

    if (
        !is_array($eventData)
        || !in_array(($eventData['status'] ?? null), ['application_open', 'voting_live'], true)
    ) {
        return is_array($eventData) ? $eventData : null;
    }

    $currentStatus = $eventData['status'];
    $deadlineKey = $currentStatus === 'application_open'
        ? 'applicationEndsAt'
        : 'votingEndsAt';
    $deadlineValue = $eventData[$deadlineKey] ?? null;
    if (!is_string($deadlineValue) || trim($deadlineValue) === '') {
        throw new RuntimeException(
            $currentStatus === 'application_open'
                ? 'Voting-Bewerbungsfrist fehlt.'
                : 'Voting-Ende fehlt.'
        );
    }

    $deadline = new DateTimeImmutable($deadlineValue);

    if ($deadline > new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
        return $eventData;
    }

    $pdo->beginTransaction();

    try {
        $eventStmt = $pdo->prepare("
            SELECT event_type, event_json
            FROM events
            WHERE id = :id
            LIMIT 1
            FOR UPDATE
        ");
        $eventStmt->execute([':id' => $eventId]);
        $event = $eventStmt->fetch(PDO::FETCH_ASSOC);
        $latestData = $event
            ? json_decode($event['event_json'] ?? '', true)
            : null;

        if (
            !$event
            || $event['event_type'] !== 'voting'
            || !is_array($latestData)
            || !in_array(($latestData['status'] ?? null), ['application_open', 'voting_live'], true)
        ) {
            $pdo->commit();
            return is_array($latestData) ? $latestData : null;
        }

        $latestStatus = $latestData['status'];
        $latestDeadlineKey = $latestStatus === 'application_open'
            ? 'applicationEndsAt'
            : 'votingEndsAt';
        $latestDeadlineValue = $latestData[$latestDeadlineKey] ?? null;
        if (!is_string($latestDeadlineValue) || trim($latestDeadlineValue) === '') {
            throw new RuntimeException(
                $latestStatus === 'application_open'
                    ? 'Voting-Bewerbungsfrist fehlt.'
                    : 'Voting-Ende fehlt.'
            );
        }

        $latestDeadline = new DateTimeImmutable($latestDeadlineValue);

        if ($latestDeadline > new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
            $pdo->commit();
            return $latestData;
        }

        $updatedAt = round(microtime(true) * 1000);
        if ($latestStatus === 'application_open') {
            $latestData['status'] = 'voting_live';
            $latestData['phase'] = 'voting_live';
            $latestStatus = 'voting_live';
        }

        $votingDeadlineValue = $latestData['votingEndsAt'] ?? null;
        if (!is_string($votingDeadlineValue) || trim($votingDeadlineValue) === '') {
            throw new RuntimeException('Voting-Ende fehlt.');
        }

        $votingDeadline = new DateTimeImmutable($votingDeadlineValue);
        if ($votingDeadline <= new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
            $winnerStmt = $pdo->prepare("
                SELECT a.applicant_profile_id
                FROM voting_applications AS a
                LEFT JOIN voting_votes AS v
                  ON v.voting_id = a.voting_id
                 AND v.candidate_profile_id = a.applicant_profile_id
                WHERE a.voting_id = :voting_id
                  AND a.status = 'submitted'
                GROUP BY a.id, a.applicant_profile_id, a.created_at
                ORDER BY COUNT(v.id) DESC, a.created_at ASC, a.id ASC
                LIMIT 1
            ");
            $winnerStmt->execute([':voting_id' => $eventId]);
            $winnerProfileId = $winnerStmt->fetchColumn();

            $latestData['status'] = 'finished';
            $latestData['phase'] = 'finished';
            $latestData['winnerCandidateId'] = $winnerProfileId === false
                ? null
                : (string)$winnerProfileId;
        }

        $latestData['updatedAt'] = $updatedAt;
        $encodedEventData = json_encode($latestData, JSON_UNESCAPED_UNICODE);
        if ($encodedEventData === false) {
            throw new RuntimeException('Voting-Daten konnten nicht serialisiert werden.');
        }

        $updateStmt = $pdo->prepare("
            UPDATE events
            SET event_json = :event_json, updated_at = :updated_at
            WHERE id = :id AND event_type = 'voting'
        ");
        $updateStmt->execute([
            ':event_json' => $encodedEventData,
            ':updated_at' => $updatedAt,
            ':id' => $eventId
        ]);

        if ($updateStmt->rowCount() !== 1) {
            throw new RuntimeException('Voting-Phase konnte nicht aktualisiert werden.');
        }

        $pdo->commit();
        return $latestData;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}
