import { test } from 'node:test';
import { strictEqual } from 'node:assert/strict';
import { matchesGuestEventCategory } from './guestEventFilters.js';

test('Voting filter matches voting records using either event type field', () => {
  strictEqual(matchesGuestEventCategory({ event_type: 'voting' }, 'Voting'), true);
  strictEqual(matchesGuestEventCategory({ type: 'voting' }, 'Voting'), true);
  strictEqual(matchesGuestEventCategory({ event_type: 'Konzert' }, 'Voting'), false);
});

test('existing event category filters keep their current mappings', () => {
  strictEqual(matchesGuestEventCategory({ category: 'Konzert' }, 'Konzerte'), true);
  strictEqual(matchesGuestEventCategory({ type: 'Festival' }, 'Festivals'), true);
  strictEqual(matchesGuestEventCategory({ event_type: 'Clubshow' }, 'Club-Gigs'), true);
  strictEqual(matchesGuestEventCategory({ category: 'Messe' }, 'B2B-Messen'), true);
});
