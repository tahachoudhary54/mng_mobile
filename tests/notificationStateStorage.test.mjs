import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getNotificationLocalState, saveNotificationLocalState } from '../src/services/notificationStateStorage.js';
import { files } from './stubs/expo-file-system.mjs';

beforeEach(() => {
  files.clear();
});

describe('notificationStateStorage', () => {
  test('returns empty state when no file exists', async () => {
    assert.deepEqual(await getNotificationLocalState('u1'), { readIds: [], dismissedIds: [] });
    assert.deepEqual(await getNotificationLocalState(), { readIds: [], dismissedIds: [] });
  });

  test('saves deduplicated state and reads it back per user', async () => {
    await saveNotificationLocalState('u1', {
      readIds: ['a', 'a', 'b'],
      dismissedIds: ['x', 'x'],
    });
    assert.deepEqual(await getNotificationLocalState('u1'), {
      readIds: ['a', 'b'],
      dismissedIds: ['x'],
    });
    assert.deepEqual(await getNotificationLocalState('u2'), { readIds: [], dismissedIds: [] });

    const stored = [...files.values()][0];
    const parsed = JSON.parse(stored);
    assert.ok(parsed.updatedAt);
  });

  test('sanitizes user ids in file names and caps stored ids at 300', async () => {
    const readIds = Array.from({ length: 350 }, (_, i) => `id-${i}`);
    await saveNotificationLocalState('user/../bad id', { readIds, dismissedIds: [] });
    const state = await getNotificationLocalState('user/../bad id');
    assert.equal(state.readIds.length, 300);
    assert.equal(state.readIds[0], 'id-50');
    assert.equal(state.readIds[299], 'id-349');
  });

  test('handles corrupt JSON gracefully', async () => {
    await saveNotificationLocalState('u1', { readIds: ['a'], dismissedIds: [] });
    const key = [...files.keys()][0];
    files.set(key, '{corrupted');
    assert.deepEqual(await getNotificationLocalState('u1'), { readIds: [], dismissedIds: [] });
  });
});
