import { defineConfig } from '@playwright/test';

/**
 * E2E_CLOUD=1 runs the same tests against the Cloudflare build (apps/cloud under `wrangler dev`, Cloudflare's own
 * runtime on this PC, a fresh database each run; D245) instead of the Node server.
 */
const cloud = process.env.E2E_CLOUD === '1';
const gameServer = cloud
  ? {
      command: 'node apps/cloud/e2e-dev.mjs',
      url: 'http://localhost:8797/healthz',
      reuseExistingServer: false,
      timeout: 120_000,
    }
  : {
      // the game server, for accounts and online tables, with a throwaway database for each run
      command: 'pnpm --filter @webtan/server start',
      url: 'http://localhost:8797/healthz',
      env: {
        PORT: '8797',
        DATA_DIR: 'e2e-data',
        LOG_DIR: 'e2e-data/logs',
        E2E_FRESH: '1',
        // fresh e2e accounts have no games; the ranked lock has its own unit test (D226)
        RANKED_MIN_GAMES: '0',
      },
      reuseExistingServer: false,
      timeout: 60_000,
    };

/** Browser smoke tests (pnpm e2e): builds the web app and serves the production build on its own port. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  reporter: 'list',
  // The installed Chrome (no browser download needed); set PW_CHANNEL= to use Playwright's own Chromium.
  use: {
    baseURL: 'http://localhost:4179',
    viewport: { width: 1280, height: 800 },
    channel: process.env.PW_CHANNEL ?? 'chrome',
  },
  webServer: [
    gameServer,
    {
      command:
        'pnpm --filter @webtan/web build && pnpm --filter @webtan/web exec vite preview --port 4179 --strictPort',
      url: 'http://localhost:4179',
      env: { WEBTAN_SERVER_PORT: '8797' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
