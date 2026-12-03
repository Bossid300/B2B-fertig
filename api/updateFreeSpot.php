<?php

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

require_once 'db.php';
require_once 'freeSpotFields.php';

$data = json_decode(
    file_get_contents('php://input'),
    true
);

if (!$data) {
    echo json_encode([
        'success' => false,
        'error' => 'Keine Daten erhalten'
    ]);
    exit;
}

$id          = (int)($data['id'] ?? 0);
$ownerId     = trim($data['owner_id'] ?? '');
$title       = trim($data['title'] ?? '');
$description = trim($data['description'] ?? '');
$spotDate    = trim($data['spot_date'] ?? '');
$timeFrom    = !empty($data['time_from']) ? $data['time_from'] : null;
$timeTo      = !empty($data['time_to']) ? $data['time_to'] : null;
$location    = trim($data['location'] ?? '');
$city        = trim($data['city'] ?? '');
$region      = trim($data['region'] ?? '');
$category    = trim($data['category'] ?? '');

if (!$id || !$ownerId || !$title || !$spotDate) {
    echo json_encode([
        'success' => false,
        'error' => 'id, owner_id, title und spot_date sind erforderlich'
    ]);
    exit;
}

try {
    $optionalFields = freeSpotOptionalFields($data);
    $optionalUpdates = '';
    foreach ($optionalFields as $field => $value) {
        $optionalUpdates .= ", $field = :$field";
    }

    $sql = "
        UPDATE free_spots
        SET
            title = :title,
            description = :description,
            spot_date = :spot_date,
            time_from = :time_from,
            time_to = :time_to,
            location = :location,
            city = :city,
            region = :region,
            category = :category
            $optionalUpdates,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = :id
          AND owner_id = :owner_id
          AND status = 'active'
    ";

    $stmt = $pdo->prepare($sql);

    $params = [
        ':id' => $id,
        ':owner_id' => $ownerId,
        ':title' => $title,
        ':description' => $description ?: null,
        ':spot_date' => $spotDate,
        ':time_from' => $timeFrom,
        ':time_to' => $timeTo,
        ':location' => $location ?: null,
        ':city' => $city ?: null,
        ':region' => $region ?: null,
        ':category' => $category ?: null
    ];
    foreach ($optionalFields as $field => $value) {
        $params[":$field"] = $value;
    }
    $stmt->execute($params);

    echo json_encode([
        'success' => true,
        'id' => $id
    ], JSON_UNESCAPED_UNICODE);

} catch (InvalidArgumentException $e) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
} catch (Throwable $e) {

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}