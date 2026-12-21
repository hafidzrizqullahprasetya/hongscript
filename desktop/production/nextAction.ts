import type { Screen } from './workflow';
import type { Destination } from './sceneFlow';

type Context = {
  page: Screen;
  active: boolean;
  reserve: boolean;
  scene: string;
  day?: number;
  hasNeeds: boolean;
  days: number;
  pending: number;
  issues: number;
};

export function nextAction(c: Context) {
  const action = (
    title: string,
    detail: string,
    label: string,
    target: Destination | 'Tutup hari',
  ) => ({ title, detail, label, target });
  const scene = 'Adegan ' + c.scene;
  // The report screen already provides its own export and scheduling actions.
  if (c.page === 'Laporan') return null;
  if (!c.active)
    return action(
      scene + ' ada di papan lain',
      'Buka jadwal tim yang memuat adegan ini.',
      'Pilih papan',
      'Subpapan',
    );
  if (c.reserve)
    return action(
      scene + ' ada di Cadangan',
      'Kembalikan ke papan jika adegan ini akan direkam.',
      'Pilih tujuan',
      'Pindahkan strip',
    );
  if (!c.day) {
    if (!c.days && c.pending === 1)
      return action(
        scene + ' belum punya tanggal',
        'Tentukan hari syuting pertama. Kamu bisa menambah adegan lain nanti.',
        'Buat Hari 1',
        'Tutup hari',
      );
    if (!c.days)
      return action(
        c.pending + ' adegan belum terjadwal',
        'Pilih tanggal mulai dan target syuting per hari. Periksa pembagiannya sebelum menerapkan.',
        'Bagi per hari',
        'Bagi hari otomatis',
      );
    return action(
      scene + ' belum punya tanggal',
      'Masukkan ke salah satu hari syuting di papan aktif.',
      'Pilih hari',
      'Pindahkan strip',
    );
  }
  if (c.issues)
    return action(
      c.issues + ' kendala di papan aktif',
      'Periksa siapa yang bentrok dan pada tanggal berapa.',
      'Cek kendala',
      'Kendala jadwal',
    );
  if (c.page === 'Breakdown' && !c.hasNeeds)
    return action(
      scene + ' · Hari ' + c.day,
      'Jika perlu, masukkan pemain, properti atau kostum untuk adegan ini.',
      'Isi kebutuhan',
      'Element Manager',
    );
  if (c.pending && c.page === 'Papan')
    return action(
      c.pending + ' adegan belum terjadwal',
      'Buat hari syuting untuk sisa adegan. Hari yang sudah ada tetap dipakai.',
      'Bagi per hari',
      'Bagi hari otomatis',
    );
  if (c.page === 'Papan')
    return action(
      scene + ' · Hari ' + c.day,
      'Cocokkan tanggal syuting dengan hari libur dan agenda.',
      'Cek tanggal',
      'Kalender',
    );
  if (c.page === 'Kalender')
    return action(
      'Periksa siapa yang bekerja',
      'Lihat rekap tiap pemain dan kebutuhan per tanggal di DOOD.',
      'Cek hari kerja',
      'DOOD',
    );
  if (c.page === 'DOOD')
    return action(
      'Siapkan jadwal untuk kru',
      'Cek nama dan hari kerja, lalu periksa jadwal ringkas sebelum dibagikan.',
      'Lihat laporan',
      0,
    );
  return action(
    scene + ' · Hari ' + c.day,
    'Lihat posisi adegan dan jam syutingnya di papan.',
    'Lihat urutan',
    'Papan',
  );
}
