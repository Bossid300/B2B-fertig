<?php

class ChecklistTestDatabase
{
    public $row;
    public $written = null;
    private $transaction = false;

    public function __construct($row) { $this->row = $row; }
    public function beginTransaction() { $this->transaction = true; }
    public function commit() { $this->transaction = false; }
    public function rollBack() { $this->transaction = false; }
    public function inTransaction() { return $this->transaction; }
    public function prepare($sql) { return new ChecklistTestStatement($this, $sql); }
}

class ChecklistTestStatement
{
    private $database;
    private $sql;
    public function __construct($database, $sql) { $this->database = $database; $this->sql = $sql; }
    public function execute($params)
    {
        if (strpos($this->sql, 'UPDATE events') !== false) {
            $this->database->written = json_decode($params[':event_json'], true);
        }
    }
    public function fetch($mode) { return $this->database->row; }
}

function runChecklistSave($row, $request, $actor)
{
    $source = file_get_contents(__DIR__ . '/../saveEventChecklist.php');
    foreach ([
        "require_once __DIR__ . '/db.php';" => '',
        "require_once __DIR__ . '/cors.php';" => '',
        'session_start();' => '$_SESSION = $actor === null ? [] : ["profile_id" => $actor];',
        "file_get_contents('php://input')" => '$testJson',
    ] as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        if ($count !== 1) throw new RuntimeException("Test setup could not replace: $search");
    }
    $source = str_replace('exit;', 'return;', $source);
    $pdo = new ChecklistTestDatabase($row);
    $testJson = json_encode($request);
    ob_start();
    try {
        eval(substr($source, 5));
        $response = json_decode(ob_get_contents(), true);
    } finally {
        ob_end_clean();
    }
    return [$response, $pdo->written];
}

$checklist = [['id' => 'location', 'label' => 'Location bestätigt', 'checked' => true]];
$row = ['owner_id' => 'owner', 'event_json' => json_encode(['title' => 'Event', 'crewIds' => ['crew']])];
$request = ['id' => 'EVT-1', 'checklist' => $checklist];
[$response, $written] = runChecklistSave($row, $request, 'owner');
if (($response['success'] ?? false) !== true || $written !== [
    'title' => 'Event', 'crewIds' => ['crew'], 'checklist' => $checklist
]) throw new RuntimeException('Checklist save did not preserve event data.');

$request['checklist'][0]['checked'] = false;
[$response, $written] = runChecklistSave(
    ['owner_id' => 'owner', 'event_json' => json_encode($written)],
    $request,
    'owner'
);
if (($response['success'] ?? false) !== true || $written['checklist'][0]['checked'] !== false) {
    throw new RuntimeException('Checklist unchecking failed.');
}

foreach ([
    [$row, $request, null],
    [$row, $request, 'crew'],
    [false, $request, 'owner'],
    [$row, ['id' => 'EVT-1', 'checklist' => [['id' => 'x', 'label' => 'X', 'checked' => 'true']]], 'owner'],
    [$row, ['id' => 'EVT-1', 'checklist' => [$checklist[0], $checklist[0]]], 'owner'],
] as [$testRow, $testRequest, $actor]) {
    [$response, $written] = runChecklistSave($testRow, $testRequest, $actor);
    if (($response['success'] ?? true) !== false || $written !== null) {
        throw new RuntimeException('Invalid or unauthorized checklist save was accepted.');
    }
}

echo "saveEventChecklist tests passed\n";
