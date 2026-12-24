import type { Reply } from './hongAgent.ts';
import type { Screen } from '../workflow.ts';
import { reportNames } from '../planReports.ts';

// Navigation opens a screen or form. Saving, exporting and other side effects
// stay behind the same controls and validation as manual editing.
export const screensForTools = {
  'Atur kalender': 'Kalender',
  'Tambah agenda': 'Kalender',
  'Kategori baru': 'Elemen',
  'Elemen baru': 'Elemen',
  'Edit elemen': 'Elemen',
  'Kelola ID': 'Elemen',
  'Gabungkan elemen': 'Elemen',
  'Batas ketersediaan': 'Elemen',
  'Tautkan kebutuhan': 'Elemen',
  'Foto acuan': 'Elemen',
  'Kode dan urutan DOOD': 'DOOD',
} as const;
export const tabs: Screen[] = ['Breakdown', 'Papan', 'Elemen', 'Kalender', 'DOOD', 'Laporan'];
export const forms = [
  'Menu proyek',
  'Proyek lokal',
  'Impor naskah',
  'Gunakan sebagai templat',
  'Kelola papan',
  'Cadangkan proyek',
  'Tutup proyek',
  'Ruang kerja',
  'Alur adegan',
  'Panduan penjadwalan',
  'Cari perintah atau scene',
  'Aksi strip',
  'Pindahkan strip',
  'Tutup hari',
  'Bagi hari otomatis',
  'Urutkan strip',
  'Atur unit',
  'Duplikat adegan',
  'Informasi tambahan',
  'Cari dan ganti',
  'Tambah banner',
  'Subpapan',
  'Tampilan strip',
  'Kendala jadwal',
  'Tambah adegan',
  'Edit adegan',
  'Tambah elemen',
  'Pemakaian elemen',
  'Jumlah harian',
  ...Object.keys(screensForTools),
];
const productionPages = ['Dasbor', 'Call Sheet'] as const;
export const destinations = [...tabs,...productionPages, ...forms, ...reportNames.map(([title]) => 'Laporan ' + title)];

export function openTool(text: string, project: boolean, active: boolean): Reply | undefined {
  if (/^(?:daftar fitur|apa saja (?:fitur|yang bisa kamu lakukan))\??$/i.test(text))
    return {
      text:
        project && active
          ? 'Ketik “Buka” diikuti nama fitur.\n\n' +
            '## Tab\n' + [...productionPages,...tabs].join(' · ') +
            '\n## Alat produksi\n- ' + forms.join('\n- ') +
            '\n## Laporan\n- ' + reportNames.map(([name]) => name).join('\n- ')
          : 'Buka proyek lokal atau buat proyek. Setelah ada adegan, ketik “Daftar fitur” untuk melihat semua alat produksi.',
    };
  const request = text.trim()
    .replace(/^(?:(?:tolong|coba|bisa|boleh|aku|mau)\s+)+/i, '')
    .replace(/\s+(?:dong|ya|deh)\s*[.!?]?$/i, '')
    .replace(/[?]$/, '');
  const match = request.match(/^(?:buka(?:kan|in)?|tampilkan|ke)\s+(?:(?:tab|fitur)\s+)?(.+?)\s*[.!]?$/i);
  if (!match) return;
  const term = match[1].toLowerCase();
  if (term === 'proyek' || term === 'proyek lokal')
    return {
      text: 'Pilih proyek di perangkat ini.',
      action: { kind: 'tool', name: 'Proyek lokal' },
      label: 'Buka proyek lokal',
    };
  if (!project || !active) return;
  const name = forms.find((name) => name.toLowerCase() === term);
  if (name)
    return {
      text: 'Formulir **' + name + '** siap dibuka.',
      label: 'Buka ' + name,
      action: { kind: 'tool', name },
    };
  const tab = [...tabs,...productionPages].find((name) => name.toLowerCase() === term);
  const report = reportNames.findIndex(
    ([name]) => name.toLowerCase() === term.replace(/^laporan /, ''),
  );
  if (tab || report >= 0) {
    const page = tab ?? 'Laporan';
    const title = tab ?? reportNames[report][0];
    return {
      text: 'Lihat ' + title + ' dari draf aktif.',
      label: 'Buka ' + title,
      action: { kind: 'page', page, report: tab ? undefined : report },
    };
  }
}
