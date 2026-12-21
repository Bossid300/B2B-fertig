<?php

header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

function bannerAiLoadMetaConfig()
{
    $path = __DIR__ . '/meta-config.php';
    if (!is_file($path) || !is_readable($path)) {
        throw new RuntimeException('Meta-Konfiguration ist nicht verfügbar.');
    }

    $config = require $path;
    if (!is_array($config) || !is_string($config['api_key'] ?? null) || trim($config['api_key']) === '') {
        throw new RuntimeException('Meta-Konfiguration ist unvollständig.');
    }

    return $config;
}

function bannerAiRespond($status, $message)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function bannerAiRequest($url, $payload = null, $limit = 2097152, $timeout = 180, $multipart = false)
{
    $curl = curl_init($url);
    $body = '';
    $tooLarge = false;
    curl_setopt_array($curl, [
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_WRITEFUNCTION => static function ($handle, $chunk) use (&$body, &$tooLarge, $limit) {
            if (strlen($body) + strlen($chunk) > $limit) {
                $tooLarge = true;
                return 0;
            }
            $body .= $chunk;
            return strlen($chunk);
        }
    ]);
    if ($payload !== null) {
        curl_setopt($curl, CURLOPT_POST, true);
        if ($multipart) {
            curl_setopt($curl, CURLOPT_POSTFIELDS, $payload);
        } else {
            curl_setopt($curl, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
            curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        }
    }
    $success = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $type = curl_getinfo($curl, CURLINFO_CONTENT_TYPE);
    $error = curl_error($curl);
    if (PHP_VERSION_ID < 80000) curl_close($curl);
    if ($success === false) {
        throw new RuntimeException($tooLarge ? 'KI-Antwort zu groß.' : 'KI-Verbindung fehlgeschlagen: ' . $error);
    }
    return [$status, $type, $body];
}

function bannerAiError($status, $body)
{
    error_log('Banner-KI: Gradio meldet HTTP ' . $status . '.');
    if ($status === 429 || preg_match('/quota|limit exceeded|exceeded.*limit|rate.limit/i', $body)) {
        bannerAiRespond(429, 'Das kostenlose Kontingent ist ausgeschöpft. Bitte versuche es später erneut.');
    }
    bannerAiRespond(502, 'Die Bildgenerierung konnte nicht abgeschlossen werden.');
}

function bannerAiGenerateMeta($prompt, $reference, $authUserId, $width, $height)
{
    try {
        $config = bannerAiLoadMetaConfig();
        $apiKey = $config['api_key'];
        if (!preg_match('/\A[\x21-\x7e]+\z/', $apiKey)) {
            throw new RuntimeException('Ungültige Meta-Konfiguration.');
        }
    } catch (Throwable $error) {
        error_log('Banner-KI: Meta-Konfiguration fehlt oder ist ungültig.');
        bannerAiRespond(503, 'Der Meta-API-Schlüssel ist nicht oder nicht korrekt eingerichtet.');
    }

    $payload = [
        'model' => 'muse-image-2.0',
        'prompt' => $prompt,
        'size' => $width . 'x' . $height,
        'n' => 1,
        'output_format' => 'png',
        'response_format' => 'b64_json',
        'safety_identifier' => hash('sha256', $authUserId)
    ];
    $endpoint = 'https://api.meta.ai/v1/images/generations';
    if ($reference !== null) {
        $image = file_get_contents($reference);
        if ($image === false) {
            bannerAiRespond(400, 'Das Referenzbild konnte nicht gelesen werden.');
        }
        $payload['images'] = [['image_url' => 'data:image/png;base64,' . base64_encode($image)]];
        $endpoint = 'https://api.meta.ai/v1/images/edits';
    }

    $body = '';
    $tooLarge = false;
    $curl = curl_init($endpoint);
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_THROW_ON_ERROR),
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $apiKey, 'Content-Type: application/json'],
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => 180,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_WRITEFUNCTION => static function ($handle, $chunk) use (&$body, &$tooLarge) {
            if (strlen($body) + strlen($chunk) > 15 * 1024 * 1024) {
                $tooLarge = true;
                return 0;
            }
            $body .= $chunk;
            return strlen($chunk);
        }
    ]);
    set_time_limit(210);
    $success = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    if (PHP_VERSION_ID < 80000) curl_close($curl);
    if ($success === false || $status !== 200 || $tooLarge) {
        error_log('Banner-KI: Meta-Anfrage fehlgeschlagen (HTTP ' . $status . ').');
        if ($status === 429) bannerAiRespond(429, 'Das Meta-Kontingent oder die Anfragerate ist ausgeschöpft.');
        bannerAiRespond(502, 'Die Meta-Bildgenerierung konnte nicht abgeschlossen werden.');
    }

    $result = json_decode($body, true);
    $encoded = $result['data'][0]['b64_json'] ?? null;
    if (!is_array($result) || !is_array($result['data'] ?? null) || count($result['data']) !== 1 || !is_string($encoded)) {
        bannerAiRespond(502, 'Der Meta-Dienst hat eine ungültige Bildantwort geliefert.');
    }
    $imageData = base64_decode($encoded, true);
    $dimensions = is_string($imageData) ? @getimagesizefromstring($imageData) : false;
    if (
        !is_string($imageData) || strlen($imageData) === 0 || strlen($imageData) > 10 * 1024 * 1024 ||
        !is_array($dimensions) || ($dimensions[2] ?? null) !== IMAGETYPE_PNG ||
        $dimensions[0] > 4096 || $dimensions[1] > 4096
    ) {
        bannerAiRespond(502, 'Der Meta-Dienst hat ein ungültiges Bild geliefert.');
    }

    header('Content-Type: image/png');
    header('Content-Length: ' . strlen($imageData));
    echo $imageData;
    exit;
}

