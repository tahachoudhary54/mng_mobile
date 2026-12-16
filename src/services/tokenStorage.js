import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'mngwell_auth_token';
const USER_KEY = 'mngwell_auth_user';

export function pickMinimalUser(user) {
  if (!user || typeof user !== 'object') return null;
  return {
    id: user.id || user._id || null,
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    planId: user.planId || 'free',
    role: user.role || 'user',
    status: user.status || 'active',
    emailVerified: user.emailVerified !== false,
  };
}

export async function saveAuthSession(token, user) {
  if (token) {
    await SecureStore.setItemAsync(TOKEN_KEY, String(token));
  }
  const minimalUser = pickMinimalUser(user);
  if (minimalUser) {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(minimalUser));
  }
}

export async function getStoredToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getStoredUser() {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearAuthSession() {
  await Promise.allSettled([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}

