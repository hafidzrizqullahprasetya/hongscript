import { ChatAnswer } from '../assistant/ChatAnswer';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Sparkle,
  UsersThree,
  ChatCircleDots,
  MagnifyingGlass,
  SidebarSimple,
} from '@phosphor-icons/react';
import { AccountError, post } from '../account/Account';
import { Button } from '../../components/ui/button';
import { LoadingRows } from '../../components/layout/Loading';

type Thread = { workspace: string; label: string; room: string };
type Line = {
  id: string;
  body: string;
  name: string;
  created: string;
  mine: boolean;
  assistant: boolean;
};
const key = (t: Thread) => t.workspace + '/' + t.room;

function Avatar({ title }: { title: string }) {
  return (
    <span aria-hidden="true" className="room-icon">
      {title ? title.slice(0, 2).toUpperCase() : <UsersThree weight="fill" />}
    </span>
  );
}

export function Messages({ open, close }: { open: boolean; close: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);
  const grab = useRef<number | null>(null);
  function release(event: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    if (grab.current === null) return;
    const distance = event.clientX - grab.current;
    grab.current = null;
    if (panel.current) {
      panel.current.style.removeProperty('transition');
      panel.current.style.removeProperty('transform');
    }
    if (!cancelled && distance >= 80) close();
  }
  const drafts = useRef(new Map<string, string>());
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('[role="dialog"]')) return;
      if (
        panel.current?.contains(document.activeElement) ||
        document.activeElement === document.body
      ) {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('keydown', escape, true);
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [open]);
  const [threads, list] = useState<Thread[]>();
  const [selected, select] = useState<Thread>();
  const [filter, search] = useState('');
  const [error, warn] = useState('');
  useEffect(() => {
    if (open && document.activeElement === document.body) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [open, selected]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    warn('');
    void post('messages', { action: 'list' })
      .then(({ threads }) => {
        if (!live) return;
        list(threads);
        select((current) =>
          current
            ? threads.find((t: Thread) => key(t) === key(current))
            : threads.length === 1
              ? threads[0]
              : undefined,
        );
      })
      .catch(() => {
        if (live) warn('Grup belum dapat dimuat.');
      });
    return () => {
      live = false;
    };
  }, [open]);
  const matches = threads?.filter((t) =>
    (t.label + ' ' + (t.room || 'Semua kru')).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <aside
      id="team-sidebar"
      tabIndex={-1}
      ref={panel}
      aria-label="Messages"
      inert={!open}
      data-open={open}
      onKeyDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => {
        const point = event.touches[0];
        if (event.touches.length === 1 && !(event.target as Element).closest('input,.kila-table'))
          drag.current = { x: point.clientX, y: point.clientY };
      }}
      onTouchEnd={(event) => {
        const point = event.changedTouches[0];
        const start = drag.current;
        drag.current = undefined;
        if (start && point.clientX - start.x > 75 && Math.abs(point.clientY - start.y) < 45)
          close();
      }}
      onTouchCancel={() => {
        drag.current = undefined;
      }}
    >
      <div
        className="team-heading"
        onPointerDown={(e) => {
          if (
            e.pointerType !== 'mouse' ||
            e.button !== 0 ||
            (e.target as Element).closest('button')
          )
            return;
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (grab.current === null || !panel.current) return;
          panel.current.style.transition = 'none';
          panel.current.style.transform =
            'translateX(' + Math.max(0, e.clientX - grab.current) + 'px)';
        }}
        onPointerUp={(e) => release(e)}
        onLostPointerCapture={(e) => release(e, true)}
      >
        <h2>Messages</h2>
        <Button
          variant="ghost"
          aria-label="Tutup Messages"
          aria-description="Sembunyikan panel tanpa membuang draf pesan."
          onClick={close}
        >
          <SidebarSimple className="rotate-180" />
        </Button>
      </div>
      <div className="team-messages" data-selected={!!selected}>
        {!selected && (
          <aside>
            <label className="kila-search">
              <MagnifyingGlass />
              <input
                aria-label="Cari grup"
                aria-description="Cari nama proyek atau divisi."
                data-example="Kostum"
                type="search"
                value={filter}
                onChange={(e) => search(e.target.value)}
                placeholder="Cari grup"
              />
            </label>
            {error ? (
              <p role="alert">{error}</p>
            ) : !threads ? (
              <LoadingRows label="Memuat grup…" />
            ) : !matches?.length ? (
              <p>
                {filter
                  ? 'Grup tidak ditemukan.'
                  : 'Buka proyek akun atau terima undangan tim untuk mulai mengobrol.'}
              </p>
            ) : null}
            {matches?.map((t) => (
              <button
                key={key(t)}
                type="button"
                aria-description="Buka percakapan grup ini."
                aria-current={selected && key(selected) === key(t) ? 'true' : undefined}
                onClick={() => select(t)}
              >
                <Avatar title={t.room} />
                <div className="min-w-0">
                  <b>{t.room || 'Semua kru'}</b>
                  <p className="truncate">{t.label}</p>
                </div>
              </button>
            ))}
          </aside>
        )}
        {open && selected && (
          <Room
            drafts={drafts.current}
            key={key(selected)}
            thread={selected}
            back={() => select(undefined)}
          />
        )}
      </div>
    </aside>
  );
}

