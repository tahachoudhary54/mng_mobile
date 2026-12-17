import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  signupUser,
  loginUser,
  verifyEmailCode,
  resendVerificationCode,
  fetchCurrentUser,
  logoutAdmin,
  updateProfileDetails,
  sendAccountChangeOtp,
  verifyAccountChangeOtp,
} from '../src/services/authService.js';
import {
  createAiSecurityPassword,
  verifyAiSecurityPassword,
  fetchAiSecurityStatus,
  updateAiSessionDuration,
  endAiSecuritySession,
  getStoredAiSession,
  storeAiSession,
  clearStoredAiSession,
} from '../src/services/aiSecurityService.js';
import {
  pickMinimalUser,
  saveAuthSession,
  getStoredToken,
  getStoredUser,
  clearAuthSession,
} from '../src/services/tokenStorage.js';
import { submitSupportTicket } from '../src/services/supportService.js';
import { store } from './stubs/expo-secure-store.mjs';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(async () => {
  fetchMock?.restore();
  fetchMock = null;
  store.clear();
});

describe('authService', () => {
  test('signup, login, verify, resend, me, logout, profile, otp flows send correct requests', async () => {
    fetchMock = mockFetch({
      'POST /api/auth/signup': jsonResponse(201, { verificationRequired: true }),
      'POST /api/auth/login': jsonResponse(200, { token: 'tok', user: { id: 'u1' } }),
      'POST /api/auth/verify-email': jsonResponse(200, { token: 'vtok', user: { id: 'u1' } }),
      'POST /api/auth/resend-verification': jsonResponse(200, { sent: true }),
      'GET /api/auth/me': jsonResponse(200, { user: { id: 'u1' } }),
      'POST /api/admin/logout': jsonResponse(200, { ok: true }),
      'PATCH /api/auth/me': jsonResponse(200, { user: { id: 'u1', name: 'New' } }),
      'POST /api/auth/account-otp/send': jsonResponse(200, { sent: true }),
      'POST /api/auth/account-otp/verify-update': jsonResponse(200, { updated: true }),
    });

    await signupUser({ name: 'A', email: 'a@b.com', phone: '9999999999', password: 'password1', acceptedTerms: true });
    await loginUser({ email: 'a@b.com', password: 'password1' });
    await verifyEmailCode({ email: 'a@b.com', code: '123456' });
    await resendVerificationCode({ email: 'a@b.com' });
    await fetchCurrentUser('tok');
    await logoutAdmin('tok');
    await updateProfileDetails('tok', { name: 'New', phone: '8888888888' });
    await sendAccountChangeOtp('tok', { currentEmail: 'a@b.com' });
    await verifyAccountChangeOtp('tok', { code: '654321', newEmail: ' NEW@B.COM ', newPassword: 'newpassword' });
    await verifyAccountChangeOtp('tok', { code: '111111' });

    const byKey = Object.fromEntries(fetchMock.calls.map((c) => [`${c.method} ${c.path}`, c]));
    assert.equal(byKey['POST /api/auth/login'].options.headers.Authorization, undefined);
    assert.equal(byKey['GET /api/auth/me'].options.headers.Authorization, 'Bearer tok');
    assert.equal(byKey['POST /api/admin/logout'].options.headers.Authorization, 'Bearer tok');
    assert.deepEqual(JSON.parse(byKey['PATCH /api/auth/me'].body), { name: 'New', phone: '8888888888' });
    assert.deepEqual(JSON.parse(byKey['POST /api/auth/account-otp/send'].body), { currentEmail: 'a@b.com' });
  });

  test('verifyAccountChangeOtp trims/lowercases email and omits empty optional fields', async () => {
    fetchMock = mockFetch({
      'POST /api/auth/account-otp/verify-update': (options) => jsonResponse(200, { echo: JSON.parse(options.body) }),
    });
    const res = await verifyAccountChangeOtp('tok', { code: '123456', newEmail: ' NEW@B.COM ', newPassword: '' });
    assert.deepEqual(res, { echo: { code: '123456', newEmail: 'new@b.com' } });
  });
});

