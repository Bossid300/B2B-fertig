<?php

require_once __DIR__ . '/../reservationAvailability.php';

class EventListTestStatement
{
    private $rows;
    public $parameters;

    public function __construct($rows)
    {
        $this->rows = $rows;
    }

    public function execute($parameters)
    {
        $this->parameters = $parameters;
    }

    public function fetchAll($mode)
    {
        return $this->rows;
    }
}

class EventListTestDatabase
{
    public $winnerStatement;
    private $events;

    public function __construct($events)
    {
        $this->events = $events;
    }

    public function query($sql)
    {
        if (strpos($sql, 'FROM voting_applications') !== false) {
            return new EventListTestStatement([
                ['voting_id' => 'live', 'application_count' => 3],
                ['voting_id' => 'finished', 'application_count' => 2],
            ]);
        }
        if (strpos($sql, 'FROM voting_votes') !== false) {
            return new EventListTestStatement([
                ['voting_id' => 'live', 'vote_count' => 12],
                ['voting_id' => 'finished', 'vote_count' => 9],
            ]);
        }
        if (strpos($sql, 'FROM gigsda_event_reservations') !== false) {
            foreach (['RESERVED', 'PAID', 'CHECKED_IN', 'CHECKED_OUT'] as $occupiedStatus) {
                if (strpos($sql, "'$occupiedStatus'") === false) {
                    throw new RuntimeException('An occupied status is missing from the event list query.');
                }
            }
            if (strpos($sql, "'CANCELLED'") !== false) {
                throw new RuntimeException('Cancelled reservations must not occupy capacity.');
            }
            return new EventListTestStatement([
                ['event_id' => 'concert', 'ticket_count' => 85],
            ]);
        }
        return new EventListTestStatement($this->events);
    }

    public function prepare($sql)
    {
        if (strpos($sql, 'COUNT(v.id) AS vote_count') === false) {
            throw new RuntimeException('Unexpected winner query.');
        }
        $this->winnerStatement = new EventListTestStatement([
            ['voting_id' => 'finished', 'applicant_profile_id' => 'artist', 'applicant_name' => 'Band', 'vote_count' => 7],
            ['voting_id' => 'transitioned', 'applicant_profile_id' => 'other', 'applicant_name' => 'Duo', 'vote_count' => 0],
        ]);
        return $this->winnerStatement;
    }
}

function advanceVotingPhaseIfDue($pdo, $eventId, $data)
{
    if ($eventId === 'transitioned') {
        $data['status'] = 'finished';
        $data['winnerCandidateId'] = 'other';
    }
    return $data;
}

function votingPromotionDeadline($data, $eventDate)
{
    return new DateTimeImmutable($eventDate . ' 23:59:59', new DateTimeZone('Europe/Vienna'));
}

function eventRow($id, $status, $winnerId = null)
{
    return [
        'id' => $id,
        'owner_id' => 'owner',
        'title' => $id,
        'venue' => 'Club',
        'event_date' => '2027-01-01',
        'event_type' => 'voting',
        'event_json' => json_encode(['status' => $status, 'winnerCandidateId' => $winnerId]),
        'created_at' => '2026-01-01',
        'updated_at' => '2026-01-01',
    ];
}

$source = file_get_contents(__DIR__ . '/../getEvents.php');
foreach ([
    "require_once 'db.php';" => '',
    'require_once("cors.php");' => '',
    "require_once __DIR__ . '/votingPhase.php';" => '',
    "require_once __DIR__ . '/reservationAvailability.php';" => '',
    'session_start();' => '$_SESSION = $testSession;',
] as $search => $replacement) {
    $source = str_replace($search, $replacement, $source, $count);
    if ($count !== 1) {
        throw new RuntimeException("Test setup could not replace: $search");
    }
}

$_GET = [];
$testSession = [];
$live = eventRow('live', 'voting_live');
$liveData = json_decode($live['event_json'], true);
$liveData['checklist'] = [['id' => 'location', 'label' => 'Location bestätigt', 'checked' => true]];
$live['event_json'] = json_encode($liveData);
$concert = eventRow('concert', '');
$concert['event_type'] = 'concert';
$personalTasks = [['id' => 'task-1', 'text' => 'Security anrufen', 'completed' => false]];
$concert['event_json'] = json_encode([
    'promotionData' => ['ticketCapacity' => '100', 'ticketStatus' => 'Verfügbar'],
    'personalTasks' => $personalTasks,
]);
$pdo = new EventListTestDatabase([
    $live,
    $concert,
    eventRow('finished', 'finished', 'artist'),
    eventRow('transitioned', 'voting_live'),
    eventRow('empty', 'finished'),
    eventRow('draft', 'draft', 'private'),
]);
ob_start();
try {
    eval(substr($source, 5));
    $response = json_decode(ob_get_contents(), true);
} finally {
    ob_end_clean();
}

if (($response['success'] ?? false) !== true) {
    throw new RuntimeException('Event list failed: ' . json_encode($response));
}
$events = array_column($response['events'], null, 'id');
if (
    count($events) !== 5
    || $events['concert']['reservationAvailability']['reservedTickets'] !== 85
    || $events['concert']['promotionData']['ticketStatus'] !== 'Fast ausverkauft'
    || $events['live']['applicantCount'] !== 3
    || $events['live']['totalVoteCount'] !== 12
    || $events['finished']['winnerName'] !== 'Band'
    || $events['finished']['winnerVoteCount'] !== 7
    || $events['transitioned']['winnerName'] !== 'Duo'
    || $events['transitioned']['winnerVoteCount'] !== 0
    || $events['empty']['winnerName'] !== null
    || $events['empty']['winnerVoteCount'] !== null
    || array_key_exists('checklist', $events['live'])
    || array_key_exists('personalTasks', $events['concert'])
    || $pdo->winnerStatement->parameters !== ['finished', 'artist', 'transitioned', 'other']
) {
    throw new RuntimeException('Unexpected public voting data: ' . json_encode($response));
}

$testSession = ['profile_id' => 'owner'];
ob_start();
try {
    eval(substr($source, 5));
    $ownerResponse = json_decode(ob_get_contents(), true);
} finally {
    ob_end_clean();
}
$ownerEvents = array_column($ownerResponse['events'], null, 'id');
if (
    ($ownerEvents['live']['checklist'][0]['checked'] ?? null) !== true
    || ($ownerEvents['concert']['personalTasks'] ?? null) !== $personalTasks
) {
    throw new RuntimeException('The organizer must receive private event tasks and checklist data.');
}

echo "getEvents tests passed\n";
