import { prod, sheets, name, members, type Doc } from './model.ts';
export type Attachment = { key: string; scene: string; title: string; location: string; text: string };
export type Reference = { id: string; no: string; source: string; text: string };
export function chunks(d: Attachment) {
  const rows = d.text
    .replace(/\r/g, '')
    .trim()
    .split(/\n\s*\n+/);
  const parts: { location: string; text: string }[] = [];
  for (const row of rows) {
    const timestamp = row.match(/(\d\d:\d\d:\d\d[.,]\d+)\s*-->/);
    const content = (
      timestamp
        ? row
            .split('\n')
            .slice(row.split('\n').findIndex((l) => l.includes('-->')) + 1)
            .join(' ')
        : row
    ).trim();
    for (let i = 0; i < content.length; i += 720) {
      const loc = [d.location, timestamp?.[1], !timestamp ? 'Bagian ' + (parts.length + 1) : '']
        .filter(Boolean)
        .join(' · ');
      parts.push({ location: loc, text: content.slice(i, i + 720) });
    }
  }
  return parts;
}
export function records(p: Doc, ids: string[]): Reference[] {
  const allowed = new Set(ids),
    pr = prod(p);
  return sheets(p)
    .filter((s) => allowed.has(s.id))
    .flatMap((s) => {
      const ref = {
        id: s.id,
        no: s.scenes,
        source: name(p, s.sequence) + ' / Sc. ' + s.scenes + ' · Draf ' + pr.revision,
      };
      const d = pr.details[s.id];
      const text = [
        name(p, s.set),
        s.synopsis,
        s.comments,
        d.shared,
        ...members(s).map((k) => [name(p, k), d.uses[k]?.condition].filter(Boolean).join(' · ')),
      ]
        .filter(Boolean)
        .join(' · ');
      const rows: Reference[] = [{ ...ref, text }];
      for (const item of pr.documents ?? [])
        if (item.scene === s.id) {
          for (const part of chunks(item))
            rows.push({
              ...ref,
              source: ref.source + ' · ' + item.title + ' · ' + part.location,
              text: part.text,
            });
        }
      for (const cue of pr.cues.filter((c) => c.scene === s.id)) {
        rows.push({
          ...ref,
          source: ref.source + ' · ' + cue.department + ' / Rencana',
          text: [name(p, cue.subject), cue.attribute, cue.entry, cue.change, cue.exit]
            .filter(Boolean)
            .join(' · '),
        });
      }
      return rows;
    });
}
const terms = (q: string) =>
  q
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .map((x) => aliases[x] || x)
    .filter((x) => !stop.has(x) && (x.length > 2 || /^\d+[a-z]?$/.test(x)));
const aliases: Record<string, string> = {
  ngarep: 'depan',
  pecah: 'retak',
  dililit: 'lilitan',
  dibusak: 'hapus',
  sopo: 'siapa',
  sapa: 'siapa',
  riase: 'rias',
  kapan: 'kapan',
  irah: 'kepala',
  kiwo: 'kiri',
  tengen: 'kanan',
  endi: 'mana',
  kostume: 'kostum',
  klambi: 'kostum',
  pinten: 'berapa',
  pisone: 'pisau',
  piso: 'pisau',
  mobil: 'kendaraan',
};
const stop = new Set(
  'apa ada saya ing dan yang mulai berapa siapa mana kapan wiwit scene kenapa kudu neng piro juga itu dari bagaimana tolong tentang di dipakai untuk pada dalam apakah dengan apa saja'.split(
    ' ',
  ),
);
export function lexical(rows: Reference[], query: string) {
  const words = Array.from(new Set(terms(query)));
  const docs = rows.map((r) => ({ r, t: terms(r.text) }));
  const weights = words.map((w) =>
    Math.log(1 + (docs.length + 1) / (1 + docs.filter((d) => d.t.includes(w)).length)),
  );
  return docs
    .map(({ r, t }) => ({
      ...r,
      score:
        words.reduce((score, w, i) => {
          const count = t.filter((x) => x === w).length;
          const exact = r.no.toLowerCase() === w ? 3 : 0;
          return score + weights[i] * (exact + (count ? 1 + Math.min(0.25, count * 0.04) : 0));
        }, 0) *
        (/\b(wiwit|sejak|mulai)\b/i.test(query) && /\b(sejak|mulai|awal)\b/i.test(r.text) ? 1.3 : 1),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}
export function rank(rows: Reference[], query: string, vectors: number[][]) {
  if (
    vectors.length !== rows.length + 1 ||
    !vectors[0]?.length ||
    vectors.some((v) => v.length !== vectors[0].length || !v.every(Number.isFinite))
  )
    throw Error('Indeks tidak lengkap.');
  const q = vectors[0];
  const sparse = lexical(rows, query);
  return rows
    .map((row, i) => {
      const semantic = vectors[i + 1].reduce((s, x, j) => s + x * q[j], 0);
      const k = sparse.findIndex(
        (x) => x.id === row.id && x.source === row.source && x.text === row.text,
      );
      return { row, score: semantic + (k === -1 ? 0 : 0.28 / (1 + k)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.row);
}