session_start();
$profileId = $_SESSION['profile_id'] ?? null;
$authUserId = $_SESSION['auth_user_id'] ?? null;
$loginTime = $_SESSION['login_time'] ?? null;
if (!is_string($profileId) || $profileId === '' || !is_string($authUserId) || $authUserId === '' || !$loginTime) {
    bannerAiRespond(401, 'Nicht angemeldet.');
}
session_write_close();

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'GET') {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['available' => true]);
    exit;
}
if ($method !== 'POST') {
    header('Allow: GET, POST');
    bannerAiRespond(405, 'Methode nicht unterstützt.');
}

$origin = parse_url($_SERVER['HTTP_ORIGIN'] ?? '');
$host = parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''));
$scheme = $origin['scheme'] ?? '';
$originPort = $origin['port'] ?? ($scheme === 'https' ? 443 : 80);
$hostPort = $host['port'] ?? ($scheme === 'https' ? 443 : 80);
if (
    !is_array($origin) || !is_array($host) ||
    !in_array($scheme, ['http', 'https'], true) ||
    empty($origin['host']) || empty($host['host']) ||
    strcasecmp($origin['host'], $host['host']) !== 0 || $originPort !== $hostPort ||
    ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site'
) {
    bannerAiRespond(403, 'Ungültiger Anfrage-Ursprung.');
}
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
$reference = null;
if (stripos($contentType, 'application/json') === 0) {
    $raw = file_get_contents('php://input', false, null, 0, 65537);
    if ($raw === false || strlen($raw) > 65536) {
        bannerAiRespond(400, 'Die Anfrage ist zu groß.');
    }
    $input = json_decode($raw, true);
    $prompt = $input['prompt'] ?? null;
    $provider = $input['provider'] ?? 'huggingface';
    $format = $input['format'] ?? 'legacy';
} elseif (stripos($contentType, 'multipart/form-data') === 0) {
    $prompt = $_POST['prompt'] ?? null;
    $provider = $_POST['provider'] ?? 'huggingface';
    $format = $_POST['format'] ?? 'legacy';
    $upload = $_FILES['reference'] ?? null;
    if (
        !is_array($upload) || ($upload['error'] ?? null) !== UPLOAD_ERR_OK ||
        !is_string($upload['tmp_name'] ?? null) || !is_uploaded_file($upload['tmp_name']) ||
        !is_int($upload['size'] ?? null) || $upload['size'] < 1 || $upload['size'] > 5 * 1024 * 1024
    ) {
        bannerAiRespond(400, 'Das Referenzbild fehlt oder überschreitet das Upload-Limit des Servers.');
    }
    $dimensions = @getimagesize($upload['tmp_name']);
    if (
        !is_array($dimensions) || ($dimensions[2] ?? null) !== IMAGETYPE_PNG ||
        $dimensions[0] < 256 || $dimensions[1] < 256 ||
        $dimensions[0] > 1024 || $dimensions[1] > 1024
    ) {
        bannerAiRespond(400, 'Das Referenzbild ist kein gültiges PNG in der erlaubten Größe.');
    }
    $reference = $upload['tmp_name'];
} else {
    bannerAiRespond(415, 'Ungültiges Anfrageformat.');
}
if (!is_string($prompt) || trim($prompt) === '' || strlen($prompt) > 48000) {
    bannerAiRespond(400, 'Der Prompt fehlt oder ist zu lang.');
}
if (!is_string($provider) || !in_array($provider, ['huggingface', 'meta'], true)) {
    bannerAiRespond(400, 'Ungültiger KI-Anbieter.');
}
if (!is_string($format) || !in_array($format, ['banner', 'flyer', 'ticket', 'legacy'], true)) {
    bannerAiRespond(400, 'Ungültiges Bildformat.');
}
$size = $format === 'ticket'
    ? ($provider === 'meta' ? [1584, 672] : [1504, 640])
    : ($format === 'banner'
        ? [1536, 768]
        : ($format === 'flyer' || $provider === 'meta' ? [1024, 1536] : [1024, 1024]));
