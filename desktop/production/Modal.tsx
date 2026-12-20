import { useState, useRef, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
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
      <Dialog.Close type="button" disabled={busy}>
        Batal
      </Dialog.Close>
      <button type="submit" className="solid" disabled={busy}>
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
                {name === 'Cari perintah atau scene' ? 'Cari perintah atau adegan' : name}
              </Dialog.Title>
            </div>
            <Dialog.Close aria-label="Tutup">
              <X size={18} />
            </Dialog.Close>
          </div>
          {leaving && (
            <div className="summary" role="alert">
              <p>
                <WarningCircle />
                Perubahan belum disimpan.
              </p>
              <div className="actions">
                <button
                  className="solid"
                  onClick={() => {
                    confirmLeave(false);
                    formRef.current?.querySelector('form')?.requestSubmit();
                  }}
                >
                  Simpan
                </button>
                <button autoFocus onClick={() => confirmLeave(false)}>
                  Lanjutkan mengedit
                </button>
                <button onClick={close}>Buang perubahan</button>
              </div>
            </div>
          )}
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
