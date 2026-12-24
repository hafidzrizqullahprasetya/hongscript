import { useEffect, useRef, useState } from 'react';
import { Microphone, Stop, SpinnerGap } from '@phosphor-icons/react';
import { dictation, transcript } from './dictation';
import { Channel, invoke } from '@tauri-apps/api/core';
import { native } from '../../lib/data';

type Recognition = {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { results: Parameters<typeof transcript>[0] }) => void;
  onerror: () => void;
  onend: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const browser = window as SpeechWindow;
const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
const mac = native && /^Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
const linux = native && /linux/i.test(navigator.platform) && !/Android/i.test(navigator.userAgent);

export function VoiceInput({
  disabled,
  onVoice,
  change,
}: {
  disabled: boolean;
  onVoice: (text: string) => void;
  change: (busy: boolean, preview?: string) => void;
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
  if (!mac && !linux && !Speech) return null;
  function toggle() {
    if (recording.current) {
      recording.current.stop();
      return;
    }
    warn('');
    const id = crypto.getRandomValues(new Uint32Array(1))[0];
    let recognition: Recognition | undefined;
    let stopping = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    let timer = setTimeout(stop, 15000);
    const stream = dictation(
      (text) => {
        change(true, text);
        if (mac && !stopping && text.trim()) {
          clearTimeout(silence);
          silence = setTimeout(stop, 1600);
        }
      },
      (text, error) => {
        clearTimeout(timer);
        clearTimeout(silence);
        recording.current = null;
        setStage('idle');
        change(false);
        if (text) send.current(text);
        else warn(error || 'Suara belum terdengar. Coba lagi.');
      },
    );
    function fail(text: string) {
      stream.accept({ text, done: true, error: true });
    }
    function release() {
      if (mac) void invoke('mac_finish', { id, cancel: true }).catch(() => {});
      else if (linux) void invoke('voice_stop', { cancel: true }).catch(() => {});
      else recognition?.abort();
    }
    function stop() {
      if (stopping) return;
      stopping = true;
      clearTimeout(timer);
      clearTimeout(silence);
      setStage('wait');
      timer = setTimeout(() => {
        fail('Pengenalan suara terlalu lama. Coba lagi.');
        release();
      }, linux ? 48000 : 8000);
      if (mac || linux) {
        void invoke(mac ? 'mac_finish' : 'voice_stop', { id, cancel: false }).catch(() => {
          fail('Gagal menutup mikrofon.');
          release();
        });
      } else recognition?.stop();
    }
    recording.current = {
      stop,
      cancel: () => {
        stream.cancel();
        clearTimeout(timer);
        clearTimeout(silence);
        release();
      },
    };
    setStage('listen');
    change(true);
    if (mac) {
      const events = new Channel<{ text: string; done: boolean; error: boolean }>();
      events.onmessage = stream.accept;
      void invoke('mac_listen', { id, events }).catch((e) => fail(String(e)));
    } else if (linux) {
      void invoke<string>('voice_input').then(
        (text) => stream.accept({ text, done: true }),
        (e) => fail(String(e)),
      );
    } else if (Speech) {
      try {
        recognition = new Speech();
        recognition.lang = 'id-ID';
        recognition.interimResults = true;
        recognition.onresult = (event) => stream.accept(transcript(event.results));
        recognition.onerror = () => fail('Periksa izin mikrofon dan layanan suara browser.');
        recognition.onend = () => stream.accept({ text: '', done: true });
        recognition.start();
      } catch {
        fail('Mikrofon tidak tersedia.');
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
          mac
            ? 'Apple mengubah ucapan menjadi teks. Kila memproses perintah setelah Anda berhenti bicara.'
            : linux
            ? 'Rekam hingga 15 detik. Whisper di perangkat mengubah suara menjadi perintah.'
            : 'Gunakan layanan suara browser untuk mengirim perintah ke Kila.'
        }
        title={stage === 'idle' && !linux && !mac ? 'Perintah suara melalui layanan browser' : label}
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
