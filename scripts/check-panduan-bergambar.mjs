import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../docs/HongScript-Panduan-Semua-Fitur.html', import.meta.url), 'utf8');
function data(id) {
  const match = html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'));
  assert.ok(match, 'Bagian panduan tidak ditemukan: ' + id);
  return JSON.parse(match[1]);
}

const { chapters, shots, files } = data('bookData');
const pictures = data('pictures');
assert.ok(chapters.length >= 27);
let steps = 0;
for (const chapter of chapters) {
  assert.ok(chapter.title && chapter.why && chapter.check && chapter.items.length);
  for (const step of chapter.items) {
    steps++;
    const shot = shots[step.id];
    assert.ok(step.title && step.body && shot && pictures[step.id], step.id);
    assert.ok(shot.w > 0 && shot.h > 0 && shot.keys.length, step.id);
    assert.ok(step.k < shot.keys.length, step.id);
    if (step.file) assert.ok(files[step.file]?.data, step.file);
  }
}
for (const [name, image] of Object.entries(pictures)) {
  const bytes = Buffer.from(image, 'base64');
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', name);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', name);
}
for (const type of ['app', 'txt', 'fdx', 'json', 'pdf', 'xlsx', 'csv']) {
  assert.ok(files[type]?.data && files[type].name, type);
}
assert.ok(steps >= 260);
console.log(`Panduan OK · ${chapters.length} bab · ${steps} langkah · ${Object.keys(pictures).length} gambar`);
