<?php

require_once __DIR__ . '/../reservationAvailability.php';

class ReservationTestDatabase
{
    public $event;
    public $inserted = null;
    public $listRead = false;
    public $reservations = [];
    public $reservedTickets = 0;
    public $reservation = false;
    public $updateCount = 0;
    public $sumSql = '';
    private $transaction = false;

    public function __construct($event) { $this->event = $event; }
    public function prepare($sql) { return new ReservationTestStatement($this, $sql); }
    public function beginTransaction() { $this->transaction = true; }
    public function commit() { $this->transaction = false; }
    public function rollBack() { $this->transaction = false; }
    public function inTransaction() { return $this->transaction; }
}

class ReservationTestStatement
{
    private $db;
    private $sql;
    private $params;
    private $affected = 0;
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params)
    {
        $this->params = $params;
        if (strpos($this->sql, 'INSERT INTO gigsda_event_reservations') !== false) {
            $this->db->inserted = $params;
        }
        if (strpos($this->sql, 'SUM(quantity)') !== false) {
            $this->db->sumSql = $this->sql;
        }
        if (strpos($this->sql, 'UPDATE gigsda_event_reservations') !== false
            && $this->db->reservation
            && $this->db->reservation['id'] === $params[':id']
            && $this->db->reservation['event_id'] === $params[':event_id']
            && $this->db->reservation['status'] === $params[':previous_status']) {
            $this->db->reservation['status'] = $params[':status'];
            $this->db->updateCount++;
            $this->affected = 1;
        }
        if (strpos($this->sql, 'FROM gigsda_event_reservations') !== false) {
            $this->db->listRead = true;
        }
    }
    public function fetch($mode) {
        if (strpos($this->sql, 'SELECT status FROM gigsda_event_reservations') !== false) {
            $reservation = $this->db->reservation;
            return $reservation && $reservation['id'] === $this->params[':id']
                && $reservation['event_id'] === $this->params[':event_id'] ? $reservation : false;
        }
        return $this->db->event;
    }
    public function fetchAll($mode) { return $this->db->reservations; }
    public function fetchColumn() { return $this->db->reservedTickets; }
    public function rowCount() { return $this->affected; }
}

function runReservationEndpoint($file, $db, $input = [], $actor = null, $method = 'POST')
{
    $source = file_get_contents(__DIR__ . '/../' . $file);
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
    ];
    if ($file === 'createEventReservation.php' || $file === 'getEventAvailability.php') {
        $replacements["require_once __DIR__ . '/reservationAvailability.php';"] = '';
    }
    if ($file === 'createEventReservation.php' || $file === 'updateEventReservationStatus.php') {
        $replacements["file_get_contents('php://input')"] = '$testJson';
    }
    if ($file === 'getEventReservations.php' || $file === 'updateEventReservationStatus.php') {
        $replacements['session_start();'] = '$_SESSION = $actor === null ? [] : ["profile_id" => $actor];';
    }
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if ($count !== 1) throw new RuntimeException("Test setup could not replace: $search");
    }
    $source = str_replace('exit;', 'return;', $source);
    $pdo = $db;
    $testJson = json_encode($input);
    $_GET = $input;
    $_SERVER['REQUEST_METHOD'] = $method;
    http_response_code(200);
    ob_start();
    try {
        eval(substr($source, 5));
        $response = json_decode(ob_get_contents(), true);
        $status = http_response_code();
    } finally {
        ob_end_clean();
    }
    return [$status, $response];
}

function expectReservation($condition, $message)
{
    if (!$condition) throw new RuntimeException($message);
}

$event = ['owner_id' => 'owner', 'event_type' => 'concert', 'event_json' => '{"promotionData":{"ticketCapacity":"10"}}'];
$request = ['event_id' => 'EVT-1', 'name' => '  Max  ', 'email' => 'max@example.invalid', 'phone' => '', 'quantity' => 2];
$db = new ReservationTestDatabase($event);
[$status, $response] = runReservationEndpoint('createEventReservation.php', $db, $request);
expectReservation($status === 200 && $response['success'] && $db->inserted === [
    ':event_id' => 'EVT-1', ':name' => 'Max', ':email' => 'max@example.invalid', ':phone' => null, ':quantity' => 2
], 'Valid reservation must be saved with the event ID and normalized fields.');

foreach ([
    [array_merge($request, ['name' => '  ']), $event, 'POST'],
    [array_merge($request, ['email' => 'invalid']), $event, 'POST'],
    [array_merge($request, ['phone' => []]), $event, 'POST'],
    [array_merge($request, ['quantity' => 0]), $event, 'POST'],
    [array_merge($request, ['quantity' => 1.5]), $event, 'POST'],
    [array_merge($request, ['quantity' => 4294967296]), $event, 'POST'],
    [$request, false, 'POST'],
    [$request, array_merge($event, ['event_type' => 'voting']), 'POST'],
    [$request, array_merge($event, ['event_json' => '{"promotionData":{"is_demo":true,"ticketCapacity":"10"}}']), 'POST'],
    [$request, array_merge($event, ['event_json' => '{}']), 'POST'],
    [$request, $event, 'GET'],
] as [$invalidRequest, $invalidEvent, $method]) {
    $db = new ReservationTestDatabase($invalidEvent);
    [$status, $response] = runReservationEndpoint('createEventReservation.php', $db, $invalidRequest, null, $method);
    expectReservation($status >= 400 && !$response['success'] && $db->inserted === null, 'Invalid reservation was accepted.');
}

