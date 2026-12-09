<?php

function advanceVotingPhaseIfDue($pdo, $votingId) {}

class ApplicationInvitationDatabase
{
    public $invitationJson;
    public $updatedInvitation = null;
    public $committed = false;
    private $transaction = false;

    public function __construct($invitationJson)
    {
        $this->invitationJson = $invitationJson;
    }

    public function beginTransaction() { $this->transaction = true; }
    public function commit() { $this->transaction = false; $this->committed = true; }
    public function rollBack() { $this->transaction = false; }
    public function inTransaction() { return $this->transaction; }
    public function lastInsertId() { return '123'; }
    public function prepare($sql) { return new ApplicationInvitationStatement($this, $sql); }
}

class ApplicationInvitationStatement
{
    private $db;
    private $sql;
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params)
    {
        if (strpos($this->sql, 'UPDATE requests SET') !== false) $this->db->updatedInvitation = $params;
    }
    public function fetch($mode)
    {
        if (strpos($this->sql, 'FROM profiles') !== false) {
            return ['name' => 'Band', 'role' => 'Künstler', 'status' => 'active'];
        }
        if (strpos($this->sql, 'FROM events') !== false) {
            return [
                'owner_id' => 'owner', 'event_type' => 'voting',
                'event_json' => json_encode(['status' => 'application_open', 'applicationEndsAt' => '2099-01-01T20:00:00Z'])
            ];
        }
        if (strpos($this->sql, 'WHERE voting_id = :voting_id') !== false) return false;
        return ['id' => '123', 'applicant_profile_id' => 'artist', 'status' => 'submitted'];
    }
    public function fetchAll($mode) { return [['id' => 'invite-1', 'request_json' => $this->db->invitationJson]]; }
    public function fetchColumn() { return 1; }
}

function runApplication($db)
{
    $source = file_get_contents(__DIR__ . '/../submitVotingApplication.php');
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        "require_once __DIR__ . '/votingPhase.php';" => '',
        'session_start();' => "\$_SESSION = ['profile_id' => 'artist'];",
        "file_get_contents('php://input')" => '$testJson',
        'exit;' => 'return;'
    ];
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if (!$count) throw new RuntimeException('Test setup failed: ' . $search);
    }
    $pdo = $db;
    $testJson = json_encode(['voting_id' => 'voting-1', 'applicant_name' => 'Band', 'genre' => 'Rock', 'pitch' => 'Unsere Musik für dieses Voting']);
    $_SERVER['CONTENT_TYPE'] = 'application/json';
    ob_start();
    try {
        eval(substr($source, 5));
        return json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
}

$db = new ApplicationInvitationDatabase(json_encode(['requestId' => 'invite-1', 'status' => 'pending']));
$result = runApplication($db);
$updated = json_decode($db->updatedInvitation[':request_json'] ?? '', true);
if (($result['success'] ?? false) !== true || !$db->committed || ($updated['status'] ?? '') !== 'accepted') {
    throw new RuntimeException('A submitted application must complete the pending invitation.');
}

$db = new ApplicationInvitationDatabase('invalid json');
$result = runApplication($db);
if (($result['success'] ?? true) !== false || $db->committed) {
    throw new RuntimeException('Invalid invitation data must roll back the application.');
}

echo "Voting invitation application tests passed\n";
