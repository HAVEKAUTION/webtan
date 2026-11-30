import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  // The 3D board (Three.js) is one lazy chunk of ~800 KB (~220 KB gzip); it loads only when a game opens.
  build: { chunkSizeWarningLimit: 900 },
});
