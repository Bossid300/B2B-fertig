const API_BASE = '/api';

function addAvatarMedia(profile) {
  if (!profile || typeof profile !== 'object') return profile;

  const avatarMediaUrl = profile.avatar_media_id
    ? `/api/media.php?avatar_asset=${encodeURIComponent(profile.avatar_media_id)}`
    : '';
  let enrichedProfile = { ...profile, avatarMediaUrl };

  if (typeof profile.profile_json === 'string') {
    try {
      const profileData = JSON.parse(profile.profile_json);
      if (profileData && typeof profileData === 'object' && !Array.isArray(profileData)) {
        enrichedProfile.profile_json = JSON.stringify({
          ...profileData,
          id: profile.id,
          avatarMediaUrl
        });
      }
    } catch {
      return enrichedProfile;
    }
  }

  return enrichedProfile;
}


export async function getProfiles() {
  const response = await fetch(
    `${API_BASE}/getProfiles.php`
  );

  const data = await response.json();

  return (data.profiles || []).map(addAvatarMedia);
}

export async function getPublicProfiles() {
  const response = await fetch(
    `${API_BASE}/getPublicProfiles.php`
  );

  const data = await response.json();

  return (data.profiles || []).map(addAvatarMedia);
}

export async function getEvents() {
  const response = await fetch(
    `${API_BASE}/getEvents.php`
  );
  const data = await response.json();
  return data.events || [];
}

export async function getVotingDrafts() {
  const response = await fetch(
    `${API_BASE}/getEvents.php?scope=voting-drafts`
  );
  const data = await response.json();

  if (!response.ok || data.success !== true || !Array.isArray(data.events)) {
    throw new Error(data.error || 'Voting-Entwürfe konnten nicht geladen werden.');
  }

  return data.events;
}

export async function getPublishedVotings() {
  const response = await fetch(`${API_BASE}/getEvents.php`);
  const data = await response.json();

  if (!response.ok || data.success !== true || !Array.isArray(data.events)) {
    throw new Error(data.error || 'Veröffentlichte Votings konnten nicht geladen werden.');
  }

  return data.events.filter(
    (event) =>
      event.event_type === 'voting' &&
      ['application_open', 'voting_live', 'finished'].includes(event.status)
  );
}

async function postVotingAction(endpoint, payload, fallbackMessage) {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const text = await response.text();
  let data;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `${endpoint} lieferte keine JSON-Antwort (HTTP ${response.status}).`
    );
  }

  if (!response.ok || data.success !== true) {
    throw new Error(data.error || fallbackMessage);
  }

  return data;
}

export async function publishVoting(id) {
  return postVotingAction(
    'publishVoting.php',
    { id },
    'Voting konnte nicht veröffentlicht werden.'
  );
}

export async function deleteVotingDraft(id) {
  return postVotingAction(
    'deleteVotingDraft.php',
    { id },
    'Voting-Entwurf konnte nicht gelöscht oder abgebrochen werden.'
  );
}

export async function getVotingApplicationDetails(votingId) {
  const response = await fetch(
    `${API_BASE}/getVotingApplications.php?voting_id=${encodeURIComponent(votingId)}`
  );
  const text = await response.text();
  let data;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `getVotingApplications.php lieferte keine JSON-Antwort (HTTP ${response.status}).`
    );
  }

  if (!response.ok || data.success !== true) {
    throw new Error(data.error || 'Voting-Bewerbungen konnten nicht geladen werden.');
  }

  return data;
}

export async function submitVotingApplication(application) {
  return postVotingAction(
    'submitVotingApplication.php',
    application,
    'Bewerbung konnte nicht gespeichert werden.'
  );
}

export async function inviteVotingArtist(votingId, artistProfileId) {
  return postVotingAction(
    'inviteVotingArtist.php',
    { voting_id: votingId, artist_profile_id: artistProfileId },
    'Einladung konnte nicht gesendet werden.'
  );
}

export async function respondVotingInvitation(requestId, status) {
  return postVotingAction(
    'respondVotingInvitation.php',
    { request_id: requestId, status },
    'Antwort konnte nicht gespeichert werden.'
  );
}

export async function deleteVotingInvitation(requestId) {
  return postVotingAction(
    'deleteVotingInvitation.php',
    { request_id: requestId },
    'Einladung konnte nicht entfernt werden.'
  );
}

