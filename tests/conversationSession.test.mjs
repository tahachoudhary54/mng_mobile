import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createConversationId,
  makeConversation,
  conversationTitle,
  conversationSessionReducer,
  EMPTY_CONVERSATION_STATE,
} from '../src/services/conversationSession.js';

describe('conversation helpers', () => {
  test('createConversationId has the expected prefix', () => {
    assert.match(createConversationId(), /^conversation-\d+-[a-z0-9]+$/);
  });

  test('makeConversation creates a fresh empty conversation', () => {
    const c = makeConversation('id1');
    assert.equal(c.id, 'id1');
    assert.equal(c.title, 'New conversation');
    assert.deepEqual(c.messages, []);
    assert.equal(c.isArchived, false);
    assert.ok(c.createdAt);
  });

  test('conversationTitle trims, collapses spaces and truncates long text', () => {
    assert.equal(conversationTitle('  When  does\nmy passport expire?  '), 'When does my passport expire?');
    assert.equal(conversationTitle(''), 'New conversation');
    assert.equal(conversationTitle(null), 'New conversation');
    const long = 'a'.repeat(100);
    const title = conversationTitle(long);
    assert.equal(title.length, 52);
    assert.ok(title.endsWith('…'));
  });
});

describe('conversationSessionReducer', () => {
  const userMsg = (id, text) => ({ id, sender: 'user', text });

  test('new conversation starts active', () => {
    const state = conversationSessionReducer(EMPTY_CONVERSATION_STATE, { type: 'new' });
    assert.equal(state.conversations.length, 1);
    assert.equal(state.activeConversationId, state.conversations[0].id);
  });

  test('append adds messages, sets title on first user question, ignores other conversations', () => {
    const first = makeConversation('c1');
    let state = { conversations: [first], activeConversationId: 'c1' };
    state = conversationSessionReducer(state, { type: 'append', conversationId: 'c1', message: userMsg('m1', 'Hello there') });
    state = conversationSessionReducer(state, { type: 'append', conversationId: 'c1', message: { id: 'm2', sender: 'assistant', text: 'Hi' } });
    state = conversationSessionReducer(state, { type: 'append', conversationId: 'c1', message: userMsg('m3', 'Second question') });
    assert.equal(state.conversations[0].title, 'Hello there');
    assert.equal(state.conversations[0].messages.length, 3);
    const unchanged = conversationSessionReducer(state, { type: 'append', conversationId: 'missing', message: userMsg('m4', 'x') });
    assert.equal(unchanged.conversations[0].messages.length, 3);
  });

  test('new archives the active non-empty conversation and drops empty active one', () => {
    let state = {
      conversations: [makeConversation('c1')],
      activeConversationId: 'c1',
    };
    state = conversationSessionReducer(state, { type: 'append', conversationId: 'c1', message: userMsg('m1', 'Hi') });
    state = conversationSessionReducer(state, { type: 'new', conversation: makeConversation('c2') });
    assert.equal(state.activeConversationId, 'c2');
    assert.equal(state.conversations.find((c) => c.id === 'c1').isArchived, true);

    // Active conversation is empty -> it gets removed when starting a new one
    state = conversationSessionReducer(state, { type: 'new', conversation: makeConversation('c3') });
    assert.equal(state.conversations.some((c) => c.id === 'c2'), false);
    assert.equal(state.conversations.some((c) => c.id === 'c3'), true);
  });

  test('new replaces a conversation with the same id', () => {
    let state = { conversations: [makeConversation('same')], activeConversationId: 'same' };
    state = conversationSessionReducer(state, { type: 'new', conversation: makeConversation('same') });
    assert.equal(state.conversations.length, 1);
  });

  test('remove-message removes only the matching message', () => {
    let state = {
      conversations: [{ ...makeConversation('c1'), messages: [userMsg('m1', 'a'), userMsg('m2', 'b')] }],
      activeConversationId: 'c1',
    };
    state = conversationSessionReducer(state, { type: 'remove-message', conversationId: 'c1', messageId: 'm1' });
    assert.deepEqual(state.conversations[0].messages.map((m) => m.id), ['m2']);
  });

  test('archive-active archives active and clears it, dropping empty conversations', () => {
    const state = {
      conversations: [
        makeConversation('empty'),
        { ...makeConversation('hasMsg'), messages: [userMsg('m1', 'hi')] },
      ],
      activeConversationId: 'empty',
    };
    const next = conversationSessionReducer(state, { type: 'archive-active' });
    assert.equal(next.activeConversationId, null);
    assert.equal(next.conversations.length, 1);
    assert.equal(next.conversations[0].id, 'hasMsg');
  });

  test('reopen archives the active conversation and reopens the selected one', () => {
    const state = {
      conversations: [
        { ...makeConversation('active'), messages: [userMsg('m1', 'hi')] },
        { ...makeConversation('old'), isArchived: true },
        makeConversation('emptyActive'),
      ],
      activeConversationId: 'active',
    };
    const next = conversationSessionReducer(state, { type: 'reopen', conversationId: 'old' });
    assert.equal(next.activeConversationId, 'old');
    assert.equal(next.conversations.find((c) => c.id === 'active').isArchived, true);
    assert.equal(next.conversations.find((c) => c.id === 'old').isArchived, false);

    const next2 = conversationSessionReducer(
      { conversations: [makeConversation('emptyActive')], activeConversationId: 'emptyActive' },
      { type: 'reopen', conversationId: 'other' }
    );
    assert.equal(next2.activeConversationId, 'other');
    assert.equal(next2.conversations.some((c) => c.id === 'emptyActive'), false);
  });

  test('clear resets state and unknown action returns the same state', () => {
    const state = { conversations: [makeConversation('c1')], activeConversationId: 'c1' };
    assert.deepEqual(conversationSessionReducer(state, { type: 'clear' }), { conversations: [], activeConversationId: null });
    assert.equal(conversationSessionReducer(state, { type: 'unknown' }), state);
  });
});
