import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as admin from '../src/services/adminService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('admin overview, search and users', () => {
  test('fetchAdminOverview maps metrics, currency list and recent activity (max 5)', async () => {
    const activity = Array.from({ length: 7 }, (_, i) => ({
      _id: `a${i}`, action: 'user.updated', summary: i === 0 ? 'Suspended user' : '', adminName: 'Root', createdAt: '2026-05-01T10:00:00Z',
    }));
    fetchMock = mockFetch({
      'GET /api/admin/overview': jsonResponse(200, {
        metrics: {
          totalUsers: 12,
          activeUsers: 10,
          suspendedUsers: 2,
          freeUsers: 8,
          premiumUsers: 4,
          activeSubscriptions: 3,
          totalInvoices: 5,
          pendingPayments: 1,
          collectedRevenueByCurrency: [{ currency: 'INR', amount: 4000 }, { currency: 'usd', amount: 10.5 }],
        },
        recentActivity: activity,
      }),
    });
    const res = await admin.fetchAdminOverview('tok');
    assert.equal(res.metrics.totalUsers, 12);
    assert.equal(res.metrics.collectedRevenueLabel, '₹4000 · USD 10.50');
    assert.equal(res.recentActivity.length, 5);
    assert.equal(res.recentActivity[0].summary, 'Suspended user');
    assert.equal(res.recentActivity[0].actor, 'Root');
    assert.equal(res.metrics.pendingPayments, 1);
  });

  test('fetchAdminOverview defaults when payload is empty', async () => {
    fetchMock = mockFetch({ 'GET /api/admin/overview': jsonResponse(200, {}) });
    const res = await admin.fetchAdminOverview('tok');
    assert.equal(res.metrics.collectedRevenueLabel, '₹0');
    assert.deepEqual(res.recentActivity, []);
  });

  test('searchAdminRecords skips short queries and maps results', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/search?q=asha': jsonResponse(200, {
        results: [{ id: 1, type: 'user', title: 'Asha', subtitle: 'asha@example.com', searchTerm: 'asha' }],
      }),
    });
    assert.deepEqual(await admin.searchAdminRecords('tok', ' a '), []);
    assert.equal(fetchMock.calls.length, 0);
    const results = await admin.searchAdminRecords('tok', ' asha ');
    assert.deepEqual(results, [{ id: '1', type: 'user', title: 'Asha', subtitle: 'asha@example.com', searchTerm: 'asha' }]);
  });

  test('fetchAdminUsers sends filters/pagination and maps users', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/users?q=asha&status=active&plan=premium&page=2&limit=10': jsonResponse(200, {
        users: [
          { _id: 'u1', name: 'Asha Rao', email: 'a@b.com', planId: 'premium', status: 'active', documentCount: '4', folderCount: 2, createdAt: '2026-01-01T00:00:00Z' },
          { id: 'u2', name: 'Single', planId: 'weird', status: 'weird' },
        ],
        page: 2, limit: 10, total: 15,
      }),
    });
    const res = await admin.fetchAdminUsers('tok', { q: ' asha ', status: 'active', plan: 'premium', page: 2, limit: 10 });
    assert.equal(res.total, 15);
    assert.equal(res.users[0].initials, 'AR');
    assert.equal(res.users[0].documentCount, 4);
    assert.equal(res.users[1].initials, 'SI');
    assert.equal(res.users[1].planId, 'free');
    assert.equal(res.users[1].status, 'active');
    assert.equal(res.users[1].name, 'Single');
  });

  test('fetchAdminUsers ignores invalid filter values', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/users?page=1&limit=20': jsonResponse(200, { users: [] }),
    });
    const res = await admin.fetchAdminUsers('tok', { status: 'bad', plan: 'bad' });
    assert.deepEqual(res, { users: [], page: 1, limit: 20, total: 0 });
  });

  test('fetchAdminUserDetails and updateAdminUserStatus map user and invoices', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/users/u1': jsonResponse(200, {
        user: { _id: 'u1', name: 'Asha', planId: 'premium' },
        invoices: [
          { _id: 'inv1', invoiceNumber: 'INV-9', planId: 'premium', paymentStatus: 'confirmed', totalAmount: 999, paidAt: '2026-02-01' },
          { id: 'inv2', status: 'pending' },
        ],
      }),
      'PATCH /api/admin/users/u1/status': jsonResponse(200, { user: { _id: 'u1', name: 'Asha', status: 'suspended' } }),
    });
    const details = await admin.fetchAdminUserDetails('tok', 'u1');
    assert.equal(details.user.id, 'u1');
    assert.equal(details.invoices.length, 2);
    assert.equal(details.invoices[0].status, 'Paid');
    assert.equal(details.invoices[0].amountLabel, '₹999');
    assert.equal(details.invoices[1].status, 'pending');
    assert.equal(details.invoices[1].amountLabel, '₹0');

    const updated = await admin.updateAdminUserStatus('tok', 'u1', 'suspended');
    assert.equal(updated.status, 'suspended');
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { status: 'suspended' });

    fetchMock.restore();
    fetchMock = mockFetch({ 'GET /api/admin/users/missing': jsonResponse(200, {}) });
    assert.deepEqual(await admin.fetchAdminUserDetails('tok', 'missing'), { user: null, invoices: [] });
    fetchMock.restore();
    fetchMock = mockFetch({ 'PATCH /api/admin/users/u2/status': jsonResponse(200, {}) });
    assert.equal(await admin.updateAdminUserStatus('tok', 'u2', 'active'), null);
  });
});

