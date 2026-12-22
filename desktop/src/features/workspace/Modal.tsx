import { useRef, useState, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Check, Plus, WarningCircle, X } from '@phosphor-icons/react';
import ribbonUrl from '../../../ribbon.svg';
import { useBackGuard } from '../../lib/useAddress';
import { FieldGuide } from '../guide/FieldGuide';
import { ControlHelp } from './ControlHelp';
import { toolInfo } from './Tools';

export function FormActions({
  label,
  busy = false,
  edit = false,
}: {
  label: string;
  busy?: boolean;
  edit?: boolean;
}) {
  return (
    <div className="hs-form-actions mt-5 flex flex-col-reverse gap-2 border-t border-[var(--sk-divider)] pt-4 sm:flex-row sm:justify-end">
      <Dialog.Close
        aria-description="Batalkan isian. Jika ada perubahan, tentukan apakah akan disimpan atau dibuang."
        type="button"
        disabled={busy}
        className="tactile-control inline-flex min-h-11 items-center justify-center rounded-[9px] px-4 text-sm font-semibold text-[var(--sk-ink)] sm:min-h-10"
      >
        Batal
      </Dialog.Close>
      <button
        aria-description={
          edit
            ? 'Perbarui rincian adegan di draf. Periksa hasilnya sebelum menyimpan proyek.'
            : label === 'Buat proyek'
              ? 'Buat proyek lokal lalu pilih cara memasukkan naskah.'
              : 'Tambahkan adegan ke posisi yang dipilih lalu periksa rincian dan kebutuhannya.'
        }
        type="submit"
        className="solid tactile-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] px-4 text-sm font-semibold text-white sm:min-h-10"
        disabled={busy}
      >
        {edit ? <Check size={16} weight="bold" aria-hidden="true" /> : <Plus size={16} weight="bold" aria-hidden="true" />}
        {label}
      </button>
    </div>
  );
}

export function Modal({
  name,
  project,
  children,
  close,
}: {
  name: string;
  project?: string;
  children: ReactNode;
  close: () => void;
}) {
  const formRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [leaving, confirmLeave] = useState(false);
  const guard = ['Proyek baru', 'Tambah adegan', 'Edit adegan'].includes(name);
  useBackGuard(() => {
    if (!guard || !touched.current) return false;
    confirmLeave(true);
    formRef.current?.scrollTo(0, 0);
    return true;
  });
  const [Icon, section] = toolInfo(name);
  const isWide = [
    'Papan jadwal · Stripboard',
    'Ekspor',
    'Arsip revisi',
    'Menu produksi',
    'Impor naskah',
    'Tinjau jadwal',
    'Alur adegan',
    'Panduan penjadwalan',
    'Alur kerja HongScript',
    'Pratinjau laporan',
  ].includes(name);

  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (o) return;
        if (guard && touched.current) {
          confirmLeave(true);
          formRef.current?.scrollTo(0, 0);
        } else close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="veil fixed inset-0 z-40 bg-[#14151b]/45 backdrop-blur-[2px]" />
        <Dialog.Popup
          ref={formRef}
          onInput={() => {
            touched.current = true;
          }}
          data-compose={guard || undefined}
          data-tool={name}
          data-library={
            ['Menu proyek', 'Aksi strip', 'Tambah elemen', 'Tampilan strip'].includes(name) ||
            undefined
          }
          className={
            'popup tactile-floating safe-bottom fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-2xl p-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6 ' +
            (isWide ? 'wide sm:w-[min(900px,calc(100vw-32px))]' : 'sm:w-[min(560px,calc(100vw-32px))]')
          }
          initialFocus={() =>
            formRef.current?.querySelector<HTMLElement>('.hf-reader-body') ??
            document.querySelector<HTMLElement>(
              '.popup [data-initial],.popup input[name=title],.popup input[name=no],.popup input[type=search],.popup textarea',
            ) ??
            true
          }
        >
          <div
            className="line relative sticky top-0 z-10 -mx-4 -mt-4 mb-4 flex items-center gap-3.5 overflow-hidden bg-[#19191f] px-4 py-4 text-white sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-5"
            style={{
              backgroundImage: `linear-gradient(95deg, #19191f 0%, rgba(25,25,31,0.88) 38%, rgba(25,25,31,0.12) 86%), url(${ribbonUrl})`,
              backgroundPosition: 'center, right 80%',
              backgroundSize: 'cover, 95% 125%',
              backgroundRepeat: 'no-repeat',
            }}
          >
            <span
              className="hs-form-icon inline-grid size-11 shrink-0 place-items-center rounded-[13px] border border-white/15 bg-white/8 text-white"
              aria-hidden="true"
            >
              <Icon size={24} weight="duotone" />
            </span>
            <div className="hs-dialog-title min-w-0 flex-1">
              <small className="mb-0.5 block truncate text-[10px] font-semibold tracking-[0.13em] text-[#e3e3e9] uppercase">
                {project && guard ? project : section}
              </small>
              <Dialog.Title className="truncate text-[19px] font-bold tracking-[-0.025em] text-white sm:text-[22px]">
                {name === 'Cari perintah atau scene'
                  ? 'Cari perintah atau adegan'
                  : name === 'Tutup hari'
                    ? 'Akhiri hari syuting'
                    : name === 'Jumlah harian'
                      ? 'Jumlah & hitung harian'
                      : name === 'Informasi tambahan'
                        ? 'Info layar & cahaya'
                        : name === 'Pemakaian elemen'
                          ? 'Detail pemakaian elemen'
                          : name}
              </Dialog.Title>
            </div>
            <ControlHelp compact context={name} />
            <Dialog.Close
              aria-description="Tutup jendela ini dan kembali ke layar sebelumnya."
              aria-label="Tutup"
              className="inline-grid size-9 shrink-0 place-items-center rounded-[9px] border border-white/30 bg-[#17171c]/40 text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              <X size={18} />
            </Dialog.Close>
          </div>
          {![
            'Alur kerja HongScript',
            'Alur adegan',
            'Panduan penjadwalan',
            'Cari perintah atau scene',
            'Proyek lokal',
            'Aksi strip',
            'Ruang kerja',
            'Menu proyek',
            'Menu produksi',
            'Arsip revisi',
            'Tampilan strip',
            'Cadangkan proyek',
          ].includes(name) && <FieldGuide />}
          {leaving && (
            <div
              className="summary mb-4 rounded-xl border border-[var(--sk-warning-edge)] bg-[var(--sk-warning-bg)] p-3.5 text-sm text-[var(--sk-warning)]"
              role="alert"
            >
              <p className="mb-2.5 flex items-center gap-2 font-semibold">
                <WarningCircle size={18} weight="fill" aria-hidden="true" />
                Perubahan belum disimpan.
              </p>
              <div className="actions flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-description="Kirim isian sekarang. Lengkapi kolom yang ditandai jika belum bisa disimpan."
                  className="solid"
                  onClick={() => {
                    confirmLeave(false);
                    formRef.current?.querySelector('form')?.requestSubmit();
                  }}
                >
                  Simpan
                </button>
                <button
                  type="button"
                  aria-description="Kembali ke formulir dengan semua isian yang sudah diketik."
                  autoFocus
                  onClick={() => confirmLeave(false)}
                >
                  Lanjutkan mengedit
                </button>
                <button
                  type="button"
                  aria-description="Tutup formulir dan abaikan perubahan yang belum disimpan."
                  onClick={close}
                >
                  Buang perubahan
                </button>
              </div>
            </div>
          )}
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
