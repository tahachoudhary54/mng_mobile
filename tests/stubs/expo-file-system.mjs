export const files = new Map();

let seq = 0;

export const Paths = { document: 'mem://document' };

export class File {
  constructor(...parts) {
    this.uri = parts
      .map((p) => (typeof p === 'object' && p !== null ? (p.uri ?? p.document ?? String(p)) : String(p)))
      .join('/');
    this.id = ++seq;
  }

  get exists() {
    return files.has(this.uri);
  }

  async text() {
    if (!files.has(this.uri)) throw new Error('File does not exist');
    return files.get(this.uri);
  }

  write(content) {
    files.set(this.uri, String(content));
  }

  info() {
    const content = files.get(this.uri) || '';
    return { size: content.length, exists: files.has(this.uri) };
  }
}
