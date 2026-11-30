import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Accounts (/api) and online tables (/ws) live on the game server (apps/server). In development and preview the
 * page is served by Vite, so those requests are passed on to it. The Host header is kept (no changeOrigin): the
 * server checks that requests come from the page's own address.
 */
const target = `http://localhost:${process.env.WEBTAN_SERVER_PORT ?? 8787}`;
const proxy = {
  '/api': { target },
  '/ws': { target, ws: true },
};

export default defineConfig({
  plugins: [react()],
  // allowedHosts: Tailscale device names (*.ts.net) can open the dev server from a phone; plain IPs always work.
  server: { port: 5173, allowedHosts: ['.ts.net'], proxy },
  preview: { proxy },
  // The 3D board (Three.js) is one lazy chunk of ~800 KB (~220 KB gzip); it loads only when a game opens.
  build: { chunkSizeWarningLimit: 900 },
});
