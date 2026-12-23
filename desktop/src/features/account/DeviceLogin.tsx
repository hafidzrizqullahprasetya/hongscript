import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { Modal } from '../workspace/Modal';
import { AccountError, post } from './Account';

const client_id = 'hongscript-desktop';

export function DesktopLogin() {
  const [open, show] = useState(false);
  useEffect(() => {
    const begin = () => show(true);
    window.addEventListener('hongscript-login', begin);
    return () => window.removeEventListener('hongscript-login', begin);
  }, []);
  return open ? <DeviceDialog close={() => show(false)} /> : null;
}

function DeviceDialog({ close }: { close: () => void }) {
  const [code, show] = useState('');
  const [error, fail] = useState('');
  const openBrowser = (code: string) => invoke('open_device_login', { code });
  useEffect(() => {
    let active = true;
    let timer = 0;
    const run = async () => {
      try {
        const grant = await post('auth/device/code', { client_id });
        if (!active) return;
        show(grant.user_code);
        await openBrowser(grant.user_code);
        const expires = Date.now() + grant.expires_in * 1000;
        let delay = grant.interval * 1000;
        while (active && Date.now() < expires) {
          await new Promise<void>((resolve) => {
            timer = window.setTimeout(resolve, delay);
          });
          if (!active) return;
          try {
            await post('auth/device/token', {
              device_code: grant.device_code,
              client_id,
              grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
            });
            if (!active) return;
            window.dispatchEvent(new Event('hongscript-session'));
            close();
            return;
          } catch (e) {
            if (!(e instanceof AccountError)) throw e;
            if (e.message === 'slow_down') delay += 5000;
            else if (e.message !== 'authorization_pending') throw e;
          }
        }
        if (active) fail('Kode kedaluwarsa. Tutup lalu masuk kembali.');
      } catch {
        if (active) fail('Perangkat belum terhubung. Tutup lalu coba lagi.');
      }
    };
    void run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  return (
    <Modal name="Hubungkan HongScript" close={close}>
      <p>Masuk dengan Google di browser. Pastikan kode berikut sama sebelum menyetujui akses.</p>
      {code ? (
        <strong className="text-center text-3xl tracking-widest">{code}</strong>
      ) : (
        <Skeleton className="h-10 w-full" />
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        code && (
          <Button
            aria-description="Buka kembali halaman persetujuan di browser utama."
            onClick={() => void openBrowser(code).catch(() => fail('Browser tidak dapat dibuka.'))}
          >
            Buka browser lagi
          </Button>
        )
      )}
    </Modal>
  );
}

export function DeviceApproval({ email }: { email: string }) {
  const userCode = new URLSearchParams(location.search).get('user_code') ?? '';
  const [status, set] = useState<'checking' | 'ready' | 'pending' | 'done' | 'denied' | 'error'>(
    'checking',
  );
  useEffect(() => {
    let current = true;
    if (!/^[A-Z0-9]{8}$/i.test(userCode)) {
      set('error');
      return;
    }
    void fetch('/api/auth/device?user_code=' + encodeURIComponent(userCode), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (current)
          set(data?.client_id === client_id && data.status === 'pending' ? 'ready' : 'error');
      })
      .catch(() => {
        if (current) set('error');
      });
    return () => {
      current = false;
    };
  }, [userCode]);
  async function decide(approve: boolean) {
    set('pending');
    try {
      await post('auth/device/' + (approve ? 'approve' : 'deny'), { userCode });
      set(approve ? 'done' : 'denied');
    } catch {
      set('error');
    }
  }
  return (
    <main className="access-page">
      <section className="grid max-w-md gap-4 rounded-2xl bg-[var(--hf-set)] p-8">
        <h1 className="text-2xl font-semibold">HongScript Desktop</h1>
        <p>{email}</p>
        {status === 'checking' ? (
          <Skeleton className="h-24" />
        ) : status === 'ready' || status === 'pending' ? (
          <>
            <p>
              Pastikan kode ini sama dengan kode pada aplikasi Linux milikmu. Tolak jika kamu tidak
              meminta akses ini.
            </p>
            <strong className="text-3xl tracking-widest">{userCode}</strong>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                disabled={status === 'pending'}
                aria-description="Izinkan perangkat dengan kode yang sama mengakses akun ini."
                onClick={() => void decide(true)}
              >
                Hubungkan perangkat
              </Button>
              <Button
                variant="ghost"
                className="text-white"
                disabled={status === 'pending'}
                aria-description="Tolak permintaan login perangkat ini."
                onClick={() => void decide(false)}
              >
                Tolak
              </Button>
            </div>
          </>
        ) : (
          <p role="status">
            {status === 'done'
              ? 'Akses disetujui. Kembali ke aplikasi Linux.'
              : status === 'denied'
                ? 'Akses ditolak.'
                : 'Kode tidak berlaku. Minta kode baru dari aplikasi Linux.'}
          </p>
        )}
      </section>
    </main>
  );
}
