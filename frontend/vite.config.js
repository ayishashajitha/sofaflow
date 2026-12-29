import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../orders/static/orders/react',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'dashboard-react.js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
