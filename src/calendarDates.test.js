import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert/strict';
import { getCalendarMonthCounts } from './calendarDates.js';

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
