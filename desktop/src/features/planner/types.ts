import type * as React from 'react';
import type { Scene, View } from '../../lib/data';
import type { Doc } from '../../domain/model';
import type { Operation } from '../../domain/revisions';
import type { Fill } from '../../domain/agent/hongAgent';
import type { board, days, planningIssues } from '../../domain/schedule';
import type { nextAction } from '../../domain/nextAction';
import type { Action } from '../workspace/Documents';
import type { screens } from '../workspace/ControlHelp';
import { timeName } from '../../domain/planReports';

export type BoardLane = ReturnType<typeof board>['main'];
export type CalendarData = ReturnType<typeof days>;
export type ShootDay = CalendarData['list'][number];
export type ScheduleIssue = ReturnType<typeof planningIssues>[number];
export type NextActionItem = ReturnType<typeof nextAction>;

export type Page = keyof typeof screens;

export type PlannerBaseProps = {
  accountName?: string;
  shared?: boolean;
  prepare: (seed: Fill) => void;
  v: View;
  s: Scene;
  pick: (id: string) => void;
  open: (key: string) => void;
  copyProject: (doc: Doc) => void;
  apply: (doc: Doc, note?: string) => void;
  dirty: boolean;
  busy: boolean;
  storageStatus: string;
  leave: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  firstScenes: boolean;
  reveal?: { scene: string; added?: boolean } | { chapter: number; step: number };
};

export type PlannerProps = PlannerBaseProps & {
  change: Action;
  show: (page: Page) => void;
  review: (op: Operation) => void;
  unit: string;
  unitChoice: React.ReactNode;
};

export const tone = (s: Scene) =>
  /dawn|sunrise|pagi|subuh/i.test(s.time)
    ? 'rose'
    : /dusk|evening|sore|senja/i.test(s.time)
      ? 'peach'
      : /night|malam/i.test(s.time)
        ? /ext|luar/i.test(s.ie)
          ? 'green'
          : 'blue'
        : /ext|luar/i.test(s.ie)
          ? 'yellow'
          : 'hp-day';

export const when = (s: Scene) => timeName(s.time);

export const fields = ['Ruang', 'Waktu', 'Pemain', 'Halaman', 'Durasi', 'Jam syuting', 'Lokasi'];

export const widths = [
  '54px',
  '72px',
  'minmax(100px,1fr)',
  '68px',
  '68px',
  '124px',
  'minmax(120px,1fr)',
];
