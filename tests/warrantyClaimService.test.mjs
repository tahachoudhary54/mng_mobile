import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAIM_STATUSES,
  isWarrantyEligibleDocument,
  fetchWarrantyClaimsOverview,
  assessWarrantyClaim,
  generateClaimLetter,
  createWarrantyClaim,
  updateWarrantyClaim,
  uploadSupportingAttachment,
} from '../src/services/warrantyClaimService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('isWarrantyEligibleDocument', () => {
  test('accepts warranty-like active documents', () => {
    assert.equal(isWarrantyEligibleDocument({ status: 'active', docType: 'Warranty', title: 'TV' }), true);
    assert.equal(isWarrantyEligibleDocument({ status: 'Active', category: 'Warranties' }), true);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Laptop invoice' }), true);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Fridge bill' }), true);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Warranty Invoice' }), true);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', docType: 'Warranty', title: 'Laptop Invoice' }), true);
  });

  test('rejects archived, missing and unrelated documents', () => {
    assert.equal(isWarrantyEligibleDocument(null), false);
    assert.equal(isWarrantyEligibleDocument({ status: 'archived', docType: 'Warranty' }), false);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Passport', docType: 'Identity' }), false);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Electricity Bill' }), false);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Water Bill' }), false);
    assert.equal(isWarrantyEligibleDocument({ status: 'active', title: 'Mac charger' }), false);
  });

  test('uses mapped category when docType is Other', () => {
    assert.equal(
      isWarrantyEligibleDocument({ status: 'active', docType: 'Other', category: 'Warranties', title: 'New Doc' }),
      true
    );
  });
});

describe('warranty claim validation', () => {
  test('exposes the expected claim statuses', () => {
    assert.deepEqual(CLAIM_STATUSES, [
      'Draft', 'Ready to Submit', 'Submitted', 'Under Review',
      'Service Visit Scheduled', 'Resolved', 'Rejected', 'Closed',
    ]);
  });

  test('assess and letter require a document id', async () => {
    await assert.rejects(() => assessWarrantyClaim('t', {}), /select a warranty product document/);
    await assert.rejects(() => generateClaimLetter('t', { documentId: '' }), /select a warranty product document/);
  });

  test('update requires claim id', async () => {
    await assert.rejects(() => updateWarrantyClaim('t', '', {}), /Claim ID is required/);
  });
});

describe('warranty claim API flows', () => {
  test('fetchWarrantyClaimsOverview handles missing arrays', async () => {
    fetchMock = mockFetch({ 'GET /api/warranty-claims': jsonResponse(200, { claims: [{ id: 'c1' }] }) });
    assert.deepEqual(await fetchWarrantyClaimsOverview('t'), { claims: [{ id: 'c1' }], eligibleDocuments: [] });
    fetchMock.restore();
    fetchMock = mockFetch({ 'GET /api/warranty-claims': jsonResponse(200, {}) });
    assert.deepEqual(await fetchWarrantyClaimsOverview('t'), { claims: [], eligibleDocuments: [] });
  });

  test('assess sends trimmed fields', async () => {
    fetchMock = mockFetch({
      'POST /api/warranty-claims/assess': jsonResponse(200, { assessment: 'ok' }),
    });
    const res = await assessWarrantyClaim('t', {
      documentId: 'doc1', issueDescription: '  screen broken ', brand: ' Sony ', modelNumber: ' X1 ', serialNumber: ' S1 ', purchaseDate: ' 2025-01-01 ',
    });
    assert.deepEqual(res, { assessment: 'ok' });
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), {
      documentId: 'doc1', issueDescription: 'screen broken', brand: 'Sony', modelNumber: 'X1', serialNumber: 'S1', purchaseDate: '2025-01-01',
    });
  });

  test('generateClaimLetter sends trimmed fields', async () => {
    fetchMock = mockFetch({
      'POST /api/warranty-claims/letter': jsonResponse(200, { letter: 'Dear...' }),
    });
    const res = await generateClaimLetter('t', { documentId: 'doc1', brand: 'Sony', issueDescription: ' broken ' });
    assert.deepEqual(res, { letter: 'Dear...' });
    assert.equal(JSON.parse(fetchMock.calls[0].body).issueDescription, 'broken');
  });

  test('create and update return claim or null', async () => {
    fetchMock = mockFetch({
      'POST /api/warranty-claims': jsonResponse(201, { claim: { id: 'c1', status: 'Submitted' } }),
      'PATCH /api/warranty-claims/c1': jsonResponse(200, { claim: { id: 'c1', status: 'Resolved' } }),
    });
    assert.deepEqual(await createWarrantyClaim('t', { status: 'Submitted', confirmSubmit: true }), { id: 'c1', status: 'Submitted' });
    assert.deepEqual(await updateWarrantyClaim('t', 'c1', { status: 'Resolved' }), { id: 'c1', status: 'Resolved' });

    fetchMock.restore();
    fetchMock = mockFetch({ 'PATCH /api/warranty-claims/c2': jsonResponse(200, {}) });
    assert.equal(await updateWarrantyClaim('t', 'c2', {}), null);
  });
});

describe('uploadSupportingAttachment validation', () => {
  test('rejects missing file, bad mime and oversized file', async () => {
    await assert.rejects(() => uploadSupportingAttachment('t', {}), /No file selected/);
    await assert.rejects(
      () => uploadSupportingAttachment('t', { file: { uri: 'file://a.txt', name: 'a.txt', mimeType: 'text/plain' } }),
      /Unsupported file type/
    );
    await assert.rejects(
      () => uploadSupportingAttachment('t', { file: { uri: 'file://a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 11 * 1024 * 1024 } }),
      /10 MB upload limit/
    );
  });
});
