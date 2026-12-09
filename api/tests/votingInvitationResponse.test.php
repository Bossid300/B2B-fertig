<?php

function advanceVotingPhaseIfDue($pdo, $votingId) {}

class InvitationWorkflowDatabase
{
    public $event;
    public $request;
    public $profile;
    public $application = null;
    public $committed = false;
    private $snapshot = null;

    public function __construct()
    {
        $this->event = [
            'owner_id' => 'owner',
            'event_type' => 'voting',
            'event_json' => json_encode(['status' => 'application_open', 'applicationEndsAt' => '2099-01-01T20:00:00Z'])
        ];
        $this->request = [
            'id' => 'invite-1', 'event_id' => 'voting-1', 'request_type' => 'voting_invitation',
            'requester_profile_id' => 'owner', 'requested_profile_id' => 'artist', 'status' => 'pending',
            'request_json' => json_encode(['requestId' => 'invite-1', 'status' => 'pending'])
        ];
        $this->profile = ['name' => 'Band', 'role' => 'Künstler', 'status' => 'active', 'profile_json' => '{}'];
    }
    public function beginTransaction() { $this->snapshot = [$this->request, $this->application]; }
    public function commit() { $this->snapshot = null; $this->committed = true; }
    public function rollBack() { [$this->request, $this->application] = $this->snapshot; $this->snapshot = null; }
    public function inTransaction() { return $this->snapshot !== null; }
    public function prepare($sql) { return new InvitationWorkflowStatement($this, $sql); }
}

class InvitationWorkflowStatement
{
    private $db;
    private $sql;
    private $params;
    private $affected = 0;
    public function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    public function execute($params)
    {
        $this->params = $params;
        if (str_contains($this->sql, 'INSERT INTO voting_applications')) {
            $this->db->application = [
                'id' => '1', 'voting_id' => 'voting-1', 'applicant_profile_id' => 'artist',
                'applicant_name' => $params[':name'], 'genre' => $params[':genre'], 'pitch' => '', 'status' => 'submitted'
            ];
            $this->affected = 1;
        } elseif (str_contains($this->sql, 'UPDATE voting_applications')) {
            $this->db->application['status'] = str_contains($this->sql, "status = 'withdrawn'") &&
                str_contains($this->sql, "SET status = 'submitted'") ? 'submitted' : 'withdrawn';
            $this->affected = 1;
        } elseif (str_contains($this->sql, 'UPDATE requests SET')) {
            $this->db->request['request_json'] = $params[':request_json'];
            $this->db->request['status'] = $params[':status'] ?? 'declined';
            $this->affected = 1;
        } elseif (str_contains($this->sql, 'DELETE FROM requests')) {
            $request = $this->db->request;
            if ($request && $request['id'] === $params[':id'] && $request['status'] === 'declined'
                && $request['request_type'] === 'voting_invitation'
                && $request['requester_profile_id'] === $params[':actor_id']
                && $this->db->event['owner_id'] === $params[':owner_id']) {
                $this->db->request = null;
                $this->affected = 1;
            }
        }
    }
    public function fetch($mode)
    {
        if (str_contains($this->sql, 'FROM events')) return $this->db->event;
        if (str_contains($this->sql, 'FROM profiles')) return $this->db->profile;
        if (str_contains($this->sql, 'FROM voting_applications')) return $this->db->application ?: false;
        if (str_contains($this->sql, 'FROM requests')) return $this->db->request ?: false;
        throw new RuntimeException('Unexpected query: ' . $this->sql);
    }
    public function fetchAll($mode)
    {
        if (str_contains($this->sql, 'FROM requests') && $this->db->request['status'] === 'accepted') return [$this->db->request];
        return [];
    }
    public function fetchColumn()
    {
        if (str_contains($this->sql, 'SELECT event_id')) return $this->db->request['event_id'] ?? false;
        if (str_contains($this->sql, 'COUNT(*)')) return $this->db->application['status'] === 'submitted' ? 1 : 0;
        throw new RuntimeException('Unexpected query: ' . $this->sql);
    }
    public function rowCount() { return $this->affected; }
}

function runWorkflowEndpoint($endpoint, $db, $actor, $input)
{
    $source = file_get_contents(__DIR__ . '/../' . $endpoint . '.php');
    $replacements = [
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        'session_start();' => "\$_SESSION = ['profile_id' => \$actor];",
        "file_get_contents('php://input')" => '$testJson',
        'exit;' => 'return;'
    ];
    if ($endpoint === 'withdrawVotingApplication') $replacements["require_once __DIR__ . '/votingPhase.php';"] = '';
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if (!$count) throw new RuntimeException('Test setup failed: ' . $search);
    }
    $pdo = $db;
    $testJson = json_encode($input);
    $_SERVER['CONTENT_TYPE'] = 'application/json';
    ob_start();
    try {
        eval(substr($source, 5));
        return json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
}

function assertWorkflow($condition, $message)
{
    if (!$condition) throw new RuntimeException($message);
}

