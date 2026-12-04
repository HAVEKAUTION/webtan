/**
 * A web request and its answer, as the server's handlers see them (D245): the small part of Node's http they use,
 * so the same handlers run on the home server (`fromNode`) and on Cloudflare (apps/cloud turns a fetch Request
 * into one of these and the answer back into a Response).
 */
import type { IncomingHttpHeaders, IncomingMessage } from 'node:http';

export interface HttpReq {
  method?: string;
  url?: string;
  headers: IncomingHttpHeaders;
  /** Did it arrive over HTTPS (before any proxy)? */
  https?: boolean;
  /** The body, or null if it is bigger than `max` bytes or the connection broke. Read it once. */
  body(max: number): Promise<Uint8Array | null>;
}

export interface HttpRes {
  readonly headersSent: boolean;
  writeHead(status: number, headers?: Record<string, string | number | string[]>): HttpRes;
  end(body?: string | Uint8Array): unknown;
}

/** Node's request as an HttpReq. */
export function fromNode(req: IncomingMessage, url: string): HttpReq {
  return {
    method: req.method,
    url,
    headers: req.headers,
    https: 'encrypted' in req.socket && Boolean(req.socket.encrypted),
    body: (max) =>
      new Promise((resolve) => {
        let size = 0;
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => {
          size += c.length;
          if (size > max) {
            resolve(null);
            req.destroy();
          } else chunks.push(c);
        });
        req.on('end', () => resolve(new Uint8Array(Buffer.concat(chunks))));
        req.on('error', () => resolve(null));
      }),
  };
}
