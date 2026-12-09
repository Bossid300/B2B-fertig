const CATEGORY_VALUES = {
  Konzerte: 'Konzert',
  Festivals: 'Festival',
  'Club-Gigs': 'Clubshow',
  'B2B-Messen': 'Messe',
};

export function matchesGuestEventCategory(event, selectedCategory) {
  if (selectedCategory === 'Alle') return true;
  if (selectedCategory === 'Voting') {
    return (event.event_type || event.type) === 'voting';
  }

  const eventCategory =
    event.category ||
    event.promotionData?.category ||
    event.type ||
    event.event_type ||
    '';

  return eventCategory === CATEGORY_VALUES[selectedCategory];
}
