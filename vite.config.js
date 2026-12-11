import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages (/heartbeat-3d/) and on any server path.
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
});
