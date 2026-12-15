export function categorizeEvents(events, now = Date.now()) {
  const categories = { 'In Planung': [], 'Bevorstehend': [], 'Archiv': [] };
  const upcomingWindow = 7 * 24 * 60 * 60 * 1000;

  events.forEach((event) => {
    const eventDate = event.date ? new Date(event.date) : null;
    if (!eventDate || eventDate.getTime() - now > upcomingWindow) {
      categories['In Planung'].push(event);
    } else if (eventDate.getTime() >= now && eventDate.getTime() - now <= upcomingWindow) {
      categories['Bevorstehend'].push(event);
    } else if (eventDate.getTime() < now) {
      categories['Archiv'].push(event);
    }
  });

  return categories;
}
