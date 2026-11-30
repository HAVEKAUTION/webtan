import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // allowedHosts: Tailscale device names (*.ts.net) can open the dev server from a phone; plain IPs always work.
  server: { port: 5173, allowedHosts: ['.ts.net'] },
  // The 3D board (Three.js) is one lazy chunk of ~800 KB (~220 KB gzip); it loads only when a game opens.
  build: { chunkSizeWarningLimit: 900 },
});
