import { test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { suggestedDeadline, updateVotingDates } from './votingFormDates.js';

const emptyValues = {
  eventDate: '',
  applicationEndsAtDate: '',
  applicationEndsAtTime: '',
  votingEndsAtDate: '',
  votingEndsAtTime: '',
};
const untouched = {
  applicationEndsAtDate: false,
  applicationEndsAtTime: false,
  votingEndsAtDate: false,
  votingEndsAtTime: false,
};

test('suggests local calendar dates across month and daylight saving boundaries', () => {
  const now = new Date(2026, 2, 1, 12);
  strictEqual(suggestedDeadline('2026-04-04', 10, '20:00', now), '2026-03-25');
  strictEqual(suggestedDeadline('2026-04-04', 3, '20:00', now), '2026-04-01');
});

test('does not suggest invalid or past deadlines, including earlier today', () => {
  const now = new Date(2026, 11, 7, 20, 0);
  strictEqual(suggestedDeadline('2026-12-17', 10, '20:00', now), '');
  strictEqual(suggestedDeadline('2026-12-17', 10, '20:01', now), '2026-12-07');
  strictEqual(suggestedDeadline('2026-12-12', 10, '20:00', now), '');
  strictEqual(suggestedDeadline('2026-02-30', 3, '20:00', now), '');
  strictEqual(suggestedDeadline('', 3, '20:00', now), '');
});

test('prefills and updates untouched deadlines when the event changes', () => {
  const now = new Date(2026, 11, 1, 12);
  const first = updateVotingDates(emptyValues, 'eventDate', '2026-12-20', untouched, now);
  deepStrictEqual(first, {
    eventDate: '2026-12-20',
    applicationEndsAtDate: '2026-12-10',
    applicationEndsAtTime: '20:00',
    votingEndsAtDate: '2026-12-17',
    votingEndsAtTime: '20:00',
  });
  const changed = updateVotingDates(first, 'eventDate', '2026-12-22', untouched, now);
  strictEqual(changed.applicationEndsAtDate, '2026-12-12');
  strictEqual(changed.votingEndsAtDate, '2026-12-19');
});

test('preserves individually edited deadlines and deliberately cleared times', () => {
  const now = new Date(2026, 11, 1, 12);
  const values = {
    eventDate: '2026-12-20',
    applicationEndsAtDate: '2026-12-05',
    applicationEndsAtTime: '',
    votingEndsAtDate: '2026-12-17',
    votingEndsAtTime: '21:00',
  };
  const edited = { ...untouched, applicationEndsAtDate: true, applicationEndsAtTime: true, votingEndsAtTime: true };
  const changed = updateVotingDates(values, 'eventDate', '2026-12-22', edited, now);
  deepStrictEqual(changed, { ...values, eventDate: '2026-12-22', votingEndsAtDate: '2026-12-19' });
  const dateChange = updateVotingDates(changed, 'applicationEndsAtDate', '2026-12-06', edited, now);
  strictEqual(dateChange.applicationEndsAtTime, '');
});

test('leaves unavailable suggestions empty and defaults time when a date is chosen', () => {
  const now = new Date(2026, 11, 1, 12);
  const shortNotice = updateVotingDates(emptyValues, 'eventDate', '2026-12-06', untouched, now);
  strictEqual(shortNotice.applicationEndsAtDate, '');
  strictEqual(shortNotice.applicationEndsAtTime, '');
  strictEqual(shortNotice.votingEndsAtDate, '2026-12-03');
  strictEqual(shortNotice.votingEndsAtTime, '20:00');
  const manuallyChosen = updateVotingDates(shortNotice, 'applicationEndsAtDate', '2026-12-02', untouched, now);
  strictEqual(manuallyChosen.applicationEndsAtTime, '20:00');
});
