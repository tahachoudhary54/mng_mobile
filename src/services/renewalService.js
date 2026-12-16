import { GUIDANCE_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

function normalizeGuideCategory(rawCategory, title) {
  const text = `${rawCategory || ''} ${title || ''}`.toLowerCase();
  if (/(passport|driving|licence|license|aadhaar|pan|voter|identity)/.test(text)) {
    return 'Identity';
  }
  if (/(puc|vehicle|rc\b|motor|car|bike)/.test(text)) {
    return 'Vehicle';
  }
  if (/(insurance|policy|mediclaim|health)/.test(text)) {
    return 'Insurance';
  }
  if (/(warranty|appliance|electronics)/.test(text)) {
    return 'Warranty';
  }
  return rawCategory ? String(rawCategory) : 'General';
}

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
  return String(dateValue);
}

function normalizeGuide(raw) {
  const id = String(raw.id || raw.slug || raw._id || '');
  const title = raw.title || 'Renewal Guide';
  const category = normalizeGuideCategory(raw.category, title);
  const authority = raw.authority || '';

  const steps = Array.isArray(raw.steps)
    ? raw.steps
        .map((s) => (typeof s === 'string' ? s : s?.text))
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  const requiredDocuments = Array.isArray(raw.requiredDocuments)
    ? raw.requiredDocuments.filter(
        (d) => typeof d === 'string' && d.trim().length > 0
      )
    : [];

  let officialLinks = [];
  if (Array.isArray(raw.officialLinks) && raw.officialLinks.length > 0) {
    officialLinks = raw.officialLinks
      .filter((l) => l && typeof l.url === 'string' && l.url.trim())
      .map((l) => ({
        label: l.label || authority || 'Official Portal',
        url: l.url.trim(),
      }));
  } else if (typeof raw.officialUrl === 'string' && raw.officialUrl.trim()) {
    officialLinks = [
      {
        label: authority || 'Official Portal',
        url: raw.officialUrl.trim(),
      },
    ];
  }

  const checklistSource =
    requiredDocuments.length > 0 ? requiredDocuments : steps;
  const checklist = checklistSource.map((label, idx) => ({
    id: `${id}-chk-${idx}`,
    label,
    done: false,
  }));

  const summaryParts = [];
  if (requiredDocuments.length > 0) {
    summaryParts.push(`${requiredDocuments.length} docs`);
  }
  if (steps.length > 0) {
    summaryParts.push(`${steps.length} steps`);
  }

  return {
    id,
    slug: raw.slug || id,
    title,
    category,
    documentType: category,
    authority,
    description:
      raw.notes ||
      (authority
        ? `Official authority: ${authority}`
        : 'General preparation steps for renewal.'),
    steps,
    requiredDocuments,
    officialLinks,
    fees: raw.fees || '',
    processing: raw.processing || '',
    notes: raw.notes || '',
    lastUpdated: formatDateLabel(raw.lastUpdated || raw.lastVerifiedAt),
    checklist,
    prepSummary: summaryParts.join(' · ') || 'Preparation guide',
    disclaimer:
      'General preparation guidance only. Verify current forms, fees, and official rules on the authority portal before applying.',
  };
}

/**
 * Fetch published renewal guides from GET /api/plans/renewal-guides.
 */
export async function fetchRenewalGuides(token) {
  const data = await apiRequest(GUIDANCE_ENDPOINTS.RENEWAL_GUIDES, {
    method: 'GET',
    token,
  });

  const rawGuides = Array.isArray(data?.guides) ? data.guides : [];
  return rawGuides.map(normalizeGuide);
}

/**
 * Match a guide against the user's real MngWell documents.
 */
export function matchRelatedDocumentsForGuide(guide, documents) {
  if (!guide || !Array.isArray(documents) || documents.length === 0) {
    return [];
  }

  const guideText = `${guide.slug || ''} ${guide.title || ''} ${guide.category || ''}`.toLowerCase();
  const keywords = [];
  if (guideText.includes('passport')) keywords.push('passport');
  if (guideText.includes('driving') || guideText.includes('licence') || guideText.includes('license')) {
    keywords.push('driving', 'licence', 'license', 'dl');
  }
  if (guideText.includes('puc')) keywords.push('puc', 'pollution');
  if (guideText.includes('insurance')) keywords.push('insurance', 'policy', 'mediclaim');
  if (guideText.includes('vehicle')) keywords.push('vehicle', 'car', 'bike', 'rc');

  if (keywords.length === 0) return [];

  return documents.filter((doc) => {
    const docText = `${doc.name || ''} ${doc.docType || ''} ${doc.category || ''}`.toLowerCase();
    return keywords.some((kw) => docText.includes(kw));
  });
}