describe('admin invoices', () => {
  test('fetchAdminInvoices maps filters, amounts and customer data', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/invoices?q=asha': jsonResponse(200, {
        invoices: [
          { _id: '1234567890', status: 'paid', amount: 500, taxAmount: 90, currency: 'INR', userId: { name: 'Asha', email: 'a@b.com' } },
          { _id: '2', status: 'cancelled', totalAmount: 100, paymentStatus: 'failed' },
          { id: '3', status: 'draft' },
        ],
      }),
    });
    const invoices = await admin.fetchAdminInvoices('tok', { q: ' asha ' });
    assert.equal(invoices.length, 3);
    assert.equal(invoices[0].invoiceNumber, 'INV-567890');
    assert.equal(invoices[0].totalAmount, 590);
    assert.equal(invoices[0].amountLabel, '₹590');
    assert.equal(invoices[0].filterCategory, 'Paid');
    assert.equal(invoices[0].customerName, 'Asha');
    assert.equal(invoices[1].filterCategory, 'Failed');
    assert.equal(invoices[2].filterCategory, 'Pending');
    assert.equal(invoices[2].customerName, 'MngWell User');
  });

  test('createAdminInvoice and updateAdminInvoiceStatus return mapped results', async () => {
    fetchMock = mockFetch({
      'POST /api/admin/invoices': jsonResponse(201, { invoice: { _id: 'i9', status: 'draft', amount: 100 } }),
      'PATCH /api/admin/invoices/i9': jsonResponse(200, { invoice: { _id: 'i9', status: 'paid', totalAmount: 100 } }),
    });
    const created = await admin.createAdminInvoice('tok', { amount: 100 });
    assert.equal(created.id, 'i9');
    const updated = await admin.updateAdminInvoiceStatus('tok', 'i9', { status: 'paid' });
    assert.equal(updated.filterCategory, 'Paid');
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { status: 'paid' });
  });
});

