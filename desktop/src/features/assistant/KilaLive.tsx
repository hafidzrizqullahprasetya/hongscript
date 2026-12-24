import { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { Microphone } from '@phosphor-icons/react';
import { AgentAccess } from './AgentContext';
import { kilaCursor } from './kilaCursorStore';
import { liveTurn } from './dictation';

type Event = { text: string; done: boolean; error?: boolean };

export function LiveStart({ disabled }: { disabled: boolean }) {
  const { setVoiceMode, setVisible } = useContext(AgentAccess);
  return (
    <button type="button" className="kila-live-start" disabled={disabled}
      aria-description="Mulai sesi mikrofon di Mac. Kila menampilkan ucapan dan memproses tiap perintah setelah jeda. Tekan Akhiri untuk berhenti."
      onClick={() => {
        window.dispatchEvent(new Event('hongscript-kila-dock'));
        setVisible(false);
        setVoiceMode('active');
      }}>
      <Microphone weight="fill" aria-hidden="true" /> Kila Live
    </button>
  );
}

export function KilaLive({ blocked, preview, submit, stop, transcript, review, answerKey, reply, failure }: {
  transcript: string;
  review: boolean;
  answerKey: number;
  reply: string;
  failure: string;
  blocked: string;
  preview: (text?: string) => void;
  submit: (text: string) => void;
  stop: () => void;
}) {
  const { voiceMode, setVoiceMode, visible, setVisible } = useContext(AgentAccess);
  const [bubble, showBubble] = useState('');
  const previous = useRef({ answerKey, failure });
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { answerKey, failure };
    if (voiceMode !== 'active' || transcript) showBubble('');
    else if (failure && failure !== last.failure) showBubble(failure);
    else if (answerKey !== last.answerKey) showBubble(reply);
  }, [answerKey, failure, reply, transcript, voiceMode]);
  useLayoutEffect(() => {
    if (!bubble) return;
    const timer = setTimeout(() => showBubble(''), 10000);
    return () => clearTimeout(timer);
  }, [bubble]);
  const [error, warn] = useState('');
  const [hearing, hear] = useState(false);
  const current = useRef({ preview, submit, stop, setVisible });
  useLayoutEffect(() => { current.current = { preview, submit, stop, setVisible }; });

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
          if (reason) {
            warn(reason);
            current.current.setVisible(true);
          }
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

  const enabled = voiceMode !== 'off';
  const paused = voiceMode === 'paused';
  const status = paused ? 'Mikrofon dijeda' : blocked || (hearing ? 'Mendengarkan…' : 'Menyiapkan…');
  const end = useCallback(() => {
    setVoiceMode('off');
    current.current.stop();
  }, [setVoiceMode]);
  const togglePause = useCallback(() => {
    if (!paused) current.current.stop();
    setVoiceMode(paused ? 'active' : 'paused');
  }, [paused, setVoiceMode]);
  const toggleChat = useCallback(() => {
    if (!visible) window.dispatchEvent(new Event('hongscript-kila-dock'));
    setVisible(!visible);
  }, [visible, setVisible]);
  useLayoutEffect(() => {
    if (voiceMode === 'off') return;
    kilaCursor.setLive({
      status, paused, chat: visible, review, transcript, reply: bubble, togglePause, toggleChat, end,
    });
  }, [voiceMode, status, paused, visible, review, transcript, bubble, togglePause, toggleChat, end]);
  useLayoutEffect(() => {
    if (enabled) return () => kilaCursor.setLive(undefined);
  }, [enabled]);

  return voiceMode === 'off' && error ? <small role="alert">{error}</small> : null;
}
