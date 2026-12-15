<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
if ($profileId === null) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}
$eventId = $_GET['event_id'] ?? null;
if (!is_string($eventId) || trim($eventId) === '' || strlen($eventId) > 128) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Ungültiges Event.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $stmt = $pdo->prepare('SELECT owner_id FROM events WHERE BINARY id = BINARY :id LIMIT 1');
    $stmt->execute([':id' => $eventId]);
    $event = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$event || (string)$event['owner_id'] !== (string)$profileId) {
        http_response_code($event ? 403 : 404);
        echo json_encode(['success' => false, 'error' => $event
            ? 'Nur der Veranstalter kann Reservierungen einsehen.'
            : 'Das Event wurde nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $stmt = $pdo->prepare('
        SELECT id, name, email, phone, quantity, status, created_at
        FROM gigsda_event_reservations
        WHERE BINARY event_id = BINARY :event_id
        ORDER BY created_at DESC, id DESC
    ');
    $stmt->execute([':event_id' => $eventId]);
    echo json_encode(['success' => true, 'reservations' => $stmt->fetchAll(PDO::FETCH_ASSOC)], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    error_log('Event-Reservierungen konnten nicht geladen werden: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Die Reservierungen konnten nicht geladen werden.'], JSON_UNESCAPED_UNICODE);
}
