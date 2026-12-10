const SPOTIFY_RESOURCE_TYPES = ['album', 'artist', 'episode', 'playlist', 'show', 'track'];

export function getYouTubeEmbedUrl(value) {
  try {
    const input = String(value || '').trim();
    if (!input) return null;
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['http:', 'https:'].includes(url.protocol)) return null;

    const host = url.hostname.toLowerCase();
    const segments = url.pathname.split('/').filter(Boolean);
    let id;
    if (host === 'youtu.be') {
      id = segments[0];
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
      'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') {
        id = url.searchParams.get('v');
      } else if (['embed', 'shorts', 'live'].includes(segments[0])) {
        id = segments[1];
      }
    }

    return id && /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}`
      : null;
  } catch {
    return null;
  }
}

export function getSpotifyEmbedUrl(value) {
  const uriMatch = String(value || '').trim().match(
    /^spotify:(album|artist|episode|playlist|show|track):([a-zA-Z0-9]+)$/i
  );
  if (uriMatch) {
    return `https://open.spotify.com/embed/${uriMatch[1].toLowerCase()}/${uriMatch[2]}`;
  }

  try {
    const input = String(value || '').trim();
    if (!input) return null;
    const parsedUrl = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['open.spotify.com', 'www.open.spotify.com'].includes(parsedUrl.hostname.toLowerCase())) {
      return null;
    }

    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    const typeIndex = segments.findIndex(segment => SPOTIFY_RESOURCE_TYPES.includes(segment));
    const resourceId = segments[typeIndex + 1];
    if (typeIndex < 0 || !resourceId || !/^[a-zA-Z0-9]+$/.test(resourceId)) {
      return null;
    }

    return `https://open.spotify.com/embed/${segments[typeIndex]}/${resourceId}`;
  } catch {
    return null;
  }
}

export function getSavedAudioSourceType(sourceType, url) {
  if (sourceType === 'youtube' || (sourceType !== 'spotify' && getYouTubeEmbedUrl(url))) return 'youtube';
  if (sourceType === 'direct' || sourceType === 'spotify') return sourceType;
  return getSpotifyEmbedUrl(url) ? 'spotify' : 'direct';
}
