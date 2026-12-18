import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatReminderSchedule,
  mapDocumentToReminder,
  fetchNotifications,
  fetchReminders,
  updateDocumentReminders,
  sendDocumentEmailReminder,
} from '../src/services/notificationService.js';
import { jsonResponse, mockFetch, makeRawDoc } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('formatReminderSchedule', () => {
  test('formats sorted schedule and handles empty input', () => {
    assert.equal(formatReminderSchedule([2, 30, 7]), '30d, 7d, 2d before expiry');
    assert.equal(formatReminderSchedule([7]), '7d before expiry');
    assert.equal(formatReminderSchedule([]), 'No schedule selected');
    assert.equal(formatReminderSchedule(null), 'No schedule selected');
    assert.equal(formatReminderSchedule(['x']), 'No schedule selected');
  });
});

describe('mapDocumentToReminder', () => {
  test('maps channels and schedule for a normal document', () => {
    const r = mapDocumentToReminder({
      id: 'd1',
      name: 'Policy',
      expiryDate: '2027-01-01',
      expiryDateRaw: '2027-01-01',
      status: 'Active',
      confirmed: true,
      reminders: { days: [7, 2], email: true, inApp: false, whatsapp: true },
    });
    assert.equal(r.id, 'd1');
    assert.equal(r.schedule, '7d, 2d before expiry');
    assert.deepEqual(r.channels, { email: true, inApp: false, whatsapp: true });
    assert.equal(r.status, 'Active');
    assert.equal(r.confirmed, true);
  });

  test('pauses when no channel or no days are enabled', () => {
    const noChannels = mapDocumentToReminder({
      id: 'd', status: 'Expired',
      reminders: { days: [7], email: false, inApp: false, whatsapp: false },
    });
    assert.equal(noChannels.status, 'Paused');
    const noDays = mapDocumentToReminder({
      id: 'd', status: 'Active', reminders: { days: [], email: true, inApp: true },
    });
    assert.equal(noDays.status, 'Paused');
    const defaults = mapDocumentToReminder({ id: 'd' });
    assert.deepEqual(defaults.days, [30, 7, 2]);
    assert.equal(defaults.channels.whatsapp, false);
  });
});

