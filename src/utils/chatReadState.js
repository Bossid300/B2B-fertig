function storageKey(profileId, scope, eventId) {
  return `gigsda_chat_read_${JSON.stringify([String(profileId), scope, scope === 'event' ? String(eventId) : null])}`;
}

function readState(profileId, scope, eventId) {
  const raw = localStorage.getItem(storageKey(profileId, scope, eventId));
  if (!raw) return {};
  try {
    const state = JSON.parse(raw);
    if (!state || typeof state !== 'object' || Array.isArray(state)) {
      throw new Error('Ungültiger Lesestatus');
    }
    return Object.assign(Object.create(null), state);
  } catch (error) {
    console.error('Chat-Lesestatus konnte nicht gelesen werden:', error);
    return {};
  }
}

function incomingChannel(message, profileId, scope) {
  const senderId = String(message.senderId);
  const userId = String(profileId);
  if (senderId === userId) return null;
  if (scope === 'personal') {
    return String(message.recipientId) === userId ? senderId : null;
  }
  const channel = String(message.channel);
  if (channel === 'all') return channel;
  return channel === userId ? senderId : null;
}

export function getUnreadChatChannels(messages, profileId, scope, eventId) {
  const state = readState(profileId, scope, eventId);
  const unread = Object.create(null);
  const seenByChannel = new Map();
  for (const message of messages) {
    const channel = incomingChannel(message, profileId, scope);
    if (!channel) continue;
    if (!seenByChannel.has(channel)) {
      seenByChannel.set(channel, new Set(Array.isArray(state[channel]) ? state[channel] : []));
    }
    if (seenByChannel.get(channel).has(String(message.id))) continue;
    unread[channel] = message.createdAt || message.time || true;
  }
  return unread;
}

export function markChatChannelRead(messages, profileId, scope, eventId, channelId) {
  const state = readState(profileId, scope, eventId);
  const channel = String(channelId);
  const seen = new Set(Array.isArray(state[channel]) ? state[channel] : []);
  const previousSize = seen.size;
  for (const message of messages) {
    if (incomingChannel(message, profileId, scope) === channel) {
      seen.add(String(message.id));
    }
  }
  if (seen.size !== previousSize) {
    state[channel] = [...seen];
    localStorage.setItem(storageKey(profileId, scope, eventId), JSON.stringify(state));
  }
}
