<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();

$profileId = $_SESSION['profile_id'] ?? null;
if ($profileId === null) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Bitte melde dich an, um ein Voting zu veröffentlichen.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$eventId = is_array($input) ? ($input['id'] ?? null) : null;
if (!is_string($eventId) || trim($eventId) === '') {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Event-ID fehlt.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo->beginTransaction();

    $select = $pdo->prepare("
        SELECT owner_id, event_type, event_json
        FROM events
        WHERE id = :id
        LIMIT 1
        FOR UPDATE
    ");
    $select->execute([':id' => $eventId]);
    $event = $select->fetch(PDO::FETCH_ASSOC);

    if (!$event) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Der Voting-Entwurf wurde nicht gefunden.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ((string)$event['owner_id'] !== (string)$profileId) {
        $pdo->rollBack();
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error' => 'Nur der Veranstalter kann dieses Voting veröffentlichen.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $eventData = json_decode($event['event_json'] ?? '', true);
    if (
        $event['event_type'] !== 'voting'
        || !is_array($eventData)
        || ($eventData['status'] ?? null) !== 'draft'
    ) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode([
            'success' => false,
            'error' => 'Nur Voting-Entwürfe können veröffentlicht werden.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $now = round(microtime(true) * 1000);
    $eventData['status'] = 'application_open';
    $eventData['updatedAt'] = $now;

    $update = $pdo->prepare("
        UPDATE events
        SET event_json = :event_json, updated_at = :updated_at
        WHERE id = :id AND owner_id = :owner_id
    ");
    $update->execute([
        ':event_json' => json_encode($eventData, JSON_UNESCAPED_UNICODE),
        ':updated_at' => $now,
        ':id' => $eventId,
        ':owner_id' => $profileId
    ]);

    if ($update->rowCount() !== 1) {
        throw new RuntimeException('Voting konnte nicht veröffentlicht werden.');
    }

    $pdo->commit();
    echo json_encode([
        'success' => true,
        'eventId' => $eventId,
        'status' => 'application_open'
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $error->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
