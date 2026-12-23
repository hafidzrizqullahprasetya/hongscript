import { reviewImport } from '../domain/projects';
import { getProject, projects, writeProject } from '../web';
import { invoke, isTauri } from '@tauri-apps/api/core';
import demo from '../domain/fixtures/zona-demo.json';
import raw from '../domain/fixtures/zona.json' with { type: 'json' };
import { prod, type Doc, type Project } from '../domain/model.ts';
import { hydrate } from '../domain/view.ts';
import { calls, dot, calendarDate } from '../domain/schedule.ts';

export type Scene = (typeof demo.scenes)[number] & { unit: string };
export type Call = Omit<(typeof demo.calls)[number], 'cast'> & { cast: ReturnType<typeof calls> };
export type View = Omit<typeof demo, 'report' | 'scenes' | 'calls'> & {
  source: Doc;
  scenes: Scene[];
  calls: Call[];
  key: string;
  draft?: boolean;
  backup?: boolean;
  report?: { summary: string[] } | null;
};
export type Copy = { name: string; key: string; draft: boolean; backup: boolean };
export type Preview = { name: string; summary: string[]; issues: string[] };
export type Edit = Pick<Scene, 'id' | 'no' | 'synopsis' | 'comments'>;
export const native = isTauri();
export const mod = navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl';
export const clock = (minutes: number) => dot(Math.round(minutes));
export const duration = (min: number) =>
  [min >= 60 ? Math.floor(min / 60) + ' jam' : '', min % 60 ? (min % 60) + ' mnt' : '']
    .filter(Boolean)
    .join(' ') || '0 mnt';
export const date = (v: string | null) => (v ? calendarDate(v) : 'Belum bertanggal');
export const title = (v: string) => v.toLowerCase().replace(/\b\w/g, (s) => s.toUpperCase());
export const label = (s: Scene) =>
  s.set === 'RUMAH NING NAROK - KAMAR' ? 'Kamar Ning Narok' : title(s.set) || 'Tanpa set';
export function sceneCode(s: Pick<Scene,'ep'|'no'>) {
  const number = /^Episode (\d+)$/i.exec(s.ep)?.[1];
  return number ? number + '.' + s.no : s.no;
}
export function matches(s: Scene, q: string) {
  if (/^\d+\.\d+[a-z]?$/i.test(q.trim())) return sceneCode(s).toLowerCase() === q.trim().toLowerCase();
  if (!q.trim()) return true;
  const text = [
    'scene',
    s.no,
    s.ep,
    'ep ' + s.ep.replace(/^Episode /, ''),
    s.set,
    s.place,
    s.synopsis,
    ...s.groups.flatMap((g) => g.items),
  ]
    .join(' ')
    .toLowerCase();
  return q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((w) => text.includes(w));
}
export const dayKey = (s: Scene) =>
  s.reserve ? 'Cadangan' : s.slot ? 'Hari ' + s.slot.day : 'Belum terjadwal';
export async function projectLibrary() {
  const copies = await (native ? invoke<Copy[]>('list') : projects());
  const visible: Copy[] = [],
    trash: Copy[] = [];
  for (const c of copies) (read('trash-' + c.key) === '1' ? trash : visible).push(c);
  return { visible, trash };
}
export const list = async () => (await projectLibrary()).visible;
export function moveToTrash(key: string, trash: boolean) {
  const marker = 'trash-' + key;
  if (trash) remember(marker, '1');
  else localStorage.removeItem('hongscript.' + marker);
  if ((read(marker) === '1') !== trash)
    throw Error('Perubahan daftar proyek gagal disimpan di perangkat ini.');
}
export function inspectJSON(text: string) {
  if (native) return invoke<Preview>('preview', { text });
  return reviewImport(JSON.parse(text));
}
export async function create(text?: string) {
  if (native && text) return invoke<string>('duplicate', { text });
  const value = text ? JSON.parse(text) : structuredClone(raw);
  const check = reviewImport(value);
  if (check.issues.length) throw Error(check.issues[0]);
  const key = crypto.randomUUID();
  const view = hydrate({ ...demo, name: value.name, key } as unknown as View, value);
  view.source.id = key;
  if (!text) {
    prod(view.source).example = true;
    prod(view.source).zone = 'WIB';
  }
  if (native) return invoke<string>('duplicate', { text: JSON.stringify(view.source) });
  await writeProject(key, view.source);
  return key;
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem('hongscript.' + key, value);
  } catch {
    /* Session still works with storage disabled. */
  }
}
export function read(key: string) {
  try {
    return localStorage.getItem('hongscript.' + key);
  } catch {
    return null;
  }
}
export async function load(key?: string, recovery?: string, previewOnly = false): Promise<View> {
  if (!native) {
    key = key || read('last-web') || 'zona';
    if (recovery) {
      const restored = await getProject(recovery + ':' + key);
      if (!restored) throw Error('Salinan pemulihan tidak ditemukan.');
      return load(await create(JSON.stringify(restored)));
    }
    let saved;
    try {
      saved = await getProject(key);
    } catch (e) {
      if (key !== 'zona') throw e;
      return hydrate({ ...demo, key: 'volatile' } as unknown as View, raw as unknown as Project);
    }
    if (!saved && (key !== 'zona' || previewOnly))
      throw Error('Proyek tidak ditemukan. Buka salinan lain.');
    const doc = saved ?? (raw as unknown as Project);
    const view = hydrate({ ...demo, name: doc.name, key } as unknown as View, doc);
    if (!saved) {
      prod(view.source).example = true;
      prod(view.source).zone = 'WIB';
      await writeProject(key, view.source);
    }
    const copy = (await projects()).find((x) => x.key === key);
    if (!previewOnly) remember('last-web', key);
    return { ...view, ...copy };
  }
  if (!key) {
    const files = await list();
    key = files.find((f) => f.key === read('last'))?.key ?? files[0]?.key ?? (await create());
  }
  const project = await invoke<View>('open', { key, recovery: recovery ?? null });
  if (!previewOnly) remember('last', project.key);
  return hydrate(project, project.source);
}
export async function save(v: View) {
  if (native) await invoke('store', { key: v.key, source: v.source });
  else await writeProject(v.key, v.source);
}

// The sample on the start screen is a preview. Create a writable copy only on request.
export function examplePreview(): View {
  const preview = hydrate(
    { ...demo, key: 'preview' } as unknown as View,
    structuredClone(raw) as unknown as Project,
  );
  prod(preview.source).example = true;
  prod(preview.source).zone = 'WIB';
  return preview;
}
