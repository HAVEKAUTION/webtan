/* global process */
// pnpm e2e with E2E_CLOUD=1 (playwright.config.ts): the Cloudflare build on port 8797 with a fresh database.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const state = join(here, '..', '..', 'e2e-data', 'cloud');
rmSync(state, { recursive: true, force: true });
const args = ['exec', 'wrangler', 'dev', '--local', '--port', '8797', '--persist-to', state];
for (const v of ['PUBLIC:0', 'E2E_FRESH:1', 'RANKED_MIN_GAMES:0']) args.push('--var', v);
const child = spawn('pnpm', args, { cwd: here, stdio: 'inherit', shell: true });
child.on('exit', (code) => process.exit(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill());
