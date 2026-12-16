<?php

header('Content-Type: application/json; charset=UTF-8');
require_once 'cors.php';

function failInterestRequest($status, $message)
{
    http_response_code($status);
    echo json_encode(['success' => false, 'error' => $message]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    failInterestRequest(405, 'Method not allowed');
}

$body = file_get_contents('php://input', false, null, 0, 4097);
if (strlen($body) > 4096) {
    failInterestRequest(413, 'Request too large');
}
$data = json_decode($body, true);
if (!is_array($data)) {
    failInterestRequest(400, 'Invalid request');
}

$location = $data['location'] ?? null;
$type = $data['type'] ?? null;
$offers = $data['offers'] ?? null;
$contact = $data['contact'] ?? null;
$types = ['Bar/Club', 'Café/Restaurant', 'Galerie/Atelier', 'Kulturraum', 'Sonstiges'];
$allowedOffers = ['Kostenfrei für Kultur/Newcomer', 'Partnerschaftlich/Umsatzbeteiligung', 'Günstige Miete'];

if (!is_string($location) || !is_string($type) || !is_string($contact) || !is_array($offers)) {
    failInterestRequest(400, 'Invalid fields');
}
$location = trim($location);
$contact = trim($contact);
$phone = preg_match('/^[+()\d\s.\/-]+$/u', $contact) && strlen(preg_replace('/\D/', '', $contact)) >= 6;
if (
    $location === '' || strlen($location) > 800 || preg_match('/[\r\n]/', $location) ||
    !in_array($type, $types, true) ||
    count($offers) < 1 || count($offers) > count($allowedOffers) ||
    count(array_unique($offers, SORT_REGULAR)) !== count($offers) ||
    count(array_filter($offers, function ($offer) use ($allowedOffers) {
        return is_string($offer) && in_array($offer, $allowedOffers, true);
    })) !== count($offers) ||
    strlen($contact) > 800 || preg_match('/[\r\n]/', $contact) ||
    (!filter_var($contact, FILTER_VALIDATE_EMAIL) && !$phone)
) {
    failInterestRequest(400, 'Invalid fields');
}

$message = "Neue unverbindliche Location-Anfrage\n\n" .
    "Location und Stadt: " . $location . "\n" .
    "Art: " . $type . "\n" .
    "Angebot: " . implode(', ', $offers) . "\n" .
    "Kontakt: " . $contact . "\n";
$headers = [
    'From: support@gigsda.com',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
];

if (!mail('support@gigsda.com', 'Neue Location-Anfrage', $message, implode("\r\n", $headers))) {
    error_log('Location interest email could not be sent.');
    failInterestRequest(500, 'Could not send request');
}

echo json_encode(['success' => true]);