$db = new ReservationTestDatabase($event);
$db->reservedTickets = 9;
[$status, $response] = runReservationEndpoint('createEventReservation.php', $db, $request);
expectReservation($status === 409 && !$response['success'] && $db->inserted === null, 'Reservations exceeding remaining tickets must be rejected.');
$db = new ReservationTestDatabase($event);
$db->reservedTickets = 8;
[$status, $response] = runReservationEndpoint('createEventReservation.php', $db, $request);
expectReservation($status === 200 && $response['availability']['status'] === 'Ausverkauft', 'Last available tickets must be reservable.');
expectReservation(reservationAvailability(100, 79)['status'] === 'Verfügbar', '79% must be available.');
expectReservation(reservationAvailability(100, 80)['status'] === 'Fast ausverkauft', '80% must be almost sold out.');
expectReservation(reservationAvailability(100, 100)['status'] === 'Ausverkauft', '100% must be sold out.');
expectReservation(reservationAvailability(null, 2)['status'] === null, 'Missing capacity must have no automatic status.');

$db = new ReservationTestDatabase($event);
$db->reservedTickets = 8;
[$status, $response] = runReservationEndpoint('getEventAvailability.php', $db, ['event_id' => 'EVT-1']);
expectReservation($status === 200 && $response['availability'] === reservationAvailability(10, 8), 'Public availability must reflect occupied tickets.');
expectReservation(!isset($response['reservations']), 'Public availability must not expose reservation data.');
foreach (['RESERVED', 'PAID', 'CHECKED_IN', 'CHECKED_OUT'] as $occupiedStatus) {
    expectReservation(strpos($db->sumSql, "'$occupiedStatus'") !== false, 'An occupied status is missing from the capacity query.');
}
expectReservation(strpos($db->sumSql, "'CANCELLED'") === false, 'Cancelled reservations must not occupy capacity.');

foreach ([null, 'crew', 'OWNER'] as $actor) {
    $db = new ReservationTestDatabase($event);
    [$status, $response] = runReservationEndpoint('getEventReservations.php', $db, ['event_id' => 'EVT-1'], $actor);
    expectReservation($status >= 400 && !$response['success'] && !$db->listRead, 'Non-owner accessed reservations.');
}

$db = new ReservationTestDatabase($event);
$db->reservations = [['id' => 1, 'name' => 'Max', 'quantity' => 2, 'status' => 'RESERVED']];
[$status, $response] = runReservationEndpoint('getEventReservations.php', $db, ['event_id' => 'EVT-1'], 'owner');
expectReservation($status === 200 && $db->listRead && $response['reservations'] === $db->reservations, 'Owner cannot see event reservations.');

$allowed = [
    'RESERVED' => ['PAID'],
    'PAID' => ['RESERVED', 'CHECKED_IN'],
    'CHECKED_IN' => ['PAID', 'CHECKED_OUT'],
    'CHECKED_OUT' => ['CHECKED_IN'],
    'CANCELLED' => [],
];
foreach ($allowed as $from => $destinations) {
    foreach (array_keys($allowed) as $to) {
        $db = new ReservationTestDatabase($event);
        $db->reservation = ['id' => '1', 'event_id' => 'EVT-1', 'status' => $from];
        $change = ['event_id' => 'EVT-1', 'reservation_id' => '1', 'previous_status' => $from, 'status' => $to];
        [$status, $response] = runReservationEndpoint('updateEventReservationStatus.php', $db, $change, 'owner');
        if (in_array($to, $destinations, true)) {
            expectReservation($status === 200 && $response['status'] === $to && $db->reservation['status'] === $to, "Transition $from to $to failed.");
        } else {
            expectReservation($status === 400 && !$response['success'] && $db->updateCount === 0, "Invalid transition $from to $to accepted.");
        }
    }
}

$db = new ReservationTestDatabase($event);
$db->reservation = ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'CHECKED_OUT'];
$change = ['event_id' => 'EVT-1', 'reservation_id' => '1', 'previous_status' => 'PAID', 'status' => 'CHECKED_IN'];
[$status, $response] = runReservationEndpoint('updateEventReservationStatus.php', $db, $change, 'owner');
expectReservation($status === 409 && !$response['success'] && $db->updateCount === 0, 'A stale but otherwise valid transition must be rejected.');

foreach ([
    [null, $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['status' => 'PAID'], 'POST', 401],
    ['crew', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['status' => 'PAID'], 'POST', 403],
    ['OWNER', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['status' => 'PAID'], 'POST', 403],
    ['owner', false, false, ['status' => 'PAID'], 'POST', 404],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-OTHER', 'status' => 'RESERVED'], ['status' => 'PAID'], 'POST', 404],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['status' => 'CHECKED_IN'], 'POST', 400],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'CANCELLED'], ['status' => 'PAID'], 'POST', 409],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'PAID'], ['status' => 'CHECKED_OUT'], 'POST', 400],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['previous_status' => null], 'POST', 400],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['reservation_id' => '18446744073709551616', 'status' => 'PAID'], 'POST', 400],
    ['owner', $event, ['id' => '1', 'event_id' => 'EVT-1', 'status' => 'RESERVED'], ['status' => 'PAID'], 'GET', 405],
] as [$actor, $testEvent, $testReservation, $overrides, $method, $expectedStatus]) {
    $db = new ReservationTestDatabase($testEvent);
    $db->reservation = $testReservation;
    $input = array_merge(['event_id' => 'EVT-1', 'reservation_id' => '1', 'previous_status' => 'RESERVED', 'status' => 'PAID'], $overrides);
    [$status, $response] = runReservationEndpoint('updateEventReservationStatus.php', $db, $input, $actor, $method);
    expectReservation($status === $expectedStatus && !$response['success'] && $db->updateCount === 0, 'Invalid status transition was accepted.');
}

echo "eventReservations tests passed\n";
