import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor';
          }
          if (id.includes('/src/music/songs.ts')) {
            return 'songs-catalog';
          }
          if (id.includes('/src/audio/')) {
            return 'audio-engine';
          }
          return undefined;
        },
      },
    },
  },
});
