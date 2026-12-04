/** A fetch Request as the server core's HttpReq, and its HttpRes answer collected into a Response (D245). */
import type { HttpReq, HttpRes } from '@webtan/server/http';

export function fromFetch(request: Request, url: string): HttpReq {
  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => (headers[k] = v));
  return {
    method: request.method,
    url,
    headers,
    https: new URL(request.url).protocol === 'https:',
    async body(max) {
      if (!request.body) return new Uint8Array();
      const reader = request.body.getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > max) {
          await reader.cancel();
          return null;
        }
        parts.push(value);
      }
      const out = new Uint8Array(size);
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.byteLength;
      }
      return out;
    },
  };
}

export class Collector implements HttpRes {
  private status = 200;
  private headers = new Headers();
  private chunks: (string | Uint8Array)[] = [];
  headersSent = false;

  writeHead(status: number, headers: Record<string, string | number | string[]> = {}): HttpRes {
    this.status = status;
    for (const [k, v] of Object.entries(headers)) {
      if (Array.isArray(v)) for (const one of v) this.headers.append(k, one);
      else this.headers.set(k, String(v));
    }
    this.headersSent = true;
    return this;
  }

  end(body?: string | Uint8Array) {
    if (body !== undefined) this.chunks.push(body);
  }

  response(): Response {
    const body = this.chunks.length
      ? this.chunks.length === 1
        ? this.chunks[0]!
        : this.chunks.map((c) => (typeof c === 'string' ? c : new TextDecoder().decode(c))).join('')
      : null;
    return new Response([101, 204, 304].includes(this.status) ? null : body, {
      status: this.status,
      headers: this.headers,
    });
  }
}
