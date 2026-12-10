<?php

require_once __DIR__ . '/profileVisibility.php';

function mediaIsPublicProfileImage($pdo, $assetId)
{
    $stmt = $pdo->prepare("
        SELECT p.profile_json, p.role
        FROM media_assets ma
        INNER JOIN profiles p ON BINARY p.id = BINARY ma.owner_profile_id
        WHERE ma.id = :id
          AND ma.media_type = 'image'
          AND ma.status = 'ready'
          AND ma.deleted_at IS NULL
          AND p.status = 'active'
        LIMIT 1
    ");
    $stmt->execute([':id' => $assetId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return false;
    }

    $profile = json_decode((string) ($row['profile_json'] ?? ''), true);
    if (!is_array($profile)) {
        error_log('Invalid profile_json while checking public profile image.');
        return false;
    }

    $profile = stripPrivateProfileFields($profile, (string) ($row['role'] ?? $row['profile_type'] ?? ''));
    $url = '/api/media.php?preview=' . rawurlencode($assetId);
    foreach ($profile as $key => $value) {
        if ($value !== $url) {
            continue;
        }
        if (
            $key === 'avatarUrl' ||
            preg_match('/^slide[1-4]_(?:url|media_url)$/', (string) $key) === 1 ||
            preg_match('/^gallery_slot[1-4]_url$/', (string) $key) === 1 ||
            (($profile['show_hallen'] ?? null) !== false &&
                preg_match('/^room\d+_(?:img|tech_plan)$/', (string) $key) === 1)
        ) {
            return true;
        }
    }

    return false;
}
