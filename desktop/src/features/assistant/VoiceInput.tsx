import { useEffect, useRef, useState } from 'react';
import { Microphone, Stop, SpinnerGap } from '@phosphor-icons/react';
import { invoke } from '@tauri-apps/api/core';
import { native } from '../../lib/data';

type Recognition = {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const browser = window as SpeechWindow;
const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
const linux = native && /linux/i.test(navigator.platform) && !/Android/i.test(navigator.userAgent);

export function VoiceInput({
  disabled,
  onVoice,
  change,
}: {
  disabled: boolean;
  onVoice: (text: string) => void;
  change: (busy: boolean) => void;
}) {
  const [stage, setStage] = useState<'idle' | 'listen' | 'wait'>('idle');
  const [warning, warn] = useState('');
  const recording = useRef<{ cancel: () => void; stop: () => void } | null>(null);
  const send = useRef(onVoice);
  send.current = onVoice;
  useEffect(
    () => () => {
      recording.current?.cancel();
    },
    [],
  );
  if (!linux && !Speech) return null;
  function toggle() {
    if (recording.current) {
      recording.current.stop();
      return;
    }
    warn('');
    let done = false;
    const timer = setTimeout(() => stop(), 15000);
    let recognition: Recognition | undefined;
    function stop() {
      if (done) return;
      clearTimeout(timer);
      setStage('wait');
      if (linux)
        void invoke('voice_stop', { cancel: false }).catch(() =>
          finish('', 'Gagal menutup mikrofon.'),
        );
      else recognition?.stop();
    }
    function finish(text = '', error = '') {
      if (done) return;
      done = true;
      clearTimeout(timer);
      recording.current = null;
      setStage('idle');
      change(false);
      if (text.trim()) send.current(text.trim());
      else warn(error || 'Suara belum terdengar. Coba lagi.');
    }
    recording.current = {
      stop,
      cancel: () => {
        done = true;
        clearTimeout(timer);
        if (linux) void invoke('voice_stop', { cancel: true }).catch(() => {});
        else recognition?.abort();
      },
    };
    setStage('listen');
    change(true);
    if (linux) {
      void invoke<string>('voice_input').then(
        (text) => finish(text),
        (e) => finish('', String(e)),
      );
    } else if (Speech) {
      try {
        recognition = new Speech();
        recognition.lang = 'id-ID';
        recognition.onresult = (e) => finish(e.results[0]?.[0]?.transcript);
        recognition.onerror = () => finish('', 'Periksa izin mikrofon dan layanan suara browser.');
        recognition.onend = () => finish();
        recognition.start();
      } catch {
        finish('', 'Mikrofon tidak tersedia.');
      }
    }
  }
  const label =
    stage === 'listen'
      ? 'Selesai bicara'
      : stage === 'wait'
        ? 'Mengenali suara…'
        : 'Perintah suara';
  return (
    <>
      <button
        type="button"
        className="kila-voice"
        data-stage={stage}
        aria-label={label}
        aria-description={
          linux
            ? 'Rekam hingga 15 detik. Whisper di perangkat mengubah suara menjadi perintah.'
            : 'Gunakan layanan suara browser untuk mengirim perintah ke Kila.'
        }
        title={stage === 'idle' && !linux ? 'Perintah suara melalui layanan browser' : label}
        disabled={disabled || stage === 'wait'}
        onClick={toggle}
      >
        {stage === 'listen' ? (
          <Stop weight="fill" />
        ) : stage === 'wait' ? (
          <SpinnerGap className="animate-spin" />
        ) : (
          <Microphone />
        )}
      </button>
      {(stage !== 'idle' || warning) && (
        <span role="status" className="kila-listening">
          {stage === 'listen' ? 'Mendengarkan…' : stage === 'wait' ? label : warning}
        </span>
      )}
    </>
  );
}
