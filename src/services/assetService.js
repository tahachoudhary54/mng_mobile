import { fetchDocumentsAndFolders } from './documentsService';

function getExtractedField(doc, fieldName) {
  const rawValue = doc?.rawExtractedFields?.[fieldName];
  const normalizedRawValue =
    rawValue && typeof rawValue === 'object'
      ? rawValue.value ?? rawValue.text ?? rawValue.number
      : rawValue;
  if (normalizedRawValue !== undefined && normalizedRawValue !== null && String(normalizedRawValue).trim()) {
    return String(normalizedRawValue).trim();
  }

  const label = fieldName === 'vehicleNumber' ? 'Vehicle Number' : 'Document Number';
  if (Array.isArray(doc?.extractedFields)) {
    const entry = doc.extractedFields.find(
      (item) => String(item?.label || '').toLowerCase() === label.toLowerCase()
    );
    if (entry?.value !== undefined && entry?.value !== null) return String(entry.value).trim();
  } else if (doc?.extractedFields?.[fieldName] !== undefined) {
    return String(doc.extractedFields[fieldName]).trim();
  }

  return '';
}

function classifyAssetCategory(doc) {
  const text = `${doc.category || ''} ${doc.docType || ''} ${doc.name || ''}`.toLowerCase();
  if (
    getExtractedField(doc, 'vehicleNumber') ||
    doc.category === 'Vehicle' ||
    /(vehicle|car|bike|motor|puc|rc\b)/.test(text)
  ) {
    return 'Vehicles';
  }
  if (
    doc.category === 'Warranties' ||
    /(warranty|electronics|appliance|laptop|phone|tv|ac\b|fridge)/.test(text)
  ) {
    return 'Electronics';
  }
  if (/(property|house|flat|apartment|lease|rent|deed|home)/.test(text)) {
    return 'Property';
  }
  return 'Other';
}

function isAssetRelevantDocument(doc) {
  if (!doc || doc.status === 'Archived') return false;
  if (getExtractedField(doc, 'vehicleNumber')) return true;
  if (doc.category === 'Vehicle' || doc.category === 'Warranties') return true;
  const text = `${doc.docType || ''} ${doc.name || ''}`.toLowerCase();
  return /(vehicle|car|bike|puc|rc\b|warranty|appliance|laptop|property|lease|rent|deed|home\s*insurance)/.test(
    text
  );
}

/**
 * Derive user asset records from real backend documents (GET /api/documents),
 * including linked documents from Document.relatedDocumentIds.
 * Note: Standalone Asset CRUD (purchase price, maintenance schedules) is not
 * yet implemented on mng_backend.
 */
export async function fetchUserAssets(token) {
  const { documents } = await fetchDocumentsAndFolders(token);
  const docById = new Map(documents.map((d) => [d.id, d]));

  const assets = documents
    .filter(isAssetRelevantDocument)
    .map((doc) => {
      const category = classifyAssetCategory(doc);
      const linkedIds = Array.isArray(doc.relatedDocumentIds)
        ? [...new Set(doc.relatedDocumentIds.map((id) => String(id).trim()).filter(Boolean))]
        : [];
      const relatedDocuments = [
        doc,
        ...linkedIds
          .filter((id) => id !== doc.id)
          .map((id) => docById.get(id))
          .filter(Boolean),
      ];

      const detailParts = [];
      if (doc.docType && doc.docType !== 'Other') {
        detailParts.push(doc.docType);
      }
      const vehicleNumber = getExtractedField(doc, 'vehicleNumber');
      const documentNumber = getExtractedField(doc, 'documentNumber');
      if (vehicleNumber) {
        detailParts.push(`Reg: ${vehicleNumber}`);
      } else if (documentNumber) {
        detailParts.push(`Ref: ${documentNumber}`);
      }

      return {
        id: doc.id,
        name: doc.name,
        category,
        details: detailParts.join(' · ') || doc.folderName || 'Saved record',
        warrantyEnd: doc.expiryDate || null,
        warrantyStatus: doc.expiryDate ? doc.status : 'No expiry set',
        primaryDocument: doc,
        relatedDocuments,
      };
    });

  return assets;
}

