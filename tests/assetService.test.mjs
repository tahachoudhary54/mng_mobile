import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchUserAssets } from '../src/services/assetService.js';
import { jsonResponse, mockFetch, makeRawDoc } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

function mockDocs(docs) {
  return mockFetch({
    'GET /api/documents': jsonResponse(200, { documents: docs }),
    'GET /api/folders': jsonResponse(200, { folders: [{ _id: 'f1', name: 'Assets' }] }),
  });
}

describe('fetchUserAssets', () => {
  test('derives assets from vehicle and warranty docs, ignoring unrelated and archived', async () => {
    fetchMock = mockDocs([
      makeRawDoc({ _id: 'v1', title: 'Registration Record', docType: 'Other', extractedFields: { vehicleNumber: 'KA01AB1234' } }),
      makeRawDoc({ _id: 'w1', title: 'TV Warranty', docType: 'Warranty', extractedFields: { documentNumber: 'INV-99' }, expiryDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10) }),
      makeRawDoc({ _id: 'p1', title: 'House Rent Agreement', docType: 'Rent' }),
      makeRawDoc({ _id: 'i1', title: 'Passport', docType: 'Identity', extractedFields: {} }),
      makeRawDoc({ _id: 'a1', title: 'Old Laptop Warranty', docType: 'Warranty', status: 'archived' }),
    ]);

    const assets = await fetchUserAssets('tok');
    const byId = Object.fromEntries(assets.map((a) => [a.id, a]));

    assert.equal(assets.length, 3);
    assert.equal(byId.v1.category, 'Vehicles');
    assert.equal(byId.v1.details, 'Reg: KA01AB1234');
    assert.equal(byId.v1.warrantyStatus, 'No expiry set');
    assert.deepEqual(byId.w1.category, 'Electronics');
    assert.equal(byId.w1.details, 'Warranty · Ref: INV-99');
    assert.equal(byId.w1.warrantyStatus, 'Expiring Soon');
    assert.equal(byId.p1.category, 'Property');
    assert.equal(byId.p1.details, 'Rent · Ref: 1234 5678 9012');
    assert.equal(byId.a1, undefined);
    assert.equal(byId.i1, undefined);
  });

  test('includes linked related documents when relatedDocumentIds exist', async () => {
    fetchMock = mockDocs([
      makeRawDoc({ _id: 'w1', title: 'Laptop Warranty', docType: 'Warranty', relatedDocumentIds: ['bill1', 'missing', 'w1', 'bill1'] }),
      makeRawDoc({ _id: 'bill1', title: 'Laptop Bill', docType: 'Financial' }),
    ]);
    const assets = await fetchUserAssets('tok');
    // Both Laptop Warranty and "Laptop Bill" are relevant asset records.
    assert.equal(assets.length, 2);
    const warranty = assets.find((a) => a.id === 'w1');
    assert.deepEqual(warranty.relatedDocuments.map((d) => d.id), ['w1', 'bill1']);
  });
});
