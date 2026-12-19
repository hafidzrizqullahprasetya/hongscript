import { useState } from 'react';
import { answer, suggestions } from './assistant';
import { prod, type Doc } from './model';
import { type Proposal } from './revisions';
import { type Action } from './Documents';
import { type PanelProps } from './Day';
import { native, read, remember } from '../data';
export const served =
  location.pathname === '/' && !native && ['http:', 'https:'].includes(location.protocol);
export type Account = { name: string | null; account: string | null; providers: string[] };
export async function post(path: string, body: unknown) {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error((await r.json()).error || 'Layanan sedang tidak tersedia.');
  return r.json();
}
export function AccountMenu({
  account,
  p,
  restore,
}: {
  account: Account;
  p: Doc;
  restore: (doc: Doc) => void;
}) {
  const [notice, say] = useState(''),
    [confirmed, consent] = useState(false);
  const key = 'cloud.' + account.account + '.' + p.id;
  async function sync(download: boolean) {
    try {
      const reply = await post('project', {
        key: p.id,
        read: download,
        revision: Number(read(key) || 0),
        payload: download ? undefined : p,
      });
      if (download && !reply.payload) {
        say('Belum ada salinan server.');
        return;
      }
      if (download) restore(reply.payload);
      remember(key, String(reply.revision));
      say('Versi server ' + reply.revision);
    } catch (e) {
      say(String(e));
    }
  }
  return account.account ? (
    <>
      <h3>{account.name}</h3>
      <label className="inline">
        <input type="checkbox" checked={confirmed} onChange={(e) => consent(e.target.checked)} />
        Sertakan seluruh proyek termasuk catatan pribadi dan foto di akun saya.
      </label>
      <div className="actions">
        <button disabled={!confirmed} className="solid" onClick={() => sync(false)}>
          Cadangkan
        </button>
        <button className="outline" onClick={() => sync(true)}>
          Buka salinan server
        </button>
        <button
          onClick={async () => {
            await post('auth/sign-out', {});
            location.reload();
          }}
        >
          Keluar
        </button>
      </div>
      <p>{notice}</p>
    </>
  ) : (
    <>
      {account.providers.map((provider) => (
        <button
          key={provider}
          onClick={async () => {
            const response = await post('auth/sign-in/social', {
              provider,
              callbackURL: location.origin + '/',
            });
            if (response.url) location.assign(response.url);
          }}
        >
          Masuk dengan {provider}
        </button>
      ))}
    </>
  );
}
import { useEffect, useRef, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowUp, ArrowUpRight, BookOpen, ClockCounterClockwise, X, Plus } from '@phosphor-icons/react';
import examples from './questions.json';
import icon from '../../assets/app-icon.png';
import { records, lexical, type Reference } from './evidence';
type Turn = {
  key: string;
  question: string;
  scope: string;
  scene: string;
  response: ReturnType<typeof answer>;
  remote?: string;
  sample?: boolean;
  loading?: boolean;
  sent?: Reference[];
};
export function Ask({
  v,
  s,
  open,
  go,
  review,
  change,
  account,
  mode,
  close,
}: PanelProps & {
  review: (r: Proposal) => void;
  change: Action;
  account?: Account;
  mode: string;
  close: () => void;
}) {
  const [scope, choose] = useState('scene'),
    [input, type] = useState(''),
    [turns, update] = useState<Turn[]>([]),
    [local, available] = useState(false);
  const [inspect, set] = useState(''),
    [showHistory, toggle] = useState(false);
  const feed = useRef<HTMLDivElement>(null),
    field = useRef<HTMLTextAreaElement>(null);
  const p = v.source,
    pr = prod(p);
  const indexed = useMemo(
    () =>
      records(
        p,
        v.scenes.map((x) => x.id),
      ),
    [p],
  );
  const selected = scope === 'day' && !s.slot ? 'scene' : scope;
  const scoped = (which: string) =>
    which === 'project'
      ? indexed
      : indexed.filter((r) =>
          which === 'scene'
            ? s.id === r.id
            : v.scenes.some((x) => x.id === r.id && x.slot?.day === s.slot?.day),
        );
  const options = scoped(selected);
  const canSend = local || !!account?.account;
  const active = turns.at(-1);
  const ideas = suggestions(p, s.id);
  const busy = turns.some((t) => t.loading);
  useEffect(() => {
    set('');
  }, [s.id, selected]);
  const starter = [
    s.slot ? 'Kenapa jam rias bentrok?' : 'Apa catatan continuity?',
    'Siapa pemainnya?',
    ...(s.slot ? ['Apa catatan continuity?'] : []),
    ...(s.slot ? ['Siapa yang masih harus datang kalau ' + s.no + ' dipindah?'] : []),
    'DOOD di mana?',
    'Cara sisip 3A?',
  ];
  const reset = () => {
    update([]);
    set('');
    toggle(false);
    type('');
    field.current?.focus();
  };
  useEffect(() => {
    if (native)
      void invoke<boolean>('local_assistant')
        .then(available)
        .catch(() => {});
    field.current?.focus();
  }, []);
  useEffect(() => {
    if (inspect) {
      feed.current?.querySelector('.consent')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (feed.current) feed.current.scrollTop = showHistory ? 0 : feed.current.scrollHeight;
  }, [turns, inspect, showHistory]);
  const edit = (key: string, patch: Partial<Turn>) =>
    update((all) => all.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  async function model(t: Turn, index?: number) {
    if (busy) return;
    set('');
    const payload = { consent: true, question: t.question, sources: t.sent };
    edit(t.key, { loading: true });
    try {
      const response =
        index !== undefined
          ? await post('example', { index })
          : local
            ? await invoke<any>('ask_local', { payload })
            : await post('ask', payload);
      if (!response.method) throw Error();
      const source = t.sent?.find(
        (r) => r.id === response.id && r.source === response.source && r.text.includes(response.quote),
      );
      const verified = response.quote && (index !== undefined || source);
      const result = verified ? '“' + response.quote + '”' : 'Tidak ada kutipan yang bisa diverifikasi.';
      edit(t.key, {
        loading: false,
        remote: 'Qwen4 · ' + response.method,
        response: {
          text: result,
          refs: verified
            ? [
                source ?? {
                  id: response.id,
                  no: response.scene,
                  source: response.source,
                  text: response.quote,
                },
              ]
            : [],
        },
      });
    } catch {
      edit(t.key, { loading: false, remote: 'Praktikan belum tersedia. Gunakan pencarian lokal.' });
    }
  }
  function submit(q: string, which = selected, index?: number) {
    const question = q.trim();
    if (!question || busy) return;
    choose(which);
    type('');
    set('');
    toggle(false);
    const sample = index !== undefined;
    const response = sample
      ? { text: 'Contoh dari data demo Zona Merah.', refs: [] }
      : answer(p, s.id, which, question);
    const pool = scoped(which),
      hits = lexical(pool, question);
    const ranked = hits.length ? hits : pool;
    const sent = ranked
      .slice(0, 12)
      .map(({ id, no, source, text }) => ({ id, no, source, text: text.slice(0, 1400) }));
    const t: Turn = {
      key: crypto.randomUUID(),
      question,
      scope: sample
        ? 'Demo'
        : which === 'scene'
          ? 'Sc. ' + s.no
          : which === 'day'
            ? 'Hari ' + s.slot?.day
            : 'Proyek',
      scene: s.id,
      response,
      sample,
      sent: 'retrieval' in response && response.retrieval ? sent : [],
    };
    update((all) => [...all.slice(-19), t]);
    if (sample) void model(t, index);
  }
  function jump(ref: Reference) {
    const match = v.scenes.find((sh) => sh.id === ref.id);
    if (match) go(match);
  }
  return (
    <section className="assistant" aria-label="Tanya HongScript">
      <div className="assistant-heading">
        <img width="26" height="26" src={icon} alt="" />
        <h2>Tanya HongScript</h2>
        <button aria-label="Percakapan baru" title="Percakapan baru" onClick={reset}>
          <Plus />
        </button>
        <button aria-label="Tutup Tanya" onClick={close}>
          <X />
        </button>
      </div>
      <div className="context-line">
        <select aria-label="Cakupan" value={selected} onChange={(e) => choose(e.target.value)}>
          <option value="scene">Scene {s.no}</option>
          {s.slot && <option value="day">Hari {s.slot.day}</option>}
          <option value="project">Seluruh proyek</option>
        </select>
        <button className="source-link" onClick={() => open('Sumber Tanya')} title="Kelola sumber Tanya">
          <BookOpen />
          {options.length} sumber
        </button>
      </div>
      <div className="thread" ref={feed}>
        {!active && (
          <>
            <div className="intro">
              <small>
                {s.ep} / {s.no} · Draf {pr.revision}
              </small>
              <h3>Apa yang perlu dicek?</h3>
              <p>Tanya soal panggilan, acuan atau jadwal. Periksa usulan sebelum diterapkan.</p>
            </div>
            {starter.map((q, i) => (
              <button
                className="prompt"
                key={q}
                onClick={() => submit(q, i === 3 && s.slot ? 'day' : selected)}
              >
                {q}
                <ArrowUpRight />
              </button>
            ))}
            {s.slot && (
              <button
                className="prompt"
                onClick={() => {
                  type('Pindahkan hari ' + s.slot?.day + ' ke ');
                  field.current?.focus();
                }}
              >
                Usulkan tanggal baru <ArrowUpRight />
              </button>
            )}
            {account && !account.account && (
              <details className="model-examples">
                <summary>Contoh Qwen4 · Zona Merah</summary>
                <p>Hanya nomor contoh dikirim. Jawaban merujuk data demo di server.</p>
                {examples.map(({ q }, i) => (
                  <button className="prompt" key={i} onClick={() => submit(q, 'project', i)}>
                    {q}
                    <ArrowUpRight />
                  </button>
                ))}
              </details>
            )}
            {ideas.map((item) => (
              <section key={item.key} className="idea">
                <b>{item.reason}</b>
                <p>{item.a}</p>
                <p>{item.b}</p>
                <small>{pr.decisions?.[s.id + item.key] || 'Belum ditinjau'} · Panggilan tetap</small>
                <div className="actions">
                  {['Terima', 'Tolak', 'Tunda'].map((x) => (
                    <button
                      key={x}
                      className="outline"
                      onClick={() =>
                        change((q) => {
                          (prod(q).decisions ??= {})[s.id + item.key] = x;
                        }, 'Keputusan dicatat tanpa mengubah pemain.')
                      }
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
        {turns.length > 1 && (
          <button className="prior" onClick={() => toggle(!showHistory)}>
            <ClockCounterClockwise />
            {showHistory ? 'Ringkas' : 'Tampilkan'} {turns.length - 1} pertanyaan sebelumnya
          </button>
        )}
        {(showHistory ? turns : turns.slice(-1)).map((t) => {
          const a = t.response;
          return (
            <article key={t.key} className="turn">
              <div className="question">{t.question}</div>
              <small>
                {t.scope} · {t.sample ? 'Zona Merah' : 'Draf ' + pr.revision} · {t.remote || 'Lokal'}
              </small>
              <p role="status">{t.loading ? 'Mencari kutipan di Praktikan…' : a.text}</p>
              {a.refs.map((ref, i) => (
                <div className="citation" key={i}>
                  <details>
                    <summary>{ref.source}</summary>
                    <p>{ref.text}</p>
                  </details>
                  {!t.sample && (
                    <button aria-label={'Buka scene ' + ref.no} onClick={() => jump(ref)}>
                      <ArrowUpRight />
                    </button>
                  )}
                </div>
              ))}
              {a.proposal && (
                <button className="solid next" onClick={() => review(a.proposal!)}>
                  Tinjau perubahan
                </button>
              )}
              {a.guide && (
                <button
                  className="outline next"
                  onClick={() => {
                    const match = v.scenes.find((sh) => sh.id === t.scene);
                    if (match) go(match);
                    open(a.guide!);
                  }}
                >
                  {mode} · Buka {a.guide}
                </button>
              )}
              {canSend &&
                t === active &&
                !t.sample &&
                !t.remote?.startsWith('Qwen4') &&
                !a.proposal &&
                !a.guide &&
                !t.loading &&
                !!t.sent?.length && (
                  <>
                    <button className="text next" onClick={() => set(inspect ? '' : t.key)}>
                      {inspect ? 'Batal' : 'Periksa dengan Qwen4'}
                    </button>
                    {inspect === t.key && (
                      <div className="consent" key={t.key}>
                        <b>Izinkan untuk pertanyaan ini?</b>
                        <p>
                          Pertanyaan dan {t.sent.length} kutipan di bawah akan dikirim ke Praktikan.
                          Model hanya mencari bukti.
                        </p>
                        <div className="proof-list">
                          {t.sent.map((r, i) => (
                            <details key={i}>
                              <summary>{r.source}</summary>
                              <p>{r.text}</p>
                            </details>
                          ))}
                        </div>
                        <button className="solid next" onClick={() => model(t)}>
                          Izinkan dan periksa
                        </button>
                      </div>
                    )}
                  </>
                )}
            </article>
          );
        })}
        {active && (
          <button className="text next" onClick={reset}>
            Lihat saran lagi
          </button>
        )}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <div>
          <textarea
            rows={2}
            ref={field}
            aria-label="Pertanyaan"
            placeholder="Tanya atau usulkan perubahan…"
            maxLength={300}
            value={input}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(input);
              }
            }}
          />
          <button className="solid" disabled={busy || !input.trim()} aria-label="Tanyakan">
            <ArrowUp weight="bold" />
          </button>
        </div>
        <small>
          {canSend ? 'Lokal · Qwen4 hanya dengan izin' : 'Pencarian lokal'} · Draf {pr.revision}
        </small>
      </form>
    </section>
  );
}
