import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { completeScript, parseSceneHeading, type ParsedScript, type ScriptDraft } from './scriptReader';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

type PdfTextItem = {
  str: string;
  width: number;
  height: number;
  transform: number[];
};
type PdfLine = { y: number; items: PdfTextItem[] };

function textOf(items: PdfTextItem[]) {
  let text = '';
  let right = -Infinity;
  for (const item of [...items].sort((a, b) => a.transform[4] - b.transform[4])) {
    const x = item.transform[4];
    if (text && x - right > Math.max(1.25, item.height * 0.12)) text += ' ';
    text += item.str;
    right = Math.max(right, x + item.width);
  }
  return text.replace(/\s+/g, ' ').trim();
}

function isCharacterCue(text: string, minX: number, maxX: number, pageWidth: number) {
  if (minX < pageWidth * 0.31 || maxX > pageWidth * 0.72) return '';
  const name = text.replace(/\s*\((?:CONT'?D|O\.S\.|V\.O\.|O\.C\.|OFF)\)\s*$/i, '').trim();
  if (!/^[A-Z0-9][A-Z0-9 .’'\-/]{1,48}$/.test(name)) return '';
  if (/^(?:CUT TO|FADE IN|FADE OUT|FLASHBACK|JUMPSCARE|CONTINUED?|END(?: OF .*)?)$/.test(name))
    return '';
  if (/^(?:ZONA MERAH(?: SEASON \d+)?|EPISODE \d+|SEASON \d+)$/i.test(name)) return '';
  return name;
}

export async function parsePdfScript(data: Uint8Array): Promise<ParsedScript> {
  const task = pdfjs.getDocument({ data });
  const rows: ScriptDraft[] = [];
  let omitted = 0;
  try {
    const document = await task.promise;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const width = page.getViewport({ scale: 1 }).width;
      const content = await page.getTextContent();
      const items = content.items.filter(
        (item): item is typeof item & PdfTextItem => 'str' in item && !!item.str.trim(),
      );
      const lines: PdfLine[] = [];
      for (const item of [...items].sort((a, b) => b.transform[5] - a.transform[5])) {
        const y = item.transform[5];
        let line = lines.at(-1);
        if (!line || Math.abs(line.y - y) > 2.4) {
          line = { y, items: [] };
          lines.push(line);
        }
        line.items.push(item);
      }

      for (const line of lines) {
        const mainItems = line.items.filter(
          (item) => item.transform[4] >= width * 0.13 && item.transform[4] < width * 0.8,
        );
        if (!mainItems.length) continue;
        const main = textOf(mainItems);
        const side = textOf(
          line.items.filter((item) => item.transform[4] < width * 0.13 || item.transform[4] >= width * 0.8),
        );
        const number = side.match(/\b\d+\.\d+[A-Z]?\b/i)?.[0] || '';
        // PDF page numbers and scene text can sit on the same baseline. For a
        // screenplay PDF, only a scene identifier in the page margin is a
        // reliable boundary; otherwise an action line beginning with a number
        // or an in-story word such as "INT." can become a fake scene.
        const found = number ? parseSceneHeading(number + ' ' + main) : undefined;
        if (found && 'omitted' in found) {
          omitted++;
          continue;
        }
        if (found) {
          rows.push({
            ...found,
            no: found.no || String(rows.length + omitted + 1),
            players: '',
            synopsis: '',
            selected: true,
          });
          continue;
        }
        const current = rows.at(-1);
        if (!current) continue;
        const minX = Math.min(...mainItems.map((item) => item.transform[4]));
        const maxX = Math.max(...mainItems.map((item) => item.transform[4] + item.width));
        const character = isCharacterCue(main, minX, maxX, width);
        if (character) {
          const people = new Set(current.players.split(', ').filter(Boolean));
          people.add(character);
          current.players = [...people].join(', ');
        }
      }
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  if (!rows.length)
    throw Error('Tidak ada judul adegan bertanda yang bisa dibaca. Gunakan PDF dengan teks yang dapat dipilih.');
  return completeScript(rows, omitted);
}
