import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest, ApiError } from '../src/services/apiClient.js';
import { API_BASE_URL } from '../src/config/api.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;

afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('apiRequest (JSON)', () => {
  test('builds URL, headers, body and parses JSON response', async () => {
    fetchMock = mockFetch({
      'POST /api/auth/login': jsonResponse(200, { token: 't1', user: { id: 'u1' } }),
    });

    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      token: 'abc',
      body: { email: 'a@b.com', password: 'secret' },
    });

    assert.deepEqual(data, { token: 't1', user: { id: 'u1' } });
    const call = fetchMock.calls[0];
    assert.equal(call.url, `${API_BASE_URL}/api/auth/login`);
    assert.equal(call.method, 'POST');
    assert.equal(call.options.headers.Authorization, 'Bearer abc');
    assert.equal(call.options.headers['Content-Type'], 'application/json');
    assert.equal(call.options.headers.Accept, 'application/json');
    assert.deepEqual(JSON.parse(call.body), { email: 'a@b.com', password: 'secret' });
  });

  test('defaults to GET with no body, no auth header', async () => {
    fetchMock = mockFetch({ 'GET /api/plans': jsonResponse(200, { plans: [] }) });
    await apiRequest('/api/plans');
    const call = fetchMock.calls[0];
    assert.equal(call.method, 'GET');
    assert.equal(call.options.body, undefined);
    assert.equal(call.options.headers.Authorization, undefined);
    assert.equal(call.options.headers['Content-Type'], undefined);
  });

  test('returns empty object for empty response body', async () => {
    fetchMock = mockFetch({ 'GET /api/ping': jsonResponse(204, '') });
    assert.deepEqual(await apiRequest('/api/ping'), {});
  });

  test('wraps non-JSON success body in { raw }', async () => {
    fetchMock = mockFetch({ 'GET /api/text': jsonResponse(200, 'plain text') });
    assert.deepEqual(await apiRequest('/api/text'), { raw: 'plain text' });
  });

  test('throws ApiError with server message and status', async () => {
    fetchMock = mockFetch({
      'GET /api/auth/me': jsonResponse(400, { error: 'Bad input', code: 'BAD' }),
    });
    await assert.rejects(
      () => apiRequest('/api/auth/me', { token: 'x' }),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 400);
        assert.equal(err.message, 'Bad input');
        assert.equal(err.code, 'BAD');
        return true;
      }
    );
  });

  test('maps 413 to payload-too-large message', async () => {
    fetchMock = mockFetch({ 'POST /api/documents': jsonResponse(413, {}) });
    await assert.rejects(
      () => apiRequest('/api/documents', { method: 'POST', body: {} }),
      (err) => err.status === 413 && err.code === 'PAYLOAD_TOO_LARGE' && /too large/i.test(err.message)
    );
  });

  test('maps 429 using server error or retry-after seconds', async () => {
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(429, { retryAfterSeconds: 30 }),
    });
    await assert.rejects(
      () => apiRequest('/api/assistant/ask', { method: 'POST', body: {} }),
      (err) => err.status === 429 && err.code === 'RATE_LIMIT_EXCEEDED' && err.message.includes('30s')
    );
    fetchMock.restore();
    fetchMock = mockFetch({
      'POST /api/assistant/ask': jsonResponse(429, { error: 'Slow down' }),
    });
    await assert.rejects(
      () => apiRequest('/api/assistant/ask', { method: 'POST', body: {} }),
      (err) => err.message === 'Slow down' && err.code === 'RATE_LIMIT_EXCEEDED'
    );
  });

  test('uses fallback message when server gives no error text', async () => {
    fetchMock = mockFetch({ 'GET /api/nope': jsonResponse(500, {}) });
    await assert.rejects(
      () => apiRequest('/api/nope'),
      (err) => err.status === 500 && err.message === 'Request failed with status 500.'
    );
  });

  test('maps network failure to NETWORK_ERROR ApiError', async () => {
    fetchMock = mockFetch({
      'GET /api/offline': () => new TypeError('fetch failed'),
    });
    await assert.rejects(
      () => apiRequest('/api/offline'),
      (err) => err instanceof ApiError && err.status === 0 && err.code === 'NETWORK_ERROR' && /Unable to connect/.test(err.message)
    );
  });

  test('maps timeout to TIMEOUT ApiError', async () => {
    fetchMock = mockFetch({
      'GET /api/slow': (options) =>
        new Promise((resolve, reject) => {
          options.signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    });
    await assert.rejects(
      () => apiRequest('/api/slow', { timeoutMs: 20 }),
      (err) => err instanceof ApiError && err.status === 0 && err.code === 'TIMEOUT' && /timed out/i.test(err.message)
    );
  });

  test('FormData request uses XMLHttpRequest and does not set Content-Type', async () => {
    const originalXhr = globalThis.XMLHttpRequest;
    const requests = [];
    class FakeXHR {
      constructor() {
        this.headers = {};
        requests.push(this);
      }
      open(method, url) {
        this.method = method;
        this.url = url;
      }
      setRequestHeader(k, v) {
        this.headers[k] = v;
      }
      send(body) {
        this.body = body;
        this.status = 200;
        this.responseText = JSON.stringify({ document: { _id: 'd1' } });
        this.onload();
      }
    }
    globalThis.XMLHttpRequest = FakeXHR;
    try {
      const form = new FormData();
      form.append('title', 'Test');
      const res = await apiRequest('/api/documents', { method: 'POST', token: 'tok', body: form });
      assert.deepEqual(res, { document: { _id: 'd1' } });
      assert.equal(requests.length, 1);
      assert.equal(requests[0].url, `${API_BASE_URL}/api/documents`);
      assert.equal(requests[0].headers.Authorization, 'Bearer tok');
      assert.equal(requests[0].headers['Content-Type'], undefined);
      assert.equal(requests[0].headers.Accept, 'application/json');
    } finally {
      globalThis.XMLHttpRequest = originalXhr;
    }
  });

  test('FormData XHR handles error status, timeout and network error', async () => {
    const originalXhr = globalThis.XMLHttpRequest;
    const makeXhr = (mode) => {
      class FakeXHR {
        open() {}
        setRequestHeader() {}
        send() {
          if (mode === 'status') {
            this.status = 413;
            this.responseText = '{}';
            this.onload();
          } else if (mode === 'timeout') {
            this.ontimeout();
          } else {
            this.onerror();
          }
        }
      }
      globalThis.XMLHttpRequest = FakeXHR;
    };
    try {
      makeXhr('status');
      await assert.rejects(
        () => apiRequest('/api/documents', { method: 'POST', body: new FormData() }),
        (err) => err.status === 413 && err.code === 'PAYLOAD_TOO_LARGE'
      );

      makeXhr('timeout');
      await assert.rejects(
        () => apiRequest('/api/documents', { method: 'POST', body: new FormData() }),
        (err) => err.code === 'TIMEOUT' && /Upload timed out/.test(err.message)
      );

      makeXhr('network');
      await assert.rejects(
        () => apiRequest('/api/documents', { method: 'POST', body: new FormData() }),
        (err) => err.code === 'NETWORK_ERROR' && /Unable to connect/.test(err.message)
      );
    } finally {
      globalThis.XMLHttpRequest = originalXhr;
    }
  });
});
