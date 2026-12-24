import { createRoot } from 'react-dom/client';
import { ArrowLeft, Browsers } from '@phosphor-icons/react';
import logo from '../../../../assets/app-icon.png';
import '../../styles/globals.css';

function LoginReturn() {
  const failed = new URLSearchParams(location.search).get('status') === 'failed';
  return (
    <main className="access-page">
      <section className="hs-cover hs-return" aria-labelledby="return-title">
        <div className="hs-cover-body">
          <div className="hs-sign">
            <img src={logo} width="37" height="37" alt="" />
            HongScript
          </div>
          <h1 id="return-title">
            {failed ? 'Belum bisa masuk' : 'Kembali ke HongScript'}<span>.</span>
          </h1>
          <p>
            {failed
              ? 'Login dibatalkan atau gagal. Buka aplikasi desktop dan pilih “Masuk dengan Google” untuk mencoba lagi.'
              : 'Aplikasi desktop akan menyelesaikan proses masuk secara otomatis.'}
          </p>
          <div className="mt-8 flex items-center gap-2 text-sm font-medium text-white">
            {failed ? <ArrowLeft size={19} aria-hidden /> : <Browsers size={19} aria-hidden />}
            {failed ? 'Kembali ke HongScript.' : 'Tab ini boleh ditutup.'}
          </div>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<LoginReturn />);
