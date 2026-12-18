import { CONSISTENCY_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

export function fetchConsistencyReport(token) {
  return apiRequest(CONSISTENCY_ENDPOINTS.REPORT, { token });
}

export function assignDocumentIdentity(token, documentId, assignment) {
  return apiRequest(CONSISTENCY_ENDPOINTS.ASSIGN_IDENTITY(documentId), {
    method: 'PATCH',
    body: assignment,
    token,
  });
}

export function resolveConsistencyMismatch(token, resolution) {
  return apiRequest(CONSISTENCY_ENDPOINTS.RESOLVE, {
    method: 'POST',
    body: resolution,
    token,
  });
}

export function reopenConsistencyResolution(token, resolutionId, notes) {
  return apiRequest(CONSISTENCY_ENDPOINTS.REOPEN(resolutionId), {
    method: 'POST',
    body: { notes },
    token,
  });
}

export function correctConsistencyOcr(token, documentId, correction) {
  return apiRequest(CONSISTENCY_ENDPOINTS.CORRECT_OCR(documentId), {
    method: 'POST',
    body: correction,
    token,
  });
}