describe('fetchNotifications', () => {
  test('puts nearest expiry reminders first, then newest announcements, and deduplicates', async () => {
    fetchMock = mockFetch({
      'GET /api/notifications': jsonResponse(200, {
        expiryReminders: [
          { id: 'd1', title: 'Passport', daysLeft: 0, expiryDate: '2026-12-17', scheduledFor: '2026-12-17' },
          { id: 'd1', title: 'Passport dup', daysLeft: 0, expiryDate: '2026-12-17', scheduledFor: '2026-12-17' },
          { id: 'd2', title: 'PUC', daysLeft: 5, expiryDate: '2026-12-22', scheduledFor: '2026-12-22' },
          { id: 'd3', title: 'Policy', daysLeft: 20, expiryDate: '2027-01-06', scheduledFor: '2027-01-06' },
        ],
        announcements: [
          { _id: 'a1', title: 'Maintenance', message: 'Tonight', type: 'maintenance', publishedAt: '2026-12-16T10:00:00.000Z' },
          { _id: 'a2', title: 'Hello', message: 'World', type: 'unknown', publishedAt: '2026-12-10T10:00:00.000Z' },
        ],
      }),
    });
    const items = await fetchNotifications('tok');
    assert.equal(items.length, 5);
    const find = (title) => items.find((i) => i.title === title);
    const passport = find('Passport Expiring');
    assert.equal(passport.priority, 'urgent');
    assert.equal(passport.description, 'Expires today (Dec 17, 2026). Review renewal steps if needed.');
    assert.equal(passport.category, 'Reminders');
    const puc = find('PUC Expiring');
    assert.equal(puc.priority, 'soon');
    assert.equal(puc.description, 'Expires in 5 days (Dec 22, 2026).');
    assert.equal(find('Policy Expiring').priority, 'normal');
    const maintenance = find('Maintenance');
    assert.equal(maintenance.type, 'Maintenance');
    assert.equal(maintenance.category, 'Updates');
    assert.equal(maintenance.documentId, null);
    assert.equal(find('Hello').type, 'Update');
    assert.deepEqual(items.map((item) => item.title), [
      'Passport Expiring',
      'PUC Expiring',
      'Policy Expiring',
      'Maintenance',
      'Hello',
    ]);
  });

  test('handles missing arrays and "tomorrow" description', async () => {
    fetchMock = mockFetch({
      'GET /api/notifications': jsonResponse(200, {
        expiryReminders: [{ id: 'd1', title: 'RC', daysLeft: 1, expiryDate: '2026-12-18', scheduledFor: '2026-12-18' }],
      }),
    });
    const items = await fetchNotifications('tok');
    assert.equal(items.length, 1);
    assert.equal(items[0].description, 'Expires tomorrow (Dec 18, 2026).');

    fetchMock.restore();
    fetchMock = mockFetch({ 'GET /api/notifications': jsonResponse(200, {}) });
    assert.deepEqual(await fetchNotifications('tok'), []);
  });

  test('maps family invitations for the dedicated Notifications filter', async () => {
    fetchMock = mockFetch({
      'GET /api/notifications': jsonResponse(200, {
        familyInvitations: [{ id: 'group-1', groupName: 'The Choudharys', inviterName: 'Taha', invitedAt: '2026-12-17T10:00:00.000Z' }],
      }),
    });
    const items = await fetchNotifications('tok');
    assert.equal(items.length, 1);
    assert.equal(items[0].category, 'Family');
    assert.equal(items[0].type, 'Family Invitation');
    assert.equal(items[0].familyGroupId, 'group-1');
    assert.match(items[0].description, /Taha invited you/);
  });

  test('puts undated reminders last and avoids NaN descriptions', async () => {
    fetchMock = mockFetch({
      'GET /api/notifications': jsonResponse(200, {
        expiryReminders: [
          { id: 'nodate', title: 'Mystery', expiryDate: '' },
          { id: 'dated', title: 'RC', daysLeft: 3, expiryDate: '2026-12-20', scheduledFor: '2026-12-20' },
        ],
      }),
    });
    const items = await fetchNotifications('tok');
    assert.deepEqual(items.map((i) => i.documentId), ['dated', 'nodate']);
    assert.equal(items[0].description, 'Expires in 3 days (Dec 20, 2026).');
    assert.equal(items[1].description, 'Upcoming expiry reminder.');
    assert.equal(items[1].daysLeft, null);
  });
});

describe('fetchReminders', () => {
  test('filters archived and undated docs and sorts by expiry', async () => {
    fetchMock = mockFetch({
      'GET /api/documents': jsonResponse(200, {
        documents: [
          makeRawDoc({ _id: 'b', title: 'Later', expiryDate: '2027-06-01' }),
          makeRawDoc({ _id: 'a', title: 'Sooner', expiryDate: '2027-01-01' }),
          makeRawDoc({ _id: 'c', title: 'No Expiry' }),
          makeRawDoc({ _id: 'd', title: 'Archived', expiryDate: '2027-01-01', status: 'archived' }),
        ],
      }),
      'GET /api/folders': jsonResponse(200, { folders: [], planId: 'premium' }),
    });
    const res = await fetchReminders('tok');
    assert.equal(res.planId, 'premium');
    assert.deepEqual(res.reminders.map((r) => r.documentId), ['a', 'b']);
  });
});

describe('reminder mutations', () => {
  test('updateDocumentReminders PATCHes and returns document', async () => {
    fetchMock = mockFetch({
      'PATCH /api/documents/d1/reminders': jsonResponse(200, { document: { _id: 'd1' } }),
    });
    const doc = await updateDocumentReminders('tok', 'd1', { days: [7], email: true, inApp: true, whatsapp: false });
    assert.deepEqual(doc, { _id: 'd1' });
    assert.deepEqual(JSON.parse(fetchMock.calls[0].body), {
      days: [7], email: true, inApp: true, whatsapp: false,
    });
  });

  test('sendDocumentEmailReminder POSTs to send-reminder', async () => {
    fetchMock = mockFetch({
      'POST /api/documents/d1/send-reminder': jsonResponse(200, { sent: true }),
    });
    assert.deepEqual(await sendDocumentEmailReminder('tok', 'd1'), { sent: true });
    assert.equal(fetchMock.calls[0].method, 'POST');
  });
});
