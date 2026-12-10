import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Absolute base: the app uses BrowserRouter with real subpaths
// (/apps/photoplugin etc.), so assets must resolve from the server root.
// Serve with `npm run dev` or `npm run preview` (SPA fallback included),
// or Craft Anything's preview — not from file://.
export default defineConfig({
  base: '/',
  plugins: [react()],
});
