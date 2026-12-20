import {
  Sparkle,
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

// Dialog headers, launchers and the command palette use the same symbols.
const tools: Record<string, [typeof Rows, string, string?]> = {
  'Menu proyek': [FolderOpen, 'HongScript'],
  'Proyek lokal': [FolderOpen, 'Proyek', 'Buka salinan atau cadangan'],
  'Proyek baru': [FolderPlus, 'HongScript'],
  Pemulihan: [ClockCounterClockwise, 'Proyek'],
  'Impor naskah': [FileArrowUp, 'Naskah', 'FDX, Fountain atau teks'],
  'Gunakan sebagai templat': [FilePlus, 'Proyek', 'Buat proyek dari pengaturan ini'],
  'Kelola papan': [Rows, 'Jadwal', 'Simpan dan bandingkan alternatif'],
  'Ruang kerja': [Cloud, 'Akun', 'Akun dan salinan daring'],
  'Cadangkan proyek': [DownloadSimple, 'Proyek', 'Unduh salinan JSON'],
  'Panduan penjadwalan': [BookOpen, 'HongScript', 'Latihan dan petunjuk klik'],
  'Simpan dan tutup': [SignOut, 'Proyek', 'Kembali ke halaman awal'],
  'Cari perintah atau scene': [MagnifyingGlass, 'Pencarian'],
  'Aksi strip': [Wrench, 'Papan'],
  'Pindahkan strip': [ArrowRight, 'Papan', 'Pilih hari atau posisi tujuan'],
  Subpapan: [Columns, 'Papan', 'Atur jadwal tiap tim'],
  'Atur unit': [UsersThree, 'Papan', 'Tentukan unit syuting'],
  'Tambah banner': [Flag, 'Papan', 'Sisipkan penanda atau jeda'],
  'Edit banner': [Flag, 'Papan'],
  'Tutup hari': [CalendarPlus, 'Papan', 'Akhiri hari setelah adegan ini'],
  'Bagi hari otomatis': [CalendarCheck, 'Papan', 'Batasi durasi atau halaman'],
  'Urutkan strip': [ArrowsDownUp, 'Papan', 'Gunakan hingga tiga aturan'],
  'Cari dan ganti': [MagnifyingGlass, 'Naskah', 'Ubah teks di beberapa adegan'],
  'Duplikat adegan': [Copy, 'Breakdown', 'Salin dengan nomor baru'],
  'Informasi tambahan': [Info, 'Breakdown', 'Durasi layar dan matahari'],
  'Tampilan strip': [SlidersHorizontal, 'Papan', 'Panel, warna dan kolom'],
  'Pindah antarbagian': [ArrowsLeftRight, 'Papan'],
  'Kendala jadwal': [Warning, 'Papan'],
  'Asisten HongFilms': [Sparkle, 'HongScript • AI lokal'],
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

const project = [
  ['File proyek', 'Proyek lokal', 'Impor naskah', 'Gunakan sebagai templat', 'Kelola papan'],
  [
    'Penyimpanan dan bantuan',
    'Ruang kerja',
    'Cadangkan proyek',
    'Panduan penjadwalan',
    'Simpan dan tutup',
  ],
];
const strip = [
  ['Jadwal', 'Pindahkan strip', 'Tutup hari', 'Bagi hari otomatis', 'Urutkan strip'],
  ['Adegan', 'Atur unit', 'Duplikat adegan', 'Informasi tambahan', 'Cari dan ganti'],
  ['Papan', 'Tambah banner', 'Tampilan strip', 'Subpapan', 'Kelola papan', 'Impor naskah'],
];
export function ToolMenu({
  board = false,
  request,
}: {
  board?: boolean;
  request: (name: string) => void;
}) {
  return (
    <div className="hs-tools">
      {(board ? strip : project).map(([section, ...entries]) => (
        <section key={section}>
          <h3>{section}</h3>
          <div>
            {entries.map((name) => {
              const [Icon, , detail] = toolInfo(name);
              return (
                <button key={name} aria-label={name} onClick={() => request(name)}>
                  <Icon weight="duotone" />
                  <span>
                    {name}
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
