<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/reservationAvailability.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Methode nicht erlaubt.']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$eventId = is_array($input) && is_string($input['event_id'] ?? null) ? trim($input['event_id']) : '';
$name = is_array($input) && is_string($input['name'] ?? null) ? trim($input['name']) : '';
$email = is_array($input) && is_string($input['email'] ?? null) ? trim($input['email']) : '';
$phone = is_array($input) && is_string($input['phone'] ?? null) ? trim($input['phone']) : '';
$quantity = $input['quantity'] ?? null;
$nameLength = preg_match_all('/./us', $name);
$phoneLength = preg_match_all('/./us', $phone);

if (
    $eventId === '' || strlen($eventId) > 128 ||
    $name === '' || $nameLength === false || $nameLength > 255 ||
    strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    (isset($input['phone']) && !is_string($input['phone'])) ||
    $phoneLength === false || $phoneLength > 50 ||
    !is_int($quantity) || $quantity < 1 || $quantity > 4294967295
) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Bitte überprüfe deine Angaben.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('SELECT event_type, event_json FROM events WHERE BINARY id = BINARY :id LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $eventId]);
    $event = $stmt->fetch(PDO::FETCH_ASSOC);
    $eventData = $event && !empty($event['event_json']) ? json_decode($event['event_json'], true) : [];
    if ($event && !is_array($eventData)) {
        throw new RuntimeException('Die Eventdaten konnten nicht gelesen werden.');
    }
    if (!$event || ($event['event_type'] ?? '') === 'voting'
        || ($eventData['promotionData']['is_demo'] ?? false) === true
        || ($eventData['is_demo'] ?? false) === true) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Dieses Event ist nicht für Reservierungen verfügbar.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $capacity = reservationCapacity($eventData);
    if ($capacity === null) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Für dieses Event sind keine Reservierungen freigeschaltet.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $availability = reservationAvailability($capacity, reservedTicketCount($pdo, $eventId));
    if ($quantity > $availability['remaining']) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => $availability['remaining'] === 0
            ? 'Dieses Event ist ausverkauft.'
            : 'Es sind nicht mehr genügend Tickets verfügbar.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $stmt = $pdo->prepare('
        INSERT INTO gigsda_event_reservations (event_id, name, email, phone, quantity)
        VALUES (:event_id, :name, :email, :phone, :quantity)
    ');
    $stmt->execute([
        ':event_id' => $eventId,
        ':name' => $name,
        ':email' => $email,
        ':phone' => $phone !== '' ? $phone : null,
        ':quantity' => $quantity
    ]);
    $pdo->commit();
    echo json_encode(['success' => true, 'availability' => reservationAvailability($capacity, $availability['reservedTickets'] + $quantity)], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Event-Reservierung konnte nicht gespeichert werden: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Die Reservierung konnte nicht gespeichert werden.'], JSON_UNESCAPED_UNICODE);
}