function Room({
  thread,
  back,
  drafts,
}: {
  thread: Thread;
  back: () => void;
  drafts: Map<string, string>;
}) {
  const [typing, animate] = useState<string>();
  const [rows, show] = useState<Line[]>();
  const [body, setBody] = useState(() => drafts.get(key(thread)) ?? '');
  function write(text: string) {
    drafts.set(key(thread), text);
    setBody(text);
  }
  const lastRead = useRef<string | undefined>(undefined);
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [revoked, deny] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const sending = useRef(false);
  const reading = useRef(false);
  const follow = useRef(true);
  const latest = rows?.at(-1)?.id;
  const mentionsKila = /@kila\b/i.test(body);
  useEffect(() => {
    const el = list.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [latest]);
  useEffect(() => {
    const el = list.current;
    if (!el || !el.lastElementChild) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el.lastElementChild);
    return () => observer.disconnect();
  }, [latest]);
  async function update(send = false) {
    // A read slower than the polling interval must not be invalidated by another read.
    if (sending.current || revoked || (!send && reading.current)) return;
    if (!send) reading.current = true;
    const id = ++seq.current;
    if (send) {
      sending.current = true;
      wait(true);
      follow.current = true;
    }
    try {
      const result = await post('messages', {
        action: send ? 'send' : 'read',
        workspace: thread.workspace,
        room: thread.room,
        ...(send ? { body: body.trim() } : {}),
      });
      if (send && drafts.get(key(thread)) === body) drafts.delete(key(thread));
      if (id !== seq.current) return;
      if (send) write('');
      const last = result.messages.at(-1);
      if (
        (send || lastRead.current !== undefined) &&
        last?.assistant &&
        last.id !== lastRead.current
      )
        animate(last.id);
      lastRead.current = last?.id ?? '';
      show(result.messages);
      warn(result.warning ?? '');
    } catch (e) {
      if (id !== seq.current) return;
      if (e instanceof AccountError && [401, 403].includes(e.status)) {
        deny(true);
        show([]);
        warn('Akses grup telah berakhir.');
      } else
        warn(
          send
            ? 'Periksa percakapan sebelum mencoba mengirim lagi.'
            : 'Koneksi terputus. Mencoba lagi…',
        );
    } finally {
      if (!send) reading.current = false;
      if (send) {
        sending.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    if (revoked) return;
    void update();

    const refresh = () => {
      if (!document.hidden) void update();
    };
    const timer = setInterval(refresh, 5000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      seq.current++;
      clearInterval(timer);
      reading.current = false;
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [revoked]);
  return (
    <section>
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          disabled={busy}
          aria-label="Daftar grup"
          aria-description="Kembali ke grup lain."
          onClick={back}
        >
          <ArrowLeft />
        </Button>
        <Avatar title={thread.room} />
        <div className="min-w-0">
          <b>{thread.room || 'Semua kru'}</b>
          <p className="truncate">{thread.label}</p>
        </div>
      </header>
      <div
        ref={list}
        className="team-log"
        role="log"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {!rows && !error ? (
          <LoadingRows label="Memuat pesan…" />
        ) : !rows?.length && !error ? (
          <div className="team-welcome">
            <ChatCircleDots size={34} weight="duotone" />
            <b>Mulai obrolan</b>
            <p>Bagikan kabar produksi atau tanya @Kila.</p>
          </div>
        ) : null}
        {rows?.map((line) => (
          <article key={line.id} data-mine={line.mine} data-kila={line.assistant}>
            <small>
              {line.assistant && <Sparkle weight="fill" />}
              {line.mine ? 'Kamu' : line.name} ·{' '}
              {new Date(line.created).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </small>
            {line.assistant ? (
              <ChatAnswer text={line.body} animate={line.id === typing} />
            ) : (
              <p>{line.body}</p>
            )}
          </article>
        ))}
      </div>
      {busy && mentionsKila && (
        <div className="hai-wait" role="status">
          <Sparkle weight="fill" />
          Kila sedang menulis{' '}
          <span className="hai-dots">
            <i />
            <i />
            <i />
          </span>
        </div>
      )}
      {error && <small role="alert">{error}</small>}
      {!revoked && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) void update(true);
          }}
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={
              mentionsKila
                ? 'team-kila-chip is-active rounded-full border-0 bg-[#fce7ea] text-[#a71232] hover:bg-[#f9d7dd] h-9 min-h-9 px-3 gap-1.5 text-[13px] font-medium shadow-none'
                : 'team-kila-chip rounded-full border-0 bg-[#f3f3f6] text-[#22232a] hover:bg-[#e8e8ee] h-9 min-h-9 px-3 gap-1.5 text-[13px] font-medium shadow-none'
            }
            disabled={busy}
            aria-pressed={mentionsKila}
            aria-label="Panggil @Kila"
            aria-description="Sisipkan panggilan ke Kila. Jawabannya terlihat di grup."
            onClick={() => {
              write(
                mentionsKila
                  ? body.replace(/^@kila\s*/i, '')
                  : '@Kila ' + body.replace(/^@kila\s*/i, ''),
              );
              field.current?.focus();
            }}
          >
            <Sparkle weight="fill" size={14} />
            Kila
          </Button>
          <input
            className="min-w-0 flex-1"
            ref={field}
            value={body}
            disabled={busy}
            onChange={(e) => write(e.target.value)}
            maxLength={2000}
            aria-label="Pesan grup"
            placeholder="Tulis pesan…"
            aria-description="Kirim pesan ke semua anggota grup ini."
            data-example="@Kila ringkas chat"
          />
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            className="team-send-btn rounded-full border-0 bg-[#17171c] text-white hover:bg-[#2a2b34] disabled:opacity-35 h-9 w-9 min-h-9 min-w-9 p-0 shadow-none"
            disabled={busy || !body.trim()}
            aria-label="Kirim pesan"
            aria-description="Kirim ke grup yang dipilih."
          >
            {busy ? '…' : <ArrowUp weight="bold" size={16} />}
          </Button>
        </form>
      )}
      {mentionsKila && (
        <small>
          Grup melihat jawaban Kila. Pertanyaan setelah @Kila dapat diproses oleh model.
        </small>
      )}
    </section>
  );
}
