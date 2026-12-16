import { ADMIN_ENDPOINTS, AUTH_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

export function signupUser({ name, email, phone, password, acceptedTerms }) {
  return apiRequest(AUTH_ENDPOINTS.SIGNUP, {
    method: 'POST',
    body: {
      name,
      email,
      phone,
      password,
      acceptedTerms,
    },
  });
}

export function loginUser({ email, password }) {
  return apiRequest(AUTH_ENDPOINTS.LOGIN, {
    method: 'POST',
    body: {
      email,
      password,
    },
  });
}

export function verifyEmailCode({ email, code }) {
  return apiRequest(AUTH_ENDPOINTS.VERIFY_EMAIL, {
    method: 'POST',
    body: {
      email,
      code,
    },
  });
}

export function resendVerificationCode({ email }) {
  return apiRequest(AUTH_ENDPOINTS.RESEND_VERIFICATION, {
    method: 'POST',
    body: {
      email,
    },
  });
}

export function fetchCurrentUser(token) {
  return apiRequest(AUTH_ENDPOINTS.ME, {
    method: 'GET',
    token,
  });
}

export function logoutAdmin(token) {
  return apiRequest(ADMIN_ENDPOINTS.LOGOUT, {
    method: 'POST',
    token,
  });
}

export function updateProfileDetails(token, { name, phone }) {
  return apiRequest(AUTH_ENDPOINTS.UPDATE_ME, {
    method: 'PATCH',
    token,
    body: {
      name,
      phone,
    },
  });
}

export function sendAccountChangeOtp(token, { currentEmail }) {
  return apiRequest(AUTH_ENDPOINTS.ACCOUNT_OTP_SEND, {
    method: 'POST',
    token,
    body: {
      currentEmail,
    },
  });
}

export function verifyAccountChangeOtp(token, { code, newEmail, newPassword }) {
  const body = { code };
  if (newEmail !== undefined && String(newEmail).trim() !== '') {
    body.newEmail = String(newEmail).trim().toLowerCase();
  }
  if (newPassword !== undefined && String(newPassword) !== '') {
    body.newPassword = String(newPassword);
  }
  return apiRequest(AUTH_ENDPOINTS.ACCOUNT_OTP_VERIFY_UPDATE, {
    method: 'POST',
    token,
    body,
  });
}