export async function withdrawVotingApplication(applicationId) {
  return postVotingAction(
    'withdrawVotingApplication.php',
    { application_id: applicationId },
    'Bewerbung konnte nicht zurückgezogen werden.'
  );
}

export async function castVotingVote(votingId, candidateProfileId) {
  return postVotingAction(
    'castVotingVote.php',
    {
      voting_id: votingId,
      candidate_profile_id: candidateProfileId
    },
    'Stimme konnte nicht gespeichert werden.'
  );
}

export async function createProfile(profile) {

  const response = await fetch(
    `${API_BASE}/createProfile.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(profile)
    }
  );

  const text = await response.text();

  return JSON.parse(text);
}

export async function createAuthUser(user) {

  const response = await fetch(
    `${API_BASE}/createAuthUser.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(user)
    }
  );

  return await response.json();
}

export async function getLoginUser(email, password) {

  const response = await fetch(
    `${API_BASE}/getLoginUser.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password
      })
    }
  );

  const text = await response.text();
  return JSON.parse(text);
}

export async function getProfileById(id) {

  const response = await fetch(
    `${API_BASE}/getProfileById.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id })
    }
  );

  const data = await response.json();
  return {
    ...data,
    profile: data.profile ? addAvatarMedia(data.profile) : data.profile
  };
}

export async function saveProfile({
  profileId,
  profile
}) {
  const profileData = { ...profile };
  profileData.id = profileId;
  delete profileData.profile_json;
  delete profileData.avatar_media_id;
  delete profileData.avatarMediaId;
  delete profileData.avatarMediaUrl;

  const response = await fetch(
    `${API_BASE}/saveProfile.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        id: profileId,
        profile: profileData
      })
    }
  );

  return await response.json();
}

export async function getProfilesDb(profileId) {
  if (profileId) {
    const data = await getProfileById(profileId);

    if (data.success === false) {
      throw new Error(data.error || 'Profil konnte nicht geladen werden.');
    }

    return data.profile ? [data.profile] : [];
  }

  const response = await fetch(
    `${API_BASE}/getProfiles.php`
  );

  const data = await response.json();

  return (data.profiles || []).map(addAvatarMedia);
}

export async function getCrewRequests({ includeVotingInvitations = false } = {}) {
  const response = await fetch(
    `${API_BASE}/getCrewRequests.php`
  );

  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(
      data.error || `Requests konnten nicht geladen werden (HTTP ${response.status}).`
    );
  }

  const requests = data.requests || [];
  return includeVotingInvitations
    ? requests
    : requests.filter((request) => request.requestType !== 'voting_invitation');
}


export async function saveCrewRequest(request) {
  const response = await fetch(
    `${API_BASE}/saveCrewRequest.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    }
  );

  return await response.json();
}


export async function updateCrewRequest(
  requestId,
  updates
) {
  const response = await fetch(
    `${API_BASE}/updateCrewRequest.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        requestId,
        updates
      })
    }
  );

  return await response.json();
}

export async function deleteCrewRequest(requestId) {

    const response = await fetch(
        `${API_BASE}/deleteCrewRequest.php`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                requestId
            })
        }
    );

    return response.json();
}

export async function saveEvent(event) {
  const response = await fetch(
    `${API_BASE}/saveEvent.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(event)
    }
  );

  return await response.json();
}

export async function saveEventChecklist(id, checklist) {
  const response = await fetch(`${API_BASE}/saveEventChecklist.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, checklist })
  });
  const data = await response.json();
  if (!response.ok || data.success !== true || !Array.isArray(data.checklist)) {
    throw new Error(data.error || 'Die Checkliste konnte nicht gespeichert werden.');
  }
  return data.checklist;
}

export async function saveMessage(message) {
  const response = await fetch(
    `${API_BASE}/saveMessage.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    }
  );

  return await response.json();
}

export async function getMessages(eventId) {
  const response = await fetch(
    `${API_BASE}/getMessages.php?eventId=${eventId}`
  );

  return await response.json();
}