$response = ['request_id' => 'invite-1', 'status' => 'accepted'];
$db = new InvitationWorkflowDatabase();
$result = runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response);
assertWorkflow($result['success'] && $db->committed, 'Acceptance commits');
assertWorkflow($db->application['status'] === 'submitted' && $db->application['pitch'] === '', 'Acceptance creates a candidate without requiring a pitch');
assertWorkflow($db->request['status'] === 'accepted', 'Acceptance updates the invitation');
assertWorkflow(!runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'], 'An invitation cannot be answered twice');

$db = new InvitationWorkflowDatabase();
$db->event['event_json'] = json_encode(['status' => 'draft', 'applicationEndsAt' => '2099-01-01T20:00:00Z']);
$result = runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response);
assertWorkflow($result['success'] && $db->application['status'] === 'submitted', 'Draft invitation acceptance prepares the candidate');
assertWorkflow(runWorkflowEndpoint('withdrawVotingApplication', $db, 'artist', ['application_id' => '1'])['success'], 'Draft candidate can withdraw participation');
assertWorkflow($db->application['status'] === 'withdrawn' && $db->request['status'] === 'declined', 'Draft withdrawal leaves the invitation visible');

$result = runWorkflowEndpoint('withdrawVotingApplication', $db, 'artist', ['application_id' => '1']);
assertWorkflow(!$result['success'] && $db->application['status'] === 'withdrawn', 'A withdrawn candidate cannot withdraw again');
assertWorkflow($db->request['status'] === 'declined', 'Withdrawal retains invitation for owner');
assertWorkflow(json_decode($db->request['request_json'], true)['responseReason'] === 'withdrawn', 'Withdrawal is identifiable');

$db = new InvitationWorkflowDatabase();
$response['status'] = 'declined';
$result = runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response);
assertWorkflow($result['success'] && $db->request['status'] === 'declined' && $db->application === null, 'Decline remains saved without creating a candidate');
assertWorkflow(!runWorkflowEndpoint('deleteVotingInvitation', $db, 'artist', ['request_id' => 'invite-1'])['success'], 'Artist cannot remove a declined invitation');
assertWorkflow(!runWorkflowEndpoint('deleteVotingInvitation', $db, 'other', ['request_id' => 'invite-1'])['success'], 'Other profiles cannot remove a declined invitation');
assertWorkflow(runWorkflowEndpoint('deleteVotingInvitation', $db, 'owner', ['request_id' => 'invite-1'])['success'] && $db->request === null, 'Owner can remove a declined invitation');

$db = new InvitationWorkflowDatabase();
assertWorkflow(!runWorkflowEndpoint('deleteVotingInvitation', $db, 'owner', ['request_id' => 'invite-1'])['success'], 'Owner cannot remove an open invitation');
assertWorkflow(!runWorkflowEndpoint('deleteCrewRequest', $db, 'artist', ['requestId' => 'invite-1'])['success'], 'Crew endpoint cannot delete a voting invitation');
assertWorkflow(!runWorkflowEndpoint('updateCrewRequest', $db, 'artist', ['requestId' => 'invite-1', 'updates' => ['status' => 'accepted']])['success'], 'Crew endpoint cannot answer a voting invitation');
assertWorkflow($db->request['status'] === 'pending' && $db->application === null, 'Crew endpoints do not alter voting invitations');
$response['status'] = 'accepted';
assertWorkflow(!runWorkflowEndpoint('respondVotingInvitation', $db, 'other', $response)['success'], 'Only the recipient can answer');
$db->event['event_json'] = json_encode(['status' => 'application_open', 'applicationEndsAt' => '2000-01-01T00:00:00Z']);
assertWorkflow(!runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'] && $db->application === null, 'Expired invitations cannot be accepted');
$response['status'] = 'declined';
assertWorkflow(runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'], 'Expired invitations can still be declined');

$db = new InvitationWorkflowDatabase();
$db->application = ['id' => '1', 'voting_id' => 'voting-1', 'applicant_profile_id' => 'artist', 'status' => 'withdrawn'];
$response['status'] = 'accepted';
assertWorkflow(runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'], 'A withdrawn candidate can accept a new invitation');
assertWorkflow($db->application['status'] === 'submitted', 'Acceptance reactivates the existing candidate');

$db = new InvitationWorkflowDatabase();
$db->application = ['id' => '1', 'voting_id' => 'voting-1', 'applicant_profile_id' => 'artist', 'status' => 'submitted'];
assertWorkflow(runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'], 'Existing submitted candidate can accept');
assertWorkflow($db->application['id'] === '1', 'Acceptance does not create a duplicate candidate');

$db = new InvitationWorkflowDatabase();
$db->request['request_json'] = 'invalid json';
assertWorkflow(!runWorkflowEndpoint('respondVotingInvitation', $db, 'artist', $response)['success'], 'Invalid invitation data causes an error');
assertWorkflow(!$db->committed && $db->application === null && $db->request['status'] === 'pending', 'Failure rolls back candidate and invitation');

echo "Voting invitation response tests passed\n";
