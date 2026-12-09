<?php

class InvitationDatabase
{
    public $event;
    public $profiles;
    public $application = false;
    public $invitation = false;
    public $declined = false;
    public $written = null;
    private $transaction = false;

    public function __construct()
    {
        $this->event = [
            'id' => 'voting-1', 'owner_id' => 'owner', 'title' => 'Konzert',
            'event_date' => '2099-12-01', 'event_type' => 'voting',
            'event_json' => json_encode(['status' => 'application_open', 'applicationEndsAt' => '2099-11-01T20:00:00Z'])
        ];
        $this->profiles = [
            ['id' => 'owner', 'name' => 'Veranstalter', 'role' => 'Location', 'status' => 'active'],
            ['id' => 'artist', 'name' => 'Band', 'role' => 'Künstler', 'status' => 'active']
        ];
    }

    public function beginTransaction() { $this->transaction = true; }
    public function commit() { $this->transaction = false; }
    public function rollBack() { $this->transaction = false; }
    public function inTransaction() { return $this->transaction; }
    public function prepare($sql) { return new InvitationStatement($this, $sql); }
}

class InvitationStatement
{
    private $db;
    private $sql;
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params)
    {
        if (strpos($this->sql, 'INSERT INTO requests') !== false || strpos($this->sql, 'UPDATE requests SET') !== false) $this->db->written = $params;
    }
    public function fetch($mode) { return $this->db->event; }
    public function fetchAll($mode) { return $this->db->profiles; }
    public function fetchColumn()
    {
        if (strpos($this->sql, "status = 'declined'") !== false) return $this->db->declined;
        return strpos($this->sql, 'voting_applications') !== false
            ? $this->db->application
            : $this->db->invitation;
    }
    public function rowCount() { return 1; }
}

function runInvitation($db, $actor = 'owner', $artistId = 'artist')
{
    $source = file_get_contents(__DIR__ . '/../inviteVotingArtist.php');
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        'session_start();' => "\$_SESSION = ['profile_id' => \$actor];",
        "file_get_contents('php://input')" => '$testJson',
        'exit;' => 'return;'
    ];
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if (!$count) throw new RuntimeException('Test setup failed: ' . $search);
    }
    $pdo = $db;
    $testJson = json_encode(['voting_id' => 'voting-1', 'artist_profile_id' => $artistId]);
    $_SERVER['CONTENT_TYPE'] = 'application/json';
    ob_start();
    try {
        eval(substr($source, 5));
        return json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
}

function expectInvitation($expected, $actual, $message)
{
    if ($expected !== $actual) throw new RuntimeException($message . ': ' . json_encode($actual));
}

$db = new InvitationDatabase();
$result = runInvitation($db);
expectInvitation(true, $result['success'], 'Owner can invite an artist');
expectInvitation('voting_invitation', $result['request']['requestType'], 'Correct invitation type');
expectInvitation('pending', $result['request']['status'], 'Invitation remains pending');
expectInvitation('artist', $db->written[':requested'], 'Correct recipient');

$db = new InvitationDatabase();
$db->event['event_json'] = json_encode(['status' => 'draft', 'applicationEndsAt' => '2099-11-01T20:00:00Z']);
$result = runInvitation($db);
expectInvitation(true, $result['success'], 'Owner can invite an artist to a draft');
expectInvitation('pending', $result['request']['status'], 'Draft invitation remains pending');

$db = new InvitationDatabase();
expectInvitation(false, runInvitation($db, 'other')['success'], 'Non-owner rejected');
expectInvitation(null, $db->written, 'Non-owner cannot create requests');

$db = new InvitationDatabase();
$db->event['event_json'] = json_encode(['status' => 'voting_live', 'applicationEndsAt' => '2099-11-01T20:00:00Z']);
expectInvitation(false, runInvitation($db)['success'], 'Live voting rejected');
$db->event['event_json'] = json_encode(['status' => 'application_open', 'applicationEndsAt' => '2000-01-01T20:00:00Z']);
expectInvitation(false, runInvitation($db)['success'], 'Expired application phase rejected');

$db = new InvitationDatabase();
$db->profiles[1]['role'] = 'Location';
expectInvitation(false, runInvitation($db)['success'], 'Non-artist rejected');
$db->profiles[1]['role'] = 'Künstler';
$db->profiles[1]['status'] = 'deactivated';
expectInvitation(false, runInvitation($db)['success'], 'Deactivated artist rejected');

$db = new InvitationDatabase();
$db->invitation = 'existing';
expectInvitation(false, runInvitation($db)['success'], 'Duplicate invitation rejected');
$db->invitation = false;
$db->application = 'existing';
expectInvitation(false, runInvitation($db)['success'], 'Existing application rejected');

$db = new InvitationDatabase();
$db->declined = 'original-invitation';
$result = runInvitation($db);
expectInvitation(true, $result['success'], 'Declined invitation can be resent');
expectInvitation('original-invitation', $result['request']['requestId'], 'Resending reuses the original invitation');
expectInvitation('pending', json_decode($db->written[':request_json'], true)['status'], 'Resending resets status to pending');

echo "Voting invitation tests passed\n";
