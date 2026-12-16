import { PLAN_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

function formatCurrency(amount, currency = 'INR') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '';
  const upperCurrency = String(currency || 'INR').toUpperCase();
  if (upperCurrency === 'INR') {
    return `₹${num.toFixed(num % 1 === 0 ? 0 : 2)}`;
  }
  return `${upperCurrency} ${num.toFixed(2)}`;
}

function formatDateLabel(dateValue) {
  if (!dateValue) return '';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return String(dateValue);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function normalizePlan(raw) {
  const id = String(raw.id || '');
  const isFree = id === 'free';
  const hasPrice = Number.isFinite(Number(raw.price)) && Number(raw.price) > 0;
  const priceLabel = isFree
    ? 'Free'
    : hasPrice
    ? formatCurrency(raw.price, raw.currency || 'INR')
    : 'Custom / TBD';

  const storageSummary =
    raw.folderCountLimit != null && raw.folderFileLimit != null
      ? `Up to ${raw.folderCountLimit} folders · ${raw.folderFileLimit} files/folder`
      : 'Higher folder & file limits';

  const durationVal = Number(raw.durationValue);
  const durationUnit = raw.durationUnit === 'months' ? 'months' : 'years';
  const durationLabel =
    Number.isInteger(durationVal) && durationVal >= 1
      ? `${durationVal} ${durationVal === 1 ? durationUnit.replace(/s$/, '') : durationUnit}`
      : null;

  return {
    id,
    name: raw.name || (isFree ? 'Free Plan' : 'Premium Plan'),
    price: raw.price ?? null,
    priceLabel,
    currency: raw.currency || 'INR',
    billingPeriod: isFree
      ? 'forever'
      : raw.billingPeriod || durationLabel || 'one-time / plan',
    durationValue: Number.isInteger(durationVal) && durationVal >= 1 ? durationVal : null,
    durationUnit,
    durationLabel,
    storageSummary,
    features: Array.isArray(raw.features)
      ? id === 'premium'
        ? raw.features.filter(
            (f) =>
              !String(f || '')
                .toLowerCase()
                .includes('document relationship graph')
          )
        : raw.features
      : [],
    whatsappRemindersAllowed: Boolean(raw.whatsappRemindersAllowed),
    familyFoldersAllowed: Boolean(raw.familyFoldersAllowed),
    channelsAllowed: Array.isArray(raw.channelsAllowed)
      ? raw.channelsAllowed
      : ['email', 'inApp'],
    enabled: raw.enabled !== false,
  };
}

function mapInvoiceStatus(raw) {
  if (raw.paymentStatus === 'confirmed' || raw.status === 'paid') {
    return { statusLabel: 'Paid', filterCategory: 'Paid' };
  }
  if (raw.paymentStatus === 'failed' || raw.status === 'cancelled' || raw.status === 'overdue') {
    return {
      statusLabel: raw.status === 'cancelled' ? 'Cancelled' : 'Failed',
      filterCategory: 'Failed',
    };
  }
  return { statusLabel: 'Pending', filterCategory: 'Pending' };
}

function normalizeInvoice(raw, user) {
  const { statusLabel, filterCategory } = mapInvoiceStatus(raw);
  const amountValue = Number(raw.totalAmount ?? raw.amount ?? 0);
  const currency = raw.currency || 'INR';

  return {
    id: String(raw._id || raw.id || ''),
    invoiceNumber: raw.invoiceNumber || `INV-${String(raw._id || '').slice(-6).toUpperCase()}`,
    description: raw.description || 'MngWell subscription',
    planId: raw.planId || 'premium',
    planName: raw.planId === 'free' ? 'Free Plan' : 'Premium Plan',
    amount: formatCurrency(amountValue, currency),
    date: formatDateLabel(raw.paidAt || raw.invoiceDate || raw.createdAt),
    statusLabel,
    filterCategory,
    paymentMethod: raw.razorpayPaymentId
      ? 'Razorpay'
      : raw.paymentReference
      ? 'Verified Payment'
      : 'Pending Payment',
    paymentReference: raw.paymentReference || raw.razorpayPaymentId || null,
    deliveryStatus: raw.deliveryStatus === 'sent' ? 'Sent via Email' : 'Not yet emailed',
    customerName: user?.name || 'MngWell User',
    customerEmail: user?.email || '',
  };
}

/**
 * Fetch available plans from GET /api/plans.
 */
export async function fetchPlans(token) {
  const data = await apiRequest(PLAN_ENDPOINTS.LIST, {
    method: 'GET',
    token,
  });

  const rawPlans = Array.isArray(data?.plans) ? data.plans : [];
  return rawPlans
    .filter((p) => p && p.enabled !== false)
    .map(normalizePlan);
}

/**
 * Select or request a plan via POST /api/plans/select.
 */
export async function selectPlan(token, planId) {
  return apiRequest(PLAN_ENDPOINTS.SELECT, {
    method: 'POST',
    body: { planId },
    token,
  });
}

export async function createRazorpayOrder(token, planId = 'premium') {
  return apiRequest(PLAN_ENDPOINTS.CREATE_ORDER, {
    method: 'POST',
    body: { planId },
    token,
  });
}

export async function verifyRazorpayPayment(
  token,
  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
) {
  return apiRequest(PLAN_ENDPOINTS.VERIFY_PAYMENT, {
    method: 'POST',
    body: {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    },
    token,
  });
}

/**
 * Fetch user billing invoices from GET /api/plans/invoices.
 */
export async function fetchInvoices(token, user) {
  const data = await apiRequest(PLAN_ENDPOINTS.INVOICES, {
    method: 'GET',
    token,
  });

  const rawInvoices = Array.isArray(data?.invoices) ? data.invoices : [];
  return rawInvoices.map((inv) => normalizeInvoice(inv, user));
}

