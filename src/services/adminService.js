import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ADMIN_ENDPOINTS, API_BASE_URL } from '../config/api';
import { apiRequest } from './apiClient';

function formatCurrencyList(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return '₹0';
  }
  return entries
    .map((entry) => {
      const currency = String(entry?.currency || 'INR').toUpperCase();
      const amount = Number(entry?.amount || 0);
      if (currency === 'INR') {
        return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`;
      }
      return `${currency} ${amount.toFixed(2)}`;
    })
    .join(' · ');
}

function formatDateLabel(dateValue) {
  if (!dateValue) return '';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

/**
 * Fetch platform overview metrics and recent activity from GET /api/admin/overview.
 */
export async function fetchAdminOverview(token) {
  const data = await apiRequest(ADMIN_ENDPOINTS.OVERVIEW, {
    method: 'GET',
    token,
  });

  const m = data?.metrics || {};
  const recentActivity = Array.isArray(data?.recentActivity)
    ? data.recentActivity.slice(0, 5).map((item) => ({
        id: String(item._id || item.id || `${item.action}-${item.createdAt}`),
        summary: item.summary || item.action || 'Admin activity',
        actor: item.adminName || 'Admin',
        date: formatDateLabel(item.createdAt),
      }))
    : [];

  return {
    metrics: {
      totalUsers: Number(m.totalUsers ?? 0),
      activeUsers: Number(m.activeUsers ?? 0),
      suspendedUsers: Number(m.suspendedUsers ?? 0),
      freeUsers: Number(m.freeUsers ?? 0),
      premiumUsers: Number(m.premiumUsers ?? 0),
      activeSubscriptions: Number(m.activeSubscriptions ?? 0),
      totalInvoices: Number(m.totalInvoices ?? 0),
      pendingPayments: Number(m.pendingPayments ?? 0),
      collectedRevenueLabel: formatCurrencyList(m.collectedRevenueByCurrency),
    },
    recentActivity,
  };
}

/**
 * Search across users, invoices, guides, and support tickets via GET /api/admin/search?q=.
 */
export async function searchAdminRecords(token, query) {
  const trimmed = typeof query === 'string' ? query.trim() : '';
  if (trimmed.length < 2) {
    return [];
  }

  const data = await apiRequest(
    `${ADMIN_ENDPOINTS.SEARCH}?q=${encodeURIComponent(trimmed)}`,
    {
      method: 'GET',
      token,
    }
  );

  return Array.isArray(data?.results)
    ? data.results.map((r) => ({
        id: String(r.id),
        type: r.type || 'record',
        title: r.title || 'Record',
        subtitle: r.subtitle || '',
        searchTerm: r.searchTerm || '',
      }))
    : [];
}

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0] || 'U').slice(0, 2).toUpperCase();
}

function normalizeAdminUser(raw) {
  const id = String(raw.id || raw._id || '');
  const name = raw.name || 'MngWell User';
  return {
    id,
    name,
    initials: getInitials(name),
    email: raw.email || '',
    planId: raw.planId === 'premium' ? 'premium' : 'free',
    status: raw.status === 'suspended' ? 'suspended' : 'active',
    documentCount: Number(raw.documentCount ?? 0),
    folderCount: Number(raw.folderCount ?? 0),
    createdAt: formatDateLabel(raw.createdAt),
    updatedAt: formatDateLabel(raw.updatedAt),
  };
}

/**
 * Fetch paginated users from GET /api/admin/users with backend search & status filters.
 */
export async function fetchAdminUsers(
  token,
  { q = '', status = '', plan = '', page = 1, limit = 20 } = {}
) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (status === 'active' || status === 'suspended') params.set('status', status);
  if (plan === 'free' || plan === 'premium') params.set('plan', plan);
  params.set('page', String(page));
  params.set('limit', String(limit));

  const data = await apiRequest(`${ADMIN_ENDPOINTS.USERS}?${params.toString()}`, {
    method: 'GET',
    token,
  });

  const users = Array.isArray(data?.users)
    ? data.users.map(normalizeAdminUser)
    : [];

  return {
    users,
    page: Number(data?.page ?? page),
    limit: Number(data?.limit ?? limit),
    total: Number(data?.total ?? users.length),
  };
}

/**
 * Fetch individual user details and invoice history from GET /api/admin/users/:id.
 */
export async function fetchAdminUserDetails(token, userId) {
  const data = await apiRequest(ADMIN_ENDPOINTS.USER_DETAILS(userId), {
    method: 'GET',
    token,
  });

  const user = data?.user ? normalizeAdminUser(data.user) : null;
  const invoices = Array.isArray(data?.invoices)
    ? data.invoices.map((inv) => ({
        id: String(inv._id || inv.id || ''),
        invoiceNumber: inv.invoiceNumber || `INV-${String(inv._id || '').slice(-6).toUpperCase()}`,
        planId: inv.planId || 'premium',
        status: inv.paymentStatus === 'confirmed' || inv.status === 'paid' ? 'Paid' : inv.paymentStatus || inv.status || 'Pending',
        amountLabel: formatCurrencyList([{ currency: inv.currency || 'INR', amount: inv.totalAmount ?? inv.amount ?? 0 }]),
        date: formatDateLabel(inv.paidAt || inv.createdAt),
      }))
    : [];

  return { user, invoices };
}

/**
 * Update a user's status ('active' | 'suspended') via PATCH /api/admin/users/:id/status.
 */
export async function updateAdminUserStatus(token, userId, status) {
  const data = await apiRequest(ADMIN_ENDPOINTS.USER_STATUS(userId), {
    method: 'PATCH',
    body: { status },
    token,
  });

  return data?.user ? normalizeAdminUser(data.user) : null;
}

function mapAdminInvoiceFilterCategory(raw) {
  if (raw.status === 'paid' || raw.paymentStatus === 'confirmed') {
    return 'Paid';
  }
  if (raw.status === 'cancelled' || raw.paymentStatus === 'failed') {
    return 'Failed';
  }
  return 'Pending';
}

function normalizeAdminInvoice(raw) {
  const id = String(raw._id || raw.id || '');
  const currency = String(raw.currency || 'INR').toUpperCase();
  const amount = Number(raw.amount ?? 0);
  const taxAmount = Number(raw.taxAmount ?? 0);
  const totalAmount = Number(raw.totalAmount ?? amount + taxAmount);
  const populatedUser =
    raw.userId && typeof raw.userId === 'object' ? raw.userId : null;

  return {
    id,
    invoiceNumber:
      raw.invoiceNumber || `INV-${id.slice(-6).toUpperCase()}`,
    description: raw.description || 'MngWell subscription',
    service: raw.service || raw.planId || 'premium',
    planId: raw.planId === 'free' ? 'free' : 'premium',
    amount,
    taxAmount,
    totalAmount,
    currency,
    amountLabel: formatCurrencyList([{ currency, amount: totalAmount }]),
    status: raw.status || 'draft',
    paymentStatus: raw.paymentStatus || 'pending',
    filterCategory: mapAdminInvoiceFilterCategory(raw),
    paymentReference: raw.paymentReference || null,
    deliveryStatus: raw.deliveryStatus || 'not_sent',
    invoiceDate: formatDateLabel(raw.invoiceDate || raw.createdAt),
    dueDate: formatDateLabel(raw.dueDate),
    paidAt: formatDateLabel(raw.paidAt),
    customerName: populatedUser?.name || 'MngWell User',
    customerEmail: populatedUser?.email || '',
  };
}

/**
 * Fetch admin invoices from GET /api/admin/invoices?q=.
 */
export async function fetchAdminInvoices(token, { q = '' } = {}) {
  const trimmed = String(q || '').trim();
  const path = trimmed
    ? `${ADMIN_ENDPOINTS.INVOICES}?q=${encodeURIComponent(trimmed)}`
    : ADMIN_ENDPOINTS.INVOICES;

  const data = await apiRequest(path, {
    method: 'GET',
    token,
  });

  return Array.isArray(data?.invoices)
    ? data.invoices.map(normalizeAdminInvoice)
    : [];
}

/**
 * Create a manual draft invoice via POST /api/admin/invoices.
 */
export async function createAdminInvoice(token, payload) {
  const data = await apiRequest(ADMIN_ENDPOINTS.INVOICES, {
    method: 'POST',
    body: payload,
    token,
  });

  return data?.invoice ? normalizeAdminInvoice(data.invoice) : null;
}

/**
 * Update invoice status / payment reference via PATCH /api/admin/invoices/:id.
 */
export async function updateAdminInvoiceStatus(
  token,
  invoiceId,
  { status, paymentReference }
) {
  const data = await apiRequest(ADMIN_ENDPOINTS.INVOICE_UPDATE(invoiceId), {
    method: 'PATCH',
    body: { status, paymentReference },
    token,
  });

  return data?.invoice ? normalizeAdminInvoice(data.invoice) : null;
}

/**
 * Download binary invoice PDF using authenticated Bearer token and open native share sheet.
 */
export async function downloadAdminInvoicePdf(token, invoiceId, invoiceNumber) {
  const safeName = String(invoiceNumber || `invoice-${invoiceId}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  const url = `${API_BASE_URL}${ADMIN_ENDPOINTS.INVOICE_PDF(invoiceId)}`;
  const dest = new File(Paths.cache, `${safeName}.pdf`);

  const downloaded = await File.downloadFileAsync(url, dest, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    idempotent: true,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { uri: downloaded.uri, shared: false };
  }

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Invoice ${invoiceNumber || invoiceId}`,
    UTI: 'com.adobe.pdf',
  });

  return { uri: downloaded.uri, shared: true };
}

function normalizeAdminPlan(raw, idFallback) {
  const id = String(raw?.id || idFallback || '');
  const hasPrice =
    raw?.price !== null &&
    raw?.price !== undefined &&
    Number.isFinite(Number(raw.price));
  const currency = String(raw?.currency || 'INR').toUpperCase();

  return {
    ...raw,
    id,
    name: raw?.name || (id === 'free' ? 'Free Plan' : 'Premium Plan'),
    price: hasPrice ? Number(raw.price) : null,
    priceLabel:
      id === 'free' && (!hasPrice || Number(raw.price) === 0)
        ? 'Free'
        : hasPrice
        ? formatCurrencyList([{ currency, amount: Number(raw.price) }])
        : 'Not set',
    currency,
    enabled: raw?.enabled !== false,
    folderFileLimit:
      raw?.folderFileLimit !== null && raw?.folderFileLimit !== undefined
        ? Number(raw.folderFileLimit)
        : null,
    folderCountLimit:
      raw?.folderCountLimit !== null && raw?.folderCountLimit !== undefined
        ? Number(raw.folderCountLimit)
        : null,
    familyFoldersAllowed: Boolean(raw?.familyFoldersAllowed),
    whatsappRemindersAllowed: Boolean(raw?.whatsappRemindersAllowed),
    relationshipGraphAllowed: Boolean(raw?.relationshipGraphAllowed),
    reminderDaysAllowed: Array.isArray(raw?.reminderDaysAllowed)
      ? raw.reminderDaysAllowed.map(Number).filter(Number.isFinite)
      : [30, 7, 2],
    channelsAllowed: Array.isArray(raw?.channelsAllowed)
      ? raw.channelsAllowed
      : ['email', 'inApp'],
    features: Array.isArray(raw?.features)
      ? id === 'premium'
        ? raw.features.filter(
            (f) =>
              !String(f || '')
                .toLowerCase()
                .includes('document relationship graph')
          )
        : raw.features
      : [],
  };
}

/**
 * Fetch plan catalog, revision, history, and subscriber counts from GET /api/admin/plans.
 */
export async function fetchAdminPlans(token) {
  const data = await apiRequest(ADMIN_ENDPOINTS.PLANS, {
    method: 'GET',
    token,
  });

  const rawPlans = data?.plans || {};
  const plansMap = {
    ...(rawPlans.free ? { free: normalizeAdminPlan(rawPlans.free, 'free') } : {}),
    ...(rawPlans.premium
      ? { premium: normalizeAdminPlan(rawPlans.premium, 'premium') }
      : {}),
  };

  return {
    plansMap,
    plansList: ['free', 'premium'].map((k) => plansMap[k]).filter(Boolean),
    revision: Number(data?.revision ?? 1),
    history: Array.isArray(data?.history) ? data.history : [],
    subscribers: data?.subscribers || {},
  };
}

/**
 * Update the full plan catalog via PUT /api/admin/plans.
 */
export async function updateAdminPlans(token, plansMap) {
  const data = await apiRequest(ADMIN_ENDPOINTS.PLANS, {
    method: 'PUT',
    body: { plans: plansMap },
    token,
  });

  const rawPlans = data?.plans || plansMap;
  const nextMap = {
    ...(rawPlans.free ? { free: normalizeAdminPlan(rawPlans.free, 'free') } : {}),
    ...(rawPlans.premium
      ? { premium: normalizeAdminPlan(rawPlans.premium, 'premium') }
      : {}),
  };

  return {
    plansMap: nextMap,
    plansList: ['free', 'premium'].map((k) => nextMap[k]).filter(Boolean),
    revision: Number(data?.revision ?? 1),
    history: Array.isArray(data?.history) ? data.history : [],
  };
}

function normalizeAdminGuide(raw) {
  const id = String(raw?._id || raw?.id || '');
  const steps = Array.isArray(raw?.steps)
    ? raw.steps
        .map((s) => (typeof s === 'string' ? s : s?.text))
        .filter((s) => typeof s === 'string' && s.trim())
    : [];
  const requiredDocuments = Array.isArray(raw?.requiredDocuments)
    ? raw.requiredDocuments.filter((d) => typeof d === 'string' && d.trim())
    : [];
  const officialLinks = Array.isArray(raw?.officialLinks)
    ? raw.officialLinks
        .filter((l) => l && l.url)
        .map((l) => ({
          label: String(l.label || '').trim(),
          url: String(l.url || '').trim(),
        }))
    : [];

  const lastVerifiedRaw = raw?.lastVerifiedAt
    ? String(raw.lastVerifiedAt).slice(0, 10)
    : '';

  return {
    id,
    slug: raw?.slug || '',
    title: raw?.title || 'Untitled Guide',
    category: raw?.category || '',
    authority: raw?.authority || '',
    steps,
    requiredDocuments,
    officialLinks,
    fees: raw?.fees || '',
    processing: raw?.processing || '',
    notes: raw?.notes || '',
    lastVerifiedAt: lastVerifiedRaw,
    published: Boolean(raw?.published),
    updatedAt: formatDateLabel(raw?.updatedAt),
  };
}

/**
 * Fetch renewal guides from GET /api/admin/guides?q=.
 */
export async function fetchAdminGuides(token, { q = '' } = {}) {
  const trimmed = String(q || '').trim();
  const path = trimmed
    ? `${ADMIN_ENDPOINTS.GUIDES}?q=${encodeURIComponent(trimmed)}`
    : ADMIN_ENDPOINTS.GUIDES;

  const data = await apiRequest(path, {
    method: 'GET',
    token,
  });

  return Array.isArray(data?.guides)
    ? data.guides.map(normalizeAdminGuide)
    : [];
}

/**
 * Create a renewal guide via POST /api/admin/guides.
 */
export async function createAdminGuide(token, payload) {
  const data = await apiRequest(ADMIN_ENDPOINTS.GUIDES, {
    method: 'POST',
    body: payload,
    token,
  });

  return data?.guide ? normalizeAdminGuide(data.guide) : null;
}

/**
 * Update a renewal guide via PUT /api/admin/guides/:id.
 */
export async function updateAdminGuide(token, guideId, payload) {
  const data = await apiRequest(ADMIN_ENDPOINTS.GUIDE_DETAIL(guideId), {
    method: 'PUT',
    body: payload,
    token,
  });

  return data?.guide ? normalizeAdminGuide(data.guide) : null;
}

/**
 * Archive/delete a renewal guide via DELETE /api/admin/guides/:id.
 */
export async function deleteAdminGuide(token, guideId) {
  return apiRequest(ADMIN_ENDPOINTS.GUIDE_DETAIL(guideId), {
    method: 'DELETE',
    token,
  });
}

const ANNOUNCEMENT_TYPE_LABELS = {
  general: 'General',
  maintenance: 'Maintenance',
  platform_update: 'Platform Update',
  subscription: 'Subscription',
};

const ANNOUNCEMENT_AUDIENCE_LABELS = {
  all: 'All Users',
  free: 'Free Plan',
  premium: 'Premium Plan',
  selected: 'Selected Users',
};

function normalizeAdminAnnouncement(raw) {
  const creator =
    raw?.createdBy && typeof raw.createdBy === 'object' ? raw.createdBy : null;
  const type = raw?.type || 'general';
  const audience = raw?.audience || 'all';

  return {
    id: String(raw?._id || raw?.id || ''),
    title: raw?.title || 'Announcement',
    message: raw?.message || '',
    type,
    typeLabel: ANNOUNCEMENT_TYPE_LABELS[type] || type,
    audience,
    audienceLabel: ANNOUNCEMENT_AUDIENCE_LABELS[audience] || audience,
    sentCount: Number(raw?.sentCount ?? 0),
    publishedAt: formatDateLabel(raw?.publishedAt || raw?.createdAt),
    createdByName: creator?.name || 'Admin',
    createdByEmail: creator?.email || '',
  };
}

/**
 * Fetch announcements from GET /api/admin/announcements.
 */
export async function fetchAdminAnnouncements(token) {
  const data = await apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENTS, {
    method: 'GET',
    token,
  });

  return Array.isArray(data?.announcements)
    ? data.announcements.map(normalizeAdminAnnouncement)
    : [];
}

/**
 * Publish an in-app announcement via POST /api/admin/announcements.
 */
export async function createAdminAnnouncement(token, payload) {
  const data = await apiRequest(ADMIN_ENDPOINTS.ANNOUNCEMENTS, {
    method: 'POST',
    body: payload,
    token,
  });

  return {
    announcement: data?.announcement
      ? normalizeAdminAnnouncement(data.announcement)
      : null,
    recipientCount: Number(data?.recipientCount ?? 0),
    delivery: data?.delivery || 'in_app',
  };
}

export async function fetchWhatsAppStatus(token) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_STATUS, {
    method: 'GET',
    token,
  });
}

export async function fetchWhatsAppQR(token) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_QR, {
    method: 'GET',
    token,
  });
}

export async function reconnectWhatsApp(token, resetSession = false) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_RECONNECT, {
    method: 'POST',
    body: { resetSession: Boolean(resetSession) },
    token,
  });
}

export async function disconnectWhatsApp(token, logoutSession = true) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_DISCONNECT, {
    method: 'POST',
    body: { logout: Boolean(logoutSession) },
    token,
  });
}

export async function sendWhatsAppTest(token, { phone, message }) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_TEST, {
    method: 'POST',
    body: {
      phone: String(phone || '').trim(),
      message: String(message || '').trim(),
    },
    token,
  });
}

export async function fetchWhatsAppLogs(token, { page = 1, limit = 15 } = {}) {
  const data = await apiRequest(
    `${ADMIN_ENDPOINTS.WHATSAPP_LOGS}?page=${page}&limit=${limit}`,
    {
      method: 'GET',
      token,
    }
  );

  const logs = Array.isArray(data?.logs)
    ? data.logs.map((log) => ({
        id: String(log._id || log.id || `${log.createdAt}-${log.category}`),
        category: log.category || 'document_expiry',
        recipientPhone: log.recipientPhone || '—',
        status: log.status || 'unknown',
        attempts: Number(log.attempts ?? 1),
        messageId: log.messageId || null,
        error: log.error || null,
        sentAt: formatDateLabel(log.sentAt || log.createdAt),
      }))
    : [];

  return {
    logs,
    total: Number(data?.total ?? logs.length),
    page: Number(data?.page ?? page),
    totalPages: Number(data?.totalPages ?? 1),
  };
}

export async function fetchWhatsAppReminders(token) {
  const data = await apiRequest(ADMIN_ENDPOINTS.WHATSAPP_REMINDERS, {
    method: 'GET',
    token,
  });

  return {
    autoRemindersEnabled: Boolean(data?.autoRemindersEnabled),
    allowlist: Array.isArray(data?.allowlist) ? data.allowlist : [],
    upcomingReminders: Array.isArray(data?.upcomingReminders)
      ? data.upcomingReminders
      : [],
  };
}

export async function runWhatsAppReminders(token) {
  return apiRequest(ADMIN_ENDPOINTS.WHATSAPP_RUN_REMINDERS, {
    method: 'POST',
    token,
  });
}

const SUPPORT_STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

function normalizeSupportTicket(raw) {
  const status = raw?.status || 'open';
  const notes = Array.isArray(raw?.internalNotes)
    ? raw.internalNotes.map((n) => ({
        id: String(n._id || n.createdAt || Math.random()),
        adminName: n.adminName || 'Admin',
        body: n.body || '',
        createdAt: formatDateLabel(n.createdAt),
      }))
    : [];

  return {
    id: String(raw?._id || raw?.id || ''),
    name: raw?.name || 'User',
    email: raw?.email || '',
    subject: raw?.subject || 'Support Request',
    message: raw?.message || '',
    status,
    statusLabel: SUPPORT_STATUS_LABELS[status] || status,
    internalNotes: notes,
    createdAt: formatDateLabel(raw?.createdAt),
    updatedAt: formatDateLabel(raw?.updatedAt),
  };
}

/**
 * Fetch support requests from GET /api/admin/support?q=&status=.
 */
export async function fetchAdminSupport(token, { q = '', status = '' } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (['open', 'in_progress', 'resolved'].includes(status)) {
    params.set('status', status);
  }
  const qs = params.toString();
  const path = qs ? `${ADMIN_ENDPOINTS.SUPPORT}?${qs}` : ADMIN_ENDPOINTS.SUPPORT;

  const data = await apiRequest(path, {
    method: 'GET',
    token,
  });

  return Array.isArray(data?.tickets)
    ? data.tickets.map(normalizeSupportTicket)
    : [];
}

/**
 * Update a support request's status and/or add an internal note via PATCH /api/admin/support/:id.
 */
export async function updateAdminSupport(token, ticketId, { status, note }) {
  const body = {};
  if (status !== undefined) body.status = status;
  if (typeof note === 'string' && note.trim()) body.note = note.trim();

  const data = await apiRequest(ADMIN_ENDPOINTS.SUPPORT_UPDATE(ticketId), {
    method: 'PATCH',
    body,
    token,
  });

  return data?.ticket ? normalizeSupportTicket(data.ticket) : null;
}

/**
 * Fetch paginated admin activity logs from GET /api/admin/activity?page=&limit=.
 */
export async function fetchAdminActivity(token, { page = 1, limit = 15 } = {}) {
  const data = await apiRequest(
    `${ADMIN_ENDPOINTS.ACTIVITY}?page=${page}&limit=${limit}`,
    {
      method: 'GET',
      token,
    }
  );

  const activity = Array.isArray(data?.activity)
    ? data.activity.map((item) => ({
        id: String(item._id || item.id || `${item.action}-${item.createdAt}`),
        adminName: item.adminName || 'Admin',
        action: item.action || 'activity',
        targetType: item.targetType || 'platform',
        summary: item.summary || item.action || 'Admin action',
        createdAt: formatDateLabel(item.createdAt),
      }))
    : [];

  return {
    activity,
    total: Number(data?.total ?? activity.length),
    page: Number(data?.page ?? page),
    totalPages: Number(data?.totalPages ?? 1),
  };
}

/**
 * Fetch admin profile, notification preferences, and read-only permissions from GET /api/admin/settings.
 */
export async function fetchAdminSettings(token) {
  const data = await apiRequest(ADMIN_ENDPOINTS.SETTINGS, {
    method: 'GET',
    token,
  });

  return {
    profile: {
      name: data?.profile?.name || 'Administrator',
      email: data?.profile?.email || '',
    },
    preferences: {
      email: Boolean(data?.preferences?.email ?? true),
      inApp: Boolean(data?.preferences?.inApp ?? true),
    },
    permissions: Array.isArray(data?.permissions) ? data.permissions : [],
  };
}

/**
 * Update admin profile name and notification preferences via PATCH /api/admin/settings/profile.
 */
export async function updateAdminProfile(token, { name, preferences }) {
  return apiRequest(ADMIN_ENDPOINTS.SETTINGS_PROFILE, {
    method: 'PATCH',
    body: {
      name: typeof name === 'string' ? name.trim() : undefined,
      preferences,
    },
    token,
  });
}

/**
 * Change administrator password via POST /api/admin/settings/password.
 */
export async function changeAdminPassword(
  token,
  { currentPassword, newPassword }
) {
  return apiRequest(ADMIN_ENDPOINTS.SETTINGS_PASSWORD, {
    method: 'POST',
    body: { currentPassword, newPassword },
    token,
  });
}

