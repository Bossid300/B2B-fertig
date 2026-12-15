<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Methode nicht erlaubt.']);
    exit;
}

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
if ($profileId === null) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$eventId = is_array($input) && is_string($input['event_id'] ?? null) ? trim($input['event_id']) : '';
$reservationId = is_array($input) && (is_string($input['reservation_id'] ?? null) || is_int($input['reservation_id'] ?? null))
    ? (string)$input['reservation_id'] : '';
$status = is_array($input) && is_string($input['status'] ?? null) ? $input['status'] : '';
$previousStatus = is_array($input) && is_string($input['previous_status'] ?? null) ? $input['previous_status'] : '';
$transitions = [
    'RESERVED' => ['PAID'],
    'PAID' => ['RESERVED', 'CHECKED_IN'],
    'CHECKED_IN' => ['PAID', 'CHECKED_OUT'],
    'CHECKED_OUT' => ['CHECKED_IN'],
];
if ($eventId === '' || strlen($eventId) > 128
    || !preg_match('/^[1-9][0-9]{0,19}$/D', $reservationId)
    || (strlen($reservationId) === 20 && strcmp($reservationId, '18446744073709551615') > 0)
    || !isset($transitions[$previousStatus])
    || !in_array($status, $transitions[$previousStatus], true)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Ungültige Statusänderung.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('SELECT owner_id FROM events WHERE BINARY id = BINARY :id LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $eventId]);
    $event = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$event || (string)$event['owner_id'] !== (string)$profileId) {
        $pdo->rollBack();
        http_response_code($event ? 403 : 404);
        echo json_encode(['success' => false, 'error' => $event
            ? 'Nur der Veranstalter kann Reservierungen ändern.'
            : 'Das Event wurde nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $stmt = $pdo->prepare('SELECT status FROM gigsda_event_reservations WHERE id = :id AND BINARY event_id = BINARY :event_id LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $reservationId, ':event_id' => $eventId]);
    $reservation = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$reservation) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Die Reservierung wurde nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($reservation['status'] !== $previousStatus) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['success' => false, 'error' => 'Der Status hat sich geändert. Bitte aktualisiere die Reservierungen.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $stmt = $pdo->prepare('UPDATE gigsda_event_reservations SET status = :status WHERE id = :id AND BINARY event_id = BINARY :event_id AND status = :previous_status');
    $stmt->execute([
        ':status' => $status, ':id' => $reservationId, ':event_id' => $eventId,
        ':previous_status' => $previousStatus
    ]);
    if ($stmt->rowCount() !== 1) {
        throw new RuntimeException('Reservierungsstatus konnte nicht aktualisiert werden.');
    }
    $pdo->commit();
    echo json_encode(['success' => true, 'status' => $status]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Reservierungsstatus konnte nicht aktualisiert werden: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Der Reservierungsstatus konnte nicht gespeichert werden.'], JSON_UNESCAPED_UNICODE);
}