if (!function_exists('curl_init')) {
    bannerAiRespond(503, 'Der KI-Dienst ist auf diesem Server nicht verfügbar.');
}
if ($provider === 'meta') {
    bannerAiGenerateMeta($prompt, $reference, $authUserId, $size[0], $size[1]);
}

$base = 'https://ideogram-ai-ideogram-4-6.hf.space';
try {
    set_time_limit(210);
    $refs = [];
    if ($reference !== null) {
        [$status, , $body] = bannerAiRequest(
            $base . '/gradio_api/upload',
            ['files' => new CURLFile($reference, 'image/png', 'reference.png')],
            2097152,
            45,
            true
        );
        if ($status !== 200) bannerAiError($status, $body);
        $uploaded = json_decode($body, true);
        $path = is_array($uploaded) && count($uploaded) === 1 ? $uploaded[0] : null;
        if (!is_string($path) || !preg_match('~\A/tmp/gradio/[a-f0-9]{64}/reference\.png\z~', $path)) {
            throw new RuntimeException('Ungültige Referenzbild-Adresse vom KI-Dienst.');
        }
        $refs = [['image' => ['path' => $path, 'orig_name' => 'reference.png', 'meta' => ['_type' => 'gradio.FileData']], 'caption' => null]];
    }
    [$status, , $body] = bannerAiRequest($base . '/gradio_api/call/generate', [
        'data' => [$prompt, $refs, $size[0], $size[1], 1024, 12, 0, true, true, true, null]
    ]);
    if ($status !== 200) bannerAiError($status, $body);
    $submitted = json_decode($body, true);
    $eventId = $submitted['event_id'] ?? null;
    if (!is_string($eventId) || !preg_match('/\A[a-zA-Z0-9_-]{1,128}\z/', $eventId)) {
        throw new RuntimeException('Ungültige Gradio-Auftrags-ID.');
    }
    [$status, , $body] = bannerAiRequest($base . '/gradio_api/call/generate/' . rawurlencode($eventId));
    if ($status !== 200) bannerAiError($status, $body);
    $result = null;
    foreach (preg_split('/\r?\n\r?\n/', $body) as $event) {
        if (preg_match('/^event:\s*error\s*$/m', $event)) bannerAiError(502, $event);
        if (preg_match('/^event:\s*complete\s*$/m', $event) && preg_match('/^data:\s*(.+)$/m', $event, $match)) {
            $result = json_decode($match[1], true);
        }
    }
    $image = $result[0] ?? null;
    $path = is_array($image) ? ($image['path'] ?? null) : null;
    $url = is_array($image) ? ($image['url'] ?? null) : null;
    if (
        !is_string($path) ||
        !preg_match('~\A/tmp/gradio/[a-f0-9]{64}/[a-zA-Z0-9._-]+\.png\z~', $path) ||
        $url !== $base . '/gradio_api/file=' . $path
    ) {
        throw new RuntimeException('Ungültige Bildadresse vom KI-Dienst.');
    }
    [$status, $type, $imageData] = bannerAiRequest($url, null, 10 * 1024 * 1024, 45);
    $dimensions = @getimagesizefromstring($imageData);
    if (
        $status !== 200 || stripos((string) $type, 'image/png') !== 0 ||
        !is_array($dimensions) || ($dimensions[2] ?? null) !== IMAGETYPE_PNG ||
        $dimensions[0] > 4096 || $dimensions[1] > 4096
    ) {
        throw new RuntimeException('Ungültiges Bild vom KI-Dienst.');
    }
    header('Content-Type: image/png');
    header('Content-Length: ' . strlen($imageData));
    echo $imageData;
} catch (Throwable $error) {
    error_log('Banner-KI: ' . $error->getMessage());
    bannerAiRespond(503, 'Der KI-Dienst ist momentan nicht erreichbar oder hat eine ungültige Antwort geliefert.');
}
