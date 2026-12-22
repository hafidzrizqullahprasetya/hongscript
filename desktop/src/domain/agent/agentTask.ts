import { navigationTerm } from './agentDispatch.ts';
import { actionFor, type Operation } from './agentActions.ts';
import type { Screen } from '../workflow.ts';
import { readDate } from './hongAgent.ts';
import { checkDate } from '../projects.ts';

export const destinationFor: Record<Operation, Screen> = {
  buat_agenda: 'Kalender',
  kalender: 'Kalender',
  batas: 'Kalender',
  dood: 'DOOD',
  kode_dood: 'DOOD',
  buat_papan: 'Papan',
  buat_subpapan: 'Papan',
  pulihkan_papan: 'Papan',
  buat_banner: 'Papan',
  urutkan: 'Papan',
  tutup_hari: 'Papan',
  pindah_strip: 'Papan',
  duplikat: 'Breakdown',
  pecah: 'Breakdown',
  info: 'Breakdown',
  ganti_teks: 'Breakdown',
  buat_elemen: 'Elemen',
  buat_kategori: 'Elemen',
  buat_unit: 'Elemen',
  ubah_elemen: 'Elemen',
  tautkan_elemen: 'Elemen',
  kebutuhan: 'Elemen',
  jumlah: 'Elemen',
  nomor_id: 'Elemen',
  gabung_elemen: 'Elemen',
};
export function taskScreen(text: string): Screen | undefined {
  if (navigationTerm(text) !== undefined && !/^(?:pindah(?:kan|in)?|ganti) (?:adegan|strip|scene)\b/i.test(text))
    return;
  const op = actionFor(text);
  if (op) return destinationFor[op];
  if (
    !/^(?:(?:coba|tolong|langsung|bantu|bisa|kamu)\s+)*(?:buat\w*|tulis\w*|tambah\w*|bikin\w*|ubah|ganti|atur|pindah\w*|geser|jadwal\w*|susun|siapkan|unduh|ekspor|cek|periksa|isi)\b/i.test(
      text,
    )
  )
    return;
  if (/\b(?:laporan|pdf|excel|csv)\b/i.test(text)) return 'Laporan';
  if (/\b(?:jadwal\w*|bentrok|strip|pindah\w*|geser)\b/i.test(text)) return 'Papan';
  if (/\b(?:scene|adegan)(?:nya)?\b/i.test(text)) return 'Breakdown';
}
export const approvePreview =
  /^(?:(?:ya|iya|oke|ok|sip|silakan|tolong)\s*,?\s*)?(?:lanjutkan|terapkan(?: ke draf)?|setujui|konfirmasi|simpan perubahan)(?: aja| sekarang)?[.!]*$/i;
export const cancelTask = /^(?:batal(?:kan)?|tidak jadi|ga jadi|nggak jadi|lewati|buang usulan)[.!]*$/i;
export const agendaDefault = 'Kegiatan produksi';
export function normalizeTask(text: string) {
  if (
    !/^(?:(?:coba|tolong|bisa|langsung|mohon)\s+)*(?:tambah\w*|buat\w*|bikin\w*|masukkan|isi|catat\w*)\b/i.test(
      text,
    )
  )
    return text;
  return text
    .replace(
      /\s+(?:di|pada|ke)\s+(?:tab\s+)?(?:kalender|papan|breakdown|elemen|dood|laporan)(?=\s|[.!?]|$)/gi,
      '',
    )
    .replace(/\s+(?:coba|dong|deh|tolong)(?=\s|[.!?]|$)/gi, '')
    .trim();
}
export function taskDate(text: string) {
  const date = readDate(text.toLowerCase());
  if (date) checkDate(date);
  return date;
}
export function untitledAgenda(text: string) {
  const clean = normalizeTask(text);
  if (
    !/^(?:(?:coba|tolong|bisa|langsung)\s+)*(?:buat\w*|tambah\w*|bikin\w*) agenda(?: baru)?(?: (?:tanggal |tgl )?(?:\d{4}-\d\d-\d\d|\d{1,2}[ /.-](?:[a-z]+|\d\d?)[ /.-]\d{4}))?[.!?]*$/i.test(
      clean,
    )
  )
    return;
  return { date: taskDate(clean) };
}
