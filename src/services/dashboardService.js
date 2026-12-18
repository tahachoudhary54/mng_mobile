import { DASHBOARD_ENDPOINTS } from '../config/api';
import { apiRequest, ApiError } from './apiClient';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function todayUtcKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDaysUntil(isoDate) {
  const key = String(isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const targetMs = Date.parse(`${key}T00:00:00Z`);
  const todayMs = Date.parse(`${todayUtcKey()}T00:00:00Z`);
  if (!Number.isFinite(targetMs) || !Number.isFinite(todayMs)) return null;
  return Math.round((targetMs - todayMs) / DAY_MS);
}

function formatReadableDate(isoDate) {
  const key = String(isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '';
  const dt = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getMonthAndDay(isoDate) {
  const key = String(isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    return { month: '—', day: '—' };
  }
  const [, mm, dd] = key.split('-');
  const monthIdx = Number(mm) - 1;
  return {
    month: MONTHS[monthIdx] || '—',
    day: dd || '—',
  };
}

function formatExtractedFieldsList(fields) {
  if (!fields || typeof fields !== 'object') return [];
  const entries = [];
  const map = [
    ['fullName', 'Full Name'],
    ['careOf', 'Care Of'],
    ['documentNumber', 'Document Number'],
    ['vehicleNumber', 'Vehicle Number'],
    ['dateOfBirth', 'Date of Birth'],
    ['age', 'Age'],
    ['address', 'Address'],
  ];
  for (const [key, label] of map) {
    const val = fields[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      entries.push({ label, value: String(val) });
    }
  }
  if (Array.isArray(fields.customFields)) {
    for (const custom of fields.customFields) {
      if (custom?.name && custom?.value) {
        const normalizedName = String(custom.name).trim().toLowerCase();
        const isCareOf = ['care of', 'careof', 'c/o'].includes(normalizedName);
        if (
          fields.careOf &&
          isCareOf
        ) continue;
        entries.push({ label: isCareOf ? 'Care Of' : String(custom.name), value: String(custom.value) });
      }
    }
  }
  return entries;
}

function computeDocumentStatus(doc) {
  if (doc.status === 'archived') return 'Archived';
  const diff = getDaysUntil(doc.expiryDate);
  if (diff !== null && diff < 0) return 'Expired';
  if (diff !== null && diff <= 30) return 'Expiring Soon';
  return 'Active';
}

export function mapBackendDocument(doc, folderMap) {
  const id = String(doc._id || doc.id);
  const folderId = String(doc.folderId || '');
  const isPdf = Boolean(
    doc.fileName?.toLowerCase().endsWith('.pdf') ||
      doc.fileUrl?.toLowerCase().endsWith('.pdf')
  );
  const previewUrl = doc.thumbnailUrl || doc.previewUrl || doc.imageUrl || (!isPdf ? doc.fileUrl : null);
  return {
    id,
    folderId,
    name: doc.title || 'Untitled Document',
    category: doc.docType || 'Other',
    status: computeDocumentStatus(doc),
    folderName: folderMap.get(folderId) || 'Personal Folder',
    addedLabel: doc.createdAt ? formatReadableDate(doc.createdAt) : 'Recently added',
    expiryDate: doc.expiryDate ? String(doc.expiryDate).slice(0, 10) : null,
    expiryLabel: doc.expiryDate ? formatReadableDate(doc.expiryDate) : null,
    fileType: isPdf ? 'PDF' : 'IMAGE',
    fileUrl: doc.fileUrl || null,
    previewUrl: previewUrl || null,
    confirmed: Boolean(doc.confirmed),
    extractedFields: formatExtractedFieldsList(doc.extractedFields),
  };
}

function buildOverviewStats({ documents, activeDocs, attentionCount, expiringSoonCount }) {
  return [
    {
      id: 'total-documents',
      label: 'Total Documents',
      subtitle: 'Saved files',
      value: String(documents.length),
      icon: 'document-text-outline',
    },
    {
      id: 'active-records',
      label: 'Active Records',
      subtitle: 'Organized items',
      value: String(activeDocs.length),
      icon: 'folder-open-outline',
    },
    {
      id: 'expiring-soon',
      label: 'Expiring Soon',
      subtitle: 'Next 30 days',
      value: String(expiringSoonCount),
      icon: 'time-outline',
    },
    {
      id: 'needs-attention',
      label: 'Needs Attention',
      subtitle: 'Action required',
      value: String(attentionCount),
      icon: 'alert-circle-outline',
    },
  ];
}

function buildNeedsAttention({ activeDocs, mismatches, folderMap }) {
  const items = [];

  for (const rawDoc of activeDocs) {
    const mapped = mapBackendDocument(rawDoc, folderMap);
    const diffDays = getDaysUntil(rawDoc.expiryDate);

    if (diffDays !== null && diffDays < 0) {
      const ago = Math.abs(diffDays);
      items.push({
        id: `expired-${mapped.id}`,
        priority: 0,
        daysLeft: diffDays,
        name: mapped.name,
        category: mapped.category,
        deadline: `Expired ${mapped.expiryLabel}`,
        status: 'Expired',
        explanation: `Expired ${ago} ${ago === 1 ? 'day' : 'days'} ago. Renew or archive this record.`,
        actionLabel: 'Review Document',
        document: mapped,
      });
      continue;
    }

    if (diffDays !== null && diffDays <= 30) {
      items.push({
        id: `expiring-${mapped.id}`,
        priority: 1,
        daysLeft: diffDays,
        name: mapped.name,
        category: mapped.category,
        deadline: `Due ${mapped.expiryLabel}`,
        status: diffDays <= 7 ? 'Urgent' : 'Expiring Soon',
        explanation:
          diffDays === 0
            ? 'Expires today. Take action to renew on time.'
            : `Expires in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}.`,
        actionLabel: 'View Details',
        document: mapped,
      });
      continue;
    }

    if (!rawDoc.confirmed) {
      items.push({
        id: `unconfirmed-${mapped.id}`,
        priority: 2,
        daysLeft: diffDays,
        name: mapped.name,
        category: mapped.category,
        deadline: mapped.expiryLabel ? `Expiry ${mapped.expiryLabel}` : 'No expiry date',
        status: 'Confirm',
        explanation: 'Extracted details have not been confirmed yet.',
        actionLabel: 'Review',
        document: mapped,
      });
    }
  }

  for (const mismatch of mismatches || []) {
    const firstDocId = mismatch.entries?.[0]?.docId;
    const rawMatch = activeDocs.find((d) => String(d._id || d.id) === String(firstDocId));
    items.push({
      id: `mismatch-${mismatch.field}`,
      priority: 3,
      daysLeft: rawMatch ? getDaysUntil(rawMatch.expiryDate) : null,
      name: `${mismatch.field} mismatch`,
      category: 'Consistency Check',
      deadline: `${mismatch.entries?.length || 2} records`,
      status: 'Review',
      explanation: `Different ${String(mismatch.field).toLowerCase()} values detected across saved documents.`,
      actionLabel: 'Open Documents',
      document: rawMatch ? mapBackendDocument(rawMatch, folderMap) : null,
    });
  }

  return items.sort((a, b) => {
    const priorityOrder = a.priority - b.priority;
    if (priorityOrder !== 0) return priorityOrder;
    if (a.daysLeft === null) return b.daysLeft === null ? 0 : 1;
    if (b.daysLeft === null) return -1;
    return a.daysLeft - b.daysLeft;
  });
}

function buildUpcomingDates({ activeDocs, expiryReminders, folderMap }) {
  const byKey = new Map();

  for (const rawDoc of activeDocs) {
    const expiryKey = String(rawDoc.expiryDate || '').slice(0, 10);
    const diffDays = getDaysUntil(expiryKey);
    if (diffDays === null || diffDays < 0) continue;

    const mapped = mapBackendDocument(rawDoc, folderMap);
    const { month, day } = getMonthAndDay(expiryKey);
    byKey.set(`${mapped.id}:${expiryKey}`, {
      id: `doc-${mapped.id}`,
      daysLeft: diffDays,
      title: mapped.name,
      date: formatReadableDate(expiryKey),
      month,
      day,
      category: mapped.category,
      status:
        diffDays === 0
          ? 'Due Today'
          : diffDays <= 7
          ? `${diffDays}d left`
          : diffDays <= 30
          ? 'Expiring Soon'
          : 'Upcoming',
      document: mapped,
    });
  }

  for (const rem of expiryReminders || []) {
    const expiryKey = String(rem.expiryDate || '').slice(0, 10);
    const dedupeKey = `${rem.id}:${expiryKey}`;
    if (byKey.has(dedupeKey)) continue;

    const diffDays = typeof rem.daysLeft === 'number' ? rem.daysLeft : getDaysUntil(expiryKey);
    if (diffDays === null || diffDays < 0) continue;

    const { month, day } = getMonthAndDay(expiryKey);
    byKey.set(dedupeKey, {
      id: `rem-${rem.id}`,
      daysLeft: diffDays,
      title: rem.title || 'Scheduled Reminder',
      date: formatReadableDate(expiryKey),
      month,
      day,
      category: 'Reminder',
      status: diffDays === 0 ? 'Due Today' : `${diffDays}d left`,
      document: null,
    });
  }

  return [...byKey.values()].sort((a, b) => a.daysLeft - b.daysLeft);
}

export async function fetchDashboardData(token) {
  if (!token) {
    throw new ApiError('Authentication required.', { status: 401 });
  }

  const [docsRes, foldersRes, notificationsRes] = await Promise.allSettled([
    apiRequest(DASHBOARD_ENDPOINTS.DOCUMENTS, { token }),
    apiRequest(DASHBOARD_ENDPOINTS.FOLDERS, { token }),
    apiRequest(DASHBOARD_ENDPOINTS.NOTIFICATIONS, { token }),
  ]);

  // Propagate 401/403 authentication failures immediately
  for (const result of [docsRes, foldersRes, notificationsRes]) {
    if (
      result.status === 'rejected' &&
      (result.reason?.status === 401 || result.reason?.status === 403)
    ) {
      throw result.reason;
    }
  }

  if (docsRes.status === 'rejected') {
    throw docsRes.reason;
  }

  const partialWarnings = [];
  if (foldersRes.status === 'rejected') {
    partialWarnings.push('Folder names could not be loaded.');
  }
  if (notificationsRes.status === 'rejected') {
    partialWarnings.push('Reminder alerts could not be refreshed.');
  }

  const documents = docsRes.value?.documents || [];
  const mismatches = docsRes.value?.mismatches || [];
  const folders = foldersRes.status === 'fulfilled' ? foldersRes.value?.folders || [] : [];
  const expiryReminders =
    notificationsRes.status === 'fulfilled'
      ? notificationsRes.value?.expiryReminders || []
      : [];

  const folderMap = new Map(
    folders.map((f) => [String(f._id || f.id), f.name || 'Folder'])
  );
  const activeDocs = documents.filter((d) => d.status !== 'archived');

  const expiringSoonCount = activeDocs.filter((d) => {
    const diff = getDaysUntil(d.expiryDate);
    return diff !== null && diff >= 0 && diff <= 30;
  }).length;

  const needsAttention = buildNeedsAttention({ activeDocs, mismatches, folderMap });
  const upcomingDates = buildUpcomingDates({ activeDocs, expiryReminders, folderMap });
  const overview = buildOverviewStats({
    documents,
    activeDocs,
    attentionCount: needsAttention.length,
    expiringSoonCount,
  });

  return {
    isNewUser: documents.length === 0,
    overview,
    needsAttention,
    upcomingDates,
    alertCount: expiryReminders.length,
    partialWarning: partialWarnings.length ? partialWarnings.join(' ') : '',
  };
}

