import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchDashboardData, mapBackendDocument } from '../src/services/dashboardService.js';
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

describe('fetchDashboardData', () => {
  test('rejects without token', async () => {
    await assert.rejects(() => fetchDashboardData(null), (err) => err.status === 401);
  });

  test('builds overview stats, needs attention and upcoming dates', async () => {
    const docs = [
      makeRawDoc({ _id: 'expired', title: 'Old Policy', expiryDate: isoOffset(-3) }),
      makeRawDoc({ _id: 'soon', title: 'Car PUC', docType: 'Vehicle', expiryDate: isoOffset(5) }),
      makeRawDoc({ _id: 'today', title: 'Bill', expiryDate: isoOffset(0) }),
      makeRawDoc({ _id: 'later', title: 'Passport', docType: 'Identity', expiryDate: isoOffset(60) }),
      makeRawDoc({ _id: 'unconfirmed', title: 'New Doc', confirmed: false }),
      makeRawDoc({ _id: 'archived', title: 'Archived', status: 'archived', expiryDate: isoOffset(-10) }),
    ];
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, {
        documents: docs,
        mismatches: [{ field: 'fullName', entries: [{ docId: 'later' }, { docId: 'soon' }] }],
      }),
      'GET /api/folders': jsonResponse(200, { folders: [{ _id: 'f1', name: 'My Folder' }] }),
      'GET /api/notifications': jsonResponse(200, {
        expiryReminders: [{ id: 'r1', title: 'Extra Reminder', expiryDate: isoOffset(2), daysLeft: 2 }],
      }),
    });

    const data = await fetchDashboardData('tok');
    assert.equal(data.isNewUser, false);
    assert.equal(data.alertCount, 1);
    assert.equal(data.partialWarning, '');

    const stats = Object.fromEntries(data.overview.map((s) => [s.id, s.value]));
    assert.deepEqual(stats, {
      'total-documents': '6',
      'active-records': '5',
      'expiring-soon': '2',
      'needs-attention': '5',
    });

    const attentionIds = data.needsAttention.map((i) => i.id);
    // Sort by priority first, then earliest days left within the priority.
    assert.deepEqual(attentionIds, [
      'expired-expired',
      'expiring-today',
      'expiring-soon',
      'unconfirmed-unconfirmed',
      'mismatch-fullName',
    ]);
    const byId = Object.fromEntries(data.needsAttention.map((i) => [i.id, i]));
    assert.equal(byId['expired-expired'].status, 'Expired');
    assert.match(byId['expired-expired'].explanation, /Expired 3 days ago/);
    assert.equal(byId['expiring-today'].status, 'Urgent');
    assert.equal(byId['expiring-today'].explanation, 'Expires today. Take action to renew on time.');
    // <= 7 days left is "Urgent" in buildNeedsAttention.
    assert.equal(byId['expiring-soon'].status, 'Urgent');
    assert.equal(byId['expiring-soon'].explanation, 'Expires in 5 days.');
    assert.equal(byId['unconfirmed-unconfirmed'].status, 'Confirm');
    assert.equal(byId['unconfirmed-unconfirmed'].daysLeft, null);
    assert.equal(byId['mismatch-fullName'].daysLeft, 60);
    assert.equal(byId['mismatch-fullName'].document.id, 'later');

    const upcomingTitles = data.upcomingDates.map((u) => u.title);
    assert.ok(upcomingTitles.includes('Extra Reminder'));
    assert.ok(upcomingTitles.includes('Bill'));
    assert.ok(!upcomingTitles.includes('Old Policy'));
    assert.ok(!upcomingTitles.includes('Archived'));
    const first = data.upcomingDates[0];
    assert.equal(first.daysLeft, 0);
    assert.equal(first.status, 'Due Today');
    // sorted ascending by daysLeft
    for (let i = 1; i < data.upcomingDates.length; i++) {
      assert.ok(data.upcomingDates[i].daysLeft >= data.upcomingDates[i - 1].daysLeft);
    }
  });

  test('flags new user when there are no documents', async () => {
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, { documents: [] }),
      'GET /api/folders': jsonResponse(200, { folders: [] }),
      'GET /api/notifications': jsonResponse(200, { expiryReminders: [] }),
    });
    const data = await fetchDashboardData('tok');
    assert.equal(data.isNewUser, true);
    assert.equal(data.needsAttention.length, 0);
    assert.equal(data.upcomingDates.length, 0);
  });

  test('keeps dashboard alive when folders/notifications fail, with warning', async () => {
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, { documents: [] }),
      'GET /api/folders': jsonResponse(500, {}),
      'GET /api/notifications': jsonResponse(500, {}),
    });
    const data = await fetchDashboardData('tok');
    assert.equal(data.partialWarning, 'Folder names could not be loaded. Reminder alerts could not be refreshed.');
  });

  test('propagates 401 from any endpoint and fails when documents fail', async () => {
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, { documents: [] }),
      'GET /api/folders': jsonResponse(401, {}),
      'GET /api/notifications': jsonResponse(200, {}),
    });
    await assert.rejects(() => fetchDashboardData('tok'), (err) => err.status === 401);

    fetchMock.restore();
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(500, {}),
      'GET /api/folders': jsonResponse(200, {}),
      'GET /api/notifications': jsonResponse(200, {}),
    });
    await assert.rejects(() => fetchDashboardData('tok'), (err) => err.status === 500);
  });

  test('maps backend doc status as Archived/Active', () => {
    const mapped = mapBackendDocument(
      makeRawDoc({ status: 'archived', expiryDate: '2026-01-01', fileName: 'x.pdf' }),
      new Map()
    );
    assert.equal(mapped.status, 'Archived');
    assert.equal(mapped.fileType, 'PDF');
    assert.equal(mapped.category, 'Identity');
  });
});

test('orders expiring needs-attention documents by days left', async () => {
  fetchMock = mockFetch({
    'GET /api/documents': jsonResponse(200, {
      documents: [
        makeRawDoc({ _id: 'later', title: 'Expires Later', expiryDate: isoOffset(20) }),
        makeRawDoc({ _id: 'sooner', title: 'Expires Sooner', expiryDate: isoOffset(3) }),
      ],
    }),
    'GET /api/folders': jsonResponse(200, { folders: [] }),
    'GET /api/notifications': jsonResponse(200, { expiryReminders: [] }),
  });

  const data = await fetchDashboardData('tok');
  const expiring = data.needsAttention.filter((item) => item.priority === 1);
  assert.deepEqual(expiring.map((item) => [item.id, item.daysLeft]), [
    ['expiring-sooner', 3],
    ['expiring-later', 20],
  ]);
});
