import { cpSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const resolve = createRequire(import.meta.url).resolve;
mkdirSync('public', { recursive: true });
copyFileSync('../../assets/app-icon.png', 'public/icon.png');
cpSync(dirname(resolve('@powersync/web/bundled_worker')), 'public/sync', {
  recursive: true, filter: p => !p.endsWith('.map')
});
