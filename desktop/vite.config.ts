import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.TAURI_DEV_HOST;
const login =
  process.env.HONGSCRIPT_DEV_API ||
  (process.env.npm_lifecycle_event === 'dev:login' ? 'http://127.0.0.1:18876' : undefined);
if (login && login !== 'http://127.0.0.1:18876')
  throw Error('Gunakan http://127.0.0.1:18876 untuk API lokal HongFilms.');
const platformDev =
  !host &&
  (!!login || loadEnv('development', rootDir, 'HONGSCRIPT_').HONGSCRIPT_PLATFORM_DEV === '1');

// Tauri 2 + Vite 8 + Tailwind CSS v4 configuration (Desktop, iOS/iPadOS, Android, Web PWA)
// Sources: https://tauri.app/develop/ , https://ui.shadcn.com/docs/installation/vite
export default defineConfig({
  base: './',
  cacheDir: login ? 'node_modules/.vite-login' : undefined,
  clearScreen: false,
  plugins: [
    react(),
    tailwindcss(),
    platformDev && {
      name: 'hongscript-platform-local',
      apply: 'serve',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { name: 'hongscript-platform', content: 'connected' },
          injectTo: 'head',
        },
      ],
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  server: {
    host: host || 'localhost',
    port: login ? 5174 : 5173,
    strictPort: true,
    proxy: platformDev ? { '/api/': 'http://127.0.0.1:18876' } : undefined,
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
