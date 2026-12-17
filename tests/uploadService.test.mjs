import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_UPLOAD_SIZE_BYTES,
  getMimeTypeFromFile,
  prepareUploadFile,
  buildEditableFieldsFromOcr,
  runDocumentOcr,
  uploadAndSaveDocument,
} from '../src/services/uploadService.js';
import { calls as manipulatorCalls } from './stubs/expo-image-manipulator.mjs';
import { files } from './stubs/expo-file-system.mjs';
import { jsonResponse, mockFetch } from './helpers.mjs';

const originalXhr = globalThis.XMLHttpRequest;

function installFakeXhr(responder) {
  const requests = [];
  globalThis.XMLHttpRequest = class FakeXHR {
    constructor() {
      requests.push(this);
      this.headers = {};
    }
    open(method, url) {
      this.method = method;
      this.url = url;
    }
    setRequestHeader(k, v) {
      this.headers[k] = v;
    }
    send(body) {
      this.body = body;
      responder(this);
    }
  };
  return requests;
}

afterEach(() => {
  globalThis.XMLHttpRequest = originalXhr;
  manipulatorCalls.length = 0;
  files.clear();
});

describe('getMimeTypeFromFile', () => {
  test('uses explicit mime type, then extension, then defaults to jpeg', () => {
    assert.equal(getMimeTypeFromFile({ mimeType: 'application/pdf' }), 'application/pdf');
    assert.equal(getMimeTypeFromFile({ mimeType: 'IMAGE/PNG' }), 'image/png');
    assert.equal(getMimeTypeFromFile({ name: 'Doc.PDF' }), 'application/pdf');
    assert.equal(getMimeTypeFromFile({ name: 'pic.png' }), 'image/png');
    assert.equal(getMimeTypeFromFile({ name: 'photo.jpg' }), 'image/jpeg');
    assert.equal(getMimeTypeFromFile({}), 'image/jpeg');
    assert.equal(getMimeTypeFromFile(null), 'image/jpeg');
  });
});