describe('supportService', () => {
  test('trims fields and lowercases email', async () => {
    fetchMock = mockFetch({
      'POST /api/support': (options) => jsonResponse(201, JSON.parse(options.body)),
    });
    const res = await submitSupportTicket('tok', { name: ' A ', email: ' A@B.COM ', subject: ' Hi ', message: ' Help me ' });
    assert.deepEqual(res, { name: 'A', email: 'a@b.com', subject: 'Hi', message: 'Help me' });
    assert.equal(fetchMock.calls[0].options.headers.Authorization, 'Bearer tok');
  });
});

describe('aiSecurityService', () => {
  test('API calls send auth and optional security token headers/bodies', async () => {
    fetchMock = mockFetch({
      'GET /api/security/status': jsonResponse(200, { configured: true }),
      'POST /api/security/password': jsonResponse(200, { ok: true }),
      'POST /api/security/verify': jsonResponse(200, { verified: true }),
      'PATCH /api/security/session-settings': jsonResponse(200, { ok: true }),
      'POST /api/security/end-session': jsonResponse(200, { ok: true }),
    });
    await fetchAiSecurityStatus('a', 'ai1');
    await createAiSecurityPassword('a', 'pw', 'pw');
    await verifyAiSecurityPassword('a', 'pw');
    await updateAiSessionDuration('a', 900);
    await endAiSecuritySession('a', 'ai2');

    assert.equal(fetchMock.calls[0].options.headers['X-Security-Token'], 'ai1');
    assert.deepEqual(JSON.parse(fetchMock.calls[1].body), { password: 'pw', confirmPassword: 'pw' });
    assert.deepEqual(JSON.parse(fetchMock.calls[2].body), { password: 'pw' });
    assert.deepEqual(JSON.parse(fetchMock.calls[3].body), { durationSeconds: 900 });
    assert.equal(fetchMock.calls[4].options.headers['X-Security-Token'], 'ai2');
  });

  test('stores, reads, validates and clears AI sessions', async () => {
    await storeAiSession('u1', { token: 'ai1', expiresAt: new Date(Date.now() + 60_000).toISOString() });
    const session = await getStoredAiSession('u1');
    assert.equal(session.token, 'ai1');
    assert.equal(await getStoredAiSession('u2'), null);

    await storeAiSession('u1', { token: 'ai2', expiresAt: new Date(Date.now() - 60_000).toISOString() });
    assert.equal(await getStoredAiSession('u1'), null);

    await assert.rejects(() => storeAiSession('u1', { token: 'x' }), /valid session/);
    await assert.rejects(() => storeAiSession('', { token: 'x', expiresAt: '2030-01-01' }), /valid session/);

    await storeAiSession('u1', { token: 'ai3', expiresAt: new Date(Date.now() + 60_000).toISOString() });
    await clearStoredAiSession();
    assert.equal(await getStoredAiSession('u1'), null);
    assert.equal(await getStoredAiSession(null), null);
  });
});

describe('tokenStorage', () => {
  test('pickMinimalUser normalizes ids and defaults', () => {
    assert.equal(pickMinimalUser(null), null);
    assert.equal(pickMinimalUser('x'), null);
    assert.deepEqual(pickMinimalUser({ _id: 7, name: 'Asha', role: 'admin', emailVerified: false }), {
      id: 7, name: 'Asha', email: '', phone: '', planId: 'free', role: 'admin', status: 'active', emailVerified: false,
    });
    assert.deepEqual(pickMinimalUser({ id: 'u1', emailVerified: undefined }), {
      id: 'u1', name: '', email: '', phone: '', planId: 'free', role: 'user', status: 'active', emailVerified: true,
    });
  });

  test('save, read and clear auth session', async () => {
    await saveAuthSession('tok', { id: 'u1', name: 'Asha', email: 'a@b.com' });
    assert.equal(await getStoredToken(), 'tok');
    const user = await getStoredUser();
    assert.equal(user.id, 'u1');
    assert.equal(user.email, 'a@b.com');
    await clearAuthSession();
    assert.equal(await getStoredToken(), null);
    assert.equal(await getStoredUser(), null);
  });

  test('handles corrupted stored user JSON', async () => {
    store.set('mngwell_auth_user', '{bad json');
    assert.equal(await getStoredUser(), null);
  });
});
