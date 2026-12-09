export function getPortfolioVisibleProfile(profile) {
  const visibleProfile = { ...profile };

  for (const [field, visibilityField, showField] of [
    ['skills', 'skills_visibility', 'show_skills'],
    ['certificates', 'certificate_visibility', 'show_certificates'],
  ]) {
    if (Array.isArray(profile[field])) {
      visibleProfile[field] = profile[showField] === false
        ? []
        : profile[field].filter(
          (_, index) => profile[visibilityField]?.[index] !== false
        );
    }
    delete visibleProfile[visibilityField];
  }

  if (Array.isArray(profile.equipment)) {
    visibleProfile.equipment = profile.show_equipment === false
      ? []
      : profile.equipment.filter((item) => item?.visible !== false);
  }

  return visibleProfile;
}
