import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Faction data and libraries rarely change: in their own files, a weekly update only
        // downloads the app code again. All chunks are listed in index.html, so sw.js caches them.
        manualChunks: (id) => {
          if (id.includes('/node_modules/')) return 'vendor';
          if (id.includes('/src/factions/') && id.endsWith('.json')) return 'faction-data';
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
