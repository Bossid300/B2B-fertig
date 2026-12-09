import { test } from 'node:test';
import { strictEqual } from 'node:assert';
import { areVotingApplicationsOpen } from './votingApplications.js';

const now = Date.parse('2026-12-04T10:29:39.219+01:00');

test('accepts applications when published and before the deadline', () => {
  strictEqual(
    areVotingApplicationsOpen({
      status: 'application_open',
      applicationEndsAt: '2026-12-04T11:00:00+01:00',
    }, now),
    true,
  );
});

test('rejects applications when the status or deadline is closed', () => {
  strictEqual(
    areVotingApplicationsOpen({
      status: 'application_open',
      applicationEndsAt: '2026-12-04T10:00:00+01:00',
    }, now),
    false,
  );
  strictEqual(
    areVotingApplicationsOpen({
      status: 'draft',
      applicationEndsAt: '2026-12-04T11:00:00+01:00',
    }, now),
    false,
  );
});
