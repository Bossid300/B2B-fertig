const ROLE_BANNER_PLACEHOLDERS = {
  veranstalter: '/placeholders/organizer-default.svg',
  künstler: '/placeholders/artist-default.svg',
  kuenstler: '/placeholders/artist-default.svg',
  techniker: '/placeholders/tech-default.svg',
  location: '/placeholders/location-default.svg',
  material: '/placeholders/rental-default.svg',
  verleiher: '/placeholders/rental-default.svg',
  catering: '/placeholders/catering-default.svg',
  caterer: '/placeholders/catering-default.svg',
  logistik: '/placeholders/logistics-default.svg',
  security: '/placeholders/security-default.svg',
  design: '/placeholders/design-default.svg',
  deko: '/placeholders/design-default.svg',
  fan: '/placeholders/fan-default.svg',
};

export function getRolePlaceholder(role) {
  const key = String(role || '').toLowerCase();
  const matchedKey = Object.keys(ROLE_BANNER_PLACEHOLDERS).find((candidate) =>
    key.includes(candidate)
  );
  return matchedKey
    ? ROLE_BANNER_PLACEHOLDERS[matchedKey]
    : '/logos/gigsda-logo-1.svg';
}
