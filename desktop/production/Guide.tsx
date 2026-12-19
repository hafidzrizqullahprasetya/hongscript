import { useEffect, useRef } from 'react';
import { ArrowRight, CheckCircle, CursorClick, X } from '@phosphor-icons/react';

// The practice copy has stable scene numbers, dates and element names.
export const walk = [
  [
    'scene-12',
    'Pilih nomor 12',
    'Mulai dari adegan di Kedai Ratih. Pilih angka 12 pada strip untuk membaca rinciannya.',
  ],
  [
    'warnings',
    'Periksa kendala',
    'Adegan 12 dijadwalkan Senin. Klik “1 kendala” untuk melihat siapa yang berhalangan.',
  ],
  [
    'conflict',
    'Buka kendala Bima',
    'Pilih baris Bima. Kalender akan terbuka pada tanggal yang bermasalah.',
  ],
  [
    'date-2027-01-13',
    'Periksa Rabu, 13 Januari',
    'Bima tidak bisa hadir hari Senin. Pilih tanggal 13 untuk melihat adegan lain di kedai.',
  ],
  [
    'Papan',
    'Kembali ke Papan',
    'Adegan 19 juga membutuhkan Bima. Kita akan merekam kedua adegan pada hari Rabu.',
  ],
  [
    'scene-12',
    'Pilih lagi nomor 12',
    'Pilih nomor 12, yaitu adegan yang akan dipindahkan dari hari Senin.',
  ],
  [
    'move',
    'Klik Pindah',
    'Kita akan menempatkan adegan 12 sebelum adegan 19 agar urutan di kedai tetap jelas.',
  ],
  [
    'before',
    'Pilih 19 · Kedai Ratih',
    'Buka pilihan “Sebelum adegan”, lalu pilih 19. HongScript akan menampilkan dampaknya dahulu.',
  ],
  [
    'apply',
    'Terapkan ke draf',
    'Periksa perpindahan dari Hari 1 ke Hari 3. Jika sudah sesuai, klik “Terapkan ke draf”.',
  ],
  [
    'Breakdown',
    'Buka Breakdown',
    'Kendala Bima sudah selesai. Sekarang periksa kebutuhan adegan 12 yang ikut pindah.',
  ],
  [
    'quantity',
    'Buka Jumlah harian',
    'Enam pengunjung sebelumnya dihitung bersama adegan 03. Kita perlu menghitung mereka untuk hari Rabu juga.',
  ],
  [
    'daily',
    'Centang Pengunjung kedai',
    'Biarkan jumlahnya 6. Centang kotak di samping nama agar keenam orang masuk hitungan hari Rabu.',
  ],
  [
    'save-qty',
    'Klik Simpan kebutuhan',
    'Jumlah pengunjung akan dihitung sekali pada Senin dan sekali pada Rabu.',
  ],
  [
    'Elemen',
    'Buka Elemen',
    'Di sini kamu bisa memeriksa pemain, properti dan adegan yang menggunakan setiap elemen.',
  ],
  ['DOOD', 'Periksa hari kerja', 'Pilih DOOD untuk melihat berapa hari Nara dan Bima dibutuhkan.'],
  [
    'Laporan',
    'Buka Laporan',
    'Bima kini bekerja 1 hari, Nara 3 hari. Siapkan laporan hari kerja untuk memeriksa hasilnya.',
  ],
  [
    'working',
    'Pilih Hari kerja',
    'Pilih laporan nomor 6, Hari kerja. Di ponsel gunakan daftar jenis laporan.',
  ],
  [
    'excel',
    'Unduh laporan Excel',
    'Klik Excel untuk mengunduh rincian hari kerja dan ringkasannya. Kamu juga bisa melewati unduhan ini.',
  ],
  [
    'save',
    'Simpan jadwal',
    'Klik Simpan di bagian atas. Perubahan hanya disimpan pada salinan latihan ini.',
  ],
] as const;

