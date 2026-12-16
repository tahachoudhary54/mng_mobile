import { fetchDocumentsAndFolders } from './documentsService';

function classifyAssetCategory(doc) {
  const text = `${doc.category || ''} ${doc.docType || ''} ${doc.name || ''}`.toLowerCase();
  if (
    doc.extractedFields?.vehicleNumber ||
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
  if (doc.extractedFields?.vehicleNumber) return true;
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
      const linked = Array.isArray(doc.relatedDocumentIds)
        ? doc.relatedDocumentIds
            .map((id) => docById.get(String(id)))
            .filter(Boolean)
        : [];

      const relatedDocuments = [
        doc,
        ...linked.filter((d) => d.id !== doc.id),
      ];

      const detailParts = [];
      if (doc.docType && doc.docType !== 'Other') {
        detailParts.push(doc.docType);
      }
      if (doc.extractedFields?.vehicleNumber) {
        detailParts.push(`Reg: ${doc.extractedFields.vehicleNumber}`);
      } else if (doc.extractedFields?.documentNumber) {
        detailParts.push(`Ref: ${doc.extractedFields.documentNumber}`);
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

