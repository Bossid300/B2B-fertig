import { test } from 'node:test';
import { strictEqual } from 'node:assert';
import { getSavedAudioSourceType, getSpotifyEmbedUrl, getYouTubeEmbedUrl } from './audioSources.js';

test('Spotify share links and URIs become embed URLs', () => {
  strictEqual(
    getSpotifyEmbedUrl('https://open.spotify.com/intl-de/track/41GssqxQxZTeX5ZMd0YEB8?si=abc'),
    'https://open.spotify.com/embed/track/41GssqxQxZTeX5ZMd0YEB8'
  );
  strictEqual(
    getSpotifyEmbedUrl('spotify:playlist:AbC123'),
    'https://open.spotify.com/embed/playlist/AbC123'
  );
  strictEqual(getSpotifyEmbedUrl('https://open.spotify.com.example.com/track/AbC123'), null);
});

test('saved source type takes precedence and older Spotify links are detected', () => {
  const spotifyUrl = 'https://open.spotify.com/track/AbC123';
  strictEqual(getSavedAudioSourceType(undefined, spotifyUrl), 'spotify');
  strictEqual(getSavedAudioSourceType('direct', spotifyUrl), 'direct');
  strictEqual(getSavedAudioSourceType('spotify', 'invalid'), 'spotify');
  strictEqual(getSavedAudioSourceType(undefined, '/api/media.php?profile_audio=123'), 'direct');
});

test('YouTube watch, share and Shorts links use the privacy-enhanced embed', () => {
  const expected = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
  strictEqual(getYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30'), expected);
  strictEqual(getYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ?si=abc'), expected);
  strictEqual(getYouTubeEmbedUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ'), expected);
  strictEqual(getYouTubeEmbedUrl('https://youtube.com.example.org/watch?v=dQw4w9WgXcQ'), null);
  strictEqual(getYouTubeEmbedUrl('https://youtube.com/watch?v=invalid'), null);
});

test('existing YouTube links saved as direct audio are recognised', () => {
  const url = 'https://youtube.com/watch?v=dQw4w9WgXcQ';
  strictEqual(getSavedAudioSourceType(undefined, url), 'youtube');
  strictEqual(getSavedAudioSourceType('direct', url), 'youtube');
  strictEqual(getSavedAudioSourceType('youtube', 'invalid'), 'youtube');
  strictEqual(getSavedAudioSourceType('spotify', url), 'spotify');
});
