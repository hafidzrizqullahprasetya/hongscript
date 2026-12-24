import type { Call } from './agentActions.ts';
import type { Destination } from './agentDispatch.ts';
import type { Focus } from './agentExecute.ts';
import type { SessionMemory } from './agentMemory.ts';
import type { Question } from './agentClarify.ts';
import type { Memory } from '../conversation.ts';
import type { Reply } from './hongAgent.ts';
import type { Doc } from '../model.ts';
import type { Report } from '../outputs.ts';
import type { SceneSpec } from '../projects.ts';
import type { Screen } from '../workflow.ts';

export type Idea = Pick<SceneSpec, 'set' | 'intExt' | 'dayNight' | 'players' | 'synopsis'>;
export type FileKind = 'pdf' | 'excel' | 'csv';

export type Task = (
  | { mode: 'scenes'; text: string; count: number }
  | { mode: 'ask'; text: string }
  | {
      mode: 'explain';
      text: string;
      screen: Screen | 'Beranda';
      topic: 'proyek' | 'ringkasan' | 'percakapan';
    }
) & {
  history?: Memory;
};

export type Think = (request: Task) => Promise<{
  answer?: string;
  offTopic?: boolean;
  scenes?: Idea[];
  command?: string;
  tool?:
    | Call
    | { name: 'langkah_berikut'; perintah: string; lanjut: 'ya' | 'tidak' }
    | { name: 'contoh_adegan'; jumlah: string }
    | { name: 'baca_papan' }
    | { name: 'baca_kalender'; tanggal: string }
    | { name: 'breakdown_harian'; hari: string }
    | { name: 'buka_fitur'; tujuan: string }
    | { name: 'siapkan_laporan'; laporan: string; format: FileKind | '' }
    | { name: 'ringkas_proyek' | 'cek_bentrok' | 'tambah_adegan' };
}>;

export type NextStep = Extract<Awaited<ReturnType<Think>>['tool'], { name: 'langkah_berikut' }>;

export type AskOptions = {
  localOnly?: boolean;
  activeReport?: number;
  sessionMemory?: SessionMemory;
  signal?: AbortSignal;
};

export type Result = {
  original?: Doc;
  focus?: Focus;
  destination?: Screen;
  date?: string;
  defaultAgenda?: boolean;
  direct?: boolean;
  activities?: string[];
  next: Doc;
  steps: string[];
  scenes: string[];
  sceneIds: string[];
  calendar: string[];
  issues: string[];
  reports: { report: Report; format: FileKind }[];
  download: boolean;
  changed: boolean;
  generated: boolean;
  save: boolean;
};

export type Outcome = {
  route?: Destination[];
  destination?: string;
  reply: Reply;
  reveal?: Focus;
  approved?: boolean;
  question?: Question;
  result?: Result;
  newScene?: Partial<SceneSpec>;
};
