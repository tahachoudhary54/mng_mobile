export function jsonResponse(status, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
    json: async () => JSON.parse(text),
  };
}

/** Install a fetch mock that maps "METHOD /path" to a handler or response. */
export function mockFetch(routes) {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const pathName = String(url).replace(/^https?:\/\/[^/]+/, '');
    calls.push({ url: String(url), method, path: pathName, options, body: options.body });

    const key = `${method} ${pathName}`;
    const handler = routes[key] ?? routes[pathName];
    if (!handler) {
      throw new Error(`Unhandled fetch mock: ${key}`);
    }
    const result = typeof handler === 'function' ? await handler(options, calls) : handler;
    if (result instanceof Error) throw result;
    return result;
  };

  return {
    calls,
    restore() {
      globalThis.fetch = originalFetch;
    },
  };
}

export function makeRawDoc(overrides = {}) {
  return {
    _id: 'doc1',
    title: 'Aadhaar Card',
    docType: 'Identity',
    folderId: 'f1',
    createdAt: '2026-01-05T10:00:00.000Z',
    expiryDate: null,
    status: 'active',
    confirmed: true,
    fileName: 'aadhaar.jpg',
    fileUrl: 'https://cdn.example.com/aadhaar.jpg',
    extractedFields: { fullName: 'Asha Rao', documentNumber: '1234 5678 9012' },
    ...overrides,
  };
}
