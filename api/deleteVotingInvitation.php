<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
if (!$profileId) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte melde dich an.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
$input = json_decode(file_get_contents('php://input'), true);
$requestId = is_array($input) ? ($input['request_id'] ?? null) : null;
if ($contentType !== 'application/json' || !is_string($requestId) || trim($requestId) === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Einladungs-ID fehlt.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $stmt = $pdo->prepare("
        DELETE FROM requests
        WHERE id = :id
          AND request_type = 'voting_invitation'
          AND status = 'declined'
          AND requester_profile_id = :actor_id
          AND EXISTS (
              SELECT 1 FROM events
              WHERE events.id = requests.event_id
                AND events.event_type = 'voting'
                AND events.owner_id = :owner_id
          )
    ");
    $stmt->execute([':id' => $requestId, ':actor_id' => $profileId, ':owner_id' => $profileId]);
    if ($stmt->rowCount() !== 1) {
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Nur der Veranstalter kann abgelehnte Einladungen entfernen.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['success' => true]);
} catch (Throwable $error) {
    error_log('Voting invitation deletion failed: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Einladung konnte nicht entfernt werden.'], JSON_UNESCAPED_UNICODE);
}
