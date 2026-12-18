import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const hasLocalEnv = fs.existsSync(path.resolve(import.meta.dirname, '.env'));

export default defineConfig({
  base: process.env.ADMIN_BASE_PATH || '/admin/',
  envDir: hasLocalEnv ? import.meta.dirname : path.resolve(import.meta.dirname, '..'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  server: {
    fs: {
      allow: [
        import.meta.dirname,
        path.resolve(import.meta.dirname, '..', 'firebase-applet-config.json'),
      ],
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
