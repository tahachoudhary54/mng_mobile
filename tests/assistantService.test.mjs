import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mapAssistantSources, askAssistant } from '../src/services/assistantService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('mapAssistantSources', () => {
  test('normalizes ids and names, drops invalid entries', () => {
    const sources = mapAssistantSources([
      { _id: 'a1', title: 'Passport' },
      { id: 'a2', name: 'Policy' },
      { documentId: 'a3' },
      { title: 'No id' },
      null,
    ]);
    assert.deepEqual(sources.map((s) => [s.id, s.name]), [
      ['a1', 'Passport'],
      ['a2', 'Policy'],
      ['a3', 'Untitled Document'],
    ]);
    assert.deepEqual(mapAssistantSources(null), []);
    assert.deepEqual(mapAssistantSources({}), []);
  });
});

describe('askAssistant', () => {
  test('rejects blank questions', async () => {
    await assert.rejects(() => askAssistant('tok', '   '), /Please enter a question/);
    await assert.rejects(() => askAssistant('tok', null), /Please enter a question/);
  });

  test('sends trimmed question with security token and normalizes response', async () => {
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(200, {
        answer: '  Your passport expires soon.  ',
        sources: [{ id: 'd1', title: 'Passport' }],
        requiresDocumentAccess: true,
        followUps: ['When?', '', 5],
        structuredItems: [
          { label: 'Passport', detail: 'Expires in 5 days' },
          { label: 'Bad' },
          null,
        ],
        actionCta: { label: 'Open', action: 'documents' },
      }),
    });

    const res = await askAssistant('auth-tok', '  When does my passport expire?  ', 'ai-tok');
    assert.equal(res.answer, 'Your passport expires soon.');
    assert.deepEqual(res.sources, [{ id: 'd1', documentId: 'd1', title: 'Passport', name: 'Passport' }]);
    assert.equal(res.requiresDocumentAccess, true);
    assert.deepEqual(res.followUps, ['When?']);
    assert.deepEqual(res.structuredItems, [{ label: 'Passport', detail: 'Expires in 5 days' }]);
    assert.deepEqual(res.actionCta, { label: 'Open', action: 'documents' });

    const call = fetchMock.calls[0];
    assert.equal(call.options.headers.Authorization, 'Bearer auth-tok');
    assert.equal(call.options.headers['X-Security-Token'], 'ai-tok');
    assert.deepEqual(JSON.parse(call.body), { question: 'When does my passport expire?' });
  });

  test('omits security header when no aiToken and filters invalid actionCta', async () => {
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(200, {
        answer: 'Hello',
        actionCta: { label: 123 },
      }),
    });
    const res = await askAssistant('auth-tok', 'Hi');
    assert.equal(res.actionCta, null);
    assert.deepEqual(res.sources, []);
    assert.deepEqual(res.followUps, []);
    assert.deepEqual(res.structuredItems, []);
    assert.equal(res.requiresDocumentAccess, false);
    assert.equal(fetchMock.calls[0].options.headers['X-Security-Token'], undefined);
  });

  test('throws when answer is missing or empty', async () => {
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(200, { answer: '   ' }),
    });
    await assert.rejects(() => askAssistant('t', 'Hi'), /empty response/i);
    fetchMock.restore();
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(200, {}),
    });
    await assert.rejects(() => askAssistant('t', 'Hi'), /empty response/i);
  });
});
