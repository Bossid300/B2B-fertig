<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/reservationAvailability.php';

$eventId = $_GET['event_id'] ?? null;
if (!is_string($eventId) || trim($eventId) === '' || strlen($eventId) > 128) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Ungültiges Event.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $stmt = $pdo->prepare('SELECT event_type, event_json FROM events WHERE BINARY id = BINARY :id LIMIT 1');
    $stmt->execute([':id' => $eventId]);
    $event = $stmt->fetch(PDO::FETCH_ASSOC);
    $eventData = $event && !empty($event['event_json']) ? json_decode($event['event_json'], true) : [];
    if ($event && !is_array($eventData)) {
        throw new RuntimeException('Die Eventdaten konnten nicht gelesen werden.');
    }
    if (!$event || ($event['event_type'] ?? '') === 'voting'
        || ($eventData['promotionData']['is_demo'] ?? false) === true
        || ($eventData['is_demo'] ?? false) === true) {
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Dieses Event ist nicht für Reservierungen verfügbar.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $capacity = reservationCapacity($eventData);
    $reserved = reservedTicketCount($pdo, $eventId);
    echo json_encode(['success' => true, 'availability' => reservationAvailability($capacity, $reserved)], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    error_log('Event-Verfügbarkeit konnte nicht geladen werden: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Die Ticketverfügbarkeit konnte nicht geladen werden.'], JSON_UNESCAPED_UNICODE);
}
