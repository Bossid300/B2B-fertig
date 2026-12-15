<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cors.php';

session_start();

$profileId = $_SESSION['profile_id'] ?? null;
if (!$profileId) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Nicht authentifiziert'
    ]);
    exit;
}

try {
    $stmt = $pdo->prepare("
        SELECT
            id,
            sender_profile_id,
            recipient_profile_id,
            message_text,
            created_at
        FROM personal_messages
        WHERE sender_profile_id = :sender_profile_id
           OR recipient_profile_id = :recipient_profile_id
        ORDER BY created_at ASC
    ");
    $stmt->execute([
        ':sender_profile_id' => $profileId,
        ':recipient_profile_id' => $profileId
    ]);

    echo json_encode([
        'success' => true,
        'messages' => $stmt->fetchAll(PDO::FETCH_ASSOC)
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    error_log('Personal messages could not be loaded: ' . $e->getMessage());
    echo json_encode([
        'success' => false,
        'error' => 'Persönliche Nachrichten konnten nicht geladen werden.'
    ]);
}
