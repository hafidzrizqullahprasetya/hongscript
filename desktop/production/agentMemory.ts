import type { Doc } from './model.ts';
import type { Focus } from './agentExecute.ts';
import type { Result } from './agentPlan.ts';

// References only. Names, private notes and the contents of the draft stay out
// of inference history. Undo/deletion invalidates any missing reference.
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

export function recallElements(doc: Doc, focus: Focus | undefined, text: string) {
  const ref = text.match(
    /^(?:(?:tolong|coba|langsung)\s+)*(buka|lihat|tampilkan|tautkan|pasang|masukkan)\s+(?:(?:elemen|properti|barang)\s+)?(?:itu|tadi|yang tadi|terakhir|tersebut|semuanya)(?:\s+ke\s+(?:adegan|scene)\s+([\w.-]+))?[!?]*$/i,
  );
  if (!ref || (!/elemen|properti|barang/i.test(text) && /^(buka|lihat|tampilkan)$/i.test(ref[1])))
    return;
  const selected = rememberedElements(doc, focus);
  if (!selected) throw Error('Belum ada elemen terakhir di proyek ini. Sebutkan namanya.');
  const info = selected.ids.map((id) => doc.contents.element[id].name).join(', ');
  if (/^(buka|lihat|tampilkan)$/i.test(ref[1])) return { selected, info };
  return { selected, info, target: ref[2] ?? '' };
}

export function rememberResult(key: string, result: Result) {
  const refs = rememberedElements(result.next, result.focus);
  if (refs) {
    try {
      sessionStorage.setItem(key, JSON.stringify(refs));
    } catch {
      /* session-only fallback */
    }
    return refs;
  }
}
export function readResult(key: string, doc?: Doc) {
  try {
    return doc && rememberedElements(doc, JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  } catch {
    return;
  }
}
