<?php

function advanceVotingPhaseIfDue($pdo, $votingId, $eventData = null) { return $eventData; }

class DraftAccessDatabase
{
    public $event;
    public $invitations;
    public $applications;
    public $applicationCount = 3;

    public function __construct($status = 'draft')
    {
        $this->event = [
            'id' => 'voting-1',
            'owner_id' => 'owner',
            'title' => 'Konzert',
            'venue' => 'Halle',
            'event_date' => '2099-12-01',
            'event_type' => 'voting',
            'event_json' => json_encode([
                'status' => $status,
                'applicationEndsAt' => '2099-11-01T20:00:00Z',
                'promotionData' => ['title' => 'Private Promo']
            ])
        ];
        $this->invitations = [
            'pending-artist' => 'pending',
            'accepted-artist' => 'accepted',
            'declined-artist' => 'declined'
        ];
        $this->applications = [
            'accepted-artist' => [
                'id' => 'application-1',
                'voting_id' => 'voting-1',
                'applicant_profile_id' => 'accepted-artist',
                'applicant_name' => 'Band',
                'genre' => '',
                'pitch' => '',
                'status' => 'submitted'
            ]
        ];
    }

    public function prepare($sql) { return new DraftAccessStatement($this, $sql); }
}

class DraftAccessStatement
{
    private $db;
    private $sql;
    private $params = [];
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params) { $this->params = $params; }
    public function fetch($mode)
    {
        if (strpos($this->sql, 'FROM events') !== false) return $this->db->event;
        if (strpos($this->sql, 'FROM voting_applications') !== false) {
            return $this->db->applications[$this->params[':profile_id']] ?? false;
        }
        return false;
    }
    public function fetchColumn()
    {
        if (strpos($this->sql, 'FROM requests') !== false) {
            return $this->db->invitations[$this->params[':profile_id']] ?? false;
        }
        if (strpos($this->sql, 'COUNT(*)') !== false) return $this->db->applicationCount;
        return false;
    }
    public function fetchAll($mode) { return []; }
}

function getVotingDetails($db, $profileId)
{
    $source = file_get_contents(__DIR__ . '/../getVotingApplications.php');
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        "require_once __DIR__ . '/votingPhase.php';" => '',
        'session_start();' => "\$_SESSION = ['profile_id' => \$testProfileId];",
        'exit;' => 'return;'
    ];
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if (!$count) throw new RuntimeException('Test setup failed: ' . $search);
    }

    $pdo = $db;
    $testProfileId = $profileId;
    $_GET = ['voting_id' => 'voting-1'];
    ob_start();
    try {
        eval(substr($source, 5));
        return json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
}

function expectDraftAccess($condition, $message)
{
    if (!$condition) throw new RuntimeException($message);
}

$db = new DraftAccessDatabase();
$pending = getVotingDetails($db, 'pending-artist');
expectDraftAccess($pending['success'] && $pending['isPrivateInvitation'], 'Pending invite recipient can view the draft privately');
expectDraftAccess($pending['invitationStatus'] === 'pending', 'Pending invitation status is provided');
expectDraftAccess($pending['voting']['promotionData']['title'] === 'Private Promo', 'Promotion data is available to the invite recipient');
expectDraftAccess($pending['applications'] === null && $pending['applicantCount'] === 0, 'Private draft access reveals no candidate list or counts');

$accepted = getVotingDetails($db, 'accepted-artist');
expectDraftAccess($accepted['success'] && $accepted['invitationStatus'] === 'accepted', 'Accepted invite recipient can view the draft');
expectDraftAccess($accepted['ownApplication']['applicant_profile_id'] === 'accepted-artist', 'Accepted artist sees only their own candidate record');
expectDraftAccess($accepted['applications'] === null, 'Accepted artist cannot see other candidates');

foreach (['visitor', 'declined-artist'] as $profileId) {
    $denied = getVotingDetails($db, $profileId);
    expectDraftAccess(($denied['success'] ?? false) === false, $profileId . ' cannot view a private draft');
    expectDraftAccess($denied['error'] === 'Dieses Voting ist nicht öffentlich verfügbar.', 'Unauthorized drafts use the same not-found response');
}

$publishedDb = new DraftAccessDatabase('application_open');
$published = getVotingDetails($publishedDb, 'visitor');
expectDraftAccess($published['success'] && !$published['isPrivateInvitation'], 'Published voting remains publicly accessible');
expectDraftAccess($published['applicantCount'] === 3, 'Published voting retains public application counts');

echo "Voting draft invitation access tests passed\n";
