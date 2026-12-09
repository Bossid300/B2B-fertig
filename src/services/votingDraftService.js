import {
  deleteVotingDraft as deleteVotingDraftRequest,
  getPublishedVotings,
  getVotingDrafts,
  publishVoting as publishVotingRequest,
  saveEvent
} from './apiService';

export async function loadVotingDrafts() {
  return getVotingDrafts();
}

export async function loadPublishedVotings() {
  return getPublishedVotings();
}

export async function saveVoting(voting, isUpdate) {
  const result = await saveEvent({
    ...voting,
    type: 'voting',
    event_type: 'voting',
    updateOnly: isUpdate
  });

  if (result?.success !== true) {
    throw new Error(result?.error || 'Voting konnte nicht gespeichert werden.');
  }

  return result;
}

export async function publishVoting(id) {
  return publishVotingRequest(id);
}

export async function removeVoting(id) {
  return deleteVotingDraftRequest(id);
}
