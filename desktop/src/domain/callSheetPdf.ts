import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import {
  clockLabel,
  sheetLabels,
  type MasterSheet,
  type SheetEdit,
  type SheetKey,
} from './callSheet.ts';
import { productionRoles, type ProductionRole } from './credits.ts';
import { calendarDate } from './schedule.ts';
import { fraction } from './model.ts';

export const paper = { width: 595, height: 842 };
export type Area = { x: number; y: number; w: number; h: number; label: string; edit: SheetEdit };
type Style = {
  bg?: string;
  ink?: string;
  bold?: boolean;
  left?: boolean;
  size?: number;
  edit?: SheetEdit;
  label?: string;
};
type Cell = Style & { value: string; w: number };
const navy = '172438',
  teal = '35d1cb',
  gold = 'f9b837',
  white = 'ffffff',
  pale = 'e9f2ff',
  dark = '121923';
const color = (hex: string) =>
  rgb(
    ...([0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]),
  );
const left = 23,
  width = 549,
  bottom = 829;
const band = { bg: navy, ink: white, bold: true };
const heading = { bg: teal, bold: true, size: 7 };
const ribbon = { bg: gold, bold: true };
const cell = (w: number, value: string, style: Style = {}): Cell => ({ w, value, ...style });
const infoEdit = (key: SheetKey): Style => ({
  edit: { kind: 'info', key },
  label: sheetLabels[key],
});

