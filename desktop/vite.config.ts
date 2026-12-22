import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.TAURI_DEV_HOST;

// Tauri 2 + Vite 8 + Tailwind CSS v4 configuration (Desktop, iOS/iPadOS, Android, Web PWA)
// Sources: https://tauri.app/develop/ , https://ui.shadcn.com/docs/installation/vite
export default defineConfig({
  base: './',
  clearScreen: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  server: {
    host: host || 'localhost',
    port: 5173,
    strictPort: true,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 5174,
        }
      : undefined,
    fs: {
      allow: ['.', '../assets/fonts', '../assets/app-icon.png'],
    },
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  build: {
    assetsInlineLimit: 1000000,
    modulePreload: false,
  },
});
