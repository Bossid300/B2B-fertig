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

$input = json_decode(file_get_contents('php://input'), true);
$recipientProfileId = trim((string) ($input['recipientProfileId'] ?? ''));
$messageText = trim((string) ($input['messageText'] ?? ''));

if ($recipientProfileId === '' || $messageText === '' || strlen($messageText) > 5000) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Empfänger und Nachricht (maximal 5000 Zeichen) sind erforderlich.'
    ]);
    exit;
}

if ((string) $recipientProfileId === (string) $profileId) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Du kannst dir selbst keine Nachricht senden.'
    ]);
    exit;
}

try {
    $recipientStmt = $pdo->prepare("
        SELECT id
        FROM profiles
        WHERE id = :recipient_profile_id
        LIMIT 1
    ");
    $recipientStmt->execute([
        ':recipient_profile_id' => $recipientProfileId
    ]);
    if (!$recipientStmt->fetch(PDO::FETCH_ASSOC)) {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'error' => 'Profil nicht gefunden.'
        ]);
        exit;
    }

    $conversationStmt = $pdo->prepare("
        SELECT id
        FROM personal_messages
        WHERE (sender_profile_id = :sender_profile_id_a AND recipient_profile_id = :recipient_profile_id_a)
           OR (sender_profile_id = :recipient_profile_id_b AND recipient_profile_id = :sender_profile_id_b)
        LIMIT 1
    ");
    $conversationStmt->execute([
        ':sender_profile_id_a' => $profileId,
        ':recipient_profile_id_a' => $recipientProfileId,
        ':recipient_profile_id_b' => $recipientProfileId,
        ':sender_profile_id_b' => $profileId
    ]);
    $hasConversation = (bool) $conversationStmt->fetch(PDO::FETCH_ASSOC);

    if (!$hasConversation) {
        $favoriteStmt = $pdo->prepare("
            SELECT profile_id
            FROM favorites
            WHERE profile_id = :profile_id
              AND favorite_profile_id = :favorite_profile_id
            LIMIT 1
        ");
        $favoriteStmt->execute([
            ':profile_id' => $profileId,
            ':favorite_profile_id' => $recipientProfileId
        ]);
        if (!$favoriteStmt->fetch(PDO::FETCH_ASSOC)) {
            http_response_code(403);
            echo json_encode([
                'success' => false,
                'error' => 'Neue persönliche Chats sind nur mit deinen Favoriten möglich.'
            ]);
            exit;
        }
    }

    $messageId = bin2hex(random_bytes(16));
    $insertStmt = $pdo->prepare("
        INSERT INTO personal_messages (
            id,
            sender_profile_id,
            recipient_profile_id,
            message_text
        ) VALUES (
            :id,
            :sender_profile_id,
            :recipient_profile_id,
            :message_text
        )
    ");
    $insertStmt->execute([
        ':id' => $messageId,
        ':sender_profile_id' => $profileId,
        ':recipient_profile_id' => $recipientProfileId,
        ':message_text' => $messageText
    ]);

    echo json_encode([
        'success' => true,
        'messageId' => $messageId
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    error_log('Personal message could not be sent: ' . $e->getMessage());
    echo json_encode([
        'success' => false,
        'error' => 'Persönliche Nachricht konnte nicht gesendet werden.'
    ]);
}
