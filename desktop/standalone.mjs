// Single-file preview of the bundled Zona Merah project, with no desktop permissions.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const index = readFileSync('dist/index.html', 'utf8');
const asset = (path) => readFileSync(resolve('dist', path), 'utf8');
const standalone = index
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, path) =>
    '<script type="module">' + asset(path).replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, path) =>
    '<style>' + asset(path) + '</style>');
if (!standalone.includes('<style>') || !standalone.includes('<script type="module">') ||
    /(?:src|href)="\.\/assets\//.test(standalone)) {
  throw Error('Periksa kembali aset lokal sebelum membagikan pratinjau.');
}
writeFileSync('dist/HongScript.html', standalone);
