<?php

require_once __DIR__ . '/../reservationAvailability.php';

class EventTestDatabase
{
    public $row;
    public $written;
    public $writtenSql;
    public $eventJson;
    public $bannerUsages;
    public $reservedTickets = 0;
    private $inTransaction = false;

    public function __construct($row, $bannerUsages = [])
    {
        $this->row = $row;
        $this->bannerUsages = $bannerUsages;
    }

    public function prepare($sql)
    {
        return new EventTestStatement($this, $sql);
    }

    public function beginTransaction()
    {
        $this->inTransaction = true;
    }

    public function commit()
    {
        $this->inTransaction = false;
    }

    public function rollBack()
    {
        $this->inTransaction = false;
    }

    public function inTransaction()
    {
        return $this->inTransaction;
    }
}

class EventTestStatement
{
    private $database;
    private $sql;
    private $params = [];

    public function __construct($database, $sql)
    {
        $this->database = $database;
        $this->sql = $sql;
    }

    public function execute($params)
    {
        $this->params = $params;
        if (strpos($this->sql, 'SELECT mu.id') !== false) {
            return;
        } elseif (strpos($this->sql, 'UPDATE media_usages') !== false) {
            $keepUsageId = $params[':keep_usage_id'] ?? null;
            foreach ($this->database->bannerUsages as &$usage) {
                if (
                    $usage['entity_id'] === $params[':event_id']
                    && $usage['entity_type'] === 'event'
                    && $usage['usage_role'] === 'banner'
                    && ($usage['deleted_at'] ?? null) === null
                    && ($keepUsageId === null || $usage['id'] !== $keepUsageId)
                ) {
                    $usage['deleted_at'] = 'deleted';
                }
            }
            unset($usage);
        } elseif (strpos($this->sql, 'INSERT INTO events') !== false) {
            $this->database->written = $params;
            $this->database->writtenSql = $this->sql;
        } elseif (strpos($this->sql, 'SET venue = :venue, event_date') !== false) {
            $this->database->written = $params;
            $this->database->eventJson = $params[':event_json'];
        } elseif (strpos($this->sql, 'SET event_json') !== false) {
            $this->database->eventJson = $params[':event_json'];
        }
    }

    public function fetch($mode)
    {
        return $this->database->row;
    }

    public function fetchColumn()
    {
        if (strpos($this->sql, 'FROM gigsda_event_reservations') !== false) {
            return $this->database->reservedTickets;
        }
        if (strpos($this->sql, 'FROM media_usages') !== false) {
            foreach ($this->database->bannerUsages as $usage) {
                if (
                    $usage['id'] !== ''
                    && $usage['asset_id'] === $this->params[':asset_id']
                    && $usage['entity_id'] === $this->params[':event_id']
                    && $usage['entity_type'] === 'event'
                    && $usage['usage_role'] === 'banner'
                    && ($usage['owner_id'] ?? null) === $this->params[':owner_id']
                    && ($usage['deleted_at'] ?? null) === null
                ) {
                    return $usage['id'];
                }
            }
            return false;
        }
        return $this->database->row['owner_id'] ?? $this->database->written[':owner_id'];
    }
}

function runEventSave($row, $request, $expectSuccess = true, $actor = 'owner', $bannerUsages = [], $reservedTickets = 0)
{
    $source = file_get_contents(__DIR__ . '/../saveEvent.php');
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        "require_once __DIR__ . '/votingPhase.php';" => "require_once __DIR__ . '/../votingPhase.php';",
        "require_once __DIR__ . '/reservationAvailability.php';" => '',
        'session_start();' => "\$_SESSION = ['profile_id' => \$actor];",
        "file_get_contents('php://input')" => '$testJson',
    ];
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if ($count !== 1) {
            throw new RuntimeException("Test setup could not replace: $search");
        }
        $source = str_replace('exit;', 'return;', $source);
    }

    $pdo = new EventTestDatabase($row, $bannerUsages);
    $pdo->reservedTickets = $reservedTickets;
    $testJson = json_encode($request);
    ob_start();
    try {
        eval(substr($source, 5));
        $response = json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
    if ($expectSuccess && ($response['success'] ?? false) !== true) {
        throw new RuntimeException('Save failed: ' . json_encode($response));
    }
    return [
        $pdo->written,
        $pdo->eventJson ? json_decode($pdo->eventJson, true) : null,
        $response,
        $pdo->bannerUsages,
        $pdo->writtenSql
    ];
}

