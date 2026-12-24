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
  const [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    let key: string | undefined;
    let timer: number;
    function cancel() {
      if (key) void post('desktop/finish', { key, cancel: true }).catch(() => {});
      key = undefined;
    }
    async function poll() {
      try {
        const result = await post('desktop/finish', { key });
        if (!active) return;
        if (result.status === 'pending') {
          timer = window.setTimeout(poll, 1200);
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
          fail(e instanceof AccountError ? e.message : 'Koneksi terputus. Coba masuk kembali.');
        }
      }
    }
    async function start() {
      try {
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
          fail(e instanceof AccountError ? e.message : 'Google tidak dapat dibuka. Coba lagi.');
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
        {error || 'Pilih akun Google di browser. HongScript akan terbuka kembali secara otomatis.'}
      </p>
    </Modal>
  );
}
