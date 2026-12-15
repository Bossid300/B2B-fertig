<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/votingPhase.php';
require_once __DIR__ . '/reservationAvailability.php';

$syncEventBannerUsage = static function ($pdo, $eventId, $ownerId, $eventData) {
    $promotionData = is_array($eventData['promotionData'] ?? null)
        ? $eventData['promotionData']
        : [];
    $bannerUrl = $promotionData['promoImage'] ?? null;
    $assetId = null;
    if (
        is_string($bannerUrl)
        && preg_match('~^/api/media\.php\?event_banner=([a-f0-9-]{36})$~i', $bannerUrl, $matches)
    ) {
        $assetId = strtolower($matches[1]);
    }

    $keepUsageId = null;
    if ($assetId !== null) {
        $usageStmt = $pdo->prepare("
            SELECT mu.id
            FROM media_usages mu
            INNER JOIN media_assets ma ON ma.id = mu.media_asset_id
            WHERE mu.media_asset_id = :asset_id
              AND mu.entity_type = 'event'
              AND mu.entity_id = :event_id
              AND mu.usage_role = 'banner'
              AND mu.deleted_at IS NULL
              AND ma.owner_profile_id = :owner_id
              AND ma.media_type = 'image'
              AND ma.status = 'ready'
              AND ma.deleted_at IS NULL
            ORDER BY mu.created_at DESC, mu.id DESC
            LIMIT 1
            FOR UPDATE
        ");
        $usageStmt->execute([
            ':asset_id' => $assetId,
            ':event_id' => $eventId,
            ':owner_id' => $ownerId
        ]);
        $keepUsageId = $usageStmt->fetchColumn();
        if (!$keepUsageId) {
            throw new RuntimeException('Das Bannerbild ist diesem Event nicht zugeordnet.');
        }
    }

    $cleanupSql = "
        UPDATE media_usages
        SET deleted_at = CURRENT_TIMESTAMP
        WHERE entity_type = 'event'
          AND entity_id = :event_id
          AND usage_role = 'banner'
          AND deleted_at IS NULL
    ";
    $cleanupParams = [':event_id' => $eventId];
    if ($keepUsageId !== null) {
        $cleanupSql .= ' AND id <> :keep_usage_id';
        $cleanupParams[':keep_usage_id'] = $keepUsageId;
    }
    $cleanupStmt = $pdo->prepare($cleanupSql);
    $cleanupStmt->execute($cleanupParams);
};

session_start();

$actorProfileId =
    $_SESSION['profile_id']
    ?? null;

$actorAuthUserId =
    $_SESSION['auth_user_id']
    ?? null;

$input = json_decode(file_get_contents('php://input'), true);
$input = is_array($input) ? $input : [];
$updateOnly = !empty($input['updateOnly']);
$promotionOnly = !empty($input['promotionOnly']);
$createOnly = !empty($input['createOnly']);
unset($input['updateOnly'], $input['promotionOnly'], $input['createOnly']);

if (empty($input['id'])) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'Event-ID fehlt'
    ]);

    exit;
}

