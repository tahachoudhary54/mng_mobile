import * as SecureStore from 'expo-secure-store';
import { SECURITY_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

const AI_SESSION_KEY = 'mngwell_ai_document_session';

export async function getStoredAiSession(userId) {
  if (!userId) return null;
  try {
    const raw = await SecureStore.getItemAsync(AI_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (String(session?.userId) !== String(userId)) {
      await clearStoredAiSession();
      return null;
    }
    if (!session?.token || !session?.expiresAt || Date.parse(session.expiresAt) <= Date.now()) {
      await clearStoredAiSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function storeAiSession(userId, { token, expiresAt }) {
  if (!userId || !token || !expiresAt) {
    throw new Error('The AI verification response did not include a valid session.');
  }
  await SecureStore.setItemAsync(
    AI_SESSION_KEY,
    JSON.stringify({ userId: String(userId), token, expiresAt })
  );
}

export async function clearStoredAiSession() {
  try {
    await SecureStore.deleteItemAsync(AI_SESSION_KEY);
  } catch {
    // Always let logout and account switching continue if secure storage is unavailable.
  }
}

export async function fetchAiSecurityStatus(authToken, aiToken = null) {
  return apiRequest(SECURITY_ENDPOINTS.STATUS, {
    token: authToken,
    headers: aiToken ? { 'X-Security-Token': aiToken } : {},
  });
}

export async function createAiSecurityPassword(authToken, password, confirmPassword) {
  return apiRequest(SECURITY_ENDPOINTS.PASSWORD, {
    method: 'POST',
    token: authToken,
    body: { password, confirmPassword },
  });
}

export async function verifyAiSecurityPassword(authToken, password) {
  return apiRequest(SECURITY_ENDPOINTS.VERIFY, {
    method: 'POST',
    token: authToken,
    body: { password },
  });
}

export async function updateAiSessionDuration(authToken, durationSeconds) {
  return apiRequest(SECURITY_ENDPOINTS.SESSION_SETTINGS, {
    method: 'PATCH',
    token: authToken,
    body: { durationSeconds },
  });
}

export async function endAiSecuritySession(authToken, aiToken = null) {
  return apiRequest(SECURITY_ENDPOINTS.END_SESSION, {
    method: 'POST',
    token: authToken,
    headers: aiToken ? { 'X-Security-Token': aiToken } : {},
  });
}
