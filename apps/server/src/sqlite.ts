/** Node's built-in SQLite, for the home server and tests (kept out of the code Cloudflare runs, D245). */
import { DatabaseSync } from 'node:sqlite';
import type { Db } from './db';

export const openDb = (file: string): Db & { close(): void } => new DatabaseSync(file);
