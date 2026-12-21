<?php

header('Content-Type: application/json');

require_once("cors.php");
require_once __DIR__ . '/geocodeRateLimit.php';

$address =
  $_GET['address'] ?? '';

if (!is_string($address) || trim($address) === '' || strlen($address) > 512 ||
    preg_match('//u', $address) !== 1 || preg_match('/[\x00-\x1f\x7f]/', $address)) {
  http_response_code(400);
  echo json_encode([
    'error' => 'Ungültige Adresse.'
  ]);
  exit;
}

try {
  $configPath = __DIR__ . '/meta-config.php';
  if (!@is_file($configPath) || !@is_readable($configPath)) {
    throw new RuntimeException('Geocoding-Konfiguration nicht verfügbar.');
  }
  ob_start();
  try {
    $config = @require $configPath;
    $configOutput = ob_get_contents();
  } finally {
    ob_end_clean();
  }
  if ($configOutput !== '' || !is_array($config) ||
      !isset($config['geocoding_api_key']) || !is_string($config['geocoding_api_key']) ||
      trim($config['geocoding_api_key']) === '') {
    throw new RuntimeException('Geocoding-Konfiguration ungültig.');
  }
  $apiKey = trim($config['geocoding_api_key']);
} catch (Throwable $error) {
  error_log('Geocoding-Konfiguration ist nicht verfügbar.');
  http_response_code(503);
  echo json_encode(['error' => 'Geocoding ist vorübergehend nicht verfügbar.']);
  exit;
}

try {
  $limit = geocodeRateLimit(
    '/home/.sites/47/site8678591/tmp/gigsda-geocode/',
    $_SERVER['REMOTE_ADDR'] ?? ''
  );
} catch (Throwable $error) {
  error_log('Geocoding-Limit ist nicht verfügbar.');
  http_response_code(503);
  echo json_encode(['error' => 'Geocoding ist vorübergehend nicht verfügbar.']);
  exit;
}

if (!$limit['allowed']) {
  http_response_code(429);
  header('Retry-After: ' . $limit['retry_after']);
  echo json_encode(['error' => 'Zu viele Geocoding-Anfragen. Bitte versuche es später erneut.']);
  exit;
}

$url =
  'https://maps.googleapis.com/maps/api/geocode/json?address=' .
  urlencode($address) .
  '&key=' .
  $apiKey;

$response =
  @file_get_contents($url);

if ($response === false) {
  error_log('Geocoding-Anfrage ist fehlgeschlagen.');
  http_response_code(502);
  echo json_encode(['error' => 'Geocoding ist vorübergehend nicht verfügbar.']);
  exit;
}
echo $response;