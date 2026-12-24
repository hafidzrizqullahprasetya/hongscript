import { prod } from '../model';
import { reportPdf } from '../reportPdf';
import { csv } from '../outputs';
import { workbook } from '../workbook';
import type { Intent } from './hongAgent';
import type { Outcome } from './agentPlan';
import type { Destination } from './agentDispatch';

export type Attachment = { blob: Blob; name: string };

export async function attachments(outcome: Outcome) {
  const list: Attachment[] = [];
  const result = outcome.result;
  if (!result) return list;
  for (const { report, format } of result.reports) {
    const blob =
      format === 'pdf'
        ? new Blob([new Uint8Array(await reportPdf(report, prod(result.next).template.paper))], {
            type: 'application/pdf',
          })
        : format === 'csv'
          ? new Blob([csv(report)], { type: 'text/csv;charset=utf-8' })
          : workbook([report]);
    const name =
      ('HongScript - ' + report.title).replace(/[\\/:*?"<>|]/g, '-') +
      '.' +
      (format === 'excel' ? 'xlsx' : format);
    list.push({ blob, name });
  }
  return list;
}

export function saveFile(file: Attachment) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file.blob);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export function progressMessage(state: string) {
  return state === 'writing'
    ? 'Menyusun draf adegan…'
    : state === 'thinking'
      ? 'Memproses permintaan…'
      : state === 'answer'
        ? 'Menyiapkan jawaban…'
        : state === 'reports'
          ? 'Membuat berkas laporan…'
          : 'Memeriksa permintaan…';
}

// Point to the actual destination after navigation without simulated external input.
export function highlightDestination(action: Intent) {
  if (action.kind !== 'tool' && action.kind !== 'page') return;
  const start = performance.now();
  function reveal() {
    const target =
      action.kind === 'page'
        ? document.querySelector<HTMLElement>('.hp-nav [data-tab][aria-current="page"]')
        : document.querySelector<HTMLElement>('.popup[data-tool] .hs-dialog-title');
    if (!target || (action.kind === 'page' && target.dataset.tab !== action.page)) {
      if (performance.now() - start < 1000) requestAnimationFrame(reveal);
      return;
    }
    target.classList.add('hai-destination');
    setTimeout(() => target.classList.remove('hai-destination'), 1850);
  }
  requestAnimationFrame(reveal);
}

// Exact modal names rendered in Modal.tsx / main.tsx / Planner.tsx / PlanViews.tsx.
// Some tools have valid alternate surfaces (e.g. Tutup hari opens Tinjau jadwal when prodStart is set).
const toolSurfaces: Record<string, string[]> = {
  'Tambah adegan': ['Tambah adegan', 'Tambah scene'],
  'Edit adegan': ['Edit adegan', 'Edit scene'],
  'Tambah elemen': ['Tambah elemen', 'Element Manager'],
  'Cari perintah atau scene': ['Cari perintah atau scene', 'Cari perintah atau adegan'],
  'Tutup hari': ['Tutup hari', 'Tinjau jadwal'],
};

function toolVisible(name: string) {
  if (name === 'Tutup proyek') return !!document.querySelector('.hs-home');
  const expected = toolSurfaces[name] ?? [name];
  const modals = document.querySelectorAll<HTMLElement>('.popup[data-tool]');
  for (const modal of modals) {
    const actual = modal.dataset.tool ?? '';
    if (expected.includes(actual)) return true;
  }
  return false;
}

// Wait for the exact committed destination in the DOM. Never report success when a
// navigation was blocked, a button was disabled, or an unrelated dialog was open.
export async function observed(action: Destination, signal: AbortSignal) {
  const start = performance.now();
  do {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    signal.throwIfAborted();
    if (action.kind === 'page') {
      const app = document.querySelector<HTMLElement>('.hp-app[data-screen]');
      const tab = document.querySelector<HTMLElement>('.hp-nav [data-tab][aria-current="page"]');
      if (app?.dataset.screen !== action.page && tab?.dataset.tab !== action.page) continue;
      if (tab && tab.dataset.tab !== action.page) continue;
      if (action.page === 'Call Sheet') {
        if (action.date && document.querySelector<HTMLElement>('.call-layout')?.dataset.date !== action.date) continue;
        if (action.viewer && !toolVisible('Simulasi penerima')) continue;
      }
      if (action.report !== undefined) {
        const list = document.querySelectorAll('.hs-reports .hs-list button');
        const picker = document.querySelector<HTMLElement>('.hs-reports .hs-report-picker');
        const listMatched = list[action.report]?.getAttribute('aria-pressed') === 'true';
        const pickerMatched = picker?.dataset.choice === String(action.report);
        if (!listMatched && !pickerMatched) continue;
      }
      return true;
    }
    if (toolVisible(action.name)) return true;
  } while (performance.now() - start < 1500);
  return false;
}
