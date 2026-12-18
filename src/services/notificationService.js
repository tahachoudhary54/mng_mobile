import { DOCUMENT_ENDPOINTS, NOTIFICATION_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';
import { fetchDocumentsAndFolders } from './documentsService';

const ANNOUNCEMENT_TYPE_LABELS = {
  general: 'Announcement',
  maintenance: 'Maintenance',
  platform_update: 'Platform Update',
  subscription: 'Subscription',
};

function formatDateLabel(dateValue) {
  if (!dateValue) return '';
  const iso = String(dateValue).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }
  }
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return String(dateValue);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function buildExpiryDescription(item) {
  const daysLeft = Number(item.daysLeft);
  const expiryLabel = formatDateLabel(item.expiryDate) || item.expiryDate;
  if (!Number.isFinite(daysLeft)) {
    return expiryLabel ? `Expires on ${expiryLabel}.` : 'Upcoming expiry reminder.';
  }
  if (daysLeft === 0) {
    return `Expires today (${expiryLabel}). Review renewal steps if needed.`;
  }
  if (daysLeft === 1) {
    return `Expires tomorrow (${expiryLabel}).`;
  }
  if (daysLeft < 0) {
    const overdue = Math.abs(daysLeft);
    return `Expired ${overdue} day${overdue === 1 ? '' : 's'} ago (${expiryLabel}). Renew or archive this record.`;
  }
  return `Expires in ${daysLeft} days (${expiryLabel}).`;
}

export function formatReminderSchedule(days) {
  if (!Array.isArray(days) || days.length === 0) {
    return 'No schedule selected';
  }
  const sorted = [...days].map(Number).filter(Number.isFinite).sort((a, b) => b - a);
  if (sorted.length === 0) return 'No schedule selected';
  return sorted.map((d) => `${d}d`).join(', ') + ' before expiry';
}

export function mapDocumentToReminder(doc) {
  const days = Array.isArray(doc?.reminders?.days)
    ? doc.reminders.days.map(Number).filter(Number.isFinite)
    : [30, 7, 2];

  const channels = {
    email: Boolean(doc?.reminders?.email ?? true),
    inApp: Boolean(doc?.reminders?.inApp ?? true),
    whatsapp: Boolean(doc?.reminders?.whatsapp ?? false),
  };

  const anyChannelEnabled = channels.email || channels.inApp || channels.whatsapp;
  let reminderStatus = doc.status || 'Active';
  if (!anyChannelEnabled || days.length === 0) {
    reminderStatus = 'Paused';
  }

  return {
    id: doc.id,
    documentId: doc.id,
    documentName: doc.name || doc.title || 'Untitled Document',
    expiryDate: doc.expiryDate || '',
    expiryDateRaw: doc.expiryDateRaw || '',
    confirmed: Boolean(doc.confirmed),
    status: reminderStatus,
    days,
    schedule: formatReminderSchedule(days),
    channels,
    document: doc,
  };
}

/**
 * Fetch announcements and in-app expiry reminders from GET /api/notifications.
 */
