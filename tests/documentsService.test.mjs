import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapBackendDocument,
  mapBackendFolder,
  fetchDocumentsAndFolders,
  fetchDocumentById,
  fetchFoldersList,
  createFolder,
  renameFolder,
  deleteFolder,
  updateDocumentDetails,
  renewDocument,
  deleteDocument,
  subscribeDocumentsChanged,
  notifyDocumentsChanged,
} from '../src/services/documentsService.js';
import { ApiError } from '../src/services/apiClient.js';
import { jsonResponse, mockFetch, makeRawDoc } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

function isoOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('mapBackendDocument', () => {
  test('maps fields, folder name, PDF detection and extracted fields', () => {
    const folderMap = new Map([['f1', 'Identity']]);
    const mapped = mapBackendDocument(
      makeRawDoc({
        fileName: 'aadhaar.PDF',
        expiryDate: '2027-03-10T00:00:00.000Z',
        relatedDocumentIds: ['doc-related', 42],
        reminders: { days: [30, '7', 'bad'], email: false, inApp: true, whatsapp: true },
      }),
      folderMap
    );

    assert.equal(mapped.id, 'doc1');
    assert.equal(mapped.folderId, 'f1');
    assert.equal(mapped.folderName, 'Identity');
    assert.equal(mapped.name, 'Aadhaar Card');
    assert.equal(mapped.category, 'Identity');
    assert.equal(mapped.fileType, 'PDF');
    assert.equal(mapped.expiryDate, '2027-03-10');
    assert.equal(mapped.addedDate, '2026-01-05');
    assert.deepEqual(mapped.relatedDocumentIds, ['doc-related', '42']);
    assert.deepEqual(mapped.reminders, { days: [30, 7], email: false, inApp: true, whatsapp: true });
    assert.deepEqual(mapped.extractedFields, [
      { label: 'Full Name', value: 'Asha Rao' },
      { label: 'Document Number', value: '1234 5678 9012' },
    ]);
    assert.match(mapped.searchableText, /aadhaar card identity identity asha rao 1234 5678 9012/);
  });

  test('falls back to defaults for missing fields', () => {
    const mapped = mapBackendDocument({ id: 'x' });
    assert.equal(mapped.name, 'Untitled Document');
    assert.equal(mapped.docType, 'Other');
    assert.equal(mapped.folderName, 'Personal Folder');
    assert.equal(mapped.addedLabel, 'Recently added');
    assert.equal(mapped.expiryDate, null);
    assert.equal(mapped.expiryLabel, null);
    assert.equal(mapped.fileType, 'IMAGE');
    assert.deepEqual(mapped.relatedDocumentIds, []);
    assert.deepEqual(mapped.reminders, { days: [30, 7, 2], email: true, inApp: true, whatsapp: false });
  });

  test('classifies categories from docType and title', () => {
    const cases = [
      [{ docType: 'Passport' }, 'Identity'],
      [{ title: 'Health Insurance Policy' }, 'Insurance'],
      [{ title: 'Car RC Book' }, 'Vehicle'],
      [{ title: 'Fridge Warranty' }, 'Warranties'],
      [{ title: 'Electricity Bill' }, 'Financial'],
      [{ title: 'Recipe notes' }, 'Other'],
    ];
    for (const [input, expected] of cases) {
      assert.equal(mapBackendDocument({ id: 'd', ...input }).category, expected, JSON.stringify(input));
    }
  });

  test('computes status: archived, expired, expiring soon and active', () => {
    const base = { id: 'd' };
    assert.equal(mapBackendDocument({ ...base, status: 'archived', expiryDate: isoOffset(-5) }).status, 'Archived');
    assert.equal(mapBackendDocument({ ...base, expiryDate: isoOffset(-1) }).status, 'Expired');
    assert.equal(mapBackendDocument({ ...base, expiryDate: isoOffset(0) }).status, 'Expiring Soon');
    assert.equal(mapBackendDocument({ ...base, expiryDate: isoOffset(30) }).status, 'Expiring Soon');
    assert.equal(mapBackendDocument({ ...base, expiryDate: isoOffset(31) }).status, 'Active');
    assert.equal(mapBackendDocument({ ...base, expiryDate: 'not-a-date' }).status, 'Active');
    assert.equal(mapBackendDocument(base).status, 'Active');
  });

  test('deduplicates custom careOf field when careOf exists', () => {
    const mapped = mapBackendDocument(
      makeRawDoc({
        extractedFields: {
          careOf: 'Suresh Rao',
          customFields: [
            { name: 'c/o', value: 'Suresh Rao' },
            { name: 'Policy No', value: 'P-99' },
            { name: 'Empty', value: '' },
            { name: '', value: 'skip' },
          ],
        },
      })
    );
    assert.deepEqual(mapped.extractedFields, [
      { label: 'Care Of', value: 'Suresh Rao' },
      { label: 'Policy No', value: 'P-99' },
    ]);
  });
});

describe('mapBackendFolder', () => {
  test('normalizes folder data', () => {
    assert.deepEqual(
      mapBackendFolder({ _id: 'f1', name: 'Family', scope: 'family', fileCount: '3', fileLimit: 10 }),
      { id: 'f1', name: 'Family', scope: 'family', fileCount: 3, fileLimit: 10, createdAt: null }
    );
    assert.deepEqual(mapBackendFolder({ id: 'f2' }), {
      id: 'f2', name: 'Folder', scope: 'personal', fileCount: 0, fileLimit: null, createdAt: null,
    });
  });
});

