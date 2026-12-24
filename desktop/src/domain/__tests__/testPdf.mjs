import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { reportPdf } from '../reportPdf.ts';
import { practice } from '../practice.ts';
import raw from '../fixtures/zona.json' with { type: 'json' };
import { castGroup, planReport, reportNames } from '../planReports.ts';

test('Ekspor PDF membungkus teks panjang, memecah matriks dan menolak laporan kosong', async () => {
  const doc = { title: 'Jadwal', subtitle: 'Draf · '.repeat(80), sections: [] };
  await assert.rejects(reportPdf(doc, 'A4'), /Belum ada data/);
  const headers = Array.from({ length: 19 }, (_, i) => 'Nama ' + i);
  doc.sections.push({ name: 'Matriks', headers, rows: [headers] });
  const wide = await PDFDocument.load(await reportPdf(doc, 'A4'));
  const page = wide.getPage(0);
  assert.ok(page.getWidth() > page.getHeight());
  assert.equal(wide.getPageCount(), 1);
  doc.sections = [{ name: 'Panjang', headers: ['Lokasi'], rows: [['Pasar'.repeat(2500)]] }];
  const tall = await PDFDocument.load(await reportPdf(doc, 'Letter'));
  assert.ok(tall.getPageCount() >= 2);
  assert.equal(tall.getPage(0).getWidth(), 612);
  assert.equal(tall.getTitle(), 'Jadwal');
});

test('Semua PDF latihan dapat dibuka kembali dengan judul sesuai menu laporan', async () => {
  const project = practice(raw);
  for (const [index, [title]] of reportNames.entries()) {
    const doc = planReport(project, index, castGroup(project));
    const bytes = await reportPdf(doc, 'A4');
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getTitle(), title);
    assert.ok(pdf.getPageCount() > 0, title);
  }
});

test('Tabel berulang memuat judul panjang dan baris lintas halaman', async () => {
  const report = {
    title: 'Rekap produksi '.repeat(8),
    subtitle: 'Draf kerja',
    sections: [{ name: 'Jadwal unit utama', headers: ['ID', 'Isi', 'Jumlah'], rows: [
      ['SC 12', 'Keterangan panjang '.repeat(600), 20],
      ['SC 13', 'Penutup', 1],
    ] }],
  };
  const pdf = await PDFDocument.load(await reportPdf(report, 'A4'));
  assert.ok(pdf.getPageCount() > 2);
  assert.equal(pdf.getTitle(), report.title);
  assert.ok(pdf.getPages().every((page) => page.getHeight() > page.getWidth()));
});

test('Templat A4 mempertahankan baris panjang, semua halaman dan koordinat edit', async () => {
  const { masterSheet } = await import('../callSheet.ts');
  const { callSheetPdf, paper } = await import('../callSheetPdf.ts');
  const data = masterSheet(practice(raw), 1);
  data.info.rules = 'Aturan '.repeat(170);
  data.scenes[0].synopsis = 'Satu adegan yang panjang. '.repeat(260);
  const result = await callSheetPdf(data);
  const pdf = await PDFDocument.load(result.bytes);
  assert.ok(pdf.getPageCount()>1);
  assert.equal(pdf.getPageCount(),result.areas.length);
  assert.deepEqual(pdf.getPage(0).getSize(),paper);
  for(const area of result.areas.flat()){
    assert.ok(area.w>0&&area.h>0&&area.x>=0&&area.y>=0);
    assert.ok(area.x+area.w<=paper.width && area.y+area.h<=paper.height);
  }
  assert.ok(result.areas.flat().some(a=>a.edit.kind==='crew'));
  assert.ok(result.areas.flat().some(a=>a.edit.kind==='need'));
});
