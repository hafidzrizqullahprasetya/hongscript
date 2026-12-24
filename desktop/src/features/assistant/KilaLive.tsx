import { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { Microphone, Pause, Play, Stop } from '@phosphor-icons/react';
import { AgentAccess } from './AgentContext';
import { kilaCursor } from './kilaCursorStore';
import { liveTurn } from './dictation';

type Event = { text: string; done: boolean; error?: boolean };

export function LiveStart({ disabled }: { disabled: boolean }) {
  const { setVoiceMode, setDocked } = useContext(AgentAccess);
  return (
    <button type="button" className="kila-live-start" disabled={disabled}
      aria-description="Mulai sesi mikrofon di Mac. Kila menampilkan ucapan dan memproses tiap perintah setelah jeda. Tekan Akhiri untuk berhenti."
      onClick={() => {
        window.dispatchEvent(new Event('hongscript-kila-dock'));
        setDocked(true);
        setVoiceMode('active');
      }}>
      <Microphone weight="fill" aria-hidden="true" /> Kila Live
    </button>
  );
}

export function KilaLive({ blocked, preview, submit, stop }: {
  blocked: string;
  preview: (text?: string) => void;
  submit: (text: string) => void;
  stop: () => void;
}) {
  const { voiceMode, setVoiceMode } = useContext(AgentAccess);
  const [error, warn] = useState('');
  const [hearing, hear] = useState(false);
  const current = useRef({ preview, submit, stop });
  useLayoutEffect(() => { current.current = { preview, submit, stop }; });

  useLayoutEffect(() => {
    if (voiceMode === 'off') return;
    const pauseHidden = () => {
      if (document.hidden) {
        if (voiceMode === 'active') current.current.stop();
        setVoiceMode('paused');
      }
    };
    document.addEventListener('visibilitychange', pauseHidden);
    return () => document.removeEventListener('visibilitychange', pauseHidden);
  }, [voiceMode, setVoiceMode]);

  useLayoutEffect(() => {
    if (voiceMode !== 'active' || blocked) return;
    warn('');
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let release: (() => void) | undefined;
    function listen() {
      if (disposed) return;
      if (document.hidden) return setVoiceMode('paused');
      const id = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
      const events = new Channel<Event>();
      const cancel = () => void invoke('mac_finish', { id, cancel: true }).catch(() => {});
      const turn = liveTurn(
        (text) => current.current.preview(text),
        (text) => current.current.submit(text),
        (action, reason) => {
          if (reason) warn(reason);
          setVoiceMode(action === 'pause' ? 'paused' : 'off');
        },
        () => { timer = setTimeout(listen, 220); },
      );
      const finish = (event: Event) => {
        if (disposed || release !== cleanup) return;
        if (event.done || event.error) {
          clearTimeout(timer);
          release = undefined;
          hear(false);
          current.current.preview();
        }
        turn.accept(event);
      };
      function cleanup() {
        turn.cancel();
        cancel();
      }
      release = cleanup;
      events.onmessage = finish;
      timer = setTimeout(() => {
        cancel();
        finish({ text: 'Dikte terlalu lama. Mulai lagi Kila Live.', done: true, error: true });
      }, 95000);
      current.current.preview('');
      void invoke('mac_listen', { id, events }).then(() => {
        if (!disposed && release === cleanup) hear(true);
      }, (reason) => finish({ text: String(reason), error: true, done: true }));
    }
    // Allow the previous native tap to release during a change of project.
    timer = setTimeout(listen, 100);
    return () => {
      disposed = true;
      clearTimeout(timer);
      release?.();
      hear(false);
      current.current.preview();
    };
  }, [voiceMode, blocked, setVoiceMode]);

  const status = blocked || (hearing ? 'Mendengarkan…' : 'Menyiapkan…');
  const end = useCallback(() => {
    setVoiceMode('off');
    current.current.stop();
  }, [setVoiceMode]);
  useLayoutEffect(() => {
    if (voiceMode !== 'active') return;
    kilaCursor.setLive({ status, end });
  }, [voiceMode, status, end]);
  useLayoutEffect(() => {
    if (voiceMode === 'active') return () => kilaCursor.setLive(undefined);
  }, [voiceMode]);

  if (voiceMode === 'off') return error ? <small role="alert">{error}</small> : null;
  const paused = voiceMode === 'paused';
  return (
    <div className="kila-live-bar" data-hearing={hearing || undefined}>
      <span role="status">
        <Microphone weight="fill" aria-hidden="true" />
        {paused ? 'Mikrofon dijeda' : status}
      </span>
      <button type="button" aria-label={paused ? 'Lanjutkan mikrofon' : 'Jeda mikrofon'}
        title={paused ? 'Lanjutkan mikrofon' : 'Jeda mikrofon'}
        aria-description="Jeda atau lanjutkan mikrofon tanpa menutup sesi Kila Live."
        onClick={() => {
          if (!paused) current.current.stop();
          setVoiceMode(paused ? 'active' : 'paused');
        }}>
        {paused ? <Play weight="fill" /> : <Pause weight="fill" />}
      </button>
      <button type="button" className="kila-end"
        aria-description="Matikan mikrofon, batalkan ucapan yang belum selesai dan hentikan tugas Kila."
        onClick={end}>
        <Stop weight="fill" aria-hidden="true" /> Akhiri
      </button>
    </div>
  );
}
