<?php

class EventImageResponse extends RuntimeException
{
    public $status;
    public function __construct($status) { $this->status = $status; }
}

function mediaRespond($status, $payload) { throw new EventImageResponse($status); }
function mediaServeImage($pdo, $assetId) { throw new EventImageResponse(200); }

class EventImageTestDatabase
{
    public $rows;
    public $role;
    public function prepare($sql)
    {
        if (strpos($sql, "mu.visibility = 'public'") === false || strpos($sql, 'mu.usage_role = :role') === false) {
            throw new RuntimeException('Image delivery must require the public event image role.');
        }
        return $this;
    }
    public function execute($parameters) { $this->role = $parameters[':role']; }
    public function fetchAll($mode) { return $this->rows; }
}

$source = file_get_contents(__DIR__ . '/../media.php');
$start = strpos($source, 'function mediaServeEventImage(');
$end = strpos($source, 'function mediaProfileAudioUrl(', $start);
if ($start === false || $end === false) throw new RuntimeException('Event image delivery function not found.');
eval(substr($source, $start, $end - $start));

function expectImageStatus($expected, $database, $id, $role)
{
    try {
        mediaServeEventImage($database, $id, $role);
    } catch (EventImageResponse $response) {
        if ($response->status === $expected) return;
        throw new RuntimeException("Expected $expected, got {$response->status}.");
    }
    throw new RuntimeException('Image delivery did not respond.');
}

$_COOKIE = [];
$id = '33333333-3333-4333-8333-333333333333';
$database = new EventImageTestDatabase();
$database->rows = [[
    'owner_profile_id' => 'owner',
    'event_json' => json_encode(['promotionData' => [
        'promoImage' => '/api/media.php?event_banner=' . $id,
        'flyerImage' => '/api/media.php?event_flyer=' . $id,
        'ticketImage' => '/api/media.php?event_ticket=' . $id
    ]])
]];
expectImageStatus(200, $database, $id, 'banner');
expectImageStatus(200, $database, $id, 'flyer');
if ($database->role !== 'flyer') throw new RuntimeException('The flyer role was not used.');
expectImageStatus(200, $database, $id, 'ticket');
if ($database->role !== 'ticket') throw new RuntimeException('The ticket role was not used.');
$database->rows[0]['event_json'] = json_encode(['promotionData' => ['promoImage' => '/api/media.php?event_banner=' . $id]]);
expectImageStatus(404, $database, $id, 'flyer');
expectImageStatus(404, $database, $id, 'ticket');
expectImageStatus(400, $database, 'invalid', 'flyer');
echo "Event image delivery tests passed\n";
