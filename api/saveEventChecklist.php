<?php

header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
if ($profileId === null) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$id = $input['id'] ?? null;
$checklist = $input['checklist'] ?? null;
if (!is_string($id) || $id === '' || !is_array($checklist) || array_values($checklist) !== $checklist) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Ungültige Checkliste.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$ids = [];
foreach ($checklist as $item) {
    if (
        !is_array($item)
        || !isset($item['id'], $item['label'], $item['checked'])
        || !is_string($item['id']) || $item['id'] === ''
        || !is_string($item['label']) || $item['label'] === ''
        || !is_bool($item['checked'])
        || isset($ids[$item['id']])
    ) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Ungültiger Checklisten-Eintrag.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $ids[$item['id']] = true;
}

try {
    $pdo->beginTransaction();
    $query = $pdo->prepare('SELECT owner_id, event_json FROM events WHERE id = :id FOR UPDATE');
    $query->execute([':id' => $id]);
    $event = $query->fetch(PDO::FETCH_ASSOC);
    if (!$event || (string)$event['owner_id'] !== (string)$profileId) {
        $pdo->rollBack();
        http_response_code($event ? 403 : 404);
        echo json_encode(['success' => false, 'error' => $event
            ? 'Nur der Veranstalter kann die Checkliste bearbeiten.'
            : 'Das Event wurde nicht gefunden.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $eventData = empty($event['event_json'])
        ? []
        : json_decode($event['event_json'], true);
    if (!is_array($eventData)) {
        throw new RuntimeException('Die Eventdaten konnten nicht gelesen werden.');
    }
    $eventData['checklist'] = $checklist;
    $update = $pdo->prepare('UPDATE events SET event_json = :event_json WHERE id = :id');
    $update->execute([
        ':event_json' => json_encode($eventData, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
        ':id' => $id
    ]);
    $pdo->commit();
    echo json_encode(['success' => true, 'checklist' => $checklist], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Checkliste konnte nicht gespeichert werden: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Die Checkliste konnte nicht gespeichert werden.'], JSON_UNESCAPED_UNICODE);
}
