/** pnpm e2e-cloud: the browser tests against the Cloudflare build on this PC (D245). Extra arguments go to Playwright. */
import { spawnSync } from 'node:child_process';

const r = spawnSync('pnpm', ['exec', 'playwright', 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, E2E_CLOUD: '1' },
});
process.exit(r.status ?? 1);