export async function fetchNotifications(token) {
  const data = await apiRequest(NOTIFICATION_ENDPOINTS.LIST, {
    method: 'GET',
    token,
  });

  const seenIds = new Set();
  const items = [];

  const expiryReminders = Array.isArray(data?.expiryReminders)
    ? data.expiryReminders
    : [];
  for (const rem of expiryReminders) {
    const id = `rem-${rem.id}-${rem.scheduledFor || rem.expiryDate}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const sortKey = rem.scheduledFor || rem.expiryDate || '';
    const daysLeft = Number(rem.daysLeft);
    const priority =
      Number.isFinite(daysLeft) && daysLeft <= 2
        ? 'urgent'
        : Number.isFinite(daysLeft) && daysLeft <= 7
          ? 'soon'
          : 'normal';

    items.push({
      id,
      title: `${rem.title || 'Document'} Expiring`,
      description: buildExpiryDescription(rem),
      category: 'Reminders',
      type: 'Expiry Reminder',
      priority,
      daysLeft: Number.isFinite(daysLeft) ? daysLeft : null,
      date: formatDateLabel(sortKey) || sortKey,
      sortTime: Date.parse(sortKey) || 0,
      documentId: String(rem.id),
    });
  }

  const announcements = Array.isArray(data?.announcements)
    ? data.announcements
    : [];
  for (const ann of announcements) {
    const rawId = ann._id || ann.id;
    const id = `ann-${rawId}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const sortTime = Date.parse(ann.publishedAt || '') || 0;
    items.push({
      id,
      title: ann.title || 'MngWell Update',
      description: ann.message || '',
      category: 'Updates',
      type: ANNOUNCEMENT_TYPE_LABELS[ann.type] || 'Update',
      date: formatDateLabel(ann.publishedAt) || '',
      sortTime,
      documentId: null,
    });
  }

  const familyInvitations = Array.isArray(data?.familyInvitations)
    ? data.familyInvitations
    : [];
  for (const invitation of familyInvitations) {
    const id = `family-invite-${invitation.id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const sortTime = Date.parse(invitation.invitedAt || '') || 0;
    items.push({
      id,
      title: `Invitation to ${invitation.groupName || 'a family group'}`,
      description: `${invitation.inviterName || 'A MngWell member'} invited you to join their family group. Review the invitation to accept or decline.`,
      category: 'Family',
      type: 'Family Invitation',
      priority: 'normal',
      date: formatDateLabel(invitation.invitedAt) || '',
      sortTime,
      documentId: null,
      familyGroupId: String(invitation.id),
    });
  }

  items.sort((a, b) => {
    const categoryRank = { Reminders: 0, Family: 1, Updates: 2 };
    const categoryOrder = (categoryRank[a.category] ?? 3) - (categoryRank[b.category] ?? 3);
    if (categoryOrder !== 0 && a.category !== b.category) return categoryOrder;
    const aIsReminder = a.category === 'Reminders';
    const bIsReminder = b.category === 'Reminders';

    const aTime = aIsReminder ? a.sortTime || Number.MAX_SAFE_INTEGER : a.sortTime;
    const bTime = bIsReminder ? b.sortTime || Number.MAX_SAFE_INTEGER : b.sortTime;
    const dateOrder = aIsReminder ? aTime - bTime : bTime - aTime;
    if (dateOrder !== 0) return dateOrder;
    return String(a.id).localeCompare(String(b.id));
  });
  return items;
}

/**
 * Fetch active documents with expiry dates and map them to reminder items.
 */
export async function fetchReminders(token) {
  const { documents, planId } = await fetchDocumentsAndFolders(token);
  const reminders = documents
    .filter((doc) => doc.status !== 'Archived' && Boolean(doc.expiryDateRaw))
    .sort((a, b) => String(a.expiryDateRaw).localeCompare(String(b.expiryDateRaw)))
    .map(mapDocumentToReminder);

  return {
    reminders,
    planId: planId || 'free',
  };
}

/**
 * Update per-document reminder schedule and delivery channels via PATCH /api/documents/:id/reminders.
 */
export async function updateDocumentReminders(
  token,
  documentId,
  { days, email, inApp, whatsapp }
) {
  const data = await apiRequest(DOCUMENT_ENDPOINTS.REMINDERS(documentId), {
    method: 'PATCH',
    body: { days, email, inApp, whatsapp },
    token,
  });

  return data?.document || null;
}

/**
 * Trigger an immediate email reminder for a confirmed document via POST /api/documents/:id/send-reminder.
 */
export async function sendDocumentEmailReminder(token, documentId) {
  return apiRequest(DOCUMENT_ENDPOINTS.SEND_REMINDER(documentId), {
    method: 'POST',
    token,
  });
}

