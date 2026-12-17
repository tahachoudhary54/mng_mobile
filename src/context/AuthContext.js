import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutAdmin,
  resendVerificationCode,
  signupUser,
  verifyEmailCode,
} from '../services/authService';
import {
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  pickMinimalUser,
  saveAuthSession,
} from '../services/tokenStorage';
import {
  clearStoredAiSession,
  endAiSecuritySession,
  getStoredAiSession,
} from '../services/aiSecurityService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearLocalAuth = useCallback(async () => {
    await clearStoredAiSession();
    await clearAuthSession();
    setToken(null);
    setUser(null);
  }, []);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const [storedToken, storedUser] = await Promise.all([
        getStoredToken(),
        getStoredUser(),
      ]);

      if (!storedToken) {
        setToken(null);
        setUser(null);
        return;
      }

      try {
        const res = await fetchCurrentUser(storedToken);
        const verifiedUser = pickMinimalUser(res?.user);
        if (!verifiedUser) {
          await clearLocalAuth();
          return;
        }
        if (storedUser?.id && verifiedUser.id && String(storedUser.id) !== String(verifiedUser.id)) {
          await clearStoredAiSession();
        }
        await saveAuthSession(storedToken, verifiedUser);
        setToken(storedToken);
        setUser(verifiedUser);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          await clearLocalAuth();
        } else if (storedUser && storedUser.role !== 'admin') {
          // Offline / transient network error: keep regular user session until next check,
          // but never authorize an unverified offline admin session.
          setToken(storedToken);
          setUser(storedUser);
        } else {
          await clearLocalAuth();
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearLocalAuth]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const applyAuthenticatedSession = useCallback(async (nextToken, nextUser) => {
    const minimalUser = pickMinimalUser(nextUser);
    if (user?.id && minimalUser?.id && String(user.id) !== String(minimalUser.id)) {
      const aiSession = await getStoredAiSession(user.id);
      if (token) {
        try {
          await endAiSecuritySession(token, aiSession?.token || null);
        } catch {
          // Local session is still cleared even if the server session cannot be ended.
        }
      }
      await clearStoredAiSession();
    }
    await saveAuthSession(nextToken, minimalUser);
    setToken(nextToken);
    setUser(minimalUser);
    return minimalUser;
  }, [token, user?.id]);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await loginUser({ email, password });
      const minimalUser = await applyAuthenticatedSession(data.token, data.user);
      return { token: data.token, user: minimalUser };
    },
    [applyAuthenticatedSession]
  );

  const loginWithToken = useCallback(
    async (nextToken) => {
      const res = await fetchCurrentUser(nextToken);
      const minimalUser = await applyAuthenticatedSession(nextToken, res?.user);
      if (!minimalUser) {
        throw new Error('Unable to load user profile after Google Sign-In.');
      }
      return { token: nextToken, user: minimalUser };
    },
    [applyAuthenticatedSession]
  );

  const signup = useCallback(async ({ name, email, phone, password, acceptedTerms }) => {
    return signupUser({ name, email, phone, password, acceptedTerms });
  }, []);

  const verifyOtp = useCallback(
    async ({ email, code }) => {
      const data = await verifyEmailCode({ email, code });
      const minimalUser = await applyAuthenticatedSession(data.token, data.user);
      return { token: data.token, user: minimalUser };
    },
    [applyAuthenticatedSession]
  );

  const resendOtp = useCallback(async ({ email }) => {
    return resendVerificationCode({ email });
  }, []);

  const logout = useCallback(async () => {
    try {
      if (user?.role === 'admin' && token) {
        await logoutAdmin(token);
      } else if (token) {
        const aiSession = await getStoredAiSession(user?.id);
        await endAiSecuritySession(token, aiSession?.token || null);
      }
    } catch {
      // Always clear local session even if the logout API fails or token expired.
    } finally {
      await clearLocalAuth();
    }
  }, [user?.role, token, clearLocalAuth]);

  const refreshUser = useCallback(async () => {
    if (!token) return null;
    try {
      const res = await fetchCurrentUser(token);
      const verifiedUser = pickMinimalUser(res?.user);
      if (verifiedUser) {
        await saveAuthSession(token, verifiedUser);
        setUser(verifiedUser);
        return verifiedUser;
      }
      return null;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await clearLocalAuth();
      }
      return null;
    }
  }, [token, clearLocalAuth]);

  const updateSession = useCallback(
    async (nextToken, nextUser) => {
      const effectiveToken = nextToken || token;
      if (!effectiveToken || !nextUser) return null;
      return applyAuthenticatedSession(effectiveToken, nextUser);
    },
    [token, applyAuthenticatedSession]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(token && user),
      login,
      loginWithToken,
      signup,
      verifyOtp,
      resendOtp,
      logout,
      restoreSession,
      refreshUser,
      updateSession,
    }),
    [
      user,
      token,
      isLoading,
      login,
      loginWithToken,
      signup,
      verifyOtp,
      resendOtp,
      logout,
      restoreSession,
      refreshUser,
      updateSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}

