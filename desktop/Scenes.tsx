import { Continuity, Department, CallSheet } from './production/Day';
import { prod, sheet, checklist } from './production/model';
import {
  type Scene,
  type View,
  type Call,
  clock,
  duration,
  label,
  title,
  date,
  dayKey,
} from './data';
import {
  UsersThree,
  MusicNotes,
  MagicWand,
  PersonSimpleRun,
  PaintBrush,
  Cube,
  CalendarBlank,
  BookOpen,
  Timer,
  Clock,
  NotePencil,
  WarningCircle,
  ArrowUpRight,
} from '@phosphor-icons/react';

type Props = {
  modern?: boolean;
  v: View;
  s: Scene;
  tab: string;
  publishDay: (day: number) => void;
  go: (s: Scene) => void;
  edit: () => void;
  open: (key: string) => void;
  show: (tab: string) => void;
};

export function conflict(s: Scene, c?: Call) {
  const person = c?.cast.find((x) => x.scenes[0] === s.id && x.late > 0);
  if (person) return { person, end: person.end, block: person.block, late: person.late };
}

function Times({
  s,
  call,
  show,
  open,
}: {
  open: Props['open'];
  s: Scene;
  call?: Call;
  show: Props['show'];
}) {
  const risk = conflict(s, call);
  const players = s.groups.find((g) => g.label === 'Pemain')?.items || [];
  const people = call?.cast.filter((p) => p.scenes.includes(s.id)) || [];
  const first = risk ? Math.floor(Math.min(risk.person.call, risk.block - 240) / 60) * 60 : 0;
  const span = risk ? Math.max(360, Math.ceil((risk.end - first) / 60) * 60) : 360;
  const pct = (minute: number) => (100 * (minute - first)) / span + '%';
  return (
    <section>
      <div className="line">
        <h2>Jam pemain</h2>
        <button className="text" onClick={() => show('Call sheet')}>
          Call sheet <ArrowUpRight />
        </button>
      </div>
      {risk ? (
        <>
          <p className="desc">{title(risk.person.name)} · Makeup FX</p>
          <div className="rail">
            {Array.from({ length: 7 }, (_, i) => (
              <time key={i} style={{ left: (i * 100) / 6 + '%' }}>
                {clock(first + (span * i) / 6).replace('.00', '')}
              </time>
            ))}
            <div
              className="bar risk"
              style={{
                marginLeft: pct(risk.person.call),
                width: (100 * (risk.end - risk.person.call)) / span + '%',
              }}
            >
              Rias {duration(risk.end - risk.person.call)}
            </div>
            <div
              className="bar plan"
              style={{
                marginLeft: pct(risk.block),
                width: (100 * Math.max(1, risk.person.on - risk.block)) / span + '%',
              }}
            />
            <div className="marker" style={{ left: pct(risk.block) }} />
          </div>
          <div className="timelineCaption">
            <span>Mulai rias {clock(risk.person.call)}</span>
            <span>Blocking {clock(risk.block)}</span>
          </div>
          <div className="meta">
            <div className="alert">
              <WarningCircle weight="fill" /> Kurang {duration(risk.late)}
            </div>
            <button className="text" onClick={() => open('Panggilan|' + risk.person.id)}>
              Tinjau panggilan
            </button>
            <p className="desc">
              Rias selesai pukul {clock(risk.end)}.{' '}
              {call?.note.split('. ').find((x) => x.includes('basecamp'))}
            </p>
          </div>
        </>
      ) : people.length ? (
        people.map((p) => (
          <div className="row" key={p.name}>
            <button className="text" onClick={() => open('Panggilan|' + p.id)}>
              {title(p.name)}
            </button>
            <time>
              {clock(p.call)} — {clock(p.on)} {p.invalid ? '· Cek jemput' : ''}
            </time>
          </div>
        ))
      ) : (
        <p className="desc">Belum ada jam pemain untuk scene ini.</p>
      )}
      <div className="note">
        <h3>Catatan scene</h3>
        <p>{s.comments || 'Belum ada catatan.'}</p>
      </div>
    </section>
  );
}

