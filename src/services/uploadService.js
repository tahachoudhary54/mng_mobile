import * as ImageManipulator from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { DOCUMENT_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';
import { mapBackendDocument } from './documentsService';

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (matches backend multer limit)
export const UPLOAD_TIMEOUT_MS = 45000;
const TARGET_IMAGE_BYTES = 850 * 1024; // Keep under nginx 1 MB default limit

export function getMimeTypeFromFile(file) {
  const rawMime = String(file?.mimeType || '').trim().toLowerCase();
  if (rawMime && rawMime.includes('/')) {
    return rawMime;
  }
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

/**
 * Resize and compress image files so camera/gallery photos stay crisp for OCR
 * while remaining well under server body size limits.
 */
export async function prepareUploadFile(file) {
  const mimeType = getMimeTypeFromFile(file);
  if (mimeType === 'application/pdf' || !file?.uri) {
    return { ...file, mimeType };
  }

  let currentSize = Number(file.size || 0);
  if (!currentSize) {
    try {
      const info = new File(file.uri).info();
      if (info?.size) currentSize = Number(info.size);
    } catch {
      // Ignore file info errors and compress anyway
    }
  }

  if (currentSize > 0 && currentSize <= TARGET_IMAGE_BYTES) {
    return { ...file, size: currentSize, mimeType };
  }

  try {
    const manipulated = await ImageManipulator.manipulateAsync(
      file.uri,
      [{ resize: { width: 1400 } }],
      { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG }
    );

    let nextSize = currentSize;
    try {
      const info = new File(manipulated.uri).info();
      if (info?.size) nextSize = Number(info.size);
    } catch {
      // Ignore size lookup failure
    }

    const baseName = String(file.name || `document_${Date.now()}`).replace(
      /\.[^/.]+$/,
      ''
    );

    return {
      ...file,
      uri: manipulated.uri,
      name: `${baseName}.jpg`,
      size: nextSize,
      mimeType: 'image/jpeg',
    };
  } catch {
    return { ...file, mimeType };
  }
}

function buildFilePart(file) {
  return {
    uri: file.uri,
    name: file.name || `document_${Date.now()}.jpg`,
    type: getMimeTypeFromFile(file),
  };
}

export function buildEditableFieldsFromOcr(ocrData, fallbackTitle = '') {
  const fields = ocrData?.fields || {};
  const list = [
    {
      key: 'title',
      label: 'Document Name',
      value: String(ocrData?.title || fallbackTitle || '').trim(),
      required: true,
    },
    {
      key: 'docType',
      label: 'Document Type',
      value: String(ocrData?.docType || 'Other').trim(),
      required: false,
    },
  ];

  const optionalSpecs = [
    { key: 'expiryDate', label: 'Expiry Date (YYYY-MM-DD)', val: fields.expiryDate },
    { key: 'fullName', label: 'Full Name', val: fields.fullName },
    { key: 'fatherName', label: "Father's Name", val: fields.fatherName },
    { key: 'motherName', label: "Mother's Name", val: fields.motherName },
    { key: 'mobileNumber', label: 'Mobile Number', val: fields.mobileNumber },
    { key: 'email', label: 'Email', val: fields.email },
    { key: 'gender', label: 'Gender', val: fields.gender },
    { key: 'documentNumber', label: 'Document Number', val: fields.documentNumber },
    { key: 'vehicleNumber', label: 'Vehicle Number', val: fields.vehicleNumber },
    { key: 'dateOfBirth', label: 'Date of Birth (YYYY-MM-DD)', val: fields.dateOfBirth },
    { key: 'careOf', label: 'Care Of', val: fields.careOf },
    {
      key: 'age',
      label: 'Age',
      val: fields.age !== null && fields.age !== undefined ? String(fields.age) : '',
    },
    { key: 'address', label: 'Address', val: fields.address },
  ];

  for (const spec of optionalSpecs) {
    const trimmed = String(spec.val || '').trim();
    if (trimmed !== '') {
      list.push({
        key: spec.key,
        label: spec.label,
        value: trimmed,
        required: false,
      });
    }
  }

  const extractedCount = [
    fields.fullName,
    fields.fatherName,
    fields.motherName,
    fields.mobileNumber,
    fields.email,
    fields.gender,
    fields.documentNumber,
    fields.vehicleNumber,
    fields.dateOfBirth,
    fields.careOf,
    fields.address,
    fields.expiryDate,
  ].filter((v) => v && String(v).trim() !== '').length;

  return {
    fields: list,
    extractedCount,
  };
}

export async function runDocumentOcr(file, token = null) {
  const formData = new FormData();
  formData.append('file', buildFilePart(file));
  if (file?.name) {
    formData.append('fileName', file.name);
  }

  return apiRequest(DOCUMENT_ENDPOINTS.OCR, {
    method: 'POST',
    body: formData,
    token,
    timeoutMs: UPLOAD_TIMEOUT_MS,
  });
}

export async function uploadAndSaveDocument(
  token,
  {
    file,
    folderId,
    title,
    docType,
    expiryDate,
    fieldValues,
    customFields = [],
    folderMap = new Map(),
    identityGroup = { relation: 'unknown' },
  }
) {
  const formData = new FormData();
  if (file?.uri) {
    formData.append('file', buildFilePart(file));
  }
  formData.append('title', String(title || '').trim());
  formData.append('docType', String(docType || 'Other').trim() || 'Other');
  formData.append('identityGroup', JSON.stringify(identityGroup));
  if (folderId) {
    formData.append('folderId', String(folderId));
  }
  if (expiryDate) {
    formData.append('expiryDate', String(expiryDate).trim());
  }
  if (fieldValues.fullName) formData.append('fullName', fieldValues.fullName.trim());
  if (fieldValues.fatherName) formData.append('fatherName', fieldValues.fatherName.trim());
  if (fieldValues.motherName) formData.append('motherName', fieldValues.motherName.trim());
  if (fieldValues.mobileNumber) formData.append('mobileNumber', fieldValues.mobileNumber.trim());
  if (fieldValues.email) formData.append('email', fieldValues.email.trim());
  if (fieldValues.gender) formData.append('gender', fieldValues.gender.trim());
  if (fieldValues.address) formData.append('address', fieldValues.address.trim());
  if (fieldValues.vehicleNumber) {
    formData.append('vehicleNumber', fieldValues.vehicleNumber.trim());
  }
  if (fieldValues.documentNumber) {
    formData.append('documentNumber', fieldValues.documentNumber.trim());
  }
  if (fieldValues.dateOfBirth) {
    formData.append('dateOfBirth', fieldValues.dateOfBirth.trim());
  }
  if (fieldValues.age) {
    formData.append('age', String(fieldValues.age).trim());
  }
  const cleanCustom = Array.isArray(customFields)
    ? customFields
        .filter((f) => f && String(f.name || '').trim())
        .map((f) => ({
          name: String(f.name).trim(),
          value: String(f.value || '').trim(),
        }))
    : [];
  if (cleanCustom.length > 0) {
    formData.append('customFields', JSON.stringify(cleanCustom));
  }

  const created = await apiRequest(DOCUMENT_ENDPOINTS.CREATE, {
    method: 'POST',
    token,
    body: formData,
    timeoutMs: UPLOAD_TIMEOUT_MS,
  });

  let savedDoc = created?.document;
  if (savedDoc && !savedDoc.confirmed) {
    try {
      const confirmedRes = await apiRequest(
        DOCUMENT_ENDPOINTS.CONFIRM(savedDoc._id || savedDoc.id),
        {
          method: 'PATCH',
          token,
          body: {
            title: savedDoc.title,
            expiryDate: savedDoc.expiryDate || null,
            extractedFields: savedDoc.extractedFields,
          },
        }
      );
      if (confirmedRes?.document) {
        savedDoc = confirmedRes.document;
      }
    } catch {
      // Document is already saved in DB; confirmation failure shouldn't hide saved record
    }
  }

  return mapBackendDocument(savedDoc, folderMap);
}

