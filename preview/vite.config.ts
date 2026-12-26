import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { resolve } from 'node:path';

// Builds the same screens as a self-contained, relative-path site for private review links.
export default defineConfig({
  root: resolve(import.meta.dirname),
  base: './',
  publicDir: resolve(import.meta.dirname, '../public'),
  resolve: { alias: { '@': resolve(import.meta.dirname, '../src') } },
  define: { 'process.env.NEXT_PUBLIC_SITE_URL': '""', 'process.env.NEXT_PUBLIC_LIVE': '""', 'process.env.NODE_ENV': '"production"' },
  plugins: [react(), tailwind()],
  css: { postcss: { plugins: [] } },
  build: { outDir: resolve(import.meta.dirname, '../dist-preview'), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
