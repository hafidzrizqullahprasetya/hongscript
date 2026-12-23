import {
  ArrowRight,
  ArrowsDownUp,
  ArrowsLeftRight,
  BookOpen,
  CalendarBlank,
  CalendarCheck,
  CalendarPlus,
  CaretRight,
  CheckCircle,
  Clock,
  ClockCounterClockwise,
  Cloud,
  Columns,
  Copy,
  DownloadSimple,
  FileArrowUp,
  FilePlus,
  FilmSlate,
  Flag,
  FolderOpen,
  FolderPlus,
  Hash,
  ImageSquare,
  Info,
  LinkSimple,
  ListChecks,
  MagnifyingGlass,
  PencilSimple,
  Printer,
  Rows,
  Scissors,
  SignOut,
  SlidersHorizontal,
  Stack,
  Tag,
  UsersThree,
  Warning,
  Wrench,
} from '@phosphor-icons/react';

import { served } from '../account/Account';

// Dialog headers, launchers and the command palette use the same symbols.
const tools: Record<string, [typeof Rows, string, string?]> = {
  'Menu proyek': [FolderOpen, 'HongScript'],
  'Proyek lokal': [FolderOpen, 'Proyek', 'Buka salinan atau cadangan'],
  'Proyek baru': [FolderPlus, 'HongScript'],
  Pemulihan: [ClockCounterClockwise, 'Proyek'],
  'Impor naskah': [FileArrowUp, 'Naskah', 'PDF, FDX, Fountain atau teks'],
  'Gunakan sebagai templat': [FilePlus, 'Proyek', 'Buat proyek dari pengaturan ini'],
  'Kelola papan': [Rows, 'Jadwal', 'Simpan dan bandingkan alternatif'],
  'Ruang kerja': [Cloud, 'Akun', 'Akun dan salinan daring'],
  'Cadangkan proyek': [DownloadSimple, 'Proyek', 'Unduh salinan JSON'],
  'Alur adegan': [ListChecks, 'HongScript'],
  'Panduan penjadwalan': [BookOpen, 'HongScript', 'Petunjuk dari naskah sampai ekspor'],
  'Tutup proyek': [SignOut, 'Proyek', 'Kembali ke halaman awal'],
  'Cari perintah atau scene': [MagnifyingGlass, 'Pencarian'],
  'Aksi strip': [Wrench, 'Papan'],
  'Pindahkan strip': [ArrowRight, 'Papan', 'Pilih hari atau posisi tujuan'],
  Subpapan: [Columns, 'Papan', 'Atur jadwal tiap tim'],
  'Atur unit': [UsersThree, 'Papan', 'Tentukan unit syuting'],
  'Tambah banner': [Flag, 'Papan', 'Sisipkan penanda atau jeda'],
  'Edit banner': [Flag, 'Papan'],
  'Tutup hari': [CalendarPlus, 'Papan', 'Pilih adegan terakhir untuk hari syuting ini'],
  'Bagi hari otomatis': [CalendarCheck, 'Papan', 'Batasi durasi atau halaman'],
  'Urutkan strip': [ArrowsDownUp, 'Papan', 'Gunakan hingga tiga aturan'],
  'Cari dan ganti': [MagnifyingGlass, 'Naskah', 'Ubah teks di beberapa adegan'],
  'Duplikat adegan': [Copy, 'Breakdown', 'Salin dengan nomor baru'],
  'Informasi tambahan': [Info, 'Breakdown', 'Durasi layar dan matahari'],
  'Tampilan strip': [SlidersHorizontal, 'Papan', 'Kolom dan kerapatan baris'],
  'Pindah antarbagian': [ArrowsLeftRight, 'Papan'],
  'Kendala jadwal': [Warning, 'Papan'],
  'Alur kerja HongScript': [BookOpen, 'Panduan proyek'],
  'Tinjau jadwal': [ListChecks, 'Papan'],
  'Tambah adegan': [FilmSlate, 'Naskah'],
  'Edit adegan': [PencilSimple, 'Breakdown'],
  'Pecah adegan': [Scissors, 'Breakdown'],
  'Tambah elemen': [Stack, 'Breakdown'],
  'Pemakaian elemen': [ListChecks, 'Breakdown'],
  'Jumlah harian': [Hash, 'Breakdown'],
  'Atur kalender': [CalendarBlank, 'Kalender'],
  'Tambah agenda': [CalendarPlus, 'Kalender'],
  'Kode dan urutan DOOD': [SlidersHorizontal, 'Hari kerja'],
  'Aturan kerja': [Clock, 'Hari kerja'],
  'Kategori baru': [Tag, 'Elemen'],
  'Elemen baru': [Stack, 'Elemen'],
  'Edit elemen': [PencilSimple, 'Elemen'],
  'Tautkan kebutuhan': [LinkSimple, 'Elemen'],
  'Foto acuan': [ImageSquare, 'Elemen'],
  'Kelola ID': [Hash, 'Elemen'],
  'Gabungkan elemen': [Stack, 'Elemen'],
  'Batas ketersediaan': [Flag, 'Elemen'],
  'Pratinjau laporan': [Printer, 'Laporan'],
};
export const toolInfo = (title: string) =>
  tools[title.split(' · ')[0]] ?? ([CheckCircle, 'HongScript'] as const);

