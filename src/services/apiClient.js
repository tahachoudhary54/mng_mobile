import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../config/api';

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

function parseResponseText(text) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function buildErrorForStatus(status, data) {
  if (status === 413) {
    return new ApiError(
      'This file is too large for the server limit. Please use a smaller image or PDF.',
      { status: 413, code: 'PAYLOAD_TOO_LARGE', data }
    );
  }
  if (status === 429) {
    const retryAfter = data?.retryAfterSeconds ? Number(data.retryAfterSeconds) : null;
    return new ApiError(
      data?.error ||
        `Too many requests. Please wait${retryAfter ? ` ${retryAfter}s` : ' a moment'} and try again.`,
      { status: 429, code: 'RATE_LIMIT_EXCEEDED', data }
    );
  }
  return new ApiError(
    data?.error || `Request failed with status ${status}.`,
    {
      status,
      code: data?.code || null,
      data,
    }
  );
}

function sendFormDataWithXhr(url, { method, formData, headers, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = timeoutMs;

    Object.entries(headers).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        xhr.setRequestHeader(key, String(val));
      }
    });

    xhr.onload = () => {
      const data = parseResponseText(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(buildErrorForStatus(xhr.status, data));
      }
    };

    xhr.ontimeout = () => {
      reject(
        new ApiError(
          'Upload timed out. Please check your internet connection and try again.',
          { status: 0, code: 'TIMEOUT' }
        )
      );
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          'Unable to connect to MngWell. Please check your internet connection or try a smaller file.',
          { status: 0, code: 'NETWORK_ERROR' }
        )
      );
    };

    xhr.send(formData);
  });
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body = undefined,
    token = null,
    headers = {},
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = {}
) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = {
    Accept: 'application/json',
    ...(!isFormData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  if (isFormData) {
    return sendFormDataWithXhr(`${API_BASE_URL}${path}`, {
      method,
      formData: body,
      headers: requestHeaders,
      timeoutMs,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await response.text();
    const data = parseResponseText(text);

    if (!response.ok) {
      throw buildErrorForStatus(response.status, data);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error?.name === 'AbortError') {
      throw new ApiError(
        'Request timed out. Please check your internet connection and try again.',
        { status: 0, code: 'TIMEOUT' }
      );
    }
    throw new ApiError(
      'Unable to connect to MngWell. Please check your internet connection and try again.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  } finally {
    clearTimeout(timer);
  }
}
