import { DOCUMENT_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

export const EDGE_COLORS = {
  manual: '#1557E8',
  vehicle: '#0F766E',
  reference: '#7C3AED',
  holder: '#2563EB',
  category: '#64748B',
  folder: '#94A3B8',
};

export const EDGE_LABELS = {
  manual: 'Manual link',
  vehicle: 'Same vehicle',
  reference: 'Shared ID',
  holder: 'Same holder',
  category: 'Related topic',
  folder: 'Same folder',
};

export const GROUP_COLORS = {
  identity: '#1557E8',
  vehicle: '#0F766E',
  insurance: '#7C3AED',
  warranty: '#D97706',
  financial: '#0284C7',
  other: '#475569',
};

/**
 * Fetch document relationship graph (nodes + automatic/manual edges)
 * from GET /api/documents/relationship-graph.
 */
export async function fetchRelationshipGraph(token) {
  const data = await apiRequest(DOCUMENT_ENDPOINTS.RELATIONSHIP_GRAPH, {
    method: 'GET',
    token,
  });

  const nodes = Array.isArray(data?.nodes)
    ? data.nodes.map((n) => ({
        id: String(n.id),
        title: n.title || 'Untitled Document',
        docType: n.docType || 'Other',
        folderId: n.folderId ? String(n.folderId) : null,
        folderName: n.folderName || 'Folder',
        expiryDate: n.expiryDate || null,
        fileUrl: n.fileUrl || null,
        fileName: n.fileName || null,
        fullName: n.fullName || null,
        vehicleNumber: n.vehicleNumber || null,
        documentNumber: n.documentNumber || null,
        group: String(n.group || 'other').toLowerCase(),
      }))
    : [];

  const edges = Array.isArray(data?.edges)
    ? data.edges.map((e) => ({
        id: String(e.id || `${e.source}:${e.target}:${e.kind}`),
        source: String(e.source),
        target: String(e.target),
        kind: e.kind || 'manual',
        reason: e.reason || EDGE_LABELS[e.kind] || 'Related',
      }))
    : [];

  return { nodes, edges };
}

/**
 * Create a manual bidirectional relationship via POST /api/documents/:id/links.
 */
export async function linkDocuments(token, sourceId, targetDocumentId) {
  return apiRequest(DOCUMENT_ENDPOINTS.ADD_LINK(sourceId), {
    method: 'POST',
    body: { targetDocumentId },
    token,
  });
}

/**
 * Remove a manual bidirectional relationship via DELETE /api/documents/:id/links/:targetId.
 */
export async function unlinkDocuments(token, sourceId, targetId) {
  return apiRequest(DOCUMENT_ENDPOINTS.REMOVE_LINK(sourceId, targetId), {
    method: 'DELETE',
    token,
  });
}

