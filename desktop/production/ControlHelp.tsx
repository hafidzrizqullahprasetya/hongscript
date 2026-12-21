import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import {
  Rows,
  FilmSlate,
  CalendarBlank,
  UsersThree,
  Stack,
  Files,
  CrosshairSimple,
  MagnifyingGlass,
  Question,
  X,
} from '@phosphor-icons/react';
import type { Screen } from './workflow';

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

export const workspaceTabs = Object.keys(screens) as Screen[];
type Entry = { name: string; text: string; node: HTMLElement; disabled: boolean };
const selector = '[aria-description]';

function explanation(node: HTMLElement) {
  const help = node.getAttribute('aria-description')?.trim();
  if (!help || !node.dataset.example) return help;
  return fieldKind(node) + ' · ' + help + ' Contoh — ' + node.dataset.example;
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
    const name = caption(node),
      text = explanation(node);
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
        className="hc-help"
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
        <Question weight="bold" />
        {!compact && <span>Fungsi tombol</span>}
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
            <Dialog.Backdrop className="hc-shade" />
            <Dialog.Popup
              className="hc-sheet"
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
              <header>
                <div>
                  <small>{context}</small>
                  <Dialog.Title>Fungsi tombol</Dialog.Title>
                </div>
                <Dialog.Close
                  type="button"
                  aria-label="Tutup bantuan"
                  aria-description="Kembali ke pekerjaan tanpa mengubah data."
                >
                  <X />
                </Dialog.Close>
              </header>
              <Dialog.Description>
                {current && <>{current.purpose} </>}Pilih tombol atau kolom untuk melihat letaknya
                tanpa menjalankannya.
              </Dialog.Description>
              <label>
                <MagnifyingGlass />
                <input
                  data-example="Durasi atau cetak"
                  type="search"
                  aria-label="Cari fungsi"
                  aria-description="Cari nama tombol atau kata dalam penjelasannya."
                  value={term}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Cari tombol atau fungsi…"
                />
              </label>
              <div className="hc-results" key={term}>
                {!filtered?.length && (
                  <p role="status">
                    Belum ditemukan di layar ini. Coba kata lain atau buka Alur kerja lengkap.
                  </p>
                )}
                {filtered?.map(({ name, text, node, disabled }, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={'Tunjukkan ' + name}
                    aria-description={text}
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
                    <span>
                      <strong>{name}</strong>
                      {disabled && <em>Belum aktif</em>}
                      <span>{text}</span>
                    </span>
                    <CrosshairSimple />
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

// One listener for the workspace and portalled dialogs. A short delay keeps moving across the board quiet.
export function useControlTips() {
  useEffect(() => {
    const tip = document.createElement('div');
    tip.className = 'hc-tip';
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    document.body.append(tip);
    let pending = 0,
      owner: HTMLElement | null = null;
    function hide() {
      clearTimeout(pending);
      owner = null;
      tip.hidden = true;
    }
    function queue(e: Event) {
      const el =
        e.target instanceof Element
          ? (e.target.closest<HTMLElement>(selector) ??
            e.target
              .closest('label')
              ?.querySelector<HTMLElement>('input[type=file][aria-description]'))
          : null;
      if (el === owner) return;
      hide();
      if (
        !el ||
        el.closest('.hc-sheet,.hs-month-grid,.hc-guide') ||
        (e instanceof PointerEvent && (e.pointerType !== 'mouse' || e.buttons !== 0)) ||
        (e.type === 'focus' && !el.matches(':focus-visible,[data-example]')) ||
        (el.hasAttribute('data-example') &&
          el.closest('.popup')?.querySelector('.hc-guide:not([hidden])'))
      )
        return;
      owner = el;
      pending = window.setTimeout(
        () => {
          if (
            !el.isConnected ||
            (!el.getClientRects().length && !el.closest('label')) ||
            !el.getAttribute('aria-description')
          )
            return;
          const box = (
            el.getClientRects().length ? el : el.closest('label')!
          ).getBoundingClientRect();
          tip.textContent = explanation(el) || '';
          tip.hidden = false;
          const { offsetWidth: w, offsetHeight: h } = tip;
          tip.style.left =
            Math.max(8, Math.min(innerWidth - w - 8, box.left + (box.width - w) / 2)) + 'px';
          tip.style.top =
            (box.bottom + h + 10 < innerHeight ? box.bottom + 7 : Math.max(5, box.top - h - 7)) +
            'px';
        },
        e.type === 'focus' ? 350 : 600,
      );
    }
    function out(e: PointerEvent) {
      if (!(e.relatedTarget instanceof Node && owner?.contains(e.relatedTarget))) hide();
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' || owner?.hasAttribute('data-example')) hide();
    }
    document.addEventListener('pointerover', queue);
    document.addEventListener('pointerout', out);
    document.addEventListener('focus', queue, true);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', hide);
    return () => {
      hide();
      tip.remove();
      document.removeEventListener('pointerover', queue);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('focus', queue, true);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('scroll', hide, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', hide);
    };
  }, []);
}
