<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

session_start();
$ownerId = $_SESSION['profile_id'] ?? null;
$authUserId = $_SESSION['auth_user_id'] ?? null;
if (empty($ownerId) || empty($authUserId) || empty($_SESSION['login_time'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Bitte erneut anmelden.']);
    exit;
}

if (($_SERVER['HTTP_X_EXPECTED_PROFILE_ID'] ?? '') !== (string) $ownerId) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Die Sitzung stimmt nicht mit dem aktuellen Profil überein. Bitte erneut anmelden.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && $method !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['success' => false, 'error' => 'Methode nicht unterstützt.']);
    exit;
}

$data = null;
if ($method === 'POST') {
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($contentType !== 'application/json') {
        http_response_code(415);
        echo json_encode(['success' => false, 'error' => 'JSON erforderlich.']);
        exit;
    }

    $data = json_decode(file_get_contents('php://input'), true);
    $date = is_array($data) ? ($data['date'] ?? null) : null;
    $action = is_array($data) ? ($data['action'] ?? null) : null;
    $type = is_array($data) ? ($data['type'] ?? null) : null;
    $parsedDate = is_string($date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false;
    if (!$parsedDate || $parsedDate->format('Y-m-d') !== $date ||
        !in_array($action, ['save', 'delete'], true) ||
        ($action === 'save' && !in_array($type, ['closed', 'private', 'unavailable', 'vacation'], true))) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Ungültiger Eintrag.']);
        exit;
    }
}

require_once __DIR__ . '/db.php';

try {
    if ($method === 'GET') {
        $stmt = $pdo->prepare("SELECT entry_date AS date, entry_type AS type FROM private_calendar_entries WHERE owner_profile_id = :owner AND owner_auth_user_id = :auth_user AND source = 'manual' ORDER BY entry_date");
        $stmt->execute([':owner' => $ownerId, ':auth_user' => $authUserId]);
        $entries = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Eigene Events plus Events, bei denen der Benutzer bestätigtes Crewmitglied (crewIds) ist
        $stmt = $pdo->prepare("SELECT id, title, event_date, owner_id, event_json FROM events WHERE (BINARY owner_id = BINARY :owner OR event_json LIKE :crew_like) AND event_date IS NOT NULL ORDER BY event_date, id");
        $stmt->execute([':owner' => $ownerId, ':crew_like' => '%' . addcslashes($ownerId, '\\%_') . '%']);
        $events = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $isOwner = (string)$row['owner_id'] === (string)$ownerId;
            if (!$isOwner) {
                $decoded = json_decode((string)$row['event_json'], true);
                $crewIds = is_array($decoded) && isset($decoded['crewIds']) && is_array($decoded['crewIds'])
                    ? array_map('strval', $decoded['crewIds'])
                    : [];
                if (!in_array((string)$ownerId, $crewIds, true)) {
                    continue;
                }
            }
            $events[] = ['id' => $row['id'], 'title' => $row['title'], 'event_date' => $row['event_date']];
        }

        $stmt = $pdo->prepare("SELECT id, title, spot_date FROM free_spots WHERE BINARY owner_id = BINARY :owner AND status = 'active' AND spot_date IS NOT NULL ORDER BY spot_date, id");
        $stmt->execute([':owner' => $ownerId]);
        $freeSpots = $stmt->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode(['success' => true, 'entries' => $entries, 'events' => $events, 'freeSpots' => $freeSpots]);
    } elseif ($action === 'save') {
        $stmt = $pdo->prepare("INSERT INTO private_calendar_entries (owner_profile_id, owner_auth_user_id, entry_date, entry_type, source) VALUES (:owner, :auth_user, :date, :type, 'manual') ON DUPLICATE KEY UPDATE entry_type = VALUES(entry_type)");
        $stmt->execute([':owner' => $ownerId, ':auth_user' => $authUserId, ':date' => $date, ':type' => $type]);
        echo json_encode(['success' => true, 'entry' => ['date' => $date, 'type' => $type]]);
    } else {
        $stmt = $pdo->prepare("DELETE FROM private_calendar_entries WHERE owner_profile_id = :owner AND owner_auth_user_id = :auth_user AND entry_date = :date AND source = 'manual'");
        $stmt->execute([':owner' => $ownerId, ':auth_user' => $authUserId, ':date' => $date]);
        echo json_encode(['success' => true]);
    }
} catch (Throwable $e) {
    error_log('Private calendar database error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Private Kalendereinträge konnten nicht verarbeitet werden.']);
}
