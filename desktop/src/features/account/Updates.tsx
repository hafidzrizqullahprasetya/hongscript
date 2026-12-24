import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { useEffect, useState } from 'react';
import { native, read, remember } from '../../lib/data';
import { Button } from '../../components/ui/button';
import { Modal } from '../workspace/Modal';
import { LoadingRows } from '../../components/layout/Loading';
import { Notification } from '../../components/layout/Notification';

const mobile = native && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const automatic = () => read('automatic-updates') !== 'off';

async function check(install: boolean) {
  if (native) return invoke<string>('app_update', { install });
  const worker = await navigator.serviceWorker?.getRegistration();
  if (!worker) return 'Pembaruan web tersedia di versi PWA yang diterbitkan.';
  await worker.update();
  return worker.waiting || worker.installing
    ? 'Pembaruan disiapkan. Tutup semua tab HongScript lalu buka lagi.'
    : 'Tidak ada pembaruan yang menunggu.';
}

// Run desktop installation only before an editor can have unsaved changes.
export function Startup({ children }: { children: import('react').ReactNode }) {
  const [ready, set] = useState(!native || mobile || import.meta.env.DEV || !automatic());
  const [installed, setInstalled] = useState('');
  useEffect(() => {
    if (!ready)
      void check(true)
        .then((message) => {
          if (message.includes('terpasang')) setInstalled(message);
        })
        .catch(() => {})
        .finally(() => set(true));
  }, [ready]);
  return ready ? (
    <>
      {children}
      {installed && (
        <Notification
          kind="success"
          title="Pembaruan terpasang"
          detail={installed}
          close={() => setInstalled('')}
        />
      )}
    </>
  ) : (
    <div className="mx-auto mt-20 max-w-md">
      <LoadingRows label="Memeriksa pembaruan HongScript…" />
    </div>
  );
}

export function Updates({ close, locked }: { close: () => void; locked: boolean }) {
  const [version, setVersion] = useState('');
  const [auto, setAuto] = useState(automatic);
  const [status, show] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (native)
      void getVersion()
        .then(setVersion)
        .catch(() => {});
  }, []);
  async function run(install = false) {
    wait(true);
    try {
      show(await check(install));
    } catch (e) {
      show(typeof e === 'string' ? e : 'Periksa koneksi dan coba lagi.');
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      name="Pengaturan"
      close={() => {
        if (!busy) close();
      }}
    >
      <h2 className="font-semibold text-lg">Pembaruan aplikasi</h2>
      <p className="my-2 text-sm">
        HongScript {native ? version : 'Web'} {import.meta.env.DEV ? '· Pengembangan' : ''}
      </p>
      {mobile ? (
        <p>
          Aktifkan pembaruan otomatis HongScript di{' '}
          {/Android/.test(navigator.userAgent) ? 'Google Play' : 'App Store'}.
        </p>
      ) : (
        <>
          {native && (
            <Button
              role="switch"
              aria-checked={auto}
              aria-description="Pasang rilis bertanda tangan saat aplikasi dibuka sebelum mulai bekerja."
              onClick={() => {
                remember('automatic-updates', auto ? 'off' : 'on');
                setAuto(!auto);
              }}
            >
              Update otomatis · {auto ? 'Aktif' : 'Nonaktif'}
            </Button>
          )}
          {!native && (
            <p className="text-sm">
              PWA memeriksa versi baru otomatis. Pembaruan berlaku setelah semua tab HongScript
              ditutup.
            </p>
          )}
          <div className="flex flex-wrap gap-2 my-3">
            <Button
              disabled={busy}
              aria-description="Periksa versi terbaru dari saluran rilis."
              onClick={() => run()}
            >
              Periksa update
            </Button>
            {native && status.endsWith(' tersedia.') && (
              <Button
                disabled={busy || locked}
                variant="primary"
                aria-description="Unduh dan pasang rilis terverifikasi. Aplikasi bisa tertutup."
                onClick={() => run(true)}
              >
                Pasang pembaruan
              </Button>
            )}
          </div>
          {busy ? (
            <LoadingRows label="Memeriksa paket pembaruan…" />
          ) : (
            <p role="status">{status}</p>
          )}
        </>
      )}
    </Modal>
  );
}
