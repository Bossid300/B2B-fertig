const ARTIST_ROLES = new Set(['artist', 'künstler', 'kuenstler']);

export function isArtistRole(role) {
  return ARTIST_ROLES.has(String(role || '').trim().toLowerCase());
}