describe('admin plans, guides, announcements', () => {
  test('fetchAdminPlans and updateAdminPlans normalize catalog', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/plans': jsonResponse(200, {
        plans: {
          free: { name: 'Free', price: 0, features: ['A'] },
          premium: { name: 'Premium', price: 999, features: ['B'] },
        },
        revision: 3,
        history: [{ revision: 2 }],
        subscribers: { free: 10, premium: 5 },
      }),
      'PUT /api/admin/plans': jsonResponse(200, {
        plans: { free: { name: 'Free', price: 0 }, premium: { name: 'Premium Plus', price: 1299 } },
        revision: 4,
        history: [],
      }),
    });
    const res = await admin.fetchAdminPlans('tok');
    assert.equal(res.revision, 3);
    assert.equal(res.plansList.length, 2);
    assert.equal(res.plansMap.premium.price, 999);
    assert.equal(res.subscribers.premium, 5);
    assert.equal(res.history.length, 1);

    const updated = await admin.updateAdminPlans('tok', { free: { name: 'Free' }, premium: { name: 'Premium Plus' } });
    assert.equal(updated.revision, 4);
    assert.equal(updated.plansMap.premium.name, 'Premium Plus');
    assert.ok(JSON.parse(fetchMock.calls[1].body).plans);
  });

  test('fetchAdminGuides, create, update, delete', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/guides?q=passport': jsonResponse(200, {
        guides: [{ _id: 'g1', title: 'Passport', published: true, steps: ['One', { text: 'Two' }, { text: '' }], requiredDocuments: ['Doc', ''], officialLinks: [{ label: 'L', url: ' u ' }, { label: 'bad' }], lastVerifiedAt: '2026-01-02T00:00:00Z' }],
      }),
      'POST /api/admin/guides': jsonResponse(201, { guide: { _id: 'g2', title: 'New' } }),
      'PUT /api/admin/guides/g2': jsonResponse(200, { guide: { _id: 'g2', title: 'Edited' } }),
      'DELETE /api/admin/guides/g2': jsonResponse(200, { ok: true }),
    });
    const guides = await admin.fetchAdminGuides('tok', { q: ' passport ' });
    assert.equal(guides.length, 1);
    assert.equal(guides[0].steps.length, 2);
    assert.deepEqual(guides[0].requiredDocuments, ['Doc']);
    assert.deepEqual(guides[0].officialLinks, [{ label: 'L', url: 'u' }]);
    assert.equal(guides[0].lastVerifiedAt, '2026-01-02');

    assert.equal((await admin.createAdminGuide('tok', { title: 'New' })).id, 'g2');
    assert.equal((await admin.updateAdminGuide('tok', 'g2', { title: 'Edited' })).title, 'Edited');
    assert.deepEqual(await admin.deleteAdminGuide('tok', 'g2'), { ok: true });
  });

  test('fetchAdminGuides without query uses plain path', async () => {
    fetchMock = mockFetch({ 'GET /api/admin/guides': jsonResponse(200, {}) });
    assert.deepEqual(await admin.fetchAdminGuides('tok'), []);
    fetchMock.restore();
    fetchMock = mockFetch({ 'POST /api/admin/guides': jsonResponse(201, {}) });
    assert.equal(await admin.createAdminGuide('tok', {}), null);
  });

  test('announcements fetch and create', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/announcements': jsonResponse(200, {
        announcements: [{ _id: 'a1', title: 'T', type: 'maintenance', audience: 'premium', sentCount: 4, createdBy: { name: 'Root', email: 'r@x.com' }, publishedAt: '2026-04-01T00:00:00Z' }],
      }),
      'POST /api/admin/announcements': jsonResponse(201, { announcement: { _id: 'a2', title: 'New' }, recipientCount: 5 }),
    });
    const list = await admin.fetchAdminAnnouncements('tok');
    assert.equal(list[0].typeLabel, 'Maintenance');
    assert.equal(list[0].audienceLabel, 'Premium Plan');
    assert.equal(list[0].createdByName, 'Root');
    const created = await admin.createAdminAnnouncement('tok', { title: 'New' });
    assert.equal(created.announcement.id, 'a2');
    assert.equal(created.recipientCount, 5);
    assert.equal(created.delivery, 'in_app');
  });
});

