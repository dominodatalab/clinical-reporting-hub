import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so asset URLs resolve against whatever path the app is served
// under — in Domino the app runs behind an /apps/<APP_ID>/ proxy, so absolute
// '/assets/...' URLs would miss. './assets/...' resolves against the app path.
// In `--dev` the Vite dev server (FRONTEND_PORT) serves the UI and the FastAPI
// backend runs separately (BACKEND_PORT). The frontend calls relative `/api/*`
// paths, so proxy those to the backend; in production the backend serves the
// built UI and no proxy is involved.
const BACKEND_PORT = process.env.BACKEND_PORT || '8000';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${BACKEND_PORT}`,
        changeOrigin: true,
      },
    },
  },
});