function expectSame($expected, $actual, $message)
{
    if ($expected !== $actual) {
        throw new RuntimeException($message . ': ' . json_encode($actual));
    }
}

$existingEvent = [
    'owner_id' => 'owner',
    'event_type' => 'concert',
    'venue' => 'Club',
    'event_date' => '2027-01-01',
    'event_json' => json_encode(['title' => 'Original'])
];
[$collisionWrite, , $collisionResponse] = runEventSave($existingEvent, [
    'id' => 'EVT-1234',
    'title' => 'New event',
    'createOnly' => true
], false);
expectSame(null, $collisionWrite, 'Create-only must not overwrite an existing event');
expectSame(false, $collisionResponse['success'], 'Create-only collision must fail');
expectSame(
    'Diese Event-ID ist bereits vergeben. Bitte versuche es erneut.',
    $collisionResponse['error'],
    'Create-only collision must be reported'
);
[$newWrite, $newEventJson, , , $newInsertSql] = runEventSave(null, [
    'id' => 'EVT-1234',
    'title' => 'New event',
    'type' => 'Clubshow',
    'ownerId' => 'owner',
    'createOnly' => true
]);
expectSame('EVT-1234', $newWrite[':id'], 'Create-only inserts a new event');
expectSame(false, strpos($newInsertSql, 'ON DUPLICATE KEY UPDATE'), 'Create-only insert must reject concurrent duplicates');
expectSame(false, array_key_exists('createOnly', $newEventJson), 'Create-only must not be stored in event data');

$checklistRow = [
    'owner_id' => 'owner',
    'event_type' => 'concert',
    'venue' => 'Club',
    'event_date' => '2027-01-01',
    'event_json' => json_encode([
        'title' => 'Event',
        'checklist' => [['id' => 'location', 'label' => 'Location bestätigt', 'checked' => true]]
    ]),
];
[, $checklistSaved] = runEventSave($checklistRow, [
    'id' => 'EVT-checklist',
    'type' => 'concert',
    'title' => 'Event',
    'updateOnly' => true,
    'checklist' => []
]);
expectSame(
    [['id' => 'location', 'label' => 'Location bestätigt', 'checked' => true]],
    $checklistSaved['checklist'],
    'Other event saves must not overwrite the checklist'
);

$personalTasks = [['id' => 'task-1', 'text' => 'Security anrufen', 'completed' => false]];
$personalTasksRow = [
    'owner_id' => 'owner',
    'event_type' => 'concert',
    'venue' => 'Club',
    'event_date' => '2027-01-01',
    'event_json' => json_encode(['title' => 'Event', 'personalTasks' => $personalTasks]),
];
[, $personalTasksSaved] = runEventSave($personalTasksRow, [
    'id' => 'EVT-personal-tasks',
    'ownerId' => 'owner',
    'type' => 'concert',
    'title' => 'Event',
    'event_date' => '2027-01-01',
    'venue' => 'Club',
    'personalTasks' => [['id' => 'task-2', 'text' => 'Manipulierter Task', 'completed' => true]],
], true, 'crew');
expectSame(
    $personalTasks,
    $personalTasksSaved['personalTasks'],
    'Non-owner event saves must not alter private personal tasks'
);

