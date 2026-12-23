export type ScriptDraft = {
  prefix?: string;
  no: string;
  ie: string;
  set: string;
  time: string;
  players: string;
  selected: boolean;
  synopsis: string;
};

export type ParsedScript = {
  rows: ScriptDraft[];
  omitted: number;
  episode?: string;
  multiple?: boolean;
};

type Heading =
  Omit<ScriptDraft, 'players' | 'selected' | 'synopsis'> | { omitted: true; no: string };

export function parseSceneHeading(raw: string, number = ''): Heading | undefined {
  const line = raw.trim().replace(/\s+#([^#]+)#\s*$/, (_, id: string) => {
    number ||= id;
    return '';
  });
  const omitted = line.match(/^(?:(\d+(?:\.\d+)*[A-Z]?)\s+)?(O(?:M{1,2})I?T{1,2}ED)\b/i);
  if (omitted) return { omitted: true, no: number || omitted[1] || '' };

  const match = line.match(
    /^(?:(\d+(?:\.\d+)*[A-Z0-9-]*)[. ]+\s*)?(INT\.?\/EXT|INT|EXT|I\/E|DALAM|LUAR)\.?\s+(.+?)(?:\s+[-–—]\s*(.+))?$/i,
  );
  if (!match) return undefined;
  const type = match[2].toUpperCase();
  return {
    no: number || match[1] || '',
    ie: type === 'DALAM' ? 'INT' : type === 'LUAR' ? 'EXT' : type,
    set: match[3].trim().replace(/\s+[-–—]$/, ''),
    time: (match[4] || '').trim(),
  };
}

export function completeScript(rows: ScriptDraft[], omitted: number): ParsedScript {
  const numbers = rows.map((row) => /^(\d+)\.(\d+[A-Z]?)$/i.exec(row.no));
  if (!rows.length || !numbers.every(Boolean)) return { rows, omitted };
  const prefixes = new Set(numbers.map((match) => match![1]));
  const numbered = rows.map((row, i) => ({ ...row, no: numbers[i]![2], prefix: numbers[i]![1] }));
  return prefixes.size === 1
    ? { rows: numbered, omitted, episode: 'Episode ' + numbered[0].prefix }
    : { rows: numbered, omitted, multiple: true };
}

// A dotted film scene number must survive switching the suggested format.
export function scriptNumber(row: ScriptDraft, series: boolean) {
  return !series && row.prefix ? row.prefix + '.' + row.no : row.no;
}

export function episodeName(input: string) {
  const value = input
    .trim()
    .replace(/^(?:episode|ep)\.?(?=\d|\s|$)\s*/i, '')
    .trim();
  return value && 'Episode ' + value;
}

export function parseScriptText(text: string): ParsedScript {
  const rows: ScriptDraft[] = [];
  let omitted = 0;
  for (const line of text.split(/\r?\n/)) {
    const found = parseSceneHeading(line);
    if (!found) continue;
    if ('omitted' in found) {
      omitted++;
      continue;
    }
    rows.push({
      ...found,
      no: found.no || String(rows.length + omitted + 1),
      players: '',
      synopsis: '',
      selected: true,
    });
  }
  if (!rows.length)
    throw Error(
      'Tidak ada judul adegan yang dikenali. Gunakan baris seperti 12 INT. KEDAI RATIH - SIANG.',
    );
  return completeScript(rows, omitted);
}

export function parseFinalDraft(text: string): ParsedScript {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('Deklarasi eksternal tidak didukung.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'FinalDraft')
    throw Error('Berkas FDX tidak valid.');
  const rows: ScriptDraft[] = [];
  let omitted = 0;
  for (const node of doc.querySelectorAll('FinalDraft > Content > Paragraph')) {
    const line = Array.from(node.querySelectorAll('Text'))
      .map((item) => item.textContent)
      .join('')
      .trim();
    if (!line) continue;
    if (node.getAttribute('Type') === 'Scene Heading') {
      const found = parseSceneHeading(line, node.getAttribute('Number') || '');
      if (found && 'omitted' in found) omitted++;
      else if (found)
        rows.push({
          ...found,
          no: found.no || String(rows.length + omitted + 1),
          players: '',
          synopsis: '',
          selected: true,
        });
    } else if (node.getAttribute('Type') === 'Character' && rows.length) {
      const row = rows.at(-1)!;
      row.players = [
        ...new Set(
          [...row.players.split(', '), line.replace(/\s*\([^)]*\)$/, '').trim()].filter(Boolean),
        ),
      ].join(', ');
    }
  }
  if (!rows.length) throw Error('Naskah FDX ini tidak memiliki judul adegan.');
  return completeScript(rows, omitted);
}
