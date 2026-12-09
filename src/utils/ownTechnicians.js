/**
 * @param {{ has_own_technicians?: boolean | string | number | null,
 *   own_technicians?: boolean | string | number | null } | null | undefined} profile
 * @returns {boolean}
 */
export function hasOwnTechnicians(profile) {
  const value = profile?.has_own_technicians ?? profile?.own_technicians;
  if (typeof value === 'string') {
    return ['true', '1', 'ja'].includes(value.trim().toLowerCase());
  }
  return value === true || value === 1;
}

/** @param {Parameters<typeof hasOwnTechnicians>[0]} profile */
export function ownTechniciansLabel(profile) {
  return hasOwnTechnicians(profile) ? 'Ja' : 'Nein';
}
