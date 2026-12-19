import { useState, useRef, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from '@phosphor-icons/react';
export function Modal({
  name,
  children,
  close,
}: {
  name: string;
  children: ReactNode;
  close: () => void;
}) {
  const formRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [leaving, confirmLeave] = useState(false);
  const guard = name === 'Proyek baru' || name === 'Tambah adegan';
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
              'Pratinjau laporan',
            ].includes(name)
              ? ' wide'
              : '')
          }
          initialFocus={() =>
            document.querySelector<HTMLElement>(
              '.popup input[name=title],.popup input[name=no],.popup input[type=search],.popup textarea',
            ) ?? true
          }
        >
          <div className="line">
            <Dialog.Title>{name}</Dialog.Title>
            <Dialog.Close aria-label="Tutup">
              <X size={18} />
            </Dialog.Close>
          </div>
          {leaving && (
            <div className="summary" role="alert">
              <p>Isian belum disimpan.</p>
              <div className="actions">
                <button
                  className="solid"
                  onClick={() => {
                    confirmLeave(false);
                    formRef.current?.querySelector('form')?.requestSubmit();
                  }}
                >
                  Simpan draf
                </button>
                <button onClick={() => confirmLeave(false)}>Lanjutkan mengedit</button>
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