describe('admin WhatsApp, support, activity and settings', () => {
  test('WhatsApp status, QR, reconnect, disconnect, test, logs, reminders, run', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/whatsapp/status': jsonResponse(200, { connected: true }),
      'GET /api/admin/whatsapp/qr': jsonResponse(200, { qr: 'data' }),
      'POST /api/admin/whatsapp/reconnect': (o) => jsonResponse(200, JSON.parse(o.body)),
      'POST /api/admin/whatsapp/disconnect': (o) => jsonResponse(200, JSON.parse(o.body)),
      'POST /api/admin/whatsapp/test': (o) => jsonResponse(200, JSON.parse(o.body)),
      'GET /api/admin/whatsapp/logs?page=2&limit=5': jsonResponse(200, {
        logs: [{ _id: 'l1', category: 'reminder', recipientPhone: '999', status: 'sent', attempts: 2, sentAt: '2026-01-01' }],
        total: 20, page: 2, totalPages: 4,
      }),
      'GET /api/admin/whatsapp/reminders': jsonResponse(200, { autoRemindersEnabled: true, allowlist: ['999'], upcomingReminders: [{ id: 1 }] }),
      'POST /api/admin/whatsapp/run-reminders': jsonResponse(200, { processed: 3 }),
    });
    assert.deepEqual(await admin.fetchWhatsAppStatus('tok'), { connected: true });
    assert.deepEqual(await admin.fetchWhatsAppQR('tok'), { qr: 'data' });
    assert.deepEqual(await admin.reconnectWhatsApp('tok', true), { resetSession: true });
    assert.deepEqual(await admin.reconnectWhatsApp('tok'), { resetSession: false });
    assert.deepEqual(await admin.disconnectWhatsApp('tok'), { logout: true });
    assert.deepEqual(await admin.sendWhatsAppTest('tok', { phone: ' 999 ', message: ' hi ' }), { phone: '999', message: 'hi' });
    const logs = await admin.fetchWhatsAppLogs('tok', { page: 2, limit: 5 });
    assert.equal(logs.total, 20);
    assert.equal(logs.logs[0].attempts, 2);
    assert.equal(logs.logs[0].recipientPhone, '999');
    const reminders = await admin.fetchWhatsAppReminders('tok');
    assert.equal(reminders.autoRemindersEnabled, true);
    assert.deepEqual(reminders.allowlist, ['999']);
    assert.deepEqual(await admin.runWhatsAppReminders('tok'), { processed: 3 });
  });

  test('support fetch and update', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/support?q=help&status=open': jsonResponse(200, {
        tickets: [{ _id: 't1', name: 'Asha', status: 'open', internalNotes: [{ _id: 'n1', body: 'Called', adminName: 'Root', createdAt: '2026-01-01' }] }],
      }),
      'PATCH /api/admin/support/t1': jsonResponse(200, { ticket: { _id: 't1', status: 'resolved' } }),
    });
    const tickets = await admin.fetchAdminSupport('tok', { q: ' help ', status: 'open' });
    assert.equal(tickets[0].statusLabel, 'Open');
    assert.equal(tickets[0].internalNotes[0].body, 'Called');
    const updated = await admin.updateAdminSupport('tok', 't1', { status: 'resolved', note: '  Done  ' });
    assert.equal(updated.statusLabel, 'Resolved');
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { status: 'resolved', note: 'Done' });
    fetchMock.restore();
    fetchMock = mockFetch({
      'GET /api/admin/support': jsonResponse(200, {}),
      'PATCH /api/admin/support/t2': jsonResponse(200, {}),
    });
    assert.deepEqual(await admin.fetchAdminSupport('tok', { status: 'invalid' }), []);
    assert.equal(await admin.updateAdminSupport('tok', 't2', { note: '  ' }), null);
    fetchMock.restore();
    fetchMock = mockFetch({ 'PATCH /api/admin/support/t1': (o) => jsonResponse(200, JSON.parse(o.body)) });
    await admin.updateAdminSupport('tok', 't1', { note: 'Only note' });
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), { note: 'Only note' });
  });

  test('fetchAdminActivity maps pagination and items', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/activity?page=1&limit=15': jsonResponse(200, {
        activity: [{ _id: 'a1', adminName: 'Root', action: 'user.suspend', summary: 'Suspended user', createdAt: '2026-01-01' }, {}],
        total: 10, page: 1, totalPages: 1,
      }),
    });
    const res = await admin.fetchAdminActivity('tok');
    assert.equal(res.total, 10);
    assert.equal(res.activity.length, 2);
    assert.equal(res.activity[0].summary, 'Suspended user');
    assert.equal(res.activity[1].adminName, 'Admin');
    assert.equal(res.activity[1].summary, 'Admin action');
  });

  test('admin settings, profile update and password change', async () => {
    fetchMock = mockFetch({
      'GET /api/admin/settings': jsonResponse(200, { profile: { name: 'Root' }, preferences: { email: false }, permissions: ['read'] }),
      'PATCH /api/admin/settings/profile': (o) => jsonResponse(200, JSON.parse(o.body)),
      'POST /api/admin/settings/password': (o) => jsonResponse(200, JSON.parse(o.body)),
    });
    const settings = await admin.fetchAdminSettings('tok');
    assert.deepEqual(settings, {
      profile: { name: 'Root', email: '' },
      preferences: { email: false, inApp: true },
      permissions: ['read'],
    });
    const profile = await admin.updateAdminProfile('tok', { name: '  Root2 ', preferences: { email: true } });
    assert.deepEqual(profile, { name: 'Root2', preferences: { email: true } });
    const pwd = await admin.changeAdminPassword('tok', { currentPassword: 'a', newPassword: 'b' });
    assert.deepEqual(pwd, { currentPassword: 'a', newPassword: 'b' });
  });
});
