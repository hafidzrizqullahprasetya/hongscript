import type { Report } from './outputs.ts';
// Minimal OOXML package. All user text is written as inline strings, never formulas.
const encode = (s: string) => new TextEncoder().encode(s);
const xml = (s: string) =>
  String(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const le = (n: number) => [n & 255, (n >>> 8) & 255];
const int = (n: number) => [...le(n), ...le(n >>> 16)];
function archive(files: Record<string, string>) {
  const parts: Uint8Array<ArrayBuffer>[] = [],
    index: Uint8Array<ArrayBuffer>[] = [];
  let pos = 0;
  for (const [path, s] of Object.entries(files)) {
    const data = encode(s),
      name = encode(path);
    let crc = -1;
    for (const b of data) {
      crc ^= b;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const header = [
      ...le(20),
      0,
      0,
      0,
      0,
      0,
      0,
      33,
      0,
      ...int(~crc),
      ...int(data.length),
      ...int(data.length),
      ...le(name.length),
      0,
      0,
    ];
    const local = new Uint8Array([...int(0x04034b50), ...header, ...name]);
    parts.push(local, data);
    index.push(
      new Uint8Array([
        ...int(0x02014b50),
        ...le(20),
        ...header,
        ...Array(10).fill(0),
        ...int(pos),
        ...name,
      ]),
    );
    pos += local.length + data.length;
  }
  const end = new Uint8Array([
    ...int(0x06054b50),
    0,
    0,
    0,
    0,
    ...le(index.length),
    ...le(index.length),
    ...int(index.reduce((a, x) => a + x.length, 0)),
    ...int(pos),
    0,
    0,
  ]);
  return new Blob([...parts, ...index, end], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
export function workbook(docs: Report[]) {
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const tags = (fn: (i: number, d: Report) => string) => docs.map((d, i) => fn(i + 1, d)).join('');
  const files: Record<string, string> = {
    '[Content_Types].xml':
      '<Types xmlns="' +
      pkg +
      '/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      mime +
      'sheet.main+xml"/>' +
      tags(
        (i) =>
          '<Override PartName="/xl/worksheets/sheet' +
          i +
          '.xml" ContentType="' +
          mime +
          'worksheet+xml"/>',
      ) +
      '</Types>',
    '_rels/.rels':
      '<Relationships xmlns="' +
      pkg +
      '/relationships"><Relationship Id="rId1" Type="' +
      rel +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':
      '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      tags(
        (i, d) =>
          '<sheet name="' +
          xml(d.title.slice(0, 31)) +
          '" sheetId="' +
          i +
          '" r:id="rId' +
          i +
          '"/>',
      ) +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships xmlns="' +
      pkg +
      '/relationships">' +
      tags(
        (i) =>
          '<Relationship Id="rId' +
          i +
          '" Type="' +
          rel +
          '/worksheet" Target="worksheets/sheet' +
          i +
          '.xml"/>',
      ) +
      '</Relationships>',
  };
  docs.forEach((d, i) => {
    const rows = [
      [d.title],
      [d.subtitle],
      ...d.sections.flatMap((s) => [[], [s.name], s.headers, ...s.rows]),
    ];
    files['xl/worksheets/sheet' + (i + 1) + '.xml'] =
      '<worksheet xmlns="' +
      ns +
      '"><sheetFormatPr defaultColWidth="24" defaultRowHeight="17"/><sheetData>' +
      rows
        .map(
          (row) =>
            '<row>' +
            row
              .map(
                (x) => '<c t="inlineStr"><is><t xml:space="preserve">' + xml(x) + '</t></is></c>',
              )
              .join('') +
            '</row>',
        )
        .join('') +
      '</sheetData></worksheet>';
  });
  return archive(files);
}
export function downloadExcel(docs: Report[]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(workbook(docs));
  a.download = docs[0].title + '.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
