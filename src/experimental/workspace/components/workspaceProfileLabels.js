export function profileName(profile) {
  return profile.name || profile.display_name || profile.user_name || profile.project_name || 'Unbenanntes Profil';
}

export function profileCategory(profile) {
  return profile.role || profile.type || profile.gewerk || 'Kategorie nicht angegeben';
}