describe('prepareUploadFile', () => {
  test('passes PDFs through unchanged', async () => {
    const file = { uri: 'file://a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 5_000_000 };
    const prepared = await prepareUploadFile(file);
    assert.equal(prepared.uri, 'file://a.pdf');
    assert.equal(manipulatorCalls.length, 0);
  });

  test('keeps small images unchanged', async () => {
    const file = { uri: 'file://small.jpg', name: 'small.jpg', mimeType: 'image/jpeg', size: 100_000 };
    const prepared = await prepareUploadFile(file);
    assert.equal(prepared.uri, 'file://small.jpg');
    assert.equal(manipulatorCalls.length, 0);
  });

  test('compresses large images to JPEG and updates name', async () => {
    const file = { uri: 'file://big.png', name: 'big.png', mimeType: 'image/png', size: 3_000_000 };
    const prepared = await prepareUploadFile(file);
    assert.equal(manipulatorCalls.length, 1);
    assert.deepEqual(manipulatorCalls[0].actions, [{ resize: { width: 1400 } }]);
    assert.equal(manipulatorCalls[0].options.compress, 0.72);
    assert.equal(prepared.name, 'big.jpg');
    assert.equal(prepared.mimeType, 'image/jpeg');
    assert.match(prepared.uri, /_manipulated\.jpg$/);
  });

  test('compresses when size is unknown', async () => {
    const file = { uri: 'file://unknown.jpg', name: 'unknown.jpg', mimeType: 'image/jpeg' };
    await prepareUploadFile(file);
    assert.equal(manipulatorCalls.length, 1);
  });

  test('returns original file when there is no uri', async () => {
    const prepared = await prepareUploadFile({ name: 'a.pdf' });
    assert.equal(prepared.mimeType, 'application/pdf');
  });

  test('MAX_UPLOAD_SIZE_BYTES is 10 MB', () => {
    assert.equal(MAX_UPLOAD_SIZE_BYTES, 10 * 1024 * 1024);
  });
});

describe('buildEditableFieldsFromOcr', () => {
  test('builds title, doc type and optional extracted fields', () => {
    const { fields, extractedCount } = buildEditableFieldsFromOcr(
      {
        title: 'Aadhaar Card',
        docType: 'Identity',
        fields: {
          expiryDate: '2030-01-01',
          fullName: ' Asha Rao ',
          documentNumber: '1234',
          vehicleNumber: '',
          dateOfBirth: '1990-05-05',
          careOf: 'Suresh',
          age: 0,
          address: 'Pune',
        },
      },
      'fallback'
    );
    assert.equal(fields[0].value, 'Aadhaar Card');
    assert.equal(fields[1].value, 'Identity');
    const keys = fields.map((f) => f.key);
    assert.deepEqual(keys, [
      'title', 'docType', 'expiryDate', 'fullName', 'documentNumber',
      'dateOfBirth', 'careOf', 'age', 'address',
    ]);
    assert.equal(fields.find((f) => f.key === 'fullName').value, 'Asha Rao');
    assert.equal(fields.find((f) => f.key === 'age').value, '0');
    assert.equal(extractedCount, 6);
  });

  test('uses fallback title and defaults when OCR is empty', () => {
    const { fields, extractedCount } = buildEditableFieldsFromOcr(null, 'my doc');
    assert.deepEqual(fields.map((f) => f.key), ['title', 'docType']);
    assert.equal(fields[0].value, 'my doc');
    assert.equal(fields[1].value, 'Other');
    assert.equal(fields[0].required, true);
    assert.equal(extractedCount, 0);
  });
});

describe('OCR and document upload requests', () => {
  test('runDocumentOcr posts file and fileName as FormData', async () => {
    const requests = installFakeXhr((xhr) => {
      xhr.status = 200;
      xhr.responseText = JSON.stringify({ title: 'RC', docType: 'Vehicle', fields: {} });
      xhr.onload();
    });
    const res = await runDocumentOcr({ uri: 'file://rc.jpg', name: 'rc.jpg', mimeType: 'image/jpeg' }, 'tok');
    assert.equal(res.title, 'RC');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://api.mngwell.xyz/api/documents/ocr');
    assert.equal(requests[0].headers.Authorization, 'Bearer tok');
    assert.ok(requests[0].body instanceof FormData);
    assert.equal(requests[0].body.get('fileName'), 'rc.jpg');
  });

  test('uploadAndSaveDocument sends fields, custom fields and auto-confirms unconfirmed docs', async () => {
    const requests = installFakeXhr((xhr) => {
      xhr.status = 200;
      xhr.responseText = JSON.stringify({
        document: { _id: 'new1', title: 'My Doc', docType: 'Other', confirmed: false, extractedFields: {} },
      });
      xhr.onload();
    });
    const confirmMock = mockFetch({
      'PATCH /api/documents/new1/confirm': jsonResponse(200, {
        document: { _id: 'new1', folderId: 'f1', title: 'My Doc', docType: 'Other', confirmed: true, expiryDate: '2028-01-01' },
      }),
    });

    const saved = await uploadAndSaveDocument('tok', {
      file: { uri: 'file://a.jpg', name: 'a.jpg', mimeType: 'image/jpeg' },
      folderId: 'f1',
      title: ' My Doc ',
      docType: 'Other',
      expiryDate: '2028-01-01',
      fieldValues: {
        fullName: ' Asha ',
        address: ' Pune ',
        vehicleNumber: ' MH01 ',
        documentNumber: ' 99 ',
        dateOfBirth: ' 1990-01-01 ',
        age: ' 36 ',
      },
      customFields: [{ name: ' Policy ', value: ' P1 ' }, { name: ' ', value: 'skip' }],
      folderMap: new Map([['f1', 'My Folder']]),
    });

    assert.equal(saved.id, 'new1');
    assert.equal(saved.confirmed, true);
    assert.equal(saved.folderName, 'My Folder');
    assert.equal(saved.expiryDate, '2028-01-01');
    assert.equal(requests.length, 1);
    assert.equal(confirmMock.calls.length, 1);
    confirmMock.restore();

    const createBody = requests[0].body;
    assert.equal(createBody.get('title'), 'My Doc');
    assert.equal(createBody.get('folderId'), 'f1');
    assert.equal(createBody.get('expiryDate'), '2028-01-01');
    assert.equal(createBody.get('fullName'), 'Asha');
    assert.equal(createBody.get('address'), 'Pune');
    assert.equal(createBody.get('vehicleNumber'), 'MH01');
    assert.equal(createBody.get('documentNumber'), '99');
    assert.equal(createBody.get('dateOfBirth'), '1990-01-01');
    assert.equal(createBody.get('age'), '36');
    assert.deepEqual(JSON.parse(createBody.get('customFields')), [{ name: 'Policy', value: 'P1' }]);
    assert.equal(confirmMock.calls[0].method, 'PATCH');
  });

  test('uploadAndSaveDocument does not confirm already confirmed document', async () => {
    const requests = installFakeXhr((xhr) => {
      xhr.status = 200;
      xhr.responseText = JSON.stringify({
        document: { _id: 'c1', title: 'Done', confirmed: true },
      });
      xhr.onload();
    });
    const saved = await uploadAndSaveDocument('tok', {
      file: { uri: 'file://a.pdf', name: 'a.pdf' },
      title: 'Done',
      docType: 'Other',
      fieldValues: {},
    });
    assert.equal(saved.confirmed, true);
    assert.equal(requests.length, 1);
  });

  test('uploadAndSaveDocument still returns saved doc if confirm fails', async () => {
    installFakeXhr((xhr) => {
      xhr.status = 200;
      xhr.responseText = JSON.stringify({
        document: { _id: 's1', title: 'Partial', confirmed: false },
      });
      xhr.onload();
    });
    const confirmMock = mockFetch({
      'PATCH /api/documents/s1/confirm': jsonResponse(500, { error: 'Server error' }),
    });
    const saved = await uploadAndSaveDocument('tok', {
      file: { uri: 'file://a.jpg', name: 'a.jpg' },
      title: 'Partial',
      docType: 'Other',
      fieldValues: {},
    });
    assert.equal(saved.id, 's1');
    assert.equal(confirmMock.calls.length, 1);
    confirmMock.restore();
  });
});