// The PDF is also the on-screen proof. Coordinates are in points, measured from the top left.
export async function callSheetPdf(data: MasterSheet) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(data.title + ' · Call Sheet D' + data.day);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const known = new Set(regular.getCharacterSet());
  const areas: Area[][] = [];
  let page: PDFPage;
  let y = 0;
  const info = data.info;
  const label =
    'CALL SHEET DAY ' +
    data.day +
    ' OF ' +
    data.count +
    '     /     ' +
    (data.published ? 'REVISI ' : 'DRAF ') +
    data.revision;
  const date = calendarDate(data.date);
  const at = (t: number | null) => clockLabel(t);
  const clock = (t: number | null) => at(t) + (data.zone ? ' ' + data.zone : '');
  const span = (a: number, b: number) => at(a) + ' – ' + at(b);
  function split(c: Cell) {
    const font = c.bold ? bold : regular;
    const size = c.size ?? 6;
    const lines: string[] = [];
    for (const line of c.value.replace(/\r/g, '').split('\n')) {
      let run = '',
        len = 0;
      for (const word of line.split(/(\s+)/)) {
        const chars = Array.from(word);
        const measure = (ch: string) =>
          known.has(ch.codePointAt(0)!) ? font.widthOfTextAtSize(ch, size) : size * 1.15;
        if (run && chars.reduce((n, ch) => n + measure(ch), len) > c.w - 5) {
          lines.push(run.trim());
          run = '';
          len = 0;
        }
        for (const ch of chars) {
          const n = measure(ch);
          if (len + n > c.w - 5 && run) {
            lines.push(run.trim());
            run = '';
            len = 0;
          }
          if (run || ch.trim()) {
            run += ch;
            len += n;
          }
        }
      }
      if (run || !line) lines.push(run.trim());
    }
    return lines.length ? lines : [''];
  }
  async function box(x: number, top: number, h: number, c: Cell, lines = split(c)) {
    page.drawRectangle({
      x,
      y: paper.height - top - h,
      width: c.w,
      height: h,
      color: color(c.bg ?? white),
      borderWidth: 0.45,
      borderColor: color('141a22'),
    });
    if (c.edit && c.label)
      areas.at(-1)!.push({ x, y: top, w: c.w, h, label: c.label, edit: c.edit });
    const font = c.bold ? bold : regular;
    const pt = c.size ?? 6,
      step = pt * 1.14;
    let baseline = top + (h - step * lines.length) / 2 + pt * 0.91;
    for (const str of lines) {
      if (!str) {
        baseline += step;
        continue;
      }
      const ink = c.ink ?? dark;
      if (Array.from(str).every((ch) => known.has(ch.codePointAt(0)!))) {
        const w = font.widthOfTextAtSize(str, pt);
        page.drawText(str, {
          x: x + (c.left ? 2.5 : (c.w - w) / 2),
          y: paper.height - baseline,
          font,
          size: pt,
          color: color(ink),
        });
      } else {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        const css = (c.bold ? 'bold ' : '') + pt * 5 + 'px sans-serif';
        ctx.font = css;
        canvas.width = Math.ceil(ctx.measureText(str).width) + 3;
        canvas.height = Math.ceil(pt * 7);
        ctx.font = css;
        ctx.fillStyle = '#' + ink;
        ctx.fillText(str, 1, pt * 5);
        const w = Math.min(c.w - 5, canvas.width / 5);
        page.drawImage(await pdf.embedPng(canvas.toDataURL()), {
          x: x + (c.left ? 2.5 : (c.w - w) / 2),
          y: paper.height - baseline - pt * 0.4,
          width: w,
          height: pt * 1.4,
        });
      }
      baseline += step;
    }
  }
  async function draw(cells: Cell[], h: number, lines?: string[][]) {
    let x = left;
    for (const [i, c] of cells.entries()) {
      await box(x, y, h, c, lines?.[i]);
      x += c.w;
    }
    y += h;
  }
  async function start() {
    page = pdf.addPage([paper.width, paper.height]);
    areas.push([]);
    y = 9;
    if (areas.length === 1) {
      await row(
        [
          cell(width, data.title.toUpperCase(), {
            bg: pale,
            bold: true,
            size: 22,
            ink: '3475ad',
            ...infoEdit('title'),
          }),
        ],
        29,
      );
      await row([
        cell(width, info.company || 'Rumah produksi', {
          bg: pale,
          bold: true,
          ...infoEdit('company'),
        }),
      ]);
      await row([
        cell(width, info.office || 'Studio dan kantor produksi', {
          bg: pale,
          ...infoEdit('office'),
        }),
      ]);
    }
    await draw(
      [
        cell(361, label + (areas.length > 1 ? '     /     ' + areas.length : ''), {
          ...band,
          left: true,
        }),
        cell(188, date, band),
      ],
      11,
    );
  }
  async function row(cells: Cell[], min = 8) {
    if (y >= 210) cells = cells.map((c) => ({ ...c, size: c.size ?? 5.35 }));
    const lines = cells.map(split);
    const step = Math.max(...cells.map((c) => (c.size ?? 6) * 1.14));
    let remaining = Math.max(...lines.map((l) => l.length));
    while (remaining > 0) {
      if (y + Math.max(min, Math.min(remaining * step + 3, 700)) > bottom) await start();
      const count = Math.min(remaining, Math.floor((bottom - y - 3) / step));
      const h = Math.max(min, step * count + 1.6);
      await draw(
        cells,
        h,
        lines.map((l) => l.splice(0, count)),
      );
      remaining -= count;
    }
  }
  async function section(title: string) {
    if (y + 40 > bottom) await start();
    y += 4;
    await row([cell(width, title, heading)], 11);
  }
  const extra: Cell[] = [];
  async function fixed(x: number, top: number, h: number, c: Cell) {
    const lines = split(c),
      capacity = Math.floor((h - 1) / ((c.size ?? 6) * 1.14));
    if (lines.length > capacity) {
      extra.push(
        cell(width, (c.label || 'Rincian') + ' · ' + c.value, {
          left: true,
          edit: c.edit,
          label: c.label,
        }),
      );
      lines.length = capacity;
      lines[capacity - 1] = lines[capacity - 1].slice(0, -3) + '…';
    }
    await box(left + x, top, h, c, lines);
  }
  await start();
  await row([
    cell(width, info.notice || 'PENGUMUMAN PRODUKSI', { ...ribbon, ...infoEdit('notice') }),
  ]);
  const top = y;
  const credits = new Map(data.credits.map(([k, v]) => [k, v]));
  async function credit(role: ProductionRole, x: number, yy: number, w: number) {
    await fixed(x, yy, 8, cell(83, role, { left: true, bold: true, size: 5.5 }));
    await fixed(
      x + 83,
      yy,
      8,
      cell(w - 83, credits.get(role) || '–', {
        left: true,
        size: 5.5,
        label: role,
        edit: { kind: 'credit', role },
      }),
    );
  }
  for (const [i, role] of productionRoles.entries()) {
    if (i < 7) await credit(role, 0, top + i * 8, 167);
    else await credit(role, 357, top + (i - 7) * 8, 192);
  }
  const places = [...new Set(data.scenes.map((s) => s.location).filter(Boolean))];
  await fixed(0, top + 56, 9, cell(167, 'LOCATION ADDRESS', band));
  await fixed(
    0,
    top + 65,
    31,
    cell(167, [data.meeting, ...places].filter(Boolean).join('\n') || 'Titik kumpul', {
      label: 'Titik kumpul',
      edit: { kind: 'meeting' },
      bold: true,
    }),
  );
  await fixed(
    0,
    top + 96,
    12,
    cell(167, info.map || 'Tautan peta', { ...infoEdit('map'), ink: '2153aa' }),
  );
  await fixed(0, top + 108, 9, cell(167, 'NEAREST HOSPITAL', band));
  await fixed(
    0,
    top + 117,
    46,
    cell(167, info.hospital || 'Rumah sakit terdekat', infoEdit('hospital')),
  );
  await fixed(167, top, 16, cell(190, 'CREW ON LOC:', { ...heading, size: 12 }));
  await fixed(
    167,
    top + 16,
    37,
    cell(190, clock(data.crew), {
      bold: true,
      size: 24,
      edit: { kind: 'crew' },
      label: 'Jam masuk kru',
    }),
  );
  await fixed(167, top + 53, 9, cell(190, 'FIRST CAMERA ROLL', band));
  await fixed(
    167,
    top + 62,
    37,
    cell(190, data.first == null ? '–' : clock(data.first), {
      bold: true,
      size: 24,
      edit: { kind: 'prep' },
      label: 'Persiapan sebelum kamera',
    }),
  );
  await fixed(167, top + 99, 9, cell(190, 'PERATURAN DI SET', band));
  await fixed(
    167,
    top + 108,
    55,
    cell(190, info.rules || 'Aturan produksi', { ...infoEdit('rules'), bold: true }),
  );
  await fixed(357, top + 96, 10, cell(192, 'PRE CALL', heading));
  await fixed(357, top + 106, 19, cell(192, info.meals || 'Jadwal makan', infoEdit('meals')));
  await fixed(357, top + 125, 10, cell(192, 'DAY WRAP   /   ' + clock(data.wrap), band));
  await fixed(
    357,
    top + 135,
    14,
    cell(92, info.temperature || 'High  /  Low', infoEdit('temperature')),
  );
  await fixed(
    449,
    top + 135,
    28,
    cell(100, 'WEATHER FORECAST\n' + (info.weather || '–'), { ...infoEdit('weather'), bold: true }),
  );
  await fixed(
    357,
    top + 149,
    14,
    cell(46, 'Sunrise\n' + (info.sunrise || '–'), { ...infoEdit('sunrise'), size: 5 }),
  );
  await fixed(
    403,
    top + 149,
    14,
    cell(46, 'Sunset\n' + (info.sunset || '–'), { ...infoEdit('sunset'), size: 5 }),
  );
  y = top + 163;
  const sceneWidths = [48, 25, 195, 28, 27, 25, 115, 86];
  const heads = (labels: string[], sizes: number[], style: Style) =>
    labels.map((v, i) => cell(sizes[i], v, { ...style, size: 5.6 }));
  const sceneHead = () =>
    row(
      heads(
        ['TIME', 'SCENE', 'SET / DESCRIPTION', 'D/N', 'SD', 'PAGES', 'CAST', 'NOTES'],
        sceneWidths,
        { ...band, bg: '474d54' },
      ),
    );
  await sceneHead();
  const breaks = [...data.breaks];
  const drawBreak = async () => {
    const b = breaks.shift()!;
    await row([
      cell(
        width,
        b.label.toUpperCase() + '      ' + span(b.start, b.end),
        b.label === 'Istirahat' ? ribbon : { ...band, bg: '176469' },
      ),
    ]);
  };
  for (const s of data.scenes) {
    if (y > bottom - 55) {
      await start();
      await sceneHead();
    }
    while (breaks.length && breaks[0].start <= s.start) await drawBreak();
    const edit: Style = { label: 'Adegan ' + s.no, edit: { kind: 'scene', id: s.id } };
    const scene = [
      span(s.start, s.end),
      s.no,
      [s.heading.toUpperCase(), s.synopsis].filter(Boolean).join('\n'),
      s.time,
      s.story,
      fraction(s.pages),
      [s.cast, s.extras].filter(Boolean).join('\n'),
      s.instruction,
    ];
    await row(
      scene.map((value, i) =>
        cell(sceneWidths[i], value, {
          left: i === 2,
          size: 4.95,
          bold: i === 1 || i === 6,
          ...(i === 2 ? edit : {}),
        }),
      ),
      17,
    );
    while (breaks.length && breaks[0].start < s.end) await drawBreak();
  }
  while (breaks.length) await drawBreak();
  await row([cell(width, 'TOTAL PAGE LENGTH: ' + data.pages + ' PAGES', band)]);
  await section('CAST & PLAYER CALLS');
  const playerWidths = [22, 91, 69, 46, 58, 60, 55, 58, 90];
  const castHead = () =>
    row(
      heads(
        [
          'NO',
          'Cast',
          'Character',
          'Status',
          'On Location',
          'Make Up & Hair',
          'Wardrobe',
          'On Set',
          'Remarks',
        ],
        playerWidths,
        ribbon,
      ),
    );
  await castHead();
  for (const c of data.players) {
    if (y > bottom - 22) {
      await start();
      await castHead();
    }
    const values = [
      c.no,
      c.actor || '–',
      c.name,
      c.status,
      c.arrival,
      c.makeup,
      c.wardrobe,
      c.on,
      c.remark,
    ];
    await row(
      values.map((v, i) =>
        cell(
          playerWidths[i],
          v,
          i === 3
            ? { ...band, bg: 'a30000' }
            : i === 1
              ? { label: 'Pemeran ' + c.name, edit: { kind: 'actor', id: c.id } }
              : {},
        ),
      ),
    );
  }
  if (!data.players.length) await row([cell(width, 'Tanpa pemain')]);
  // Keep identical recurring requirements on one line, with every scene still editable.
  const byUse = new Map<string, MasterSheet['needs'][number]>();
  for (const n of data.needs) {
    const key = JSON.stringify([n.team, n.edit?.kind === 'need' ? n.edit.item : '', n.text]);
    const prior = byUse.get(key);
    if (!prior) {
      byUse.set(key, { ...n, edit: n.edit && { ...n.edit } });
      continue;
    }
    prior.scene += ', ' + n.scene;
    if (prior.edit?.kind === 'need' && n.edit?.kind === 'need') {
      (prior.edit.scenes ??= [prior.edit.id]).push(n.edit.id);
    }
  }
  const requirements = [...byUse.values()];
  const extras = requirements.filter((n) => /figuran|extras?/i.test(n.team));
  if (extras.length) {
    await row([cell(width, 'EXTRAS', { ...band, left: true })]);
    for (const e of extras)
      await row([
        cell(54, e.scene, ribbon),
        cell(width - 54, e.text, { left: true, label: 'Figuran ' + e.scene, edit: e.edit }),
      ]);
  }
  await section('SPECIAL REQUIREMENTS');
  const grouped = new Map<string, Cell[]>();
  for (const a of data.attendance) {
    const lines = [
      cell(183, a.team.toUpperCase() + '    /    ' + at(a.at), {
        ...band,
        left: true,
        bg: '51565c',
        label: 'Jam hadir ' + a.team,
        edit: { kind: 'attendance', team: a.team },
      }),
    ];
    for (const n of requirements.filter((n) => n.team === a.team && !extras.includes(n)))
      lines.push(
        cell(183, n.scene + '     ' + n.text, {
          left: true,
          size: 5.0,
          label: n.team + ' · ' + n.scene,
          edit: n.edit,
        }),
      );
    grouped.set(a.team, lines);
  }
  grouped.set('notes', [
    cell(183, 'NOTES', { ...band, bg: '51565c', left: true }),
    cell(183, info.notes || 'Catatan produksi', { ...infoEdit('notes'), left: true }),
  ]);
  const columns: Cell[][] = [[], [], []];
  const heights = [0, 0, 0];
  const lineHeight = (c: Cell, count: number) => count * (c.size ?? 6) * 1.14 + 1.1;
  const blocks = [...grouped.values()].map((lines) => ({
    lines,
    height: lines.reduce((n, c) => n + lineHeight(c, split(c).length), 0),
  }));
  for (const { lines, height } of blocks.sort((a, b) => b.height - a.height)) {
    const i = heights.indexOf(Math.min(...heights));
    columns[i].push(...lines);
    heights[i] += height;
  }
  const queues = columns.map((col) =>
    col.flatMap((c) => {
      const lines = split(c);
      const parts: { c: Cell; lines: string[] }[] = [];
      while (lines.length) parts.push({ c, lines: lines.splice(0, 30) });
      return parts;
    }),
  );
  while (queues.some((q) => q.length)) {
    if (y > bottom - 32) {
      await start();
      await section('SPECIAL REQUIREMENTS');
    }
    let floor = y;
    for (const [i, q] of queues.entries()) {
      let yy = y;
      while (q.length) {
        const { c, lines } = q[0];
        const h = lineHeight(c, lines.length);
        if (yy + h > bottom) break;
        await box(left + i * 183, yy, h, c, lines);
        yy += h;
        q.shift();
      }
      floor = Math.max(floor, yy);
    }
    if (queues.some((q) => q.length)) y = bottom;
    else y = floor;
  }
  for (const c of extra) await row([c]);
  for (const [i, pg] of pdf.getPages().entries())
    pg.drawText(label + '     /     ' + (i + 1) + ' – ' + areas.length, {
      x: left,
      y: 7,
      size: 5,
      font: regular,
      color: color(navy),
    });
  return { bytes: await pdf.save(), areas };
}