$promotion = [
    'promoImage' => '/api/media.php?event_banner=123',
    'street' => 'Musterstrasse 1',
    'zip' => '12345',
    'city' => 'Musterstadt',
    'amenities' => 'Parkplätze',
];
$stored = [
    'id' => 'EVT-1',
    'type' => 'voting',
    'status' => 'application_open',
    'applicationEndsAt' => '2099-01-01T10:00:00Z',
    'title' => 'Alt',
    'name' => 'Alt',
    'date' => '2027-01-01',
    'venueName' => 'Club',
    'venue' => 'Club, Musterstrasse 1, 12345 Musterstadt',
    'street' => $promotion['street'],
    'zip' => $promotion['zip'],
    'city' => $promotion['city'],
    'promotionData' => $promotion,
    'crewIds' => ['owner', 'crew'],
];
$row = [
    'owner_id' => 'owner',
    'event_type' => 'voting',
    'venue' => $stored['venue'],
    'event_date' => '2099-01-01',
    'event_json' => json_encode($stored),
];
$request = [
    'id' => 'EVT-1',
    'type' => 'voting',
    'status' => 'application_open',
    'title' => 'Neu',
    'venueName' => 'Club',
    'event_date' => '2027-02-01',
    'updateOnly' => true,
];

[$written, $saved] = runEventSave($row, $request);
expectSame($promotion, $saved['promotionData'], 'Promotion data must survive a voting update');
foreach (['street', 'zip', 'city', 'crewIds'] as $field) {
    expectSame($stored[$field], $saved[$field], "$field must survive a voting update");
}
expectSame('Neu', $saved['title'], 'Voting title must update');
expectSame('Neu', $saved['name'], 'Event title alias must update');
expectSame('2027-02-01', $saved['date'], 'Event date alias must update');
expectSame($stored['venue'], $written[':venue'], 'Unchanged venue must retain its address');
expectSame(false, array_key_exists('updateOnly', $saved), 'Update flag must not be stored');

$request['venue'] = 'Neue Location';
$request['promotionData'] = ['promoImage' => '', 'amenities' => ''];
[$written, $saved] = runEventSave($row, $request);
expectSame('Neue Location', $written[':venue'], 'Explicit venue changes must be saved');
expectSame($request['promotionData'], $saved['promotionData'], 'Explicit promotion changes must replace old data');

$row['event_type'] = 'Clubshow';
$request['type'] = 'Clubshow';
unset($request['promotionData'], $request['updateOnly']);
[, $saved] = runEventSave($row, $request);
expectSame(false, array_key_exists('promotionData', $saved), 'Non-voting save behavior must stay unchanged');

$row['event_type'] = 'voting';
$stored['status'] = 'voting_live';
$stored['winnerCandidateId'] = 'artist';
$stored['votingEndsAt'] = '2099-01-01T12:00:00Z';
$row['event_json'] = json_encode($stored);
$promotionRequest = [
    'id' => 'EVT-1', 'type' => 'voting', 'updateOnly' => true, 'promotionOnly' => true,
    'status' => 'draft', 'winnerCandidateId' => 'attacker',
    'votingEndsAt' => '2000-01-01T00:00:00Z',
    'promotionData' => ['promoImage' => 'new-banner', 'lineup' => 'Band'],
    'venue' => 'Neuer Ort', 'city' => 'Neustadt'
];
foreach (['draft', 'application_open'] as $phase) {
    $stored['status'] = $phase;
    $row['event_json'] = json_encode($stored);
    [, $saved] = runEventSave($row, $promotionRequest);
    expectSame($phase, $saved['status'], "Promotion must remain editable during $phase");
}
$stored['status'] = 'voting_live';
$row['event_json'] = json_encode($stored);
[$written, $saved, $response] = runEventSave($row, $promotionRequest);
expectSame('voting_live', $saved['status'], 'Promotion must preserve voting status');
expectSame('artist', $saved['winnerCandidateId'], 'Promotion must preserve winner');
expectSame($stored['votingEndsAt'], $saved['votingEndsAt'], 'Promotion must preserve deadline');
expectSame('new-banner', $saved['promotionData']['promoImage'], 'Promotion must update banner');
expectSame('Neuer Ort', $written[':venue'], 'Promotion must update venue');
expectSame(true, isset($response['event']['promotionEditableUntil']), 'Response must include editing deadline');

