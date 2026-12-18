import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  assignDocumentIdentity,
  correctConsistencyOcr,
  fetchConsistencyReport,
  reopenConsistencyResolution,
  resolveConsistencyMismatch,
} from '../src/services/consistencyService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('consistencyService', () => {
  test('fetches the authenticated persisted consistency report', async () => {
    fetchMock = mockFetch({ 'GET /api/consistency': jsonResponse(200, { summary: { mismatchesDetected: 2 }, mismatches: [] }) });
    const result = await fetchConsistencyReport('token');
    assert.equal(result.summary.mismatchesDetected, 2);
    assert.equal(fetchMock.calls[0].options.headers.Authorization, 'Bearer token');
  });

  test('assigns document identity and persists resolution decisions', async () => {
    fetchMock = mockFetch({
      'PATCH /api/consistency/documents/doc%2F1/identity': jsonResponse(200, { ok: true }),
      'POST /api/consistency/resolutions': jsonResponse(201, { resolution: { id: 'r1' } }),
    });
    await assignDocumentIdentity('token', 'doc/1', { relation: 'father' });
    await resolveConsistencyMismatch('token', { documentIds: ['a', 'b'], fieldKey: 'fullName', resolutionType: 'genuine_discrepancy' });
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { relation: 'father' });
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { documentIds: ['a', 'b'], fieldKey: 'fullName', resolutionType: 'genuine_discrepancy' });
  });

  test('reopens saved resolutions and sends explicit OCR corrections', async () => {
    fetchMock = mockFetch({
      'POST /api/consistency/resolutions/r%2F1/reopen': jsonResponse(200, { ok: true }),
      'POST /api/consistency/documents/d1/correct-ocr': jsonResponse(200, { ok: true }),
    });
    await reopenConsistencyResolution('token', 'r/1', 'Review again');
    await correctConsistencyOcr('token', 'd1', { fieldKey: 'fullName', correctedValue: 'A Person', reason: 'Checked original' });
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { notes: 'Review again' });
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { fieldKey: 'fullName', correctedValue: 'A Person', reason: 'Checked original' });
  });
});
