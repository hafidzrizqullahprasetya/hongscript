import type { Screen } from './workflow.ts';
import { forms, screensForTools } from './agent/agentTools.ts';
import { reportNames } from './planReports.ts';
import { checkDate } from './projects.ts';

export const editorPages = [
  'Dasbor',
  'Breakdown',
  'Elemen',
  'Papan',
  'Kalender',
  'DOOD',
  'Call Sheet',
] as const;
export type EditorPage = Screen | (typeof editorPages)[number];

export type Address = {
  key?: string;
  page?: EditorPage;
  modal?: string;
  scene?: string;
  chat?: boolean;
  category?: string;
  element?: string;
  date?: string;
  report?: number;
  event?: string;
  chapter?: number;
  step?: number;
  banner?: string;
};
const tabs: EditorPage[] = [...editorPages, 'Laporan'];
const slug = (text: string) => text.toLowerCase().replaceAll(' ', '-');
const home = ['Proyek baru', 'Proyek lokal', 'Alur kerja HongScript'];
const workspace = [
  ...home,
  'Tambah scene',
  'Edit scene',
  'Pecah scene',
  'Element Manager',
  'Cari perintah atau scene',
  'Pemakaian elemen',
  'Cadangkan proyek',
  'Ruang kerja',
];
export const workspaceModal = (r: Address) =>
  workspace.includes(r.modal ?? '') && r.modal !== 'Alur kerja HongScript' ? r.modal! : '';
export const plannerModal = (r: Address) =>
  r.page && r.modal &&
  forms.includes(r.modal) &&
  !workspaceModal(r) &&
  !Object.hasOwn(screensForTools, r.modal)
    ? r.modal
    : '';
const aliases: Record<string, string> = {
  'Tambah scene': 'Tambah adegan',
  'Edit scene': 'Edit adegan',
  'Pecah scene': 'Pecah adegan',
  'Element Manager': 'Tambah elemen',
  'Cari perintah atau scene': 'Cari perintah atau adegan',
};
const modalSlug = (modal: string) => slug(aliases[modal] ?? modal);
function allowed(r: Address) {
  if (!r.key) return home;
  if (!r.page) return [...home, 'Tambah scene', 'Impor naskah', 'Ubah judul proyek'];
  return [
    ...workspace.filter((x) => x !== 'Alur kerja HongScript'),
    ...forms.filter(
      (x) =>
        !Object.hasOwn(screensForTools, x) ||
        screensForTools[x as keyof typeof screensForTools] === r.page,
    ),
    ...(r.page === 'Kalender' || r.page === 'Papan'
      ? ['Edit agenda', 'Edit batas', 'Atur kalender', 'Tambah agenda']
      : []),
    ...(r.page === 'Papan' ? ['Edit banner'] : []),
    ...(r.page === 'Elemen' ? ['Kelola kategori', 'Ubah kategori'] : []),
    ...(r.page === 'DOOD' ? ['Aturan kerja'] : []),
    ...(r.page === 'Laporan' ? ['Pratinjau laporan'] : []),
  ];
}
export function parseAddress(url: URL, base = '/'): Address {
  const r: Address = {};
  if (!url.pathname.startsWith(base)) return r;
  const [first, key, tab, dialog] = url.pathname.slice(base.length).split('/');
  if (first === 'proyek' && /^[a-z0-9_-]{1,100}$/i.test(key ?? '')) {
    r.key = key;
    r.page = tabs.find((t) => slug(t) === (tab==='tanya'?url.searchParams.get('asal'):tab));
  }
  const q = url.searchParams;
  const id = (field: string) => {
    const value = q.get(field);
    return value && /^[a-z0-9_-]{1,100}$/i.test(value) ? value : undefined;
  };
  if (r.page) r.scene = id('adegan');
  if (
    r.page === 'Kalender' ||
    r.page === 'Papan' ||
    r.page === 'Dasbor' ||
    r.page === 'Call Sheet'
  ) {
    const date = q.get('tanggal');
    if (date)
      try {
        checkDate(date);
        r.date = date;
      } catch {
        /* fall back to the selected scene */
      }
    r.event = id('acara');
    r.banner = id('banner');
  }
  if (r.page === 'Elemen' || r.page === 'DOOD') {
    r.category = id('kategori');
    r.element = id('elemen');
  }
  if (r.page === 'Laporan') {
    const n = Number(q.get('jenis'));
    if (Number.isInteger(n) && n >= 0 && n < reportNames.length) r.report = n;
  }
  r.modal = allowed(r).find((m) => modalSlug(m) === (r.key ? dialog : first));
  if (r.modal === 'Panduan penjadwalan' || r.modal === 'Alur kerja HongScript') {
    r.chapter = Number(q.get('bab')) - 1;
    r.step = Number(q.get('langkah')) - 1;
  }
  r.chat = (r.key ? tab==='tanya' : first==='tanya') || q.get('tanya') === '1';
  return r;
}
export function pathFor(r: Address, base = '/') {
  let path = base;
  if (r.key)
    path += 'proyek/' + encodeURIComponent(r.key) + '/' + (r.page ? slug(r.page) : 'persiapan');
  if (r.modal && allowed(r).includes(r.modal)) path += (r.key ? '/' : '') + modalSlug(r.modal);
  const q = new URLSearchParams();
  if (r.scene) q.set('adegan', r.scene);
  if (r.date) q.set('tanggal', r.date);
  if (r.category) q.set('kategori', r.category);
  if (r.element) q.set('elemen', r.element);
  if (r.event) q.set('acara', r.event);
  if (r.report) q.set('jenis', String(r.report));
  if (r.chapter !== undefined) q.set('bab', String(r.chapter + 1));
  if (r.step !== undefined) q.set('langkah', String(r.step + 1));
  if (r.banner) q.set('banner', r.banner);
  if (r.chat) {
    path=base+(r.key?'proyek/'+encodeURIComponent(r.key)+'/':'')+'tanya';
    if(r.page) q.set('asal',slug(r.page));
  }
  return path + (q.size ? '?' + q : '');
}
