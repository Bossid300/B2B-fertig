<?php

ini_set('display_errors', '0');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
$authUserId = $_SESSION['auth_user_id'] ?? null;
$loginTime = $_SESSION['login_time'] ?? null;
if (!is_string($profileId) || $profileId === '' || !is_string($authUserId) || $authUserId === '' || !$loginTime) {
    http_response_code(403);
    echo json_encode(['authorized' => false]);
    exit;
}
session_write_close();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    echo json_encode(['allowed' => false]);
    exit;
}

$directory = '/home/.sites/47/site8678591/private';
$directoryExists = @is_dir($directory);

echo json_encode([
    'directory_exists' => $directoryExists,
    'directory_accessible' => $directoryExists && @is_readable($directory) && @is_executable($directory),
    'config_readable' => @is_file($directory . '/meta-config.php') && @is_readable($directory . '/meta-config.php')
]);
