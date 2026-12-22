import { sheets, type Doc } from '../model.ts';
import { checkDate } from '../projects.ts';
import { reportNames } from '../planReports.ts';
import { destinations } from './agentTools.ts';
import type { Focus } from './agentExecute.ts';
import type { Result } from './agentPlan.ts';

// Validated session-scoped working memory (adapted from Hermes Agent memory_context
// and session_persistence). Stores only safe IDs and catalog targets, re-validated
// against the live draft on every turn so undo/deletion immediately invalidates stale refs.
export type SessionMemory = {
  element?: Focus;
  sceneId?: string;
  reportIndex?: number;
  date?: string;
  day?: number;
  destination?: string;
};

export function rememberedElements(doc: Doc, value: unknown): Focus | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    !('cid' in value) ||
    !('ids' in value) ||
    typeof value.cid !== 'string' ||
    !Object.hasOwn(doc.contents.category, value.cid) ||
    !Array.isArray(value.ids) ||
    !value.ids.length ||
    value.ids.length > 12 ||
    !value.ids.every(
      (id) =>
        typeof id === 'string' &&
        Object.hasOwn(doc.contents.element, id) &&
        doc.contents.element[id].category_id === value.cid,
    )
  )
    return;
  return { cid: value.cid, ids: value.ids };
}

export function validateSessionMemory(doc: Doc | undefined, value: unknown): SessionMemory {
  if (!value || typeof value !== 'object') return {};
  const raw = value as Record<string, unknown>;
  // Backward-compatible with legacy Focus-only payloads ({ cid, ids }).
  const legacyFocus = doc ? rememberedElements(doc, raw) : undefined;
  if (legacyFocus) return { element: legacyFocus };
  const next: SessionMemory = {};
  if (doc && raw.element) {
    const element = rememberedElements(doc, raw.element);
    if (element) next.element = element;
  }
  if (doc && typeof raw.sceneId === 'string' && sheets(doc).some((s) => s.id === raw.sceneId)) {
    next.sceneId = raw.sceneId;
  }
  if (
    typeof raw.reportIndex === 'number' &&
    Number.isInteger(raw.reportIndex) &&
    raw.reportIndex >= 0 &&
    raw.reportIndex < reportNames.length
  ) {
    next.reportIndex = raw.reportIndex;
  }
  if (typeof raw.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.date)) {
    try {
      checkDate(raw.date);
      next.date = raw.date;
    } catch {
      /* ignore invalid stored date */
    }
  }
  if (typeof raw.day === 'number' && Number.isInteger(raw.day) && raw.day > 0 && raw.day <= 999) {
    next.day = raw.day;
  }
  if (typeof raw.destination === 'string' && destinations.includes(raw.destination)) {
    next.destination = raw.destination;
  }
  return next;
}

export function recallElements(doc: Doc, focus: Focus | undefined, text: string) {
  const ref = text.match(
    /^(?:(?:tolong|coba|langsung)\s+)*(buka|lihat|tampilkan|tautkan|pasang|masukkan)\s+(?:(?:elemen|properti|barang)\s+)?(?:itu|tadi|yang tadi|terakhir|tersebut|semuanya)(?:\s+ke\s+(?:adegan|scene)\s+([\w.-]+))?[!?]*$/i,
  );
  if (!ref || (!/elemen|properti|barang/i.test(text) && /^(buka|lihat|tampilkan)$/i.test(ref[1])))
    return;
  const selected = rememberedElements(doc, focus);
  if (!selected) throw Error('Belum ada elemen terakhir di proyek ini. Sebutkan nama elemennya.');
  const info = selected.ids.map((id) => doc.contents.element[id].name).join(', ');
  if (/^(buka|lihat|tampilkan)$/i.test(ref[1])) return { selected, info };
  return { selected, info, target: ref[2] ?? '' };
}

export function recallScene(doc: Doc, memory: SessionMemory | undefined, text: string) {
  if (!memory?.sceneId) return;
  const row = sheets(doc).find((s) => s.id === memory.sceneId);
  if (!row) return;
  if (/\b(?:adegan|scene)\s+(?:tadi|itu|terakhir|tersebut)\b/i.test(text)) return row;
}

export function readSessionMemory(key: string, doc?: Doc): SessionMemory {
  try {
    return validateSessionMemory(doc, JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  } catch {
    return {};
  }
}

export function writeSessionMemory(key: string, memory: SessionMemory, doc?: Doc): SessionMemory {
  const clean = validateSessionMemory(doc, memory);
  try {
    if (Object.keys(clean).length) sessionStorage.setItem(key, JSON.stringify(clean));
    else sessionStorage.removeItem(key);
  } catch {
    /* session-only fallback */
  }
  return clean;
}

export function rememberResult(key: string, result: Result, current: SessionMemory = {}): Focus | undefined {
  const refs = rememberedElements(result.next, result.focus);
  const next: SessionMemory = { ...current };
  if (refs) next.element = refs;
  if (result.sceneIds.length) next.sceneId = result.sceneIds.at(-1);
  if (result.date) next.date = result.date;
  if (result.reports.length) {
    const idx = reportNames.findIndex(([title]) => title === result.reports[0].report.title);
    if (idx >= 0) {
      next.reportIndex = idx;
      next.destination = 'Laporan ' + reportNames[idx][0];
    }
  } else if (result.destination) {
    next.destination = result.destination;
  }
  writeSessionMemory(key, next, result.next);
  return refs;
}

export function readResult(key: string, doc?: Doc) {
  return readSessionMemory(key, doc).element;
}
