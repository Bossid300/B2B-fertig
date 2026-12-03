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

$data = json_decode(file_get_contents('php://input'), true);

if (!$data) {
    echo json_encode([
        'success' => false,
        'error' => 'Keine Daten erhalten'
    ]);
    exit;
}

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

if (!$ownerId || !$title || !$spotDate) {
    echo json_encode([
        'success' => false,
        'error' => 'owner_id, title und spot_date sind erforderlich'
    ]);
    exit;
}

try {
    $optionalFields = freeSpotOptionalFields($data);

    $sql = "
        INSERT INTO free_spots
        (
            owner_id,
            title,
            description,
            spot_date,
            time_from,
            time_to,
            location,
            city,
            street,
            plz,
            region,
            lat,
            lng,
            category,
            budget_type, budget_min, budget_max, duration_info, capacity,
            tech_status, tech_notes, booking_contact_user_id,
            status
        )
        VALUES
        (
            :owner_id,
            :title,
            :description,
            :spot_date,
            :time_from,
            :time_to,
            :location,
            :city,
            :street,
            :plz,
            :region,
            :lat,
            :lng,
            :category,
            :budget_type, :budget_min, :budget_max, :duration_info, :capacity,
            :tech_status, :tech_notes, :booking_contact_user_id,
            'active'
        )
    ";

    $stmt = $pdo->prepare($sql);

    $stmt->execute([
        ':owner_id'     => $ownerId,
        ':title'        => $title,
        ':description'  => $description ?: null,
        ':spot_date'    => $spotDate,
        ':time_from'    => $timeFrom,
        ':time_to'      => $timeTo,
        ':location'     => $location ?: null,
        ':city'         => $city ?: null,
        ':street'       => $optionalFields['street'] ?? null,
        ':plz'          => $optionalFields['plz'] ?? null,
        ':region'       => $region ?: null,
        ':lat'          => $optionalFields['lat'] ?? null,
        ':lng'          => $optionalFields['lng'] ?? null,
        ':category'     => $category ?: null,
        ':budget_type' => $optionalFields['budget_type'] ?? null,
        ':budget_min' => $optionalFields['budget_min'] ?? null,
        ':budget_max' => $optionalFields['budget_max'] ?? null,
        ':duration_info' => $optionalFields['duration_info'] ?? null,
        ':capacity' => $optionalFields['capacity'] ?? null,
        ':tech_status' => $optionalFields['tech_status'] ?? null,
        ':tech_notes' => $optionalFields['tech_notes'] ?? null,
        ':booking_contact_user_id' => $optionalFields['booking_contact_user_id'] ?? null
    ]);

    echo json_encode([
        'success' => true,
        'id' => (int)$pdo->lastInsertId()
    ]);

} catch (InvalidArgumentException $e) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
} catch (Throwable $e) {

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}