import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Builds into /reading-2026/ of the site. File names have no hash because the home page's index.html links to them.
export default defineConfig({
  base: '/reading-2026/',
  plugins: [react()],
  build: {
    outDir: '../../reading-2026',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: { output: { entryFileNames: 'books-2026.js', chunkFileNames: 'assets/[name]-[hash].js', assetFileNames: a => (a.names[0]?.endsWith('.css') ? 'books-2026.css' : 'assets/[name][extname]') } },
  },
});
