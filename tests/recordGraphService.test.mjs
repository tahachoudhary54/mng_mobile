import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  EDGE_COLORS,
  EDGE_LABELS,
  GROUP_COLORS,
  fetchRelationshipGraph,
  linkDocuments,
  unlinkDocuments,
} from '../src/services/recordGraphService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('recordGraphService', () => {
  test('exposes edge and group constants', () => {
    for (const kind of Object.keys(EDGE_COLORS)) {
      assert.equal(typeof EDGE_LABELS[kind], 'string', kind);
    }
    assert.equal(EDGE_LABELS.manual, 'Manual link');
    assert.equal(EDGE_LABELS.vehicle, 'Same vehicle');
    assert.equal(EDGE_LABELS.reference, 'Shared ID');
    assert.equal(EDGE_LABELS.holder, 'Same holder');
    assert.equal(EDGE_LABELS.category, 'Related topic');
    assert.equal(EDGE_LABELS.folder, 'Same folder');
    for (const group of ['identity', 'vehicle', 'insurance', 'warranty', 'financial', 'other']) {
      assert.match(GROUP_COLORS[group], /^#[0-9A-Fa-f]{6}$/);
    }
  });

  test('normalizes graph nodes and edges with defaults', async () => {
    fetchMock = mockFetch({
      'GET /api/documents/relationship-graph': jsonResponse(200, {
        nodes: [
          { id: 1, title: 'Passport', docType: 'Identity', group: 'IDENTITY', folderId: 9 },
          { id: 2 },
        ],
        edges: [
          { source: 1, target: 2, kind: 'manual' },
          { id: 'e2', source: '2', target: '1', reason: 'Custom reason' },
        ],
      }),
    });
    const { nodes, edges } = await fetchRelationshipGraph('tok');
    assert.equal(nodes.length, 2);
    assert.equal(nodes[0].id, '1');
    assert.equal(nodes[0].groupId, undefined);
    assert.equal(nodes[0].group, 'identity');
    assert.equal(nodes[0].folderId, '9');
    assert.equal(nodes[0].folderName, 'Folder');
    assert.equal(nodes[1].title, 'Untitled Document');
    assert.equal(nodes[1].group, 'other');

    assert.equal(edges.length, 2);
    assert.equal(edges[0].id, '1:2:manual');
    assert.equal(edges[0].reason, 'Manual link');
    assert.equal(edges[1].id, 'e2');
    assert.equal(edges[1].kind, 'manual');
    assert.equal(edges[1].reason, 'Custom reason');
  });

  test('handles missing nodes/edges', async () => {
    fetchMock = mockFetch({ 'GET /api/documents/relationship-graph': jsonResponse(200, {}) });
    assert.deepEqual(await fetchRelationshipGraph('t'), { nodes: [], edges: [] });
  });

  test('link and unlink send correct requests', async () => {
    fetchMock = mockFetch({
      'POST /api/documents/d1/links': jsonResponse(200, { ok: true }),
      'DELETE /api/documents/d1/links/d2': jsonResponse(200, { ok: true }),
    });
    await linkDocuments('t', 'd1', 'd2');
    await unlinkDocuments('t', 'd1', 'd2');
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { targetDocumentId: 'd2' });
    assert.equal(fetchMock.calls[1].method, 'DELETE');
    assert.equal(fetchMock.calls[1].path, '/api/documents/d1/links/d2');
  });
});
