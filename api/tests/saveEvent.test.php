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
                    && $usage['usage_role'] === $params[':role']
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
                    && $usage['usage_role'] === $this->params[':role']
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
        'session_start();' => "\$_SESSION = ['profile_id' => \$actor, 'auth_user_id' => \$actor ? 'auth' : null]; \$_SERVER['REQUEST_METHOD'] = 'POST'; \$_SERVER['CONTENT_TYPE'] = 'application/json';",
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
$request['preserveImageFields'] = true;
$request['promotionData'] = ['promoImage' => '', 'amenities' => ''];
[$written, $saved] = runEventSave($row, $request);
expectSame('Neue Location', $written[':venue'], 'Explicit venue changes must be saved');
expectSame(['promoImage' => $promotion['promoImage'], 'amenities' => ''], $saved['promotionData'], 'Ordinary promotion changes must preserve the stored banner');

$row['event_type'] = 'Clubshow';
$request['type'] = 'Clubshow';
unset($request['promotionData'], $request['updateOnly']);
[, $saved] = runEventSave($row, $request);
expectSame(['promoImage' => $promotion['promoImage']], $saved['promotionData'], 'Non-voting saves must preserve the stored banner');

$row['event_type'] = 'voting';
$stored['status'] = 'voting_live';
$stored['winnerCandidateId'] = 'artist';
$stored['votingEndsAt'] = '2099-01-01T12:00:00Z';
$row['event_json'] = json_encode($stored);
$promotionRequest = [
    'id' => 'EVT-1', 'type' => 'voting', 'updateOnly' => true, 'promotionOnly' => true, 'preserveImageFields' => true,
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
expectSame($promotion['promoImage'], $saved['promotionData']['promoImage'], 'Promotion must preserve banner');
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
    'imageUpdate' => [
        'role' => 'banner',
        'url' => '/api/media.php?event_banner=' . $newBannerId,
        'version' => 0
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
    'imageUpdate' => [
        'role' => 'banner',
        'url' => '/api/media.php?event_banner=' . $newBannerId,
        'version' => 0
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

$flyerId = '33333333-3333-4333-8333-333333333333';
$oldFlyerId = '44444444-4444-4444-8444-444444444444';
$flyerStored = $ordinaryStored;
$flyerStored['promotionData']['flyerImage'] = '/api/media.php?event_flyer=' . $oldFlyerId;
$flyerStored['imageRevisions'] = ['banner' => 4, 'flyer' => 2];
$flyerStored['crewIds'] = ['owner', 'crew'];
$flyerRow = $ordinaryRow;
$flyerRow['event_json'] = json_encode($flyerStored);
$flyerUsages = [
    ['id' => 'banner', 'asset_id' => $oldBannerId, 'entity_type' => 'event', 'entity_id' => 'EVT-1', 'usage_role' => 'banner', 'owner_id' => 'owner'],
    ['id' => 'flyer-old', 'asset_id' => $oldFlyerId, 'entity_type' => 'event', 'entity_id' => 'EVT-1', 'usage_role' => 'flyer', 'owner_id' => 'owner'],
    ['id' => 'flyer-new', 'asset_id' => $flyerId, 'entity_type' => 'event', 'entity_id' => 'EVT-1', 'usage_role' => 'flyer', 'owner_id' => 'owner'],
];
$flyerRequest = [
    'id' => 'EVT-1',
    'imageUpdate' => ['role' => 'flyer', 'url' => '/api/media.php?event_flyer=' . $flyerId, 'version' => 2],
    'title' => 'Stale title',
    'promotionData' => ['promoImage' => 'stale banner', 'lineup' => 'stale lineup']
];
[, $flyerSaved, $flyerResponse, $flyerUsagesAfter] = runEventSave($flyerRow, $flyerRequest, true, 'owner', $flyerUsages);
$expectedFlyerEvent = $flyerStored;
$expectedFlyerEvent['promotionData']['flyerImage'] = '/api/media.php?event_flyer=' . $flyerId;
$expectedFlyerEvent['imageRevisions']['flyer'] = 3;
expectSame($expectedFlyerEvent, $flyerSaved, 'Flyer update must modify only its field and its revision');
expectSame(3, $flyerResponse['version'], 'Flyer update must return its new revision');
expectSame(null, $flyerUsagesAfter[0]['deleted_at'] ?? null, 'Flyer replacement must not retire banner usage');
expectSame('deleted', $flyerUsagesAfter[1]['deleted_at'], 'Flyer replacement must retire only the previous flyer usage');
expectSame(null, $flyerUsagesAfter[2]['deleted_at'] ?? null, 'The new flyer usage must remain active');

$newerRow = $flyerRow;
$newerRow['event_json'] = json_encode($expectedFlyerEvent);
[, $rejectedFlyer, $staleResponse, $unchangedUsages] = runEventSave($newerRow, $flyerRequest, false, 'owner', $flyerUsagesAfter);
expectSame(false, $staleResponse['success'], 'A stale flyer revision must be rejected');
expectSame(null, $rejectedFlyer, 'A stale flyer update must not write an event');
expectSame($flyerUsagesAfter, $unchangedUsages, 'A stale flyer update must not alter media usages');
[, $rejectedFlyer, $unauthorizedResponse] = runEventSave($flyerRow, $flyerRequest, false, 'other', $flyerUsages);
expectSame(false, $unauthorizedResponse['success'], 'Another profile must not change the flyer');
expectSame(null, $rejectedFlyer, 'An unauthorized flyer update must not write an event');
[, $rejectedFlyer, $anonymousResponse] = runEventSave($flyerRow, $flyerRequest, false, null, $flyerUsages);
expectSame(false, $anonymousResponse['success'], 'Anonymous flyer updates must be rejected');
expectSame(null, $rejectedFlyer, 'Anonymous flyer updates must not write an event');
$crossRoleRequest = [
    'id' => 'EVT-1',
    'imageUpdate' => ['role' => 'flyer', 'url' => '/api/media.php?event_banner=' . $oldBannerId, 'version' => 2]
];
[, $crossRoleSaved, $crossRoleResponse] = runEventSave($flyerRow, $crossRoleRequest, false, 'owner', $flyerUsages);
expectSame(false, $crossRoleResponse['success'], 'A flyer must not depend on the banner media role');
expectSame(null, $crossRoleSaved, 'A cross-role media URL must not alter the event');

$ticketId = '55555555-5555-4555-8555-555555555555';
$ticketStored = $expectedFlyerEvent;
$ticketStored['promotionData']['ticketImage'] = 'old-ticket';
$ticketStored['imageRevisions']['ticket'] = 1;
$ticketRow = $ordinaryRow;
$ticketRow['event_json'] = json_encode($ticketStored);
$ticketUsages = array_merge($flyerUsagesAfter, [
    ['id' => 'ticket-new', 'asset_id' => $ticketId, 'entity_type' => 'event', 'entity_id' => 'EVT-1', 'usage_role' => 'ticket', 'owner_id' => 'owner']
]);
$ticketRequest = [
    'id' => 'EVT-1',
    'imageUpdate' => ['role' => 'ticket', 'url' => '/api/media.php?event_ticket=' . $ticketId, 'version' => 1],
    'promotionData' => ['promoImage' => 'stale banner', 'flyerImage' => 'stale flyer']
];
[, $ticketSaved, $ticketResponse, $ticketUsagesAfter] = runEventSave($ticketRow, $ticketRequest, true, 'owner', $ticketUsages);
$expectedTicketEvent = $ticketStored;
$expectedTicketEvent['promotionData']['ticketImage'] = '/api/media.php?event_ticket=' . $ticketId;
$expectedTicketEvent['imageRevisions']['ticket'] = 2;
expectSame($expectedTicketEvent, $ticketSaved, 'Ticket update must preserve banner, flyer and all other event data');
expectSame(2, $ticketResponse['version'], 'Ticket update must return its own new revision');
expectSame($ticketUsages, $ticketUsagesAfter, 'Ticket update must not alter banner or flyer usages');

$newerTicketRow = $ticketRow;
$newerTicketRow['event_json'] = json_encode($expectedTicketEvent);
[, $staleTicket, $staleTicketResponse] = runEventSave($newerTicketRow, $ticketRequest, false, 'owner', $ticketUsages);
expectSame(false, $staleTicketResponse['success'], 'A stale ticket revision must be rejected');
expectSame(null, $staleTicket, 'A stale ticket update must not write an event');
[, $otherTicket, $otherTicketResponse] = runEventSave($ticketRow, $ticketRequest, false, 'other', $ticketUsages);
expectSame(false, $otherTicketResponse['success'], 'Only the organizer may change the ticket image');
expectSame(null, $otherTicket, 'An unauthorized ticket update must not write an event');
foreach (['banner', 'flyer'] as $otherRole) {
    $wrongRoleRequest = [
        'id' => 'EVT-1',
        'imageUpdate' => ['role' => $otherRole, 'url' => '/api/media.php?event_ticket=' . $ticketId, 'version' => 0]
    ];
    [, $wrongRoleSaved, $wrongRoleResponse] = runEventSave($ticketRow, $wrongRoleRequest, false, 'owner', $ticketUsages);
    expectSame(false, $wrongRoleResponse['success'], 'A ticket media URL must not be used for a different image role');
    expectSame(null, $wrongRoleSaved, 'A cross-role update must not write an event');
}
$wrongTicketRequest = [
    'id' => 'EVT-1',
    'imageUpdate' => ['role' => 'ticket', 'url' => '/api/media.php?event_flyer=' . $flyerId, 'version' => 1]
];
[, $wrongTicketSaved, $wrongTicketResponse] = runEventSave($ticketRow, $wrongTicketRequest, false, 'owner', $ticketUsages);
expectSame(false, $wrongTicketResponse['success'], 'A ticket cannot use a flyer media URL');
expectSame(null, $wrongTicketSaved, 'A cross-role ticket update must not write an event');
$ticketStaleSave = [
    'id' => 'EVT-1', 'ownerId' => 'owner', 'type' => 'Clubshow', 'title' => 'Updated',
    'preserveImageFields' => true,
    'promotionData' => ['ticketImage' => 'stale ticket', 'lineup' => 'Updated lineup'],
    'imageRevisions' => ['ticket' => 0]
];
[, $afterTicketStaleSave, $afterTicketStaleResponse] = runEventSave($newerTicketRow, $ticketStaleSave);
expectSame($expectedTicketEvent['promotionData']['ticketImage'], $afterTicketStaleSave['promotionData']['ticketImage'], 'Ordinary saves must preserve the latest ticket image');
expectSame($expectedTicketEvent['imageRevisions'], $afterTicketStaleSave['imageRevisions'], 'Ordinary saves must preserve all image revisions');
expectSame($expectedTicketEvent['promotionData']['ticketImage'], $afterTicketStaleResponse['imageState']['promotionData']['ticketImage'], 'The response must include the current ticket image');

$legacyRow = $ordinaryRow;
$legacyRow['event_json'] = null;
[, $legacySaved] = runEventSave($legacyRow, [
    'id' => 'EVT-1',
    'imageUpdate' => ['role' => 'flyer', 'url' => 'https://example.test/flyer.png', 'version' => 0]
]);
expectSame('https://example.test/flyer.png', $legacySaved['promotionData']['flyerImage'], 'An older event without JSON must support a flyer');
expectSame(false, array_key_exists('promoImage', $legacySaved['promotionData']), 'An older event must not acquire an automatic banner or flyer copy');

$malformedRow = $ordinaryRow;
$malformedRow['event_json'] = '{invalid';
[, $malformedSaved, $malformedResponse] = runEventSave($malformedRow, $flyerRequest, false);
expectSame(false, $malformedResponse['success'], 'Malformed stored event data must fail closed');
expectSame(null, $malformedSaved, 'Malformed stored event data must never be replaced');

$staleSave = [
    'id' => 'EVT-1', 'ownerId' => 'owner', 'type' => 'Clubshow', 'title' => 'Updated title',
    'preserveImageFields' => true,
    'promotionData' => ['promoImage' => 'stale banner', 'flyerImage' => 'stale flyer', 'lineup' => 'Updated lineup'],
    'imageRevisions' => ['banner' => 0, 'flyer' => 0]
];
[, $ordinaryAfterStaleSave] = runEventSave($newerRow, $staleSave);
expectSame($expectedFlyerEvent['promotionData']['promoImage'], $ordinaryAfterStaleSave['promotionData']['promoImage'], 'Ordinary stale save must preserve the newer banner');
expectSame($expectedFlyerEvent['promotionData']['flyerImage'], $ordinaryAfterStaleSave['promotionData']['flyerImage'], 'Ordinary stale save must preserve the newer flyer');
expectSame($expectedFlyerEvent['imageRevisions'], $ordinaryAfterStaleSave['imageRevisions'], 'Ordinary stale save must preserve image revisions');
expectSame('Updated lineup', $ordinaryAfterStaleSave['promotionData']['lineup'], 'Other promotion changes must still be saved');
$legacyStaleSave = $staleSave;
unset($legacyStaleSave['preserveImageFields']);
[, $legacyStaleSaved, $legacyStaleResponse] = runEventSave($newerRow, $legacyStaleSave, false);
expectSame(false, $legacyStaleResponse['success'], 'Older clients must not report a changed image as saved');
expectSame(null, $legacyStaleSaved, 'An older client must not overwrite newer event images');

$votingStaleStored = $expectedFlyerEvent;
$votingStaleStored['type'] = 'voting';
$votingStaleStored['status'] = 'draft';
$votingStaleRow = $row;
$votingStaleRow['event_json'] = json_encode($votingStaleStored);
[, $votingAfterStaleSave] = runEventSave($votingStaleRow, $promotionRequest);
expectSame($expectedFlyerEvent['promotionData']['promoImage'], $votingAfterStaleSave['promotionData']['promoImage'], 'Voting promotion save must preserve the newer banner');
expectSame($expectedFlyerEvent['promotionData']['flyerImage'], $votingAfterStaleSave['promotionData']['flyerImage'], 'Voting promotion save must preserve the newer flyer');
expectSame($expectedFlyerEvent['imageRevisions'], $votingAfterStaleSave['imageRevisions'], 'Voting promotion save must preserve image revisions');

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
