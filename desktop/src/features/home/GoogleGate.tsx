import { useState } from 'react';
import { CalendarBlank, FilmSlate, GoogleLogo, Rows } from '@phosphor-icons/react';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import logo from '../../../../assets/app-icon.png';

function SampleBoard() {
  return (
    <div className="cover-art" aria-hidden="true">
      <div className="cover-sheet">
        <div className="cover-spine">
          {Array.from({ length: 17 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="cover-tab">
          <FilmSlate weight="fill" size={20} /> Papan syuting <small>DRAF 01</small>
        </div>
        <div className="cover-date">
          <CalendarBlank /> Senin, 11 Januari <strong>HARI 01</strong>
        </div>
        {[
          ['03', 'Kedai Ratih', 'Nara membuka toko', 'INT', '2j 00'],
          ['12', 'Kedai Ratih', 'Penyerahan kunci', 'INT', '3j 00'],
        ].map(([n, title, desc, space, time], i) => (
          <div key={n} className={'cover-strip cs-' + i}>
            <b>{n}</b>
            <span>
              {title}
              <small>{desc}</small>
            </span>
            <strong>{space}</strong>
            <span>Siang</span>
            <b>{time}</b>
          </div>
        ))}
        <div className="cover-date">
          <Rows /> 2 adegan <strong>5 jam</strong>
        </div>
      </div>
    </div>
  );
}

export function GoogleGate({
  checking,
  onLocal,
  cloudChat,
  login,
  retry,
  failed,
}: {
  checking: boolean;
  onLocal?: () => void;
  cloudChat: boolean;
  login?: () => Promise<void>;
  retry: () => Promise<void>;
  failed: boolean;
}) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setOpening(true);
    setError('');
    try {
      if (login) await login();
      else await retry();
    } catch {
      setError('Gagal membuka Google. Coba lagi.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <main className="hs-home access-page">
      <section className="hs-cover" aria-labelledby="access-title">
        <div className="hs-cover-body">
          <div className="hs-sign">
            <img src={logo} width="37" height="37" alt="" />
            HongScript
          </div>
          <h1 id="access-title">
            Ruang produksi<span>.</span>
          </h1>
          <p>
            Masuk untuk membuka proyek, menyusun jadwal syuting dan mengobrol dengan Tanya
            HongFilms.
          </p>
          {checking ? (
            <div role="status" className="mt-[31px] grid gap-2">
              <span className="sr-only">Memeriksa akun…</span>
              <Skeleton className="mb-3 h-[50px] w-[221px] max-w-full rounded-xl" />
              <Skeleton className="h-3 w-[260px] max-w-full" />
              <Skeleton className="h-3 w-[245px] max-w-full" />
              <Skeleton className="h-3 w-[187px] max-w-full" />
            </div>
          ) : (
            <>
              <Button
                variant="primary"
                className="hs-login h-auto min-h-[50px] gap-[9px] rounded-[11px] px-5 text-[15px] tracking-[-.01em] sm:h-auto sm:min-h-[50px]"
                disabled={opening}
                aria-busy={opening}
                aria-description={
                  login
                    ? 'Masuk dengan Google untuk mengakses proyek dan asisten HongFilms.'
                    : 'Periksa kembali koneksi ke layanan akun HongFilms.'
                }
                onClick={start}
              >
                {login && <GoogleLogo size={19} weight="bold" aria-hidden="true" />}
                {opening
                  ? login
                    ? 'Membuka Google…'
                    : 'Memeriksa koneksi…'
                  : login
                    ? 'Masuk dengan Google'
                    : 'Coba lagi'}
              </Button>
              <small role="status">
                {error ||
                  (!login
                    ? 'Koneksi ke layanan akun belum tersedia.'
                    : failed
                      ? 'Login dibatalkan atau gagal. Silakan coba lagi.'
                      : cloudChat
                        ? 'Proyek baru, termasuk catatan dan foto, serta riwayat chat otomatis tersimpan di akun. AI hanya memproses pesan yang kamu kirim.'
                        : 'Proyek baru, termasuk catatan dan foto, tersimpan otomatis di akun. Riwayat chat tetap di perangkat ini.')}
              </small>
              {onLocal && (
                <Button
                  variant="ghost"
                  className="mt-4 text-white hover:bg-white/10 hover:text-white"
                  aria-description="Bekerja dengan berkas lokal tanpa masuk ke akun."
                  onClick={onLocal}
                >
                  Lanjutkan secara lokal
                </Button>
              )}
            </>
          )}
        </div>
        <SampleBoard />
      </section>
    </main>
  );
}
