import {
  BookOpen,
  CalendarCheck,
  DownloadSimple,
  FilmSlate,
  FolderOpen,
  NotePencil,
} from '@phosphor-icons/react';
import type { ExampleShortcut } from '../../features/assistant/AgentViews';
import type { Think } from './agentPlan';
import { destinations } from './agentTools';
import type { Turn } from '../conversation';
import { sheet, type Doc } from '../model';

export function readLocalTurns(localKey: string): Turn[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(localKey) ?? '[]');
    return Array.isArray(saved)
      ? saved
          .filter(
            (t) =>
              typeof t?.question === 'string' &&
              typeof t.answer === 'string' &&
              (!t.destination ||
                (typeof t.destination === 'string' && destinations.includes(t.destination))) &&
              (!t.recall || typeof t.recall === 'string') &&
              (!t.trail ||
                (Array.isArray(t.trail) &&
                  t.trail.every((line: unknown) => typeof line === 'string'))),
          )
          .slice(-20)
      : [];
  } catch {
    return [];
  }
}

export function buildAgentExamples(p?: Doc, sid?: string): ExampleShortcut[] {
  const active = p && sid ? sheet(p, sid).scenes : '';
  return p
    ? [
        [BookOpen, 'Ringkas isi papan aktif', 'Di papan ada apa?'],
        ...(active
          ? [
              [
                NotePencil,
                'Ubah durasi adegan ' + active,
                'Ubah durasi adegan ' + active + ' jadi 45 menit',
              ] as const,
            ]
          : []),
        [CalendarCheck, 'Jadwal syuting', 'Buka kalender'],
        [DownloadSimple, 'Cek bentrok dan siapkan PDF', 'Cek bentrok dan siapkan PDF hari kerja'],
      ]
    : [
        [FilmSlate, 'Mulai produksi', 'Buat proyek baru'],
        [FolderOpen, 'Proyek saya', 'Buka proyek lokal'],
        [BookOpen, 'Panduan awal', 'Mulai dari mana?'],
      ];
}

export function createThinkClient(options: {
  request: (path: string, init: RequestInit) => Promise<Response>;
  project?:string;
  account: string;
  scope: string;
  signal: AbortSignal;
  retry: () => Promise<void>;
  onTrail: (step: string) => void;
  hasOnlyInitialTrail: () => boolean;
  onStatus: (value: string) => void;
  onResponse: (data: Awaited<ReturnType<Think>>) => void;
}): Think {
  return async (data) => {
    options.signal.throwIfAborted();
    if (data.mode === 'scenes') options.onTrail('Menyusun ' + data.count + ' adegan');
    else if (data.mode === 'explain')
      options.onTrail(
        data.topic === 'percakapan' ? 'Membaca konteks sesi' : 'Memeriksa konteks proyek',
      );
    else if (options.hasOnlyInitialTrail()) options.onTrail('Memproses perintah');
    options.onStatus(data.mode === 'scenes' ? 'writing' : 'thinking');
    const response = await options.request('hongfilms-ai', {
      method: 'POST',
      signal: AbortSignal.any([options.signal, AbortSignal.timeout(95000)]),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      redirect: 'error',
      body: JSON.stringify({ ...data, account: options.account, project:options.project, scope: options.scope, consent: true }),
    });
    if (response.status === 401 || response.status === 403) void options.retry();
    if (!response.ok)
      throw Error(
        response.status === 429
          ? 'Sedang sibuk. Coba lagi sebentar.'
          : response.status === 401
            ? 'Masuk ke akun HongScript lalu coba lagi.'
            : 'AI belum tersambung. Kirim ulang pesan ini untuk mencoba lagi.',
      );
    const parsed = (await response.json()) as Awaited<ReturnType<Think>>;
    options.onResponse(parsed);
    if (parsed?.answer && !parsed.command && !parsed.tool) options.onStatus('answer');
    options.signal.throwIfAborted();
    return parsed;
  };
}
