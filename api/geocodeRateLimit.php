<?php

function geocodeRateLimit($directory, $ip, $now = null)
{
    $packedIp = is_string($ip) ? @inet_pton($ip) : false;
    if ($packedIp === false || ($now !== null && (!is_int($now) || $now < 0))) {
        throw new RuntimeException('Geocoding rate limiter unavailable.');
    }

    if ((!@is_dir($directory) && !@mkdir($directory, 0700) && !@is_dir($directory)) ||
        !@is_writable($directory)) {
        throw new RuntimeException('Geocoding rate limiter unavailable.');
    }

    $directoryInfo = @stat($directory);
    if ($directoryInfo === false ||
        (DIRECTORY_SEPARATOR === '/' && ($directoryInfo['mode'] & 0022) !== 0)) {
        throw new RuntimeException('Geocoding rate limiter unavailable.');
    }

    $path = rtrim($directory, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'gigsda-geocode-rate-limit.json';
    $previousMask = umask(0077);
    try {
        $handle = @fopen($path, 'x+b');
    } finally {
        umask($previousMask);
    }
    $created = $handle !== false;
    if (!$created) {
        $handle = @fopen($path, 'r+b');
    }
    if ($handle === false) {
        throw new RuntimeException('Geocoding rate limiter unavailable.');
    }

    $locked = false;
    try {
        if (!@flock($handle, LOCK_EX)) {
            throw new RuntimeException('Geocoding rate limiter unavailable.');
        }
        $locked = true;
        if ($now === null) {
            $now = time();
        }

        clearstatcache(true, $path);
        $fileInfo = @fstat($handle);
        $pathInfo = @lstat($path);
        if ($fileInfo === false || $pathInfo === false || @is_link($path) ||
            $fileInfo['dev'] !== $pathInfo['dev'] || $fileInfo['ino'] !== $pathInfo['ino'] ||
            (DIRECTORY_SEPARATOR === '/' &&
                (($fileInfo['mode'] & 0170000) !== 0100000 ||
                 ($fileInfo['mode'] & 0077) !== 0 || $fileInfo['nlink'] !== 1))) {
            throw new RuntimeException('Geocoding rate limiter unavailable.');
        }

        $contents = @stream_get_contents($handle, 65537);
        if ($contents === false || strlen($contents) > 65536) {
            throw new RuntimeException('Geocoding rate limiter unavailable.');
        }
        if ($contents === '' && $created) {
            $records = [];
        } else {
            $stored = json_decode($contents, true);
            if (!is_array($stored) || ($stored['version'] ?? null) !== 1 ||
                !isset($stored['requests']) || !is_array($stored['requests']) ||
                count($stored['requests']) > 100) {
                throw new RuntimeException('Geocoding rate limiter unavailable.');
            }
            $records = $stored['requests'];
        }

        $client = hash('sha256', $packedIp);
        $active = [];
        $clientTimes = [];
        foreach ($records as $record) {
            if (!is_array($record) || !isset($record['time'], $record['client']) ||
                !is_int($record['time']) || $record['time'] < 0 || $record['time'] > $now ||
                !is_string($record['client']) || !preg_match('/\A[0-9a-f]{64}\z/D', $record['client'])) {
                throw new RuntimeException('Geocoding rate limiter unavailable.');
            }
            if ($record['time'] <= $now - 86400) {
                continue;
            }
            $active[] = $record;
            if ($record['client'] === $client && $record['time'] > $now - 60) {
                $clientTimes[] = $record['time'];
            }
        }

        $retryAfter = 0;
        if (count($clientTimes) >= 10) {
            $retryAfter = max($retryAfter, min($clientTimes) + 60 - $now);
        }
        if (count($active) >= 100) {
            $times = array_column($active, 'time');
            $retryAfter = max($retryAfter, min($times) + 86400 - $now);
        }

        if ($retryAfter > 0) {
            $result = ['allowed' => false, 'retry_after' => $retryAfter];
        } else {
            $active[] = ['time' => $now, 'client' => $client];
            $encoded = json_encode(['version' => 1, 'requests' => $active]);
            if ($encoded === false || !@rewind($handle) || !@ftruncate($handle, 0) ||
                @fwrite($handle, $encoded) !== strlen($encoded) || !@fflush($handle)) {
                throw new RuntimeException('Geocoding rate limiter unavailable.');
            }
            if (function_exists('fsync') && !@fsync($handle)) {
                throw new RuntimeException('Geocoding rate limiter unavailable.');
            }
            $result = ['allowed' => true, 'retry_after' => 0];
        }
    } finally {
        $unlocked = !$locked || @flock($handle, LOCK_UN);
        $closed = @fclose($handle);
        if (!$unlocked || !$closed) {
            throw new RuntimeException('Geocoding rate limiter unavailable.');
        }
    }

    return $result;
}
