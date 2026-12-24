import { macRelease } from '../../lib/accountRequest';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Modal } from '../workspace/Modal';
import { AccountError, post } from './Account';

export function DesktopLogin() {
  const [open, show] = useState(false);
  useEffect(() => {
    const begin = () => show(true);
    window.addEventListener('hongscript-login', begin);
    return () => window.removeEventListener('hongscript-login', begin);
  }, []);
  return open ? <GoogleDialog close={() => show(false)} /> : null;
}

function GoogleDialog({ close }: { close: () => void }) {
  const [code, showCode] = useState('');
  const [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    let key: string | undefined;
    let timer: number;
    function cancel() {
      if (key && macRelease) void invoke('mac_login_poll', { code: key, cancel: true }).catch(() => {});
      else if (key) void post('desktop/finish', { key, cancel: true }).catch(() => {});
      key = undefined;
    }
    async function poll() {
      try {
        const result = macRelease
          ? { status: await invoke<boolean>('mac_login_poll', { code: key, cancel: false }) ? 'signed-in' : 'pending' }
          : await post('desktop/finish', { key });
        if (!active) return;
        if (result.status === 'pending') {
          timer = window.setTimeout(poll, macRelease ? 5200 : 1200);
          return;
        }
        if (result.status !== 'signed-in') throw Error();
        key = undefined;
        window.dispatchEvent(new Event('hongscript-session'));
        close();
        void invoke('focus_desktop').catch(() => {});
      } catch (e) {
        if (active) {
          cancel();
          fail(typeof e === 'string' ? e : e instanceof AccountError ? e.message : 'Koneksi terputus. Coba masuk kembali.');
        }
      }
    }
    async function start() {
      try {
        if (macRelease) {
          key = await invoke<string>('mac_login_start');
          if (!active) return cancel();
          showCode(key);
          timer = window.setTimeout(poll, 5200);
          return;
        }
        const login = await post('desktop/start', {});
        key = login.key;
        if (!active) return cancel();
        // Some Linux browsers keep xdg-open running until their last tab closes.
        timer = window.setTimeout(poll, 1200);
        await invoke('open_google_login', { ticket: login.ticket });
      } catch (e) {
        window.clearTimeout(timer);
        cancel();
        if (active)
          fail(typeof e === 'string' ? e : e instanceof AccountError ? e.message : 'Google tidak dapat dibuka. Coba lagi.');
      }
    }
    void start();
    return () => {
      active = false;
      window.clearTimeout(timer);
      cancel();
    };
  }, []);
  return (
    <Modal name="Masuk dengan Google" close={close}>
      <p role={error ? 'alert' : 'status'}>
        {error || (code
          ? 'Masuk dengan Google di script.hongfilms.com/device dan masukkan kode berikut dalam 5 menit.'
          : macRelease ? 'Membuka browser…' : 'Pilih akun Google di browser. HongScript akan terbuka kembali secara otomatis.')}
      </p>
      {code && !error && (
        <p className="my-4 select-text text-center font-mono text-3xl font-bold tracking-widest">
          {code.slice(0, 4)} {code.slice(4)}
        </p>
      )}
    </Modal>
  );
}