// Short captions fit the menu. Help and search explain the effect before a crew member acts.
const explanations: Record<string, string> = {
  'Proyek lokal':
    'Buka proyek dari perangkat ini atau pulihkan salinan dari berkas JSON atau MMSJ.',
  'Proyek baru': 'Mulai jadwal kosong dengan judul dan zona waktu produksi sendiri.',
  'Tambah adegan':
    'Masukkan nomor dan isi adegan baru. Tentukan urutan cerita dan posisi di jadwal.',
  'Edit adegan': 'Perbarui rincian adegan yang dipilih, misalnya set, durasi atau waktu cerita.',
  'Impor naskah':
    'Baca berkas PDF, FDX, Fountain atau teks. Periksa daftar adegan sebelum menambahkannya.',
  'Gunakan sebagai templat':
    'Salin pengaturan ke proyek baru tanpa membawa naskah, pemeran atau kontak.',
  'Kelola papan':
    'Simpan susunan saat ini, lalu bandingkan dengan alternatif sebelum memilih jadwal.',
  'Ruang kerja':
    'Masuk ke akun untuk menyimpan cadangan daring atau membuka salinannya di perangkat lain.',
  'Cadangkan proyek':
    'Unduh berkas JSON agar proyek bisa diedit kembali. Simpan secara pribadi karena catatan dan foto ikut disalin.',
  'Tutup proyek': 'Kembali ke beranda setelah perubahan tersimpan otomatis.',
  'Pindahkan strip':
    'Pilih hari atau posisi baru untuk baris yang dipilih. Tinjau perubahan sebelum menerapkan.',
  Subpapan: 'Pisahkan jadwal per tim atau blok syuting agar masing-masing bisa diatur sendiri.',
  'Atur unit': 'Tentukan tim yang merekam adegan terpilih. Batas hari di papan tetap sama.',
  'Tambah banner':
    'Sisipkan penanda seperti istirahat atau pindah lokasi dan tentukan waktu tambahannya.',
  'Tutup hari':
    'Tandai adegan ini sebagai adegan terakhir hari syuting. Lihat perubahan tanggal dan jam sebelum menerapkannya.',
  'Bagi hari otomatis':
    'Usulkan batas hari berdasarkan target jam dan menit, panjang naskah atau durasi layar.',
  'Urutkan strip':
    'Susun baris dengan maksimal tiga aturan, misalnya lokasi lalu waktu cerita. Periksa batas hari sebelum menerapkan.',
  'Cari dan ganti':
    'Temukan teks pada kolom yang dipilih dan periksa adegan yang akan diubah sekaligus.',
  'Duplikat adegan': 'Salin adegan dengan nomor baru agar adegan asal tetap tersedia.',
  'Informasi tambahan':
    'Catat durasi di layar serta waktu matahari terbit dan terbenam untuk adegan ini.',
};
export const toolHelp = (name: string, fallback: string) => explanations[name] ?? fallback;

const project = [
  ['File proyek', 'Proyek lokal', 'Impor naskah', 'Gunakan sebagai templat', 'Kelola papan'],
  [
    ...(served ? ['Penyimpanan dan akun', 'Ruang kerja'] : ['Penyimpanan']),
    'Cadangkan proyek',
    'Tutup proyek',
  ],
];
const strip = [
  ['Jadwal', 'Pindahkan strip', 'Tutup hari', 'Bagi hari otomatis', 'Urutkan strip'],
  ['Adegan', 'Atur unit', 'Duplikat adegan', 'Informasi tambahan', 'Cari dan ganti'],
  ['Papan', 'Tambah banner', 'Subpapan', 'Tampilan strip'],
];
export function ToolMenu({
  board = false,
  contextMenu = false,
  request,
}: {
  board?: boolean;
  contextMenu?: boolean;
  request: (name: string) => void;
}) {
  return (
    <div className="hs-tools" data-more={(board && !contextMenu) || undefined}>
      {(board ? strip : project).map(([section, ...entries]) => (
        <section key={section} data-section={section}>
          <h3>{section}</h3>
          <div>
            {entries.map((name) => {
              const [Icon, , detail] = toolInfo(name);
              const label = name === 'Tutup hari' ? 'Akhiri hari' : name;
              return (
                <button
                  data-command={name}
                  aria-description={toolHelp(name, detail ?? name)}
                  key={name}
                  aria-label={label}
                  onClick={() => request(name)}
                >
                  <Icon weight="duotone" />
                  <span>
                    {label}
                    <small>{detail}</small>
                  </span>
                  <CaretRight />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
