import { useState } from 'react';
import {
  Sparkle,
  ArrowRight,
  PaperPlaneRight,
  ShieldCheck,
  CaretRight,
} from '@phosphor-icons/react';
import { assist, nextNumber, type Intent, type Reply } from './hongAgent';
import { days } from './schedule';
import type { Doc } from './model';
import { Modal } from './Modal';
import type { Screen } from './workflow';

export function HongAgent({
  p,
  sid,
  screen,
  run,
  busy,
}: {
  p?: Doc;
  sid?: string;
  screen?: Screen;
  run: (action: Intent) => void;
  busy: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [query, type] = useState('');
  const [conversation, set] = useState<{ question: string; reply: Reply }>();
  function close() {
    setVisible(false);
    type('');
    set(undefined);
  }
  const sceneExample =
    'Tambah adegan ' +
    (p ? nextNumber(p) : 1) +
    ' di Kedai Ratih, pagi, 45 menit, pemain Nara dan Bima';
  const examples = !p
    ? ['Mulai dari mana?', 'Buat proyek Senja di Glodok']
    : !sid
      ? [sceneExample, 'Tambah adegan 3A di Halte, EXT, malam, 1 jam']
      : [
          sceneExample,
          days(p).unscheduled.length
            ? 'Jadwalkan semua mulai 12 Januari 2027, 8 jam per hari'
            : 'Cek bentrok jadwal',
          'Apa fungsi halaman ini?',
          'Ubah durasi adegan ini jadi 90 menit',
          'Unduh PDF jadwal ringkas',
        ];
  function send(value: string) {
    const question = value.trim();
    if (!question) return;
    set({ question, reply: assist(question, p, sid, screen) });
    type('');
  }
  const action = conversation?.reply.action;
  return (
    <>
      <button
        type="button"
        className="hs-agent"
        title="Asisten HongFilms"
        aria-label="Asisten HongFilms"
        onClick={() => setVisible(true)}
        disabled={busy}
      >
        <Sparkle weight="fill" />
        <span>Asisten HongFilms</span>
      </button>
      {visible && (
        <Modal name="Asisten HongFilms" close={close}>
          <div className="hs-chat">
            {conversation ? (
              <div className="hs-chat-thread" aria-live="polite" key={conversation.question}>
                <p>{conversation.question}</p>
                <div>
                  <Sparkle weight="fill" />
                  <div>
                    <p>{conversation.reply.text}</p>
                    {action && (
                      <button
                        className="solid"
                        onClick={() => {
                          close();
                          run(action);
                        }}
                      >
                        {conversation.reply.label} <ArrowRight />
                      </button>
                    )}
                  </div>
                </div>
                <button className="hs-more-examples" onClick={() => set(undefined)}>
                  Lihat contoh lain
                </button>
              </div>
            ) : (
              <>
                <h3 data-initial tabIndex={-1}>
                  {!p
                    ? 'Mulai proyek pertamamu'
                    : !sid
                      ? 'Ceritakan adegan pertamamu'
                      : 'Apa yang perlu dibantu?'}
                </h3>
                <p>
                  {!p
                    ? 'Saya bisa memandu dari proyek kosong sampai jadwal siap dibagikan.'
                    : !sid
                      ? 'Sebutkan nomor, tempat, durasi dan karakter. Saya siapkan formulirnya untuk kamu periksa.'
                      : 'Saya bisa membaca jadwal di papan aktif dan menyiapkan perubahan. Kamu yang memutuskan kapan menerapkannya.'}
                </p>
                <div className="hs-examples">
                  <b>Coba satu perintah</b>
                  {examples.map((x) => (
                    <button key={x} onClick={() => send(x)}>
                      {x}
                      <CaretRight />
                    </button>
                  ))}
                </div>
              </>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(query);
              }}
            >
              <textarea
                rows={2}
                maxLength={600}
                placeholder="Tulis pertanyaan atau perintah…"
                aria-label="Perintah untuk asisten"
                value={query}
                onChange={(e) => type(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(query);
                  }
                }}
              />
              <button type="submit" disabled={!query.trim()} aria-label="Kirim perintah">
                <PaperPlaneRight weight="fill" />
              </button>
            </form>
            <small>
              <ShieldCheck /> AI lokal untuk penjadwalan · Gratis tanpa token · Pertanyaan tidak
              dikirim ke server.
            </small>
          </div>
        </Modal>
      )}
    </>
  );
}
