import { ASSISTANT_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

const ASSISTANT_TIMEOUT_MS = 30000;

/**
 * Normalize backend source items into the shape expected by SourceReferenceCard
 * and document detail navigation.
 */
export function mapAssistantSources(rawSources) {
  if (!Array.isArray(rawSources)) {
    return [];
  }

  return rawSources
    .filter((src) => src && (src.id || src._id || src.documentId))
    .map((src) => {
      const documentId = String(src.id || src._id || src.documentId);

      return {
        ...src,
        documentId,
        id: documentId,
        name: src.title || src.name || 'Untitled Document',
      };
    });
}

/**
 * Keep the recent conversation context in the same format accepted by the
 * website and backend. This context helps resolve follow-up wording; it is
 * never treated as document access authorization.
 */
export function mapAssistantHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];

  return rawHistory
    .filter((message) =>
      message &&
      (message.role === 'user' || message.role === 'assistant') &&
      typeof message.content === 'string' &&
      message.content.trim()
    )
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, message.role === 'user' ? 600 : 1200),
    }));
}

/**
 * Send a user question and recent in-memory context to the shared MngWell AI.
 */
export async function askAssistant(token, question, aiToken = null, history = []) {
  const trimmed = typeof question === 'string' ? question.trim() : '';
  if (!trimmed) {
    throw new Error('Please enter a question before sending.');
  }

  const data = await apiRequest(ASSISTANT_ENDPOINTS.ASK, {
    method: 'POST',
    body: { question: trimmed, history: mapAssistantHistory(history) },
    token,
    headers: aiToken ? { 'X-Security-Token': aiToken } : {},
    timeoutMs: ASSISTANT_TIMEOUT_MS,
  });

  const answer = typeof data?.answer === 'string' ? data.answer.trim() : '';
  if (!answer) {
    throw new Error('Smart Helper returned an empty response. Please try again.');
  }

  return {
    answer,
    sources: mapAssistantSources(data?.sources),
    requiresDocumentAccess: Boolean(data?.requiresDocumentAccess),
    followUps: Array.isArray(data?.followUps)
      ? data.followUps.filter((item) => typeof item === 'string' && item.trim())
      : [],
    structuredItems: Array.isArray(data?.structuredItems)
      ? data.structuredItems.filter(
          (item) => item && typeof item.label === 'string' && typeof item.detail === 'string'
        )
      : [],
    actionCta:
      data?.actionCta && typeof data.actionCta.label === 'string'
        ? data.actionCta
        : null,
  };
}

