<?php

require_once __DIR__ . '/../mediaPublicProfileImages.php';

class PublicImageTestStatement
{
    private $row;

    public function __construct($row)
    {
        $this->row = $row;
    }

    public function execute($parameters)
    {
    }

    public function fetch($mode)
    {
        return $this->row;
    }
}

class PublicImageTestDatabase
{
    public $row;

    public function prepare($sql)
    {
        return new PublicImageTestStatement($this->row);
    }
}

$id = '11111111-1111-4111-8111-111111111111';
$url = '/api/media.php?preview=' . $id;
$db = new PublicImageTestDatabase();

function assertPublicImage($db, $id, $profile, $expected, $description)
{
    $db->row = $profile === null ? false : [
        'profile_json' => json_encode($profile),
        'role' => 'Location'
    ];
    if (mediaIsPublicProfileImage($db, $id) !== $expected) {
        throw new RuntimeException($description);
    }
}

assertPublicImage($db, $id, ['slide1_url' => $url], true, 'Visible slide must be public.');
assertPublicImage($db, $id, ['gallery_slot1_url' => $url], true, 'Visible gallery image must be public.');
assertPublicImage($db, $id, ['room1_img' => $url], true, 'Visible room image must be public.');
assertPublicImage($db, $id, ['room1_tech_plan' => $url], true, 'Visible room plan must be public.');
assertPublicImage($db, $id, ['avatarUrl' => $url], true, 'Visible avatar must be public.');
assertPublicImage($db, $id, ['slide1_url' => $url, 'slide1_media_url' => $url, 'show_slide1_image' => false], false, 'Hidden slide must remain private.');
assertPublicImage($db, $id, ['gallery_slot1_url' => $url, 'show_gallery' => false], false, 'Hidden gallery must remain private.');
assertPublicImage($db, $id, ['gallery_slot1_url' => $url, 'gallery_slot1_visible' => false], false, 'Hidden gallery slot must remain private.');
assertPublicImage($db, $id, ['room1_img' => $url, 'room1_visibility' => false], false, 'Hidden room must remain private.');
assertPublicImage($db, $id, ['room1_img' => $url, 'show_hallen' => false], false, 'Hidden rooms must remain private.');
assertPublicImage($db, $id, ['avatarUrl' => $url, 'show_stamm' => false], false, 'Hidden avatar must remain private.');
assertPublicImage($db, $id, ['documents' => [['url' => $url]]], false, 'Other media fields must remain private.');
assertPublicImage($db, $id, ['gallery_slot1_url' => $url, 'gallery_slot1_visible' => false, 'slide2_url' => $url], true, 'A separate public use must remain available.');
assertPublicImage($db, $id, null, false, 'Missing or ineligible asset must not be public.');

echo "Public profile image tests passed.\n";
