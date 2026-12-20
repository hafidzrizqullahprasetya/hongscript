import { PDFDocument, PageSizes, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Report } from './outputs.ts';

const ink = rgb(0.105, 0.11, 0.14),
  red = rgb(0.76, 0.06, 0.17),
  muted = rgb(0.32, 0.34, 0.41),
  white = rgb(1, 1, 1),
  mist = rgb(0.967, 0.969, 0.98),
  line = rgb(0.875, 0.88, 0.91);

// This writer only accepts the same public columns as the report preview. It
// never serializes project data or consults a service.
export async function reportPdf(doc: Report, paper: string) {
  if (!doc.sections.some((s) => s.rows.length)) throw Error('Belum ada data untuk PDF.');
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.title);
  pdf.setCreator('HongScript');
  pdf.setAuthor('HongFilms');
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(regular.getCharacterSet());
  const encodable = (s: string) => Array.from(s).every((c) => supported.has(c.codePointAt(0)!));
  const size = paper === 'Letter' ? PageSizes.Letter : PageSizes.A4;
  const wide = doc.sections.some((s) => s.headers.length >= 6);
  const [width, height] = wide ? [size[1], size[0]] : size;
  const margin = 32,
    content = width - margin * 2,
    floor = height - 42;
  let page: PDFPage,
    y = 0;
  // Use the browser's own fallback fonts for names outside WinAnsi.
  const measure = (s: string, font: PDFFont, pt: number) =>
    encodable(s)
      ? font.widthOfTextAtSize(s, pt)
      : Array.from(s).reduce(
          (sum, c) => sum + (encodable(c) ? font.widthOfTextAtSize(c, pt) : pt * 1.12),
          0,
        );
  const wrap = (value: string, w: number, font: PDFFont, pt: number) => {
    const out: string[] = [];
    let row = '';
    for (const token of value
      .normalize()
      .replace(/●/g, '•')
      .replace(/→/g, '->')
      .trim()
      .split(/\s+/u)) {
      const next = row ? row + ' ' + token : token;
      if (measure(next, font, pt) <= w) {
        row = next;
        continue;
      }
      if (row) out.push(row);
      row = '';
      for (const c of token) {
        if (row && measure(row + c, font, pt) > w) {
          out.push(row);
          row = '';
        }
        row += c;
      }
    }
    out.push(row);
    return out;
  };
  const box = (x: number, top: number, w: number, h: number, color: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x, y: height - top - h, width: w, height: h, color });
  async function text(
    value: string,
    x: number,
    baseline: number,
    pt = 10,
    font = regular,
    color = ink,
  ) {
    if (!value) return;
    if (encodable(value)) {
      page.drawText(value, { x, y: height - baseline, size: pt, font, color });
      return;
    }
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Gunakan Cetak untuk menyimpan laporan dengan huruf khusus.');
    const css = (font === bold ? 'bold ' : '') + pt * 4 + 'px sans-serif';
    ctx.font = css;
    canvas.width = Math.ceil(ctx.measureText(value).width) + 5;
    canvas.height = Math.ceil(pt * 6);
    ctx.font = css;
    ctx.fillStyle =
      'rgb(' + [color.red, color.green, color.blue].map((v) => Math.round(v * 255)).join(',') + ')';
    ctx.fillText(value, 1, pt * 4);
    page.drawImage(await pdf.embedPng(canvas.toDataURL()), {
      x,
      y: height - baseline - pt * 0.5,
      width: Math.min(measure(value, font, pt), canvas.width / 4),
      height: pt * 1.5,
    });
  }
  const subtitle = wrap(doc.subtitle, content, regular, 9);
  const bodyTop = 107 + 13 * subtitle.length;
  if (bodyTop > floor - 100) throw Error('Keterangan terlalu panjang. Gunakan Cetak.');
  async function newPage() {
    page = pdf.addPage([width, height]);
    box(0, 0, width, 43, ink);
    box(0, 0, 6, 43, red);
    await text('HongScript', margin, 27, 16, bold, white);
    await text('HONGFILMS    /    PRODUKSI', width - margin - 115, 26, 8, bold, white);
    await text(doc.title, margin, 79, 22, bold);
    y = 99;
    for (const row of subtitle) {
      await text(row, margin, y, 9, regular, muted);
      y += 13;
    }
    y += 8;
  }
  await newPage();
  for (const section of doc.sections) {
    const { headers, rows } = section;
    if (!headers.length || !rows.length) continue;
    // A wide matrix repeats the identifying column on every group of pages.
    const groups: number[][] = [];
    for (let start = 1; start < headers.length || start === 1; start += 8) {
      groups.push([
        0,
        ...Array.from({ length: Math.min(8, headers.length - start) }, (_, i) => start + i),
      ]);
    }
    for (const [part, indices] of groups.entries()) {
      const weights = indices.map((i) =>
        /^(Set|Lokasi|Pemain|Kebutuhan|Sinopsis|Isi|Keterangan|Tanggal|Nama|Elemen|Catatan)$/i.test(
          headers[i],
        )
          ? 2.1
          : /^(Jam|Hari|Adegan|Bagian)$/i.test(headers[i])
            ? 1.35
            : 1,
      );
      const total = weights.reduce((a, b) => a + b, 0),
        widths = weights.map((n) => (content * n) / total);
      const head = indices.map((k, i) => wrap(headers[k], widths[i] - 14, bold, 9));
      const title =
        section.name + (groups.length > 1 ? ' · ' + (part + 1) + '/' + groups.length : '');
      const titles = wrap(title, content, bold, 12);
      const headerHeight = Math.max(...head.map((a) => a.length)) * 12 + 14;
      const need = headerHeight + titles.length * 16 + 10;
      if (bodyTop + need + 28 > floor)
        throw Error('Judul kolom terlalu panjang. Gunakan Cetak untuk laporan ini.');
      async function heading() {
        for (const t of titles) {
          await text(t, margin, y + 13, 12, bold, red);
          y += 16;
        }
        y += 7;
        box(margin, y, content, headerHeight, ink);
        let x = margin;
        for (const [i, col] of head.entries()) {
          for (const [j, h] of col.entries()) await text(h, x + 7, y + 16 + j * 12, 9, bold, white);
          x += widths[i];
        }
        y += headerHeight;
      }
      const cells = rows.map((row) =>
        indices.map((k, i) => wrap(String(row[k] ?? ''), widths[i] - 14, regular, 10)),
      );
      const lines = cells.map((row) => Math.max(...row.map((c) => c.length)));
      const block = lines.reduce((sum, n) => sum + 14 + n * 14, need);
      if (y > bodyTop && (y + need + 28 > floor || (block <= floor - bodyTop && y + block > floor)))
        await newPage();
      await heading();
      for (const [ri, row] of cells.entries()) {
        let offset = 0;
        while (offset < lines[ri]) {
          let available = Math.floor((floor - y - 14) / 14);
          if (
            available < 1 ||
            (!offset && available < lines[ri] && lines[ri] * 14 + need + 14 <= floor - bodyTop)
          ) {
            await newPage();
            await heading();
            available = Math.floor((floor - y - 14) / 14);
          }
          if (available <= 0) throw Error('Kolom tidak muat di PDF. Gunakan Cetak.');
          const count = Math.min(available, lines[ri] - offset),
            h = 14 + count * 14;
          if (ri % 2) box(margin, y, content, h, mist);
          let x = margin;
          for (const [i, col] of row.entries()) {
            for (const [j, s] of col.slice(offset, offset + count).entries())
              await text(s, x + 7, y + 17 + j * 14);
            x += widths[i];
          }
          y += h;
          box(margin, y, content, 0.6, line);
          offset += count;
        }
      }
      y += 18;
    }
  }
  for (const [i, current] of pdf.getPages().entries()) {
    page = current;
    box(margin, height - 31, content, 0.6, line);
    await text('HongScript    /    ' + doc.title, margin, height - 16, 8, regular, muted);
    await text(
      'Halaman ' + (i + 1) + ' / ' + pdf.getPageCount(),
      width - margin - 78,
      height - 16,
      8,
      bold,
      muted,
    );
  }
  return pdf.save();
}
