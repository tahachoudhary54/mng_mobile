import { DOCUMENT_ENDPOINTS, FOLDER_ENDPOINTS } from '../config/api';
import { apiRequest, ApiError } from './apiClient';

const DAY_MS = 24 * 60 * 60 * 1000;
export const FREE_PLAN_FOLDER_COUNT_LIMIT = 2;

function applyFolderCountLimit(folders, planId) {
  if (String(planId || '').toLowerCase() !== 'free') return folders;

  return [...folders]
    .sort((a, b) => {
      const dateOrder = String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      return dateOrder || a.id.localeCompare(b.id);
    })
    .slice(0, FREE_PLAN_FOLDER_COUNT_LIMIT);
}

function todayKey() {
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
  const currentMs = Date.parse(`${todayKey()}T00:00:00Z`);
  if (!Number.isFinite(targetMs) || !Number.isFinite(currentMs)) return null;
  return Math.round((targetMs - currentMs) / DAY_MS);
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

function classifyDocumentCategory(docType, title) {
  const text = `${docType || ''} ${title || ''}`.toLowerCase();
  if (/(aadhaar|passport|pan\b|identity|id\s*card|voter|birth|driving\s*licen)/.test(text)) {
    return 'Identity';
  }
  if (/(insurance|policy|mediclaim|health\s*cover)/.test(text)) {
    return 'Insurance';
  }
  if (/(vehicle|car|bike|motor|puc|rc\b)/.test(text)) {
    return 'Vehicle';
  }
  if (/(warranty|appliance|electronics|fridge|ac\b|laptop)/.test(text)) {
    return 'Warranties';
  }
  if (/(bill|electricity|tax|invoice|receipt|bank|loan|rent|lease|property|deed)/.test(text)) {
    return 'Financial';
  }
  return 'Other';
}

function computeDocumentStatus(rawDoc) {
  if (rawDoc.status === 'archived') return 'Archived';
  const diff = getDaysUntil(rawDoc.expiryDate);
  if (diff !== null && diff < 0) return 'Expired';
  if (diff !== null && diff <= 30) return 'Expiring Soon';
  return 'Active';
}

function formatExtractedFieldsList(fields) {
  if (!fields || typeof fields !== 'object') return [];
  const entries = [];
  const labels = [
    ['fullName', 'Full Name'],
    ['careOf', 'Care Of'],
    ['documentNumber', 'Document Number'],
    ['vehicleNumber', 'Vehicle Number'],
    ['dateOfBirth', 'Date of Birth'],
    ['age', 'Age'],
    ['address', 'Address'],
  ];
  for (const [key, label] of labels) {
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

export function mapBackendDocument(rawDoc, folderMap = new Map()) {
  const id = String(rawDoc._id || rawDoc.id);
  const folderId = String(rawDoc.folderId || '');
  const docType = rawDoc.docType || 'Other';
  const name = rawDoc.title || 'Untitled Document';
  const isPdf = Boolean(
    rawDoc.fileName?.toLowerCase().endsWith('.pdf') ||
      rawDoc.fileUrl?.toLowerCase().endsWith('.pdf')
  );
  const expiryDate = rawDoc.expiryDate ? String(rawDoc.expiryDate).slice(0, 10) : null;
  const addedDate = rawDoc.createdAt ? String(rawDoc.createdAt).slice(0, 10) : '';
  const extractedFields = formatExtractedFieldsList(rawDoc.extractedFields);

  const searchableText = [
    name,
    docType,
    folderMap.get(folderId) || '',
    ...extractedFields.map((f) => f.value),
  ]
    .join(' ')
    .toLowerCase();

  return {
    id,
    folderId,
    folderName: folderMap.get(folderId) || 'Personal Folder',
    name,
    docType,
    category: classifyDocumentCategory(docType, name),
    status: computeDocumentStatus(rawDoc),
    rawStatus: rawDoc.status || 'active',
    confirmed: Boolean(rawDoc.confirmed),
    reminders: {
      days: Array.isArray(rawDoc.reminders?.days)
        ? rawDoc.reminders.days.map(Number).filter(Number.isFinite)
        : [30, 7, 2],
      email: Boolean(rawDoc.reminders?.email ?? true),
      inApp: Boolean(rawDoc.reminders?.inApp ?? true),
      whatsapp: Boolean(rawDoc.reminders?.whatsapp ?? false),
    },
    addedDate,
    addedLabel: addedDate ? formatReadableDate(addedDate) : 'Recently added',
    expiryDate,
    expiryDateRaw: expiryDate || '',
    expiryLabel: expiryDate ? formatReadableDate(expiryDate) : null,
    fileType: isPdf ? 'PDF' : 'IMAGE',
    fileName: rawDoc.fileName || null,
    fileUrl: rawDoc.fileUrl || null,
    sharedReadOnly: Boolean(rawDoc.sharedReadOnly),
    sharedBy: rawDoc.sharedBy || '',
    relatedDocumentIds: Array.isArray(rawDoc.relatedDocumentIds)
      ? rawDoc.relatedDocumentIds.map(String)
      : [],
    identityGroup: rawDoc.identityGroup || { id: 'unknown', relation: 'unknown', label: 'Unassigned', status: 'unknown' },
    extractedFields,
    rawExtractedFields: rawDoc.extractedFields || {},
    searchableText,
  };
}

export function mapBackendFolder(rawFolder) {
  return {
    id: String(rawFolder._id || rawFolder.id),
    name: rawFolder.name || 'Folder',
    scope: rawFolder.scope || 'personal',
    fileCount: Number(rawFolder.fileCount || 0),
    fileLimit: rawFolder.fileLimit ?? null,
    createdAt: rawFolder.createdAt || null,
  };
}

export async function fetchDocumentsAndFolders(token) {
  if (!token) {
    throw new ApiError('Authentication required.', { status: 401 });
  }

  const [docsRes, foldersRes] = await Promise.all([
    apiRequest(DOCUMENT_ENDPOINTS.LIST, { token }),
    apiRequest(FOLDER_ENDPOINTS.LIST, { token }),
  ]);

  const rawFolders = foldersRes?.folders || [];
  const allFolders = rawFolders.map(mapBackendFolder);
  const planId = foldersRes?.planId || 'free';
  const folderMap = new Map(allFolders.map((f) => [f.id, f.name]));
  const folders = applyFolderCountLimit(allFolders, planId);
  const documents = (docsRes?.documents || []).map((d) =>
    mapBackendDocument(d, folderMap)
  );

  return {
    documents,
    folders,
    mismatches: docsRes?.mismatches || [],
    planId,
  };
}

export async function fetchDocumentById(token, documentId, folderName = '') {
  if (!token) throw new ApiError('Authentication required.', { status: 401 });
  const response = await apiRequest(DOCUMENT_ENDPOINTS.DETAIL(documentId), { token });
  const rawDoc = response?.document;
  if (!rawDoc) throw new ApiError('Document not found.', { status: 404 });
  const folderMap = new Map([[String(rawDoc.folderId || ''), folderName || 'Personal Folder']]);
  return mapBackendDocument(rawDoc, folderMap);
}

export async function fetchFoldersList(token) {
  if (!token) {
    throw new ApiError('Authentication required.', { status: 401 });
  }
  const res = await apiRequest(FOLDER_ENDPOINTS.LIST, { token });
  const planId = res?.planId || 'free';
  return {
    folders: applyFolderCountLimit((res?.folders || []).map(mapBackendFolder), planId),
    planId,
  };
}

export async function createFolder(token, { name, scope = 'personal' }) {
  const res = await apiRequest(FOLDER_ENDPOINTS.CREATE, {
    method: 'POST',
    token,
    body: { name, scope },
  });
  return mapBackendFolder(res.folder);
}

export async function renameFolder(token, folderId, name) {
  const res = await apiRequest(FOLDER_ENDPOINTS.RENAME(folderId), {
    method: 'PATCH',
    token,
    body: { name },
  });
  return mapBackendFolder(res.folder);
}

export async function deleteFolder(token, folderId) {
  return apiRequest(FOLDER_ENDPOINTS.DELETE(folderId), {
    method: 'DELETE',
    token,
  });
}

export async function updateDocumentDetails(
  token,
  documentId,
  { title, expiryDate, extractedFields, identityGroup },
  folderMap = new Map()
) {
  const res = await apiRequest(DOCUMENT_ENDPOINTS.CONFIRM(documentId), {
    method: 'PATCH',
    token,
    body: {
      title,
      expiryDate: expiryDate || null,
      extractedFields,
      ...(identityGroup ? { identityGroup } : {}),
    },
  });
  return mapBackendDocument(res.document, folderMap);
}

export async function renewDocument(
  token,
  documentId,
  { newTitle, newExpiryDate },
  folderMap = new Map()
) {
  const body = {
    newExpiryDate: String(newExpiryDate || '').trim(),
  };
  if (newTitle !== undefined && String(newTitle).trim() !== '') {
    body.newTitle = String(newTitle).trim();
  }
  const res = await apiRequest(DOCUMENT_ENDPOINTS.RENEW(documentId), {
    method: 'POST',
    token,
    body,
  });
  return {
    renewedDocument: res?.renewedDocument
      ? mapBackendDocument(res.renewedDocument, folderMap)
      : null,
    archivedDocumentId: String(res?.archivedDocumentId || documentId),
  };
}

const documentChangeListeners = new Set();

export function subscribeDocumentsChanged(listener) {
  documentChangeListeners.add(listener);
  return () => documentChangeListeners.delete(listener);
}

export function notifyDocumentsChanged(event) {
  documentChangeListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // ignore listener errors
    }
  });
}

export async function deleteDocument(token, documentId) {
  const res = await apiRequest(DOCUMENT_ENDPOINTS.DELETE(documentId), {
    method: 'DELETE',
    token,
  });
  notifyDocumentsChanged({ type: 'deleted', id: String(documentId) });
  return res;
}