describe('documents API flows', () => {
  test('fetchDocumentsAndFolders requires a token', async () => {
    await assert.rejects(() => fetchDocumentsAndFolders(''), (err) => err instanceof ApiError && err.status === 401);
    await assert.rejects(() => fetchFoldersList(null), (err) => err instanceof ApiError && err.status === 401);
  });

  test('fetchDocumentById preserves shared read-only metadata without a file URL', async () => {
    fetchMock = mockFetch({
      'GET /api/documents/shared-1': jsonResponse(200, {
        document: makeRawDoc({ _id: 'shared-1', title: 'Passport', fileUrl: null, sharedReadOnly: true, sharedBy: 'Asha' }),
      }),
    });
    const document = await fetchDocumentById('tok', 'shared-1', 'Shared folder');
    assert.equal(document.id, 'shared-1');
    assert.equal(document.name, 'Passport');
    assert.equal(document.folderName, 'Shared folder');
    assert.equal(document.sharedReadOnly, true);
    assert.equal(document.sharedBy, 'Asha');
    assert.equal(document.fileUrl, null);
  });

  test('fetchDocumentsAndFolders joins folders and docs', async () => {
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, {
        documents: [makeRawDoc({ _id: 'd1', folderId: 'f1' }), makeRawDoc({ _id: 'd2', folderId: 'missing', title: 'Other' })],
        mismatches: [{ field: 'fullName' }],
      }),
      'GET /api/folders': jsonResponse(200, {
        folders: [{ _id: 'f1', name: 'Docs' }],
        planId: 'premium',
      }),
    });
    const res = await fetchDocumentsAndFolders('tok');
    assert.equal(res.documents.length, 2);
    assert.equal(res.documents[0].folderName, 'Docs');
    assert.equal(res.documents[1].folderName, 'Personal Folder');
    assert.equal(res.folders.length, 1);
    assert.equal(res.planId, 'premium');
    assert.deepEqual(res.mismatches, [{ field: 'fullName' }]);
  });

  test('folder CRUD flow calls correct methods and endpoints', async () => {
    fetchMock = mockFetch({
      'GET /api/folders': jsonResponse(200, { folders: [{ id: 'f1', name: 'A' }] }),
      'POST /api/folders': jsonResponse(201, { folder: { id: 'f2', name: 'New', scope: 'personal' } }),
      'PATCH /api/folders/f2': jsonResponse(200, { folder: { id: 'f2', name: 'Renamed' } }),
      'DELETE /api/folders/f2': jsonResponse(200, { ok: true }),
    });
    assert.deepEqual(await fetchFoldersList('t'), { folders: [{ id: 'f1', name: 'A', scope: 'personal', fileCount: 0, fileLimit: null, createdAt: null }], planId: 'free' });
    assert.equal((await createFolder('t', { name: 'New' })).name, 'New');
    assert.equal((await renameFolder('t', 'f2', 'Renamed')).name, 'Renamed');
    assert.deepEqual(await deleteFolder('t', 'f2'), { ok: true });
    const createCall = fetchMock.calls.find((c) => c.method === 'POST');
    assert.deepEqual(JSON.parse(createCall.body), { name: 'New', scope: 'personal' });
    const renameCall = fetchMock.calls.find((c) => c.method === 'PATCH');
    assert.deepEqual(JSON.parse(renameCall.body), { name: 'Renamed' });
  });

  test('updateDocumentDetails sends confirm PATCH and maps response', async () => {
    fetchMock = mockFetch({
      'PATCH /api/documents/d1/confirm': jsonResponse(200, {
        document: makeRawDoc({ title: 'Updated', expiryDate: '2028-01-01' }),
      }),
    });
    const mapped = await updateDocumentDetails('t', 'd1', { title: 'Updated', expiryDate: '2028-01-01', extractedFields: { fullName: 'X' } });
    assert.equal(mapped.name, 'Updated');
    assert.equal(mapped.expiryDate, '2028-01-01');
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), {
      title: 'Updated',
      expiryDate: '2028-01-01',
      extractedFields: { fullName: 'X' },
    });
  });

  test('renewDocument maps renewed doc and sends newTitle only when present', async () => {
    fetchMock = mockFetch({
      'POST /api/documents/d1/renew': jsonResponse(200, {
        renewedDocument: makeRawDoc({ _id: 'd2', title: 'Aadhaar 2028' }),
        archivedDocumentId: 'd1',
      }),
    });
    const res = await renewDocument('t', 'd1', { newTitle: 'Aadhaar 2028', newExpiryDate: ' 2028-12-31 ' });
    assert.equal(res.renewedDocument.id, 'd2');
    assert.equal(res.archivedDocumentId, 'd1');
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { newExpiryDate: '2028-12-31', newTitle: 'Aadhaar 2028' });

    fetchMock.restore();
    fetchMock = mockFetch({
      'POST /api/documents/d1/renew': jsonResponse(200, {}),
    });
    const res2 = await renewDocument('t', 'd1', { newTitle: '  ', newExpiryDate: '2029-01-01' });
    assert.equal(res2.renewedDocument, null);
    assert.equal(res2.archivedDocumentId, 'd1');
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { newExpiryDate: '2029-01-01' });
  });

  test('deleteDocument notifies subscribers and isolates listener errors', async () => {
    fetchMock = mockFetch({ 'DELETE /api/documents/d9': jsonResponse(200, { ok: true }) });
    const events = [];
    const unsub1 = subscribeDocumentsChanged((e) => events.push(e));
    const unsub2 = subscribeDocumentsChanged(() => { throw new Error('listener bug'); });
    await deleteDocument('t', 'd9');
    assert.deepEqual(events, [{ type: 'deleted', id: 'd9' }]);
    unsub1();
    unsub2();
    notifyDocumentsChanged({ type: 'deleted', id: 'd9' });
    assert.equal(events.length, 1);
  });
});
