import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { post } from './Account';

// Never prefill a code from a link. The user must have the Mac in front of them.
export function DeviceApproval({ email }: { email: string }) {
  const [value, edit] = useState('');
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [done, finish] = useState(false);
  const code = value.toUpperCase().replace(/[\s-]/g, '');
  async function approve() {
    wait(true);
    fail('');
    try {
      const response = await fetch('/api/auth/device?user_code=' + encodeURIComponent(code), { cache: 'no-store' });
      const info = await response.json();
      if (!response.ok || info.status !== 'pending' || info.client_id !== 'hongscript-macos')
        throw Error();
      await post('auth/device/approve', { userCode: code });
      finish(true);
    } catch {
      fail('Kode tidak dapat disetujui. Periksa kode dan koneksi, atau minta kode baru dari Mac.');
    } finally {
      wait(false);
    }
  }
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <section className="tactile-well grid w-full max-w-md gap-4 rounded-xl p-6">
        <h1 className="text-xl font-bold">HongScript untuk Mac</h1>
        {done ? <p role="status">Mac sudah terhubung. Kembali ke aplikasi HongScript.</p> : <>
          <p>Izinkan aplikasi Mac mengakses proyek dan akun <strong>{email}</strong>?</p>
          <p>Masukkan kode dari aplikasi di Mac milikmu. Abaikan kode yang dikirim orang lain.</p>
          <label className="grid gap-2">
            Kode perangkat
            <Input mono autoComplete="off" maxLength={10} disabled={busy}
              aria-description="Masukkan delapan karakter dari HongScript di Mac milikmu."
              data-example="ABCD 2345" value={value} onChange={e => edit(e.target.value)} />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button variant="primary" disabled={busy || !/^[A-HJ-NP-Z2-9]{8}$/.test(code)}
            aria-description="Setujui akses akun untuk Mac yang menampilkan kode ini."
            onClick={approve}>{busy ? 'Memeriksa…' : 'Izinkan akses'}</Button>
          <Button variant="ghost" disabled={busy} aria-description="Kembali tanpa memberi akses ke Mac."
            onClick={() => location.replace('/')}>Batal</Button>
        </>}
      </section>
    </main>
  );
}
