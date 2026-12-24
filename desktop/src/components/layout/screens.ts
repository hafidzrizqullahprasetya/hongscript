import {
  CalendarBlank,
  Files,
  FilmSlate,
  Rows,
  Stack,
  UsersThree,
} from '@phosphor-icons/react';
import type { Screen } from '../../domain/workflow';

export const screens = {
  Breakdown: {
    Icon: FilmSlate,
    purpose: 'Periksa lokasi, durasi, pemain dan barang yang dibutuhkan setiap adegan.',
  },
  Elemen: {
    Icon: Stack,
    purpose: 'Satukan nama yang sama dan tandai tanggal saat pemain atau barang tidak tersedia.',
  },
  Papan: {
    Icon: Rows,
    purpose: 'Susun baris adegan, pindahkan ke hari yang sesuai dan periksa bentrok.',
  },
  Kalender: {
    Icon: CalendarBlank,
    purpose: 'Atur tanggal mulai, hari libur dan agenda. Kembali ke Papan untuk membagi hari.',
  },
  DOOD: {
    Icon: UsersThree,
    purpose: 'Baca hari kerja, tunggu dan libur setiap pemain atau kebutuhan di tabel harian.',
  },
  Laporan: {
    Icon: Files,
    purpose: 'Pilih laporan sesuai penerima, cek tanggal lalu unduh PDF, Excel atau CSV.',
  },
} satisfies Record<Screen, { Icon: typeof Rows; purpose: string }>;