try {
    $eventId = $input['id'];

    $ownerId =
        $input['ownerId']
        ?? $input['owner_id']
        ?? null;

    $title =
        $input['title']
        ?? $input['name']
        ?? 'Unbenanntes Event';

    $venue =
        $input['venue']
        ?? $input['location']
        ?? null;

    $eventDate =
    array_key_exists('event_date', $input)
        ? $input['event_date']
        : ($input['date'] ?? null);

    $eventType =
        $input['type']
        ?? $input['event_type']
        ?? null;

    $isVotingEvent = $eventType === 'voting';
    $votingStatus = $input['status'] ?? null;
    if (
        $isVotingEvent
        && !$promotionOnly
        && !in_array($votingStatus, ['draft', 'application_open'], true)
    ) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error' => 'Ungültiger Voting-Status.'
        ]);
        exit;
    }

    if ($isVotingEvent && $actorProfileId === null) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error' => 'Bitte melde dich an, um ein Voting zu speichern.'
        ]);
        exit;
    }

    if ($isVotingEvent) {
        $ownerId = $actorProfileId;
        $input['ownerId'] = $actorProfileId;
        $input['owner_id'] = $actorProfileId;
    }

    $updatedAt =
        $input['updatedAt']
        ?? round(microtime(true) * 1000);

    $insertSql = "
        INSERT INTO events (
            id,
            owner_id,
            title,
            venue,
            event_date,
            event_type,
            event_json,
            updated_at
        ) VALUES (
            :id,
            :owner_id,
            :title,
            :venue,
            :event_date,
            :event_type,
            :event_json,
            :updated_at
        )
    ";
    if (!$createOnly) {
        $insertSql .= "
        ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            venue = VALUES(venue),
            event_date = VALUES(event_date),
            event_type = VALUES(event_type),
            event_json = VALUES(event_json),
            updated_at = VALUES(updated_at)
        ";
    }
    $stmt = $pdo->prepare($insertSql);

    $pdo->beginTransaction();

    $existingStmt = $pdo->prepare("
        SELECT owner_id, title, venue, event_date, event_type, event_json
        FROM events
        WHERE id = :id
        LIMIT 1
        FOR UPDATE
    ");
    $existingStmt->execute([
        ':id' => $eventId
    ]);
    $existingEvent = $existingStmt->fetch(PDO::FETCH_ASSOC);

    if ($createOnly && $existingEvent) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Diese Event-ID ist bereits vergeben. Bitte versuche es erneut.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $isOwner = $actorProfileId !== null
        && $existingEvent
        && (string)$existingEvent['owner_id'] === (string)$actorProfileId;

    $storedEventData = $existingEvent
        ? json_decode($existingEvent['event_json'] ?? '', true)
        : [];
    if (!is_array($storedEventData)) {
        $storedEventData = [];
    }
    $existingVotingStatus = $storedEventData['status'] ?? null;
    $isExistingVoting = $existingEvent && $existingEvent['event_type'] === 'voting';

    if (
        $existingEvent
        && ($isExistingVoting || $isVotingEvent)
        && !$isOwner
    ) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Nur der Veranstalter kann dieses Voting bearbeiten.'
        ]);
        exit;
    }

    if ($promotionOnly) {
        if (!$updateOnly || !$isVotingEvent || !$isExistingVoting) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['success' => false, 'error' => 'Promotion kann nur für ein bestehendes Voting aktualisiert werden.']);
            exit;
        }

        $deadline = votingPromotionDeadline($storedEventData, $existingEvent['event_date'] ?? null);
        if (!$deadline || new DateTimeImmutable('now') >= $deadline) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'error' => $deadline
                    ? 'Die Promotion kann nach dem Eventende nicht mehr bearbeitet werden.'
                    : 'Das Eventende ist nicht verfügbar. Bitte prüfe Eventdatum und Endzeit.'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (array_key_exists('promotionData', $input) && !is_array($input['promotionData'])) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Ungültige Promotionsdaten.']);
            exit;
        }

        $allowedFields = ['promotionData', 'venueName', 'venue', 'street', 'zip', 'city', 'lat', 'lng'];
        $updatedEvent = $storedEventData;
        foreach ($allowedFields as $field) {
            if (array_key_exists($field, $input)) {
                $updatedEvent[$field] = $input[$field];
            }
        }
        $updatedDate = $existingEvent['event_date'] ?? null;
        if (array_key_exists('event_date', $input)) {
            $updatedDate = $input['event_date'];
            if (!is_string($updatedDate) || !votingPromotionDeadline($updatedEvent, $updatedDate)) {
                $pdo->rollBack();
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Ungültiges Eventdatum oder Eventende.']);
                exit;
            }
            unset($updatedEvent['promotionEditableUntil']);
            $updatedEvent['eventDate'] = $updatedDate;
            $updatedEvent['event_date'] = $updatedDate;
            $updatedEvent['date'] = $updatedDate;
            $updatedEvent['displayDate'] = $input['displayDate'] ?? $updatedDate;
        }
        $newDeadline = votingPromotionDeadline($updatedEvent, $updatedDate);
        if (!$newDeadline) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Ungültiges Eventdatum oder Eventende.']);
            exit;
        }
        $updatedEvent['updatedAt'] = round(microtime(true) * 1000);
        $updatedEvent['ownerId'] = $existingEvent['owner_id'];
        $updatedEvent['owner_id'] = $existingEvent['owner_id'];
        $syncEventBannerUsage($pdo, $eventId, $existingEvent['owner_id'], $updatedEvent);
        $update = $pdo->prepare("
            UPDATE events
            SET venue = :venue, event_date = :event_date, event_json = :event_json, updated_at = :updated_at
            WHERE id = :id
        ");
        $update->execute([
            ':venue' => $updatedEvent['venue'] ?? $existingEvent['venue'],
            ':event_date' => $updatedDate,
            ':event_json' => json_encode($updatedEvent, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ':updated_at' => $updatedEvent['updatedAt'],
            ':id' => $eventId
        ]);
        $pdo->commit();
        $updatedEvent['promotionEditableUntil'] = $newDeadline->format(DATE_ATOM);
        echo json_encode(['success' => true, 'eventId' => $eventId, 'event' => $updatedEvent], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($isExistingVoting && in_array($existingVotingStatus, ['voting_live', 'finished'], true)) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Votingdaten sind ab Beginn des Live-Votings gesperrt.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($isExistingVoting && $existingVotingStatus === 'application_open') {
        $applicationEnd = $storedEventData['applicationEndsAt'] ?? null;
        if (!is_string($applicationEnd) || trim($applicationEnd) === '' || new DateTimeImmutable($applicationEnd) <= new DateTimeImmutable('now')) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['success' => false, 'error' => 'Votingdaten sind ab Beginn des Live-Votings gesperrt.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    if ($isExistingVoting) {
        $deadline = votingPromotionDeadline($storedEventData, $existingEvent['event_date'] ?? null);
        if (!$deadline || new DateTimeImmutable('now') >= $deadline) {
            foreach (['promotionData', 'venueName', 'venue', 'street', 'zip', 'city', 'lat', 'lng', 'slide1_url'] as $field) {
                $storedValue = $field === 'venue'
                    ? ($storedEventData['venue'] ?? $existingEvent['venue'])
                    : ($storedEventData[$field] ?? null);
                if (array_key_exists($field, $input) && $input[$field] != $storedValue) {
                    $pdo->rollBack();
                    http_response_code(409);
                    echo json_encode([
                        'success' => false,
                        'error' => $deadline
                            ? 'Die Promotion kann nach dem Eventende nicht mehr bearbeitet werden.'
                            : 'Das Eventende ist nicht verfügbar. Bitte prüfe Eventdatum und Endzeit.'
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
        }
    }
    if ($isVotingEvent && !$existingEvent && $votingStatus !== 'draft') {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Ein neues Voting muss zuerst als Entwurf gespeichert werden.'
        ]);
        exit;
    }

    if ($isVotingEvent && $existingEvent && !$isExistingVoting) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Die ID gehört nicht zu einem bearbeitbaren Voting.'
        ]);
        exit;
    }

    if ($isVotingEvent && $existingEvent && !$updateOnly) {
        $pdo->rollBack();
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error' => 'Zum Aktualisieren eines Votings muss updateOnly gesetzt sein.'
        ]);
        exit;
    }

    if (
        $isVotingEvent
        && $existingEvent
        && $votingStatus !== $existingVotingStatus
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Der Voting-Status kann nicht über die Bearbeitung geändert werden.'
        ]);
        exit;
    }

    if ($isExistingVoting && !$isVotingEvent) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Votings können nur über den Voting-Ablauf geändert werden.'
        ]);
        exit;
    }

    if ($updateOnly && (!$existingEvent || !$isOwner)) {
        $pdo->rollBack();
        http_response_code($existingEvent ? 403 : 404);
        echo json_encode([
            'success' => false,
            'error' => $existingEvent
                ? 'Nur der Veranstalter kann dieses Event bearbeiten.'
                : 'Das Event wurde nicht gefunden.'
        ]);
        exit;
    }

    if ($isVotingEvent && $existingEvent && $updateOnly) {
        if (
            array_key_exists('title', $input)
            && !array_key_exists('name', $input)
            && array_key_exists('name', $storedEventData)
        ) {
            $input['name'] = $input['title'];
        }
        if (
            array_key_exists('event_date', $input)
            && !array_key_exists('date', $input)
            && array_key_exists('date', $storedEventData)
        ) {
            $input['date'] = $input['event_date'];
        }
        $input = array_replace($storedEventData, $input);
        $venue = $input['venue'] ?? $input['location'] ?? $existingEvent['venue'];
    }

    if ($existingEvent) {
        if (array_key_exists('checklist', $storedEventData)) {
            $input['checklist'] = $storedEventData['checklist'];
        } else {
            unset($input['checklist']);
        }
    } else {
        unset($input['checklist']);
    }

    if ($existingEvent && !$isOwner) {
        foreach ([
            'crewIds',
            'promotionData',
            'venueName',
            'street',
            'zip',
            'city',
            'timeline',
            'productionNotes',
            'plannerLocked',
            'personalTasks'
        ] as $field) {
            if (array_key_exists($field, $storedEventData)) {
                $input[$field] = $storedEventData[$field];
            } else {
                unset($input[$field]);
            }
        }

        $storedLogistics = is_array($storedEventData['logistics'] ?? null)
            ? $storedEventData['logistics']
            : [];
        $inputLogistics = is_array($input['logistics'] ?? null)
            ? $input['logistics']
            : [];

        foreach (['setup', 'power', 'catering', 'security'] as $field) {
            if (array_key_exists($field, $storedLogistics)) {
                $inputLogistics[$field] = $storedLogistics[$field];
            } else {
                unset($inputLogistics[$field]);
            }
        }

        if (array_key_exists('logistics', $input) || $inputLogistics) {
            $input['logistics'] = $inputLogistics;
        }

        $venue = $existingEvent['venue'];
        $input['venue'] = $venue;
    }

    unset($input['reservationAvailability']);
    $availability = null;
    if (!$isVotingEvent && !$isExistingVoting) {
        try {
            $capacity = reservationCapacity($input);
            $oldCapacity = reservationCapacity($storedEventData);
        } catch (InvalidArgumentException $error) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $reserved = $existingEvent && ($capacity !== null || $oldCapacity !== null)
            ? reservedTicketCount($pdo, $eventId)
            : 0;
        if ($reserved > 0 && ($capacity === null || $capacity < $reserved)) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['success' => false, 'error' => 'Das Kontingent darf nicht kleiner als die bereits reservierten Tickets sein oder entfernt werden.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $availability = reservationAvailability($capacity, $reserved);
    }

    $eventJson = json_encode($input, JSON_UNESCAPED_UNICODE);

    $stmt->execute([
        ':id' => $eventId,
        ':owner_id' => $ownerId,
        ':title' => $title,
        ':venue' => $venue,
        ':event_date' => $eventDate,
        ':event_type' => $eventType,
        ':event_json' => $eventJson,
        ':updated_at' => $updatedAt
    ]);

    $stmt = $pdo->prepare("
        SELECT owner_id
        FROM events
        WHERE id = :id
    ");
    $stmt->execute([
        ':id' => $eventId
    ]);
    $storedOwnerId = $stmt->fetchColumn();

    if ($storedOwnerId === false) {
        throw new RuntimeException('Gespeichertes Event nicht gefunden');
    }

    $input['ownerId'] = $storedOwnerId;
    $input['owner_id'] = $storedOwnerId;
    $eventJson = json_encode($input, JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("
        UPDATE events
        SET event_json = :event_json
        WHERE id = :id
    ");
    $stmt->execute([
        ':event_json' => $eventJson,
        ':id' => $eventId
    ]);

    if ($existingEvent && $isOwner) {
        $syncEventBannerUsage($pdo, $eventId, $storedOwnerId, $input);
    }

    $pdo->commit();

    echo json_encode([
        'success' => true,
        'eventId' => $eventId,
        'reservationAvailability' => $availability,
        'session_detected' => !empty($actorProfileId)
    ]);

} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if (
        $createOnly
        && $e instanceof PDOException
        && (int)($e->errorInfo[1] ?? 0) === 1062
    ) {
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Diese Event-ID ist bereits vergeben. Bitte versuche es erneut.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}