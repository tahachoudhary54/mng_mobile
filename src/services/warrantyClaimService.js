import { WARRANTY_CLAIM_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';
import {
  MAX_UPLOAD_SIZE_BYTES,
  getMimeTypeFromFile,
  prepareUploadFile,
  uploadAndSaveDocument,
} from './uploadService';

export const CLAIM_STATUSES = [
  'Draft',
  'Ready to Submit',
  'Submitted',
  'Under Review',
  'Service Visit Scheduled',
  'Resolved',
  'Rejected',
  'Closed',
];

const WARRANTY_DOC_PATTERN =
  /\b(?:warranty|guarantee|appliance|electronics|laptop|phone|tv|ac|fridge|refrigerator|washing\s*machine)\b/i;

const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export function isWarrantyEligibleDocument(doc) {
  if (!doc) return false;
  const status = String(doc.status || '').toLowerCase();
  if (status === 'archived') return false;
  const docType = String(doc.docType || '').toLowerCase();
  const category = String(doc.category || '').toLowerCase();
  const title = String(doc.title || doc.name || '');
  return (
    docType === 'warranty' ||
    docType === 'warranties' ||
    category === 'warranty' ||
    category === 'warranties' ||
    WARRANTY_DOC_PATTERN.test(`${title} ${docType} ${category}`)
  );
}

/**
 * Fetch user's existing warranty claims and eligible warranty documents
 * from GET /api/warranty-claims.
 */
export async function fetchWarrantyClaimsOverview(token) {
  const data = await apiRequest(WARRANTY_CLAIM_ENDPOINTS.LIST, {
    method: 'GET',
    token,
  });

  return {
    claims: Array.isArray(data?.claims) ? data.claims : [],
    eligibleDocuments: Array.isArray(data?.eligibleDocuments)
      ? data.eligibleDocuments
      : [],
  };
}

/**
 * Run AI warranty assessment + checklist + verified facts + manufacturer support
 * via POST /api/warranty-claims/assess.
 */
export async function assessWarrantyClaim(
  token,
  {
    documentId,
    issueDescription = '',
    brand = '',
    modelNumber = '',
    serialNumber = '',
    purchaseDate = '',
  }
) {
  if (!documentId) {
    throw new Error('Please select a warranty product document first.');
  }

  return apiRequest(WARRANTY_CLAIM_ENDPOINTS.ASSESS, {
    method: 'POST',
    token,
    body: {
      documentId,
      issueDescription: String(issueDescription || '').trim(),
      brand: String(brand || '').trim(),
      modelNumber: String(modelNumber || '').trim(),
      serialNumber: String(serialNumber || '').trim(),
      purchaseDate: String(purchaseDate || '').trim(),
    },
    timeoutMs: 30000,
  });
}

/**
 * Generate editable AI claim letter via POST /api/warranty-claims/letter.
 */
export async function generateClaimLetter(
  token,
  {
    documentId,
    brand = '',
    modelNumber = '',
    serialNumber = '',
    purchaseDate = '',
    issueDescription = '',
  }
) {
  if (!documentId) {
    throw new Error('Please select a warranty product document first.');
  }

  return apiRequest(WARRANTY_CLAIM_ENDPOINTS.LETTER, {
    method: 'POST',
    token,
    body: {
      documentId,
      brand: String(brand || '').trim(),
      modelNumber: String(modelNumber || '').trim(),
      serialNumber: String(serialNumber || '').trim(),
      purchaseDate: String(purchaseDate || '').trim(),
      issueDescription: String(issueDescription || '').trim(),
    },
    timeoutMs: 30000,
  });
}

/**
 * Create a new warranty claim record via POST /api/warranty-claims.
 * Explicit confirmSubmit === true is required when status === 'Submitted'.
 */
export async function createWarrantyClaim(token, payload) {
  const data = await apiRequest(WARRANTY_CLAIM_ENDPOINTS.CREATE, {
    method: 'POST',
    token,
    body: payload,
  });
  return data?.claim || null;
}

/**
 * Update an existing warranty claim via PATCH /api/warranty-claims/:id.
 * Explicit confirmSubmit === true is required when transitioning to 'Submitted'.
 */
export async function updateWarrantyClaim(token, claimId, payload) {
  if (!claimId) {
    throw new Error('Claim ID is required to update a warranty claim.');
  }
  const data = await apiRequest(WARRANTY_CLAIM_ENDPOINTS.UPDATE(claimId), {
    method: 'PATCH',
    token,
    body: payload,
  });
  return data?.claim || null;
}

/**
 * Validate and upload a supporting photo or PDF attachment using the existing
 * POST /api/documents infrastructure.
 */
export async function uploadSupportingAttachment(
  token,
  { file, productTitle = 'Warranty Product', folderId = null }
) {
  if (!file?.uri) {
    throw new Error('No file selected.');
  }

  const mimeType = getMimeTypeFromFile(file);
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
    throw new Error('Unsupported file type. Please choose a JPG, PNG, WEBP, or PDF file.');
  }

  const rawSize = Number(file.size || 0);
  if (rawSize > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error('File exceeds the 10 MB upload limit. Please select a smaller file.');
  }

  const prepared = await prepareUploadFile(file);
  if (Number(prepared?.size || 0) > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error('Prepared file still exceeds the 10 MB limit.');
  }

  const savedDoc = await uploadAndSaveDocument(token, {
    file: prepared,
    folderId: folderId || undefined,
    title: `${String(productTitle || 'Warranty').trim()} - Claim Attachment`,
    docType: 'Other',
    expiryDate: '',
    fieldValues: {},
  });

  return {
    fileName: savedDoc?.fileName || prepared.name || 'attachment',
    fileUrl: savedDoc?.fileUrl || '',
    documentId: savedDoc?.id || null,
  };
}

