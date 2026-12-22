import { useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import {
  CalendarBlank,
  CrosshairSimple,
  Files,
  FilmSlate,
  MagnifyingGlass,
  Question,
  Rows,
  Stack,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import type { Screen } from '../../domain/workflow';

export const screens = {
  Breakdown: {
    Icon: FilmSlate,
    title: 'Rincian adegan',
    purpose: 'Periksa lokasi, durasi, pemain dan barang yang dibutuhkan setiap adegan.',
    chapter: 3,
  },
  Elemen: {
    Icon: Stack,
    title: 'Pemain & barang',
    purpose: 'Satukan nama yang sama dan tandai tanggal saat pemain atau barang tidak tersedia.',
    chapter: 5,
  },
  Papan: {
    Icon: Rows,
    title: 'Urutan syuting',
    purpose: 'Susun baris adegan, pindahkan ke hari yang sesuai dan periksa bentrok.',
    chapter: 6,
  },
  Kalender: {
    Icon: CalendarBlank,
    title: 'Hari kerja',
    purpose: 'Atur tanggal mulai, hari libur dan agenda. Kembali ke Papan untuk membagi hari.',
    chapter: 9,
  },
  DOOD: {
    Icon: UsersThree,
    title: 'Rekap per nama',
    purpose: 'Baca hari kerja, tunggu dan libur setiap pemain atau kebutuhan di tabel harian.',
    chapter: 13,
  },
  Laporan: {
    Icon: Files,
    title: 'Ekspor untuk kru',
    purpose: 'Pilih laporan sesuai penerima, cek tanggal lalu unduh PDF, Excel atau CSV.',
    chapter: 14,
  },
} satisfies Record<Screen, { Icon: typeof Rows; title: string; purpose: string; chapter: number }>;

export const workspaceTabs: Screen[] = [
  'Breakdown',
  'Elemen',
  'Papan',
  'Kalender',
  'DOOD',
  'Laporan',
];

type Entry = { name: string; text: string; node: HTMLElement; disabled: boolean };
const selector = '[aria-description]';

function explanation(node: HTMLElement) {
  const help = node.getAttribute('aria-description')?.trim();
  if (!help || !node.dataset.example) return help;
  return fieldKind(node) + ' · ' + help + ' Contoh: ' + node.dataset.example;
}

const textOf = (s?: string | null) => s?.replace(/\s+/g, ' ').trim();

export function fieldKind(el: HTMLElement) {
  if (el.matches(':disabled')) return 'Belum aktif';
  if (el.hasAttribute('readonly')) return 'Terkunci';
  if (el.matches(':required')) return 'Wajib';
  if (el.dataset.fieldKind) return el.dataset.fieldKind;
  if (el.matches('input[type=search]')) return 'Pencarian';
  if (el.matches('select,input[type=checkbox],input[type=color],input[type=range]'))
    return 'Pilihan';
  if (el.matches('input[type=file]')) return 'Berkas';
  return 'Opsional';
}

export function caption(el: HTMLElement) {
  const label = el.closest('label');
  const input = el.matches('input,textarea,select');
  if (el.closest('.hs-reports .hs-list'))
    return textOf(el.querySelector('span')?.innerText.split('\n')[0]) || 'Laporan';
  if (el.matches('.hp-project')) return 'Buka proyek';
  if (el.matches('.hp-board-name')) return 'Papan utama · Kelola papan';
  if (el.matches('[aria-label="Aksi strip"]') && textOf(el.innerText))
    return 'Lainnya · Aksi strip';
  if (el.matches('input[type="file"]'))
    return el.getAttribute('aria-label') || textOf(label?.innerText) || 'Pilih berkas';
  return (
    el.dataset.helpGroup ||
    el.getAttribute('aria-label') ||
    (input
      ? textOf(label?.innerText.split('\n')[0]) || el.getAttribute('placeholder')
      : textOf(el.innerText.split('\n')[0])) ||
    el.title ||
    label?.title ||
    'Isian'
  );
}

// Read only the current screen. Never copy input values, file contents or hidden screens.
function entries(root: HTMLElement) {
  const rows = new Map<string, Entry>();
  for (const node of root.querySelectorAll<HTMLElement>(selector)) {
    if (
      node.hasAttribute('data-help-launch') ||
      node.closest('[hidden],details:not([open]) > :not(summary)')
    )
      continue;
    const target = node.matches('input[type=file],input[type=color]')
      ? (node.closest('label') ?? node)
      : node;
    if (!target.getClientRects().length || getComputedStyle(target).visibility === 'hidden')
      continue;
    const name = caption(node);
    const text = explanation(node);
    if (!text) continue;
    const key = name + '\n' + text;
    if (!rows.has(key))
      rows.set(key, { name, text, node: target, disabled: node.matches(':disabled') });
  }
  // Put actions for this screen before global project controls and navigation.
  const rank = ({ node }: Entry) =>
    node.matches('[aria-label="Tutup"]')
      ? 4
      : node.closest('.hp-nav,.hp-top,.hp-status,.hs-home-bar')
        ? 3
        : node.closest('.hs-reports .hs-list,.hf-index')
          ? 2
          : node.dataset.helpGroup
            ? 1
            : 0;
  return [...rows.values()].sort((a, b) => rank(a) - rank(b));
}

export function ControlHelp({ context, compact = false }: { context: string; compact?: boolean }) {
  const current = Object.hasOwn(screens, context) ? screens[context as Screen] : null;
  const [rows, list] = useState<Entry[] | null>(null);
  const [term, search] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLElement | null>(null);
  const filtered = rows?.filter(({ name, text }) =>
    (name + ' ' + text).toLocaleLowerCase('id').includes(term.trim().toLocaleLowerCase('id')),
  );

  return (
    <>
      <button
        type="button"
        ref={opener}
        data-help-launch=""
        className={
          'hc-help inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[9px] text-xs font-semibold ' +
          (compact ? 'size-10 sm:size-9' : 'min-h-10 px-3 sm:min-h-9')
        }
        aria-label="Fungsi tombol"
        aria-haspopup="dialog"
        aria-expanded={!!rows}
        aria-description="Cari arti tombol dan kolom di layar ini. Pilih salah satu untuk melihat letaknya tanpa menjalankannya."
        onKeyDown={(e) => {
          if (e.key === 'Escape' && rows) {
            e.preventDefault();
            e.stopPropagation();
            list(null);
          }
        }}
        onClick={(e) => {
          const root = e.currentTarget.closest<HTMLElement>('.popup,.hp-app,.hs-home,.hai-panel');
          if (!root) return;
          target.current = null;
          search('');
          list(entries(root));
        }}
      >
        <Question size={16} weight="bold" aria-hidden="true" />
        {!compact && <span className="hidden sm:inline">Fungsi tombol</span>}
      </button>
      {rows && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) list(null);
          }}
        >
          <Dialog.Portal
            container={opener.current?.closest<HTMLElement>('.hai-panel') ?? undefined}
          >
            <Dialog.Backdrop className="hc-shade fixed inset-0 z-50 bg-[#14151b]/40 backdrop-blur-[2px]" />
            <Dialog.Popup
              className="hc-sheet tactile-floating safe-bottom fixed inset-x-0 bottom-0 z-[60] mx-auto flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-2xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[80dvh] sm:w-[min(480px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
              initialFocus={() =>
                window.matchMedia('(pointer:fine)').matches
                  ? document.querySelector<HTMLInputElement>('.hc-sheet input')
                  : false
              }
              finalFocus={() => target.current || opener.current}
              onInput={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  e.preventDefault();
                  list(null);
                }
              }}
            >
              <header className="flex items-center justify-between gap-3 border-b border-[var(--sk-divider)] bg-[linear-gradient(180deg,#ffffff_0%,#f5f6fa_100%)] px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <small className="block truncate text-[11px] font-bold tracking-[0.06em] text-[var(--sk-accent-bot)] uppercase">
                    {context}
                  </small>
                  <Dialog.Title className="text-base font-bold tracking-[-0.02em] text-[var(--sk-ink)]">
                    Fungsi tombol
                  </Dialog.Title>
                </div>
                <Dialog.Close
                  type="button"
                  aria-label="Tutup bantuan"
                  aria-description="Kembali ke pekerjaan tanpa mengubah data."
                  className="tactile-control inline-grid size-10 shrink-0 place-items-center rounded-lg text-[var(--sk-muted)] hover:text-[var(--sk-ink)] sm:size-9"
                >
                  <X size={17} />
                </Dialog.Close>
              </header>
              <Dialog.Description className="px-4 pt-3 pb-2 text-xs leading-relaxed text-[var(--sk-muted)] sm:px-5 sm:text-[13px]">
                {current && <>{current.purpose} </>}Pilih tombol atau kolom untuk melihat letaknya
                tanpa menjalankannya.
              </Dialog.Description>
              <label className="relative mx-4 mb-3 flex items-center sm:mx-5">
                <MagnifyingGlass
                  size={16}
                  className="pointer-events-none absolute left-3 text-[var(--sk-muted)]"
                  aria-hidden="true"
                />
                <input
                  data-example="Durasi atau cetak"
                  type="search"
                  aria-label="Cari fungsi"
                  aria-description="Cari nama tombol atau kata dalam penjelasannya."
                  value={term}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Cari tombol atau fungsi…"
                  className="tactile-field min-h-11 w-full rounded-lg py-2 pr-3 pl-9 text-sm sm:min-h-10"
                />
              </label>
              <div className="hc-results flex-1 divide-y divide-[var(--sk-divider)]/70 overflow-y-auto px-2 pb-3 sm:px-3" key={term}>
                {!filtered?.length && (
                  <p role="status" className="px-3 py-6 text-center text-sm text-[var(--sk-muted)]">
                    Belum ditemukan di layar ini. Coba kata lain atau buka Alur kerja lengkap.
                  </p>
                )}
                {filtered?.map(({ name, text, node, disabled }, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={'Tunjukkan ' + name}
                    aria-description={text}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--sk-accent-tint)] focus-visible:bg-[var(--sk-accent-tint)]"
                    onClick={() => {
                      target.current = node.matches(':disabled') ? null : node;
                      list(null);
                      requestAnimationFrame(() => {
                        if (!node.isConnected) return;
                        document
                          .querySelectorAll('[data-help-target]')
                          .forEach((t) => t.removeAttribute('data-help-target'));
                        node.scrollIntoView({
                          behavior: 'instant',
                          block: 'center',
                          inline: 'nearest',
                        });
                        node.setAttribute('data-help-target', '');
                        window.setTimeout(() => node.removeAttribute('data-help-target'), 3500);
                      });
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-[13.5px] font-semibold text-[var(--sk-ink)]">
                          {name}
                        </strong>
                        {disabled && (
                          <em className="rounded bg-[var(--sk-well)] px-1.5 py-0.5 text-[11px] font-medium not-italic text-[var(--sk-muted)]">
                            Belum aktif
                          </em>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-[var(--sk-muted)]">
                        {text}
                      </span>
                    </span>
                    <CrosshairSimple
                      size={18}
                      className="shrink-0 text-[var(--sk-accent-bot)]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </>
  );
}