$oldBannerId = '11111111-1111-4111-8111-111111111111';
$newBannerId = '22222222-2222-4222-8222-222222222222';
$replacementStored = $stored;
$replacementStored['status'] = 'draft';
$replacementStored['promotionData']['promoImage'] = '/api/media.php?event_banner=' . $oldBannerId;
$replacementRow = $row;
$replacementRow['event_json'] = json_encode($replacementStored);
$replacementUsages = [
    [
        'id' => 'usage-old', 'asset_id' => $oldBannerId, 'entity_type' => 'event',
        'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'
    ],
    [
        'id' => 'usage-old-duplicate', 'asset_id' => $oldBannerId, 'entity_type' => 'event',
        'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'
    ],
    [
        'id' => 'usage-new', 'asset_id' => $newBannerId, 'entity_type' => 'event',
        'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'
    ],
];
$replacementRequest = [
    'id' => 'EVT-1',
    'type' => 'voting',
    'status' => 'draft',
    'updateOnly' => true,
    'promotionOnly' => true,
    'promotionData' => [
        'promoImage' => '/api/media.php?event_banner=' . $newBannerId
    ]
];
[, $saved, , $usagesAfterReplacement] = runEventSave(
    $replacementRow,
    $replacementRequest,
    true,
    'owner',
    $replacementUsages
);
expectSame(
    '/api/media.php?event_banner=' . $newBannerId,
    $saved['promotionData']['promoImage'],
    'New banner must become the event banner'
);
expectSame('deleted', $usagesAfterReplacement[0]['deleted_at'], 'Previous banner usage must be retired');
expectSame('deleted', $usagesAfterReplacement[1]['deleted_at'], 'Duplicate previous banner usage must be retired');
expectSame(null, $usagesAfterReplacement[2]['deleted_at'] ?? null, 'Current banner usage must remain active');

$ordinaryStored = $stored;
$ordinaryStored['type'] = 'Clubshow';
$ordinaryStored['promotionData']['promoImage'] = '/api/media.php?event_banner=' . $oldBannerId;
$ordinaryRow = $row;
$ordinaryRow['event_type'] = 'Clubshow';
$ordinaryRow['event_json'] = json_encode($ordinaryStored);
$ordinaryUsages = [
    [
        'id' => 'ordinary-old', 'asset_id' => $oldBannerId, 'entity_type' => 'event',
        'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'
    ],
    [
        'id' => 'ordinary-new', 'asset_id' => $newBannerId, 'entity_type' => 'event',
        'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'
    ],
];
$ordinaryRequest = [
    'id' => 'EVT-1',
    'ownerId' => 'owner',
    'type' => 'Clubshow',
    'title' => 'Clubshow',
    'event_date' => '2099-01-01',
    'venue' => 'Club',
    'updateOnly' => true,
    'promotionData' => [
        'promoImage' => '/api/media.php?event_banner=' . $newBannerId
    ]
];
[, $saved, , $ordinaryUsagesAfterReplacement] = runEventSave(
    $ordinaryRow,
    $ordinaryRequest,
    true,
    'owner',
    $ordinaryUsages
);
expectSame(
    '/api/media.php?event_banner=' . $newBannerId,
    $saved['promotionData']['promoImage'],
    'New banner must become the ordinary event banner'
);
expectSame('deleted', $ordinaryUsagesAfterReplacement[0]['deleted_at'], 'Ordinary event banner replacement must retire the previous usage');
expectSame(null, $ordinaryUsagesAfterReplacement[1]['deleted_at'] ?? null, 'Ordinary event banner replacement must retain the current usage');

