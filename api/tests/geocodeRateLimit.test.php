<?php

require_once __DIR__ . '/../geocodeRateLimit.php';

if (($argv[1] ?? '') === 'worker') {
    try {
        $result = geocodeRateLimit($argv[2], $argv[3], (int)$argv[4]);
        echo $result['allowed'] ? 'allowed' : 'limited';
    } catch (Throwable $error) {
        fwrite(STDERR, 'worker failed');
        exit(1);
    }
    exit;
}

function expectGeocode($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function clearGeocodeCounter($directory)
{
    $path = $directory . DIRECTORY_SEPARATOR . 'gigsda-geocode-rate-limit.json';
    if (file_exists($path) && !unlink($path)) {
        throw new RuntimeException('Could not remove test counter.');
    }
}

$geocodeTestCalls = 0;
$geocodeTestFailure = false;
function geocodeTestUpstream($url)
{
    global $geocodeTestCalls, $geocodeTestFailure;
    expectGeocode(strpos($url, '&key=offline-test-key') !== false, 'The configured key must reach the upstream.');
    $geocodeTestCalls++;
    return $geocodeTestFailure ? false : '{"results":[{"geometry":{"location":{"lat":1,"lng":2}}}]}';
}

function runGeocodeWorkers($directory, $ips, $now)
{
    $workers = [];
    foreach ($ips as $ip) {
        $process = proc_open([PHP_BINARY, __FILE__, 'worker', $directory, $ip, (string)$now], [
            0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']
        ], $pipes);
        expectGeocode(is_resource($process), 'Could not start test worker.');
        fclose($pipes[0]);
        $workers[] = [$process, $pipes[1], $pipes[2]];
    }

    $allowed = 0;
    $denied = 0;
    foreach ($workers as [$process, $stdout, $stderr]) {
        $output = stream_get_contents($stdout);
        $error = stream_get_contents($stderr);
        fclose($stdout);
        fclose($stderr);
        $exit = proc_close($process);
        expectGeocode($exit === 0 && $error === '', 'Concurrent worker failed.');
        $allowed += $output === 'allowed' ? 1 : 0;
        $denied += $output === 'limited' ? 1 : 0;
    }
    return [$allowed, $denied];
}

function runGeocodeEndpoint($directory, $address, $ip)
{
    global $geocodeTestConfig;
    $source = file_get_contents(__DIR__ . '/../geocode.php');
    $replacements = [
        'require_once("cors.php");' => '',
        "require_once __DIR__ . '/geocodeRateLimit.php';" => '',
        "__DIR__ . '/meta-config.php'" => '$geocodeTestConfig',
        "'/home/.sites/47/site8678591/tmp/gigsda-geocode/'" => '$directory',
        '@file_get_contents($url)' => 'geocodeTestUpstream($url)',
    ];
    foreach ($replacements as $search => $replacement) {
        $source = str_replace($search, $replacement, $source, $count);
        expectGeocode($count === 1, 'Endpoint test replacement failed.');
    }
    $source = str_replace('exit;', 'return;', $source);
    $_GET = ['address' => $address];
    $_SERVER['REMOTE_ADDR'] = $ip;
    http_response_code(200);
    ob_start();
    try {
        eval(substr($source, 5));
        $response = json_decode(ob_get_contents(), true);
        $status = http_response_code();
    } finally {
        ob_end_clean();
    }
    return [$status, $response];
}

$directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'gigsda-geocode-test-' . bin2hex(random_bytes(12));
expectGeocode(mkdir($directory, 0700), 'Could not create test directory.');
$geocodeTestConfig = $directory . DIRECTORY_SEPARATOR . 'config.php';

try {
    $now = 2000000000;
    $newDirectory = $directory . DIRECTORY_SEPARATOR . 'new-subdirectory';
    try {
        expectGeocode(geocodeRateLimit($newDirectory, '192.0.2.1', $now)['allowed'] && is_dir($newDirectory),
            'A missing counter directory must be created.');
    } finally {
        clearGeocodeCounter($newDirectory);
        if (is_dir($newDirectory)) {
            rmdir($newDirectory);
        }
    }

    for ($i = 0; $i < 10; $i++) {
        expectGeocode(geocodeRateLimit($directory, '192.0.2.1', $now)['allowed'], 'The first ten requests must be allowed.');
    }
    $limited = geocodeRateLimit($directory, '192.0.2.1', $now);
    expectGeocode(!$limited['allowed'] && $limited['retry_after'] === 60, 'The eleventh request must be limited for 60 seconds.');
    $stored = file_get_contents($directory . DIRECTORY_SEPARATOR . 'gigsda-geocode-rate-limit.json');
    expectGeocode(strpos($stored, '192.0.2.1') === false, 'The counter must not store raw IP addresses.');
    expectGeocode(geocodeRateLimit($directory, '192.0.2.2', $now)['allowed'], 'A different IP must have its own minute limit.');
    expectGeocode(geocodeRateLimit($directory, '192.0.2.1', $now + 60)['allowed'], 'The minute limit must expire.');

    clearGeocodeCounter($directory);
    for ($i = 1; $i <= 100; $i++) {
        expectGeocode(geocodeRateLimit($directory, '192.0.2.' . $i, $now)['allowed'], 'The first 100 daily requests must be allowed.');
    }
    $limited = geocodeRateLimit($directory, '192.0.2.101', $now + 86399);
    expectGeocode(!$limited['allowed'] && $limited['retry_after'] === 1, 'The daily limit must be global and last 24 hours.');
    expectGeocode(geocodeRateLimit($directory, '192.0.2.101', $now + 86400)['allowed'], 'The daily limit must expire.');

    clearGeocodeCounter($directory);
    geocodeRateLimit($directory, '192.0.2.200', $now);
    [$allowed, $denied] = runGeocodeWorkers($directory, array_fill(0, 30, '192.0.2.1'), $now);
    expectGeocode($allowed === 10 && $denied === 20, 'Parallel requests must not bypass the IP limit.');

    clearGeocodeCounter($directory);
    for ($i = 1; $i <= 90; $i++) {
        geocodeRateLimit($directory, '192.0.2.' . $i, $now);
    }
    $ips = array_map(static function ($i) { return '198.51.100.' . $i; }, range(1, 20));
    [$allowed, $denied] = runGeocodeWorkers($directory, $ips, $now);
    expectGeocode($allowed === 10 && $denied === 10, 'Parallel requests must not bypass the global limit.');

    clearGeocodeCounter($directory);
    [$status] = runGeocodeEndpoint($directory, '   ', '192.0.2.1');
    expectGeocode($status === 400 && $geocodeTestCalls === 0, 'Invalid addresses must not reach the upstream.');
    foreach ([
        null,
        "<?php return [];",
        "<?php return ['geocoding_api_key' => '  '];",
        "<?php return ['geocoding_api_key' => []];",
        "<?php this is invalid PHP",
        "<?php echo 'unexpected output'; return ['geocoding_api_key' => 'offline-test-key'];",
    ] as $invalidConfig) {
        if ($invalidConfig !== null) {
            expectGeocode(file_put_contents($geocodeTestConfig, $invalidConfig) !== false, 'Could not write test config.');
        }
        [$status, $response] = runGeocodeEndpoint($directory, 'Braunau', '192.0.2.1');
        expectGeocode($status === 503 && isset($response['error']) && $geocodeTestCalls === 0,
            'Invalid config must return JSON 503 without reaching the upstream.');
        expectGeocode(!file_exists($directory . DIRECTORY_SEPARATOR . 'gigsda-geocode-rate-limit.json'),
            'Invalid config must not consume the rate limit.');
        if ($invalidConfig !== null) {
            unlink($geocodeTestConfig);
        }
    }
    expectGeocode(file_put_contents($geocodeTestConfig, "<?php return ['geocoding_api_key' => 'offline-test-key'];") !== false,
        'Could not write test config.');
    for ($i = 0; $i < 10; $i++) {
        [$status, $response] = runGeocodeEndpoint($directory, 'Braunau', '192.0.2.1');
        expectGeocode($status === 200 && isset($response['results']), 'Allowed requests must preserve the response.');
    }
    [$status] = runGeocodeEndpoint($directory, 'Braunau', '192.0.2.1');
    expectGeocode($status === 429 && $geocodeTestCalls === 10, 'Limited requests must not reach the upstream.');

    file_put_contents($directory . DIRECTORY_SEPARATOR . 'gigsda-geocode-rate-limit.json', '{');
    [$status] = runGeocodeEndpoint($directory, 'Braunau', '192.0.2.2');
    expectGeocode($status === 503 && $geocodeTestCalls === 10, 'Corrupt storage must fail closed.');
    clearGeocodeCounter($directory);
    [$status] = runGeocodeEndpoint($directory . DIRECTORY_SEPARATOR . 'missing' . DIRECTORY_SEPARATOR . 'child', 'Braunau', '192.0.2.2');
    expectGeocode($status === 503 && $geocodeTestCalls === 10, 'Unavailable storage must fail closed.');
    [$status] = runGeocodeEndpoint($directory, 'Braunau', 'invalid');
    expectGeocode($status === 503 && $geocodeTestCalls === 10, 'Invalid client IPs must fail closed.');
    $geocodeTestFailure = true;
    [$status] = runGeocodeEndpoint($directory, 'Braunau', '192.0.2.2');
    expectGeocode($status === 502 && $geocodeTestCalls === 11, 'Upstream failures must return an explicit error.');

    echo "Geocoding rate-limit tests passed.\n";
} finally {
    clearGeocodeCounter($directory);
    if (file_exists($geocodeTestConfig)) {
        unlink($geocodeTestConfig);
    }
    rmdir($directory);
}
