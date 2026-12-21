import {useBackGuard} from './useAddress';
import { useState, useRef, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { FieldGuide } from './FieldGuide';
import { ControlHelp } from './ControlHelp';
import { toolInfo } from './Tools';
import { X, Plus, Check, WarningCircle } from '@phosphor-icons/react';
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
    <div className="hs-form-actions">
      <Dialog.Close
        aria-description="Batalkan isian. Jika ada perubahan, tentukan apakah akan disimpan atau dibuang."
        type="button"
        disabled={busy}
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
        className="solid"
        disabled={busy}
      >
        {edit ? <Check weight="bold" /> : <Plus weight="bold" />}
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
  useBackGuard(()=>{
    if(!guard || !touched.current)return false;
    confirmLeave(true);
    formRef.current?.scrollTo(0,0);
    return true;
  });
  const [Icon, section] = toolInfo(name);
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
        <Dialog.Backdrop className="veil" />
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
            'popup' +
            ([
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
            ].includes(name)
              ? ' wide'
              : '')
          }
          initialFocus={() =>
            formRef.current?.querySelector<HTMLElement>('.hf-reader-body') ??
            document.querySelector<HTMLElement>(
              '.popup [data-initial],.popup input[name=title],.popup input[name=no],.popup input[type=search],.popup textarea',
            ) ??
            true
          }
        >
          <div className="line">
            <span className="hs-form-icon" aria-hidden="true">
              <Icon weight="duotone" />
            </span>
            <div className="hs-dialog-title">
              <small>{project && guard ? project : section}</small>
              <Dialog.Title>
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
            <div className="summary" role="alert">
              <p>
                <WarningCircle />
                Perubahan belum disimpan.
              </p>
              <div className="actions">
                <button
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
                  aria-description="Kembali ke formulir dengan semua isian yang sudah diketik."
                  autoFocus
                  onClick={() => confirmLeave(false)}
                >
                  Lanjutkan mengedit
                </button>
                <button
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
