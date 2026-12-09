import { test } from 'node:test';
import { deepStrictEqual, rejects, strictEqual } from 'node:assert';
import { castVotingVote, deleteVotingInvitation, getCrewRequests, getPublishedVotings, inviteVotingArtist, respondVotingInvitation } from './apiService.js';

test('loads published votings in application and live phases only', async (t) => {
  const events = [
    { id: 'apply', event_type: 'voting', status: 'application_open' },
    { id: 'live', event_type: 'voting', status: 'voting_live' },
    { id: 'finished', event_type: 'voting', status: 'finished' },
    { id: 'draft', event_type: 'voting', status: 'draft' },
    { id: 'event', event_type: 'concert', status: 'voting_live' },
  ];
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ success: true, events }),
  }));

  deepStrictEqual(
    (await getPublishedVotings()).map((event) => event.id),
    ['apply', 'live', 'finished'],
  );
});

test('submits only the voting and candidate identifiers for a vote', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ success: true }),
  }));

  await castVotingVote('EVT-1010', 'artist-7');

  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/castVotingVote.php');
  strictEqual(options.method, 'POST');
  deepStrictEqual(JSON.parse(options.body), {
    voting_id: 'EVT-1010',
    candidate_profile_id: 'artist-7',
  });
});

test('sends an invitation with the voting and artist identifiers', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, status: 200, text: async () => JSON.stringify({ success: true }),
  }));
  await inviteVotingArtist('voting-1', 'artist-1');
  const [url, options] = fetchMock.mock.calls[0].arguments;
  strictEqual(url, '/api/inviteVotingArtist.php');
  deepStrictEqual(JSON.parse(options.body), { voting_id: 'voting-1', artist_profile_id: 'artist-1' });
});

test('reports invitation conflicts instead of treating them as successful', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: false, status: 409,
    text: async () => JSON.stringify({ success: false, error: 'Bereits eingeladen.' }),
  }));
  await rejects(inviteVotingArtist('voting-1', 'artist-1'), /Bereits eingeladen/);
});

test('responds to and removes voting invitations through their dedicated endpoints', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, status: 200, text: async () => JSON.stringify({ success: true }),
  }));
  await respondVotingInvitation('invite-1', 'accepted');
  await deleteVotingInvitation('invite-1');
  const [responseCall, deleteCall] = fetchMock.mock.calls.map((call) => call.arguments);
  strictEqual(responseCall[0], '/api/respondVotingInvitation.php');
  deepStrictEqual(JSON.parse(responseCall[1].body), { request_id: 'invite-1', status: 'accepted' });
  strictEqual(deleteCall[0], '/api/deleteVotingInvitation.php');
  deepStrictEqual(JSON.parse(deleteCall[1].body), { request_id: 'invite-1' });
});

test('surfaces voting invitation response errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: false, status: 409, text: async () => JSON.stringify({ success: false, error: 'Einladung ist nicht mehr offen.' }),
  }));
  await rejects(respondVotingInvitation('invite-1', 'accepted'), /Einladung ist nicht mehr offen/);
});

test('voting invitations appear in the inbox but not in crew request consumers', async (t) => {
  const requests = [
    { requestType: 'crew_request', requestId: 'crew-1' },
    { requestType: 'voting_invitation', requestId: 'invite-1' },
  ];
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => ({ success: true, requests }),
  }));
  deepStrictEqual(await getCrewRequests(), [requests[0]]);
  deepStrictEqual(await getCrewRequests({ includeVotingInvitations: true }), requests);
});
