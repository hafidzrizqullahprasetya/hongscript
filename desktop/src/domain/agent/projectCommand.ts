// Project selection is resolved locally, never delegated to model-generated IDs.
export type ProjectRequest = { title: string; command: string; explicit: boolean };
export function projectRequest(text: string): ProjectRequest | undefined {
  const raw = text
    .trim()
    .replace(/^(?:(?:tolong|coba|kila|bantu)[, ]+)+/i, '')
    .replace(/[.!?]+$/, '');
  const suffix = raw.match(/^(.+?)\s+(?:di|untuk|dalam)\s+proyek\s+(.+)$/i);
  if (suffix) return { title: suffix[2], command: suffix[1], explicit: true };
  const summary = raw.match(/^(?:ringkas(?:kan)?|rekap) proyek (.+)$/i);
  if (summary && !/^(ini|aktif|saya)$/i.test(summary[1]))
    return { title: summary[1], command: 'Ringkas proyek ini', explicit: true };
  const match = raw.match(
    /^(?:buka(?:kan|in)?|masuk(?: ke)?|pindah ke)\s+(?:(proyek|project|film)\s+)?(.+?)$/i,
  );
  if (!match || /^(?:lokal|baru|saya|ini|proyek(?: lokal)?|menu proyek)$/i.test(match[2])) return;
  const [title, ...after] = match[2].split(/\s*,?\s+(?:lalu|kemudian|terus|dan)\s+|,\s*/i);
  return { title, command: after.join(' lalu '), explicit: !!match[1] };
}

const clean = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function projectMatches<T extends { name: string }>(rows: T[], name: string) {
  const target = clean(name);
  if (!target) return [];
  const exact = rows.filter((row) => clean(row.name) === target);
  return exact.length ? exact : rows.filter((row) => clean(row.name).startsWith(target + ' '));
}
