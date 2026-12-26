import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Builds the same screens as a self-contained, relative-path site for private review links.
export default defineConfig({
  root: resolve(import.meta.dirname),
  base: './',
  publicDir: resolve(import.meta.dirname, '../public'),
  resolve: { alias: { '@': resolve(import.meta.dirname, '../src') } },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [react()],
  build: { outDir: resolve(import.meta.dirname, '../dist-preview'), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