const needIcons: Record<string, typeof Cube> = {
  Pemain: UsersThree,
  Musik: MusicNotes,
  VFX: MagicWand,
  Stunt: PersonSimpleRun,
  'Makeup FX': PaintBrush,
};
const factIcons = [CalendarBlank, BookOpen, Timer, Clock];
function Needs({ groups, modern }: { groups: Scene['groups']; modern?: boolean }) {
  return (
    <>
      {groups.map((g) => {
        const Icon = needIcons[g.label] ?? Cube;
        return (
          <div key={g.label} className="row">
            <span>
              {modern && <Icon size={17} aria-hidden="true" />}
              {g.label}
            </span>
            <b>{g.items.join(', ')}</b>
          </div>
        );
      })}
      {!groups.length && <p>Belum ada kebutuhan.</p>}
    </>
  );
}
export function Scenes({ v, s, tab, go, edit, show, open, modern, publishDay }: Props) {
  const call = v.calls.find((c) => c.day === s.slot?.day);
  const day = v.scenes.filter((t) => dayKey(t) === dayKey(s));
  const language: Record<string, string> = {
    Night: 'Malam',
    Day: 'Siang',
    Dusk: 'Senja',
    Dawn: 'Fajar',
  };
  const scene = tab === 'Breakdown' || tab === 'Continuity';
  const heading = scene ? label(s) : tab;
  const d = prod(v.source).details[s.id];
  const check = checklist(v.source, sheet(v.source, s.id));
  return (
    <>
      {tab !== 'Call sheet' && (
        <div
          className="hero"
          style={{ '--strip': s.bg, '--inkStrip': s.ink } as React.CSSProperties}
        >
          <div>
            <small>
              {scene
                ? [s.ep, s.ie.toUpperCase(), language[s.time] || s.time]
                    .filter(Boolean)
                    .join('　 /　 ')
                : v.name}
            </small>
            <h1>{heading}</h1>
            <p>{scene ? s.place : date(s.slot?.date || null)}</p>
          </div>
          <strong className={modern && scene && s.no.length > 4 ? 'long-id' : undefined}>
            {scene ? s.no : s.slot ? 'H' + s.slot.day : '—'}
          </strong>
        </div>
      )}
      {tab === 'Breakdown' && !s.slot && (
        <div className="actions">
          <b>{dayKey(s)}</b>
          <button className="outline" onClick={() => open('Tambah scene')}>
            Tambah adegan lagi
          </button>
          <button className="solid" onClick={() => open('Stripboard')}>
            Masukkan ke jadwal
          </button>
        </div>
      )}
      {scene && (
        <div className="facts">
          {[
            ['Hari cerita', s.story.replace(/^Hari Cerita /, '')],
            ['Halaman', s.pages],
            ['Estimasi', duration(s.minutes)],
            [
              'Waktu syuting',
              s.slot ? clock(s.slot.start) + ' – ' + clock(s.slot.end) : 'Belum dijadwalkan',
            ],
          ].map(([k, val], i) => {
            const Icon = factIcons[i];
            return (
              <div key={k} className="fact">
                <small>
                  {modern && <Icon size={15} aria-hidden="true" />}
                  {k}
                </small>
                <b>{val || '—'}</b>
              </div>
            );
          })}
          <button className="outline" onClick={edit}>
            <NotePencil size={17} /> Edit scene
          </button>
        </div>
      )}
      {tab === 'Breakdown' && (
        <div className="columns">
          <section>
            <h2>Sinopsis</h2>
            <p className="copy">{s.synopsis || 'Belum ada sinopsis.'}</p>
            <div className="line">
              <h2>Kebutuhan scene</h2>
              <button onClick={() => open('Rincian divisi')} className="text">
                Atur elemen <ArrowUpRight />
              </button>
            </div>
            {d.shared && <div className="summary">{d.shared}</div>}
            {d.parent && <p className="desc">Hasil pemecahan · Tinjau pemain dan acuan.</p>}
            {modern ? (
              <div className="needs-list">
                <Needs groups={s.groups} modern />
              </div>
            ) : (
              <Needs groups={s.groups} />
            )}
            <button className="text" onClick={() => open('Lintas unit')}>
              Lintas unit dan log kamera
            </button>
            <div className="line next">
              <button className="outline" onClick={() => open('Pecah scene')}>
                Pecah scene
              </button>
              <small>
                <button className="text" onClick={() => open('Rincian divisi')}>
                  Tinjau kebutuhan divisi (
                  {check.filter((x) => x.status === 'Belum diperiksa').length})
                </button>
              </small>
            </div>
            <button className="text next" onClick={() => show('Continuity')}>
              Cek continuity <ArrowUpRight />
            </button>
          </section>
          <Times open={open} s={s} call={call} show={show} />
        </div>
      )}
      {tab === 'Call sheet' && (
        <CallSheet publishDay={publishDay} v={v} s={s} go={go} open={open} />
      )}
      {tab === 'Continuity' && (
        <Continuity
          v={v}
          s={s}
          go={(sh) => {
            go(sh);
            show('Continuity');
          }}
          open={open}
        />
      )}
      {tab === 'Departemen' && <Department v={v} s={s} go={go} open={open} />}
    </>
  );
}