export const help = [
  [
    'Papan',
    'Masukkan adegan',
    'Klik + Adegan untuk menambah adegan. Jika semua sudah masuk, klik Berikutnya untuk mengisi rinciannya.',
  ],
  [
    'Breakdown',
    'Lengkapi tiap adegan',
    'Pilih nomor adegan. Klik Edit untuk mengisi set, waktu dan estimasi, lalu Tambah elemen untuk memasukkan pemain dan properti.',
  ],
  [
    'Elemen',
    'Periksa kebutuhan',
    'Pilih kategori dan nama. Gunakan Red Flag untuk menandai tanggal ketika pemain atau barang tidak tersedia.',
  ],
  [
    'Kalender',
    'Atur hari kerja',
    'Pilih tanggal, buka Hari kerja, isi tanggal mulai dan hari libur, lalu tinjau kalender.',
  ],
  [
    'Papan',
    'Susun urutan syuting',
    'Pilih strip dan klik Pindah untuk menentukan urutannya. Pilih adegan terakhir tiap hari, lalu klik Tutup hari. Di ponsel buka menu tiga titik di samping pencarian.',
  ],
  [
    'DOOD',
    'Periksa hari pemain',
    'Pilih kategori Pemain. Klik kode kerja untuk menemukan adegan terkait. Periksa tanda X sebelum menetapkan tanggal.',
  ],
  [
    'Laporan',
    'Bagikan jadwal',
    'Pilih jenis laporan dan rentang tanggal. Periksa isi lalu klik Excel, CSV atau Cetak / PDF. Simpan proyek sebelum menutupnya.',
  ],
] as const;

export function WalkBar({
  step,
  quit,
  skip,
}: {
  step: number;
  quit: () => void;
  skip: () => void;
}) {
  const here = walk[step],
    ref = useRef<HTMLDivElement>(null);
  const done = !here;
  const focus = () => {
    const target = Array.from(
      document.querySelectorAll<HTMLElement>('[data-learn="' + here?.[0] + '"]'),
    ).find((x) => x.getClientRects().length);
    if (!target) return;
    const r = target.getBoundingClientRect();
    const limit = ref.current?.getBoundingClientRect().bottom || 0;
    if (
      r.top < limit + 7 ||
      r.bottom > innerHeight - 40 ||
      r.left < 0 ||
      r.right > innerWidth ||
      target.closest('.popup,.hp-detail,.hs-side,.hs-list,.hp-strips,.hs-month-grid')
    ) {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
    target.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (done) return;
    let marked: HTMLElement | undefined,
      frame = 0;
    function clear() {
      marked?.removeAttribute('data-lit');
      marked?.removeAttribute('aria-describedby');
    }
    function light() {
      clear();
      marked = Array.from(
        document.querySelectorAll<HTMLElement>('[data-learn="' + here[0] + '"]'),
      ).find((x) => x.getClientRects().length);
      if (marked) {
        marked.dataset.lit = 'true';
        marked.setAttribute('aria-describedby', 'hs-instruction');
        focus();
      }
    }
    function queue() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(light);
    }
    queue();
    const timer = setTimeout(queue, 220);
    window.addEventListener('resize', queue);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', queue);
      clear();
    };
  }, [step]);
  return (
    <div ref={ref} className={'hs-walk' + (done ? ' is-done' : '')} data-walk="">
      <div
        className="hs-progress"
        style={{
          background:
            'conic-gradient(#d51f37 ' +
            (Math.min(step + 1, walk.length) / walk.length) * 360 +
            'deg, #ebdfe1 0deg)',
        }}
      >
        <span>{done ? <CheckCircle weight="fill" /> : step + 1}</span>
      </div>
      <div className="hs-instructions" id="hs-instruction" aria-live="polite" aria-atomic="true">
        <div>
          <small>
            {done ? 'Latihan selesai' : 'Langkah ' + (step + 1) + ' dari ' + walk.length}
          </small>
          <strong>{here?.[1] || 'Jadwal sudah tersimpan'}</strong>
        </div>
        <p>
          {here?.[2] ||
            'Adegan 12 dan 19 kini dijadwalkan hari Rabu. Klik Selesai untuk melanjutkan sendiri.'}
        </p>
      </div>
      {!done && (
        <button
          type="button"
          className="hs-point"
          title="Tunjukkan tombol"
          aria-label="Tunjukkan tombol"
          onClick={focus}
        >
          <CursorClick />
          <span>Tunjukkan</span>
        </button>
      )}
      {here?.[0] === 'excel' && (
        <button type="button" onClick={skip}>
          Lewati
        </button>
      )}
      <button
        type="button"
        className={done ? 'primary' : 'hs-stop'}
        onClick={quit}
        aria-label={done ? 'Selesai' : 'Keluar dari panduan'}
      >
        {done ? (
          <>
            Selesai <ArrowRight />
          </>
        ) : (
          <X />
        )}
      </button>
    </div>
  );
}
