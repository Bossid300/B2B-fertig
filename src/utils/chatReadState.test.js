import { beforeEach, test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { getUnreadChatChannels, markChatChannelRead } from './chatReadState.js';

beforeEach(() => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
});

const personalMessages = [
  { id: '1', senderId: 'alice', recipientId: 'me', time: '2026-01-01' },
  { id: '2', senderId: 'bob', recipientId: 'me', time: '2026-01-02' },
  { id: '3', senderId: 'me', recipientId: 'alice', time: '2026-01-03' }
];

test('reading one personal conversation survives reloading without clearing other conversations', () => {
  markChatChannelRead(personalMessages, 'me', 'personal', null, 'alice');
  deepStrictEqual({ ...getUnreadChatChannels(personalMessages, 'me', 'personal', null) }, {
    bob: '2026-01-02'
  });
  deepStrictEqual({ ...getUnreadChatChannels(personalMessages, 'alice', 'personal', null) }, {
    me: '2026-01-03'
  });
});

test('a new message remains unread even when it has the same timestamp as a read message', () => {
  markChatChannelRead(personalMessages, 'me', 'personal', null, 'alice');
  const messages = [...personalMessages, { ...personalMessages[0], id: '4' }];
  deepStrictEqual({ ...getUnreadChatChannels(messages, 'me', 'personal', null) }, {
    alice: '2026-01-01',
    bob: '2026-01-02'
  });
});

test('event broadcasts and direct messages have separate read states for each event', () => {
  const messages = [
    { id: '1', senderId: 'alice', channel: 'all', time: '2026-01-01' },
    { id: '2', senderId: 'alice', channel: 'me', time: '2026-01-02' },
    { id: '3', senderId: 'bob', channel: 'someone-else', time: '2026-01-03' },
    { id: '4', senderId: 'me', channel: 'alice', time: '2026-01-04' }
  ];
  markChatChannelRead(messages, 'me', 'event', 'event-1', 'alice');
  deepStrictEqual({ ...getUnreadChatChannels(messages, 'me', 'event', 'event-1') }, {
    all: '2026-01-01'
  });
  deepStrictEqual({ ...getUnreadChatChannels(messages, 'me', 'event', 'event-2') }, {
    all: '2026-01-01',
    alice: '2026-01-02'
  });
});