export async function updateSubscriptionPlan(
  profileId,
  plan
) {

  const response = await fetch(
    `${API_BASE}/updateSubscriptionPlan.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        profileId,
        plan
      })
    }
  );

  return await response.json();

}

export async function updateSubscriptionOrderStatus(
  orderId,
  status
) {

  const response = await fetch(
    `${API_BASE}/updateSubscriptionOrderStatus.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        orderId,
        status
      })
    }
  );

  return await response.json();
}

export async function getInvoices(
  profileId
) {

  const response = await fetch(
    `${API_BASE}/getInvoices.php?profileId=${profileId}`
  );

  return await response.json();

}

export async function getPendingOrders(
  profileId
) {

  const response = await fetch(
    `${API_BASE}/getPendingOrders.php?profileId=${profileId}`
  );

  return await response.json();
}

export async function saveBudgetPlan(plan) {

  const response = await fetch(
    `${API_BASE}/saveBudgetPlan.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(plan)
    }
  );

  return await response.json();
}

export async function getBudgetPlans(ownerId) {

  const response = await fetch(
    `${API_BASE}/getBudgetPlans.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ownerId
      })
    }
  );

  return await response.json();
}

export async function deleteBudgetPlan(id) {

  const response = await fetch(
    `${API_BASE}/deleteBudgetPlan.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id })
    }
  );

  return await response.json();
}

export async function saveFavorite(
  profileId,
  favoriteProfileId
) {

  const response = await fetch(
    `${API_BASE}/saveFavorite.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        profile_id: profileId,
        favorite_profile_id: favoriteProfileId
      })
    }
  );

  return await response.json();
}

export async function getFavorites(
  profileId
) {

  const response = await fetch(
    `${API_BASE}/getFavorites.php?profile_id=${profileId}`
  );

  const data = await response.json();

  return data.favorites || [];
}

export async function getFavoriteCount(profileId) {
  const response = await fetch(
    `${API_BASE}/getFavoriteCount.php?profile_id=${profileId}`
  );

  const data = await response.json();

  return Number(data.count || 0);
}

export async function deleteFavorite(
  profileId,
  favoriteProfileId
) {

  const response = await fetch(
    `${API_BASE}/deleteFavorite.php`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        profile_id: profileId,
        favorite_profile_id: favoriteProfileId
      })
    }
  );

  return await response.json();
}

export const createPassChallenge = async (data) => {
  const response = await fetch(
    `${API_BASE}/createPassChallenge.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }
  );

  return await response.json();
};

export const getPassChallenges = async (locationProfileId) => {
  const response = await fetch(
    `${API_BASE}/getPassChallenges.php?location_profile_id=${locationProfileId}`
  );

  return await response.json();
};

export const getPassChallenge = async (challengeId) => {
  const response = await fetch(
    `${API_BASE}/getPassChallenge.php?id=${challengeId}`
  );

  console.log(response);

  return await response.json();
};

export const submitPassChallenge = async (
  challengeId
) => {

  let browserToken =
    localStorage.getItem("browser_token");

  if (!browserToken) {

    browserToken =
      crypto.randomUUID();

    localStorage.setItem(
      "browser_token",
      browserToken
    );
  }

  const response = await fetch(
    `${API_BASE}/submitPassChallenge.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        challengeId,
        browserToken,
      }),
    }
  );

  return await response.json();
};

export const getPassChallengeEntries = async (
  challengeId
) => {

  const response = await fetch(
    `${API_BASE}/getPassChallengeEntries.php?challenge_id=${challengeId}`
  );

  return await response.json();
};

export const savePassChallengeWinner = async (
  challengeId,
  ticketNumber
) => {

  const response = await fetch(
    `${API_BASE}/savePassChallengeWinner.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        challengeId,
        ticketNumber,
      }),
    }
  );

  return await response.json();
};

export const togglePassChallenge = async (
  challengeId,
  isActive
) => {

  const response = await fetch(
    `${API_BASE}/togglePassChallenge.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        challengeId,
        isActive,
      }),
    }
  );

  return await response.json();
};

export const updatePassChallenge = async (
  challenge
) => {

  const response = await fetch(
    `${API_BASE}/updatePassChallenge.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(challenge),
    }
  );

  return await response.json();
};

export const deletePassChallenge = async (
  challengeId
) => {

  const response = await fetch(
    `${API_BASE}/deletePassChallenge.php`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        challengeId,
      }),
    }
  );

  return await response.json();

};