$stored['status'] = 'finished';
$row['event_json'] = json_encode($stored);
[, $saved] = runEventSave($row, $promotionRequest);
expectSame('finished', $saved['status'], 'Finished voting promotion must remain editable');

[, $saved, $response] = runEventSave($row, $promotionRequest, false, 'other');
expectSame(false, $response['success'], 'Other profiles cannot edit promotion');
expectSame(null, $saved, 'Rejected promotion must not be stored');
$row['event_date'] = '2000-01-01';
[, $saved, $response] = runEventSave($row, $promotionRequest, false);
expectSame(false, $response['success'], 'Promotion must be rejected after the event');
expectSame(null, $saved, 'Expired promotion must not be stored');

$row['event_date'] = '2099-01-01';
$request['type'] = 'voting';
$request['status'] = 'application_open';
$request['updateOnly'] = true;
[, $saved, $response] = runEventSave($row, $request, false);
expectSame(false, $response['success'], 'Ordinary edits must not change finished voting data');
expectSame(null, $saved, 'Locked voting data must not be stored');

$stored['status'] = 'application_open';
$stored['applicationEndsAt'] = '2000-01-01T00:00:00Z';
$row['event_json'] = json_encode($stored);
[, $saved, $response] = runEventSave($row, $request, false);
expectSame(false, $response['success'], 'Expired application deadline must lock voting data even before phase refresh');
expectSame(null, $saved, 'Voting data must remain unchanged after the application deadline');

$dayEnd = votingPromotionDeadline([], '2027-01-01');
expectSame('2027-01-02T00:00:00+01:00', $dayEnd->format(DATE_ATOM), 'Missing end time uses the end of the event day');
$overnight = votingPromotionDeadline(['promotionData' => ['startTime' => '20:00', 'endTime' => '02:00']], '2027-01-01');
expectSame('2027-01-02T02:00:00+01:00', $overnight->format(DATE_ATOM), 'Earlier end time is on the following day');
$overnightFallback = votingPromotionDeadline(['startTime' => '20:00', 'promotionData' => ['startTime' => '', 'endTime' => '02:00']], '2027-01-01');
expectSame('2027-01-02T02:00:00+01:00', $overnightFallback->format(DATE_ATOM), 'Voting start time is used when promotion has no start time');

$capacityRow = [
    'owner_id' => 'owner', 'event_type' => 'concert', 'venue' => 'Club',
    'event_date' => '2027-01-01',
    'event_json' => json_encode(['promotionData' => ['ticketCapacity' => '10']])
];
$capacityRequest = ['id' => 'EVT-1', 'type' => 'concert', 'ownerId' => 'owner', 'promotionData' => ['ticketCapacity' => '6']];
[, $saved, $response] = runEventSave($capacityRow, $capacityRequest, false, 'owner', [], 7);
expectSame(false, $response['success'], 'Capacity below reserved tickets must be rejected');
expectSame(null, $saved, 'Rejected capacity must not be stored');
$capacityRequest['promotionData']['ticketCapacity'] = '';
[, $saved, $response] = runEventSave($capacityRow, $capacityRequest, false, 'owner', [], 7);
expectSame(false, $response['success'], 'Capacity cannot be removed while tickets are reserved');
$capacityRequest['promotionData']['ticketCapacity'] = '7';
[, $saved, $response] = runEventSave($capacityRow, $capacityRequest, true, 'owner', [], 7);
expectSame('7', $saved['promotionData']['ticketCapacity'], 'Capacity may equal reserved tickets');
expectSame('Ausverkauft', $response['reservationAvailability']['status'], 'Saved capacity returns automatic status');
$capacityRequest['promotionData']['ticketCapacity'] = '0';
[, $saved, $response] = runEventSave($capacityRow, $capacityRequest, false, 'owner', [], 0);
expectSame(false, $response['success'], 'Zero capacity must be rejected');

echo "saveEvent tests passed\n";
