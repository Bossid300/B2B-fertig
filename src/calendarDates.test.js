import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert/strict';
import { getCalendarMonthAvatars, getCalendarMonthCounts } from './calendarDates.js';

test('counts the visible month by type, excluding adjacent months and out-of-radius items', () => {
  const counts = getCalendarMonthCounts({
    month: new Date(2026, 11, 1),
    events: [
      { event_date: '2026-12-01', event_type: 'concert', lat: 1 },
      { event_date: '2026-12-31', type: 'voting', lat: 1 },
      { event_date: '2026-12-05', event_type: 'voting', lat: 2 },
      { event_date: '2027-01-01', event_type: 'concert', lat: 1 },
      { event_date: null, event_type: 'concert', lat: 1 },
    ],
    freeSpots: [
      { spot_date: '2026-12-10', lat: 1 },
      { spot_date: '2026-11-30', lat: 1 },
      { spot_date: '2026-12-10', lat: 2 },
    ],
    privateEntries: [
      { date: '2026-12-02', type: 'private' },
      { date: '2026-12-03', type: 'vacation' },
      { date: '2027-12-03', type: 'private' },
    ],
    isWithinRadius: (lat) => lat === 1,
  });

  deepStrictEqual(counts, { events: 1, freeSpots: 1, votings: 1, privateEntries: 2 });
});

test('collects unique visible owners for each month and category, respecting image visibility', () => {
  const avatars = getCalendarMonthAvatars({
    month: new Date(2026, 11, 1),
    events: [
      { event_date: '2026-12-01', owner_id: 1, lat: 1 },
      { event_date: '2026-12-02', ownerId: '1', lat: 1 },
      { event_date: '2026-12-03', owner_id: 2, lat: 1 },
      { event_date: '2026-12-04', owner_id: 3, lat: 2 },
      { event_date: '2027-01-01', owner_id: 3, lat: 1 },
      { event_date: '2026-12-05', owner_id: 'missing', lat: 1 },
      { event_date: '2026-12-06', owner_id: 1, event_type: 'voting', lat: 1 },
    ],
    freeSpots: [
      { spot_date: '2026-12-07', owner_id: 3, lat: 1 },
      { spot_date: '2026-11-07', owner_id: 1, lat: 1 },
    ],
    profiles: [
      { id: '1', name: 'Eins', avatarMediaUrl: '/media/1', avatarUrl: '/old' },
      { id: 2, display_name: 'Zwei', avatarUrl: '/private', show_avatarUrl: false },
      { id: 3, project_name: 'Drei', avatarUrl: '/avatar/3' },
    ],
    isWithinRadius: (lat) => lat === 1,
  });

  deepStrictEqual(avatars, {
    events: [
      { id: '1', name: 'Eins', avatarUrl: '/media/1' },
      { id: 2, name: 'Zwei', avatarUrl: '' },
    ],
    freeSpots: [{ id: 3, name: 'Drei', avatarUrl: '/avatar/3' }],
    votings: [{ id: '1', name: 'Eins', avatarUrl: '/media/1' }],
  });
});
