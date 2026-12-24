import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import raw from '../fixtures/zona.json' with { type: 'json' };
import { initialize, prod, sheets } from '../model.ts';
import { seedCues } from '../continuity.ts';
import { reports, csv, message } from '../outputs.ts';
const [, , bin, out] = process.argv;
mkdirSync(out, { recursive: true });
const p = initialize(raw);
seedCues(p);
const id = sheets(p).find((s) => s.scenes === '29B').id;
const detail = prod(p).details[id];
detail.private = 'HANYA-PRIBADI';
detail.shared = 'Periksa persiapan prostetik bersama tim makeup.';
for (const paper of ['A4', 'Letter']) {
  const docs = reports(p, 3);
  for (const doc of docs) {
    const base = join(out, doc.title.replace(' ', '-') + '-' + paper);
    const pdf = execFileSync(bin, ['--render-report', paper], { input: JSON.stringify(doc) });
    writeFileSync(base + '.pdf', pdf);
    const text = execFileSync('pdftotext', ['-layout', '-', '-'], { input: pdf }).toString();
    for (const result of [text, csv(doc), message(doc)]) {
      assert.match(result, /2026-10-28/);
      assert.ok(!result.includes('HANYA-PRIBADI'));
      assert.match(result, /prostetik/i);
      if (doc.title === 'Call sheet') assert.ok(result.includes('17.15') && result.includes('16.00'));
    }
    if (paper === 'A4') {
      writeFileSync(base + '.csv', csv(doc));
      writeFileSync(base + '.txt', message(doc));
    }
  }
  const long = structuredClone(p);
  prod(long).details[id].shared = 'Perubahan di lokasi. '.repeat(660) + 'SELESAI';
  const pdf = execFileSync(bin, ['--render-report', paper], {
    input: JSON.stringify(reports(long, 3)[0]),
  });
  const text = execFileSync('pdftotext', ['-', '-'], { input: pdf }).toString();
  assert.ok(text.includes('lanjutan') && text.includes('SELESAI'));
  console.log(paper, docs.length, 'dokumen · teks, CSV, PDF dan halaman lanjutan lulus');
}
