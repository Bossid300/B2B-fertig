import { getProfileById } from './apiService';

export async function loadProfileVenue(profileId) {
  const result = await getProfileById(profileId);
  if (!result.success || !result.profile || String(result.profile.id) !== String(profileId)) {
    throw new Error(result.error || 'Profil nicht gefunden.');
  }
  const profileData = result.profile.profile_json
    ? typeof result.profile.profile_json === 'string'
      ? JSON.parse(result.profile.profile_json)
      : result.profile.profile_json
    : {};
  const profile = { ...result.profile, ...profileData };

  return {
    venueName: profile.Klarname || profile.project_name || profile.display_name || profile.name || '',
    street: profile.street || '',
    zip: profile.plz || '',
    city: profile.city || profile.location || '',
  };
}
