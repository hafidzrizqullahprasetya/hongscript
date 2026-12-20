import { readDuration } from './ShootDuration';
import { useState } from 'react';
import { FormActions } from './Modal';
import { SceneFields } from './SceneFields';
import { type PanelProps } from './Day';
import { type Action, Preview, output } from './Documents';
import {
  name,
  category,
  prod,
  sheets,
  sheet,
  defaultUse,
  setUse,
  type Doc,
  type Project,
  type Zone,
} from './model';
import { board, days, slots, dot } from './schedule';
import { blockers, propose, type Proposal } from './revisions';
import { detach, element, dimensions, newProject, type SceneSpec } from './projects';
import template from './zona.json' with { type: 'json' };
import { date, label } from '../data';
import {
  MagnifyingGlass,
  CheckCircle,
  ArrowUpRight,
  CalendarBlank,
  FilmSlate,
  UsersThree,
  Files,
  ClockCounterClockwise,
  Cube,
  WarningCircle,
  Notebook,
  Stack,
  Camera,
  CalendarCheck,
  DeviceMobile,
  BookOpen,
  ChartLine,
  ClipboardText,
  Plus,
} from '@phosphor-icons/react';
const pages = [
  { name: 'Proyek lokal', icon: Files, copy: 'Buka, impor atau pulihkan' },
  { name: 'Urutan naskah', icon: BookOpen, copy: 'Baca sinopsis per episode' },
  { name: 'Tambah scene', icon: Plus, copy: 'Sisipkan di urutan cerita' },
  { name: 'Element Manager', icon: Cube, copy: 'Pemain, alat dan properti' },
  { name: 'Kalender', icon: CalendarBlank, copy: 'Hari kerja dan perjalanan' },
  { name: 'Stripboard', icon: Stack, copy: 'Urutan syuting dan cadangan' },
  { name: 'Bentrok', icon: WarningCircle, copy: 'Jam panggil dan ketersediaan' },
  { name: 'DOOD', icon: CalendarCheck, copy: 'Rekap hari kerja pemain' },
  { name: 'Lembar set', icon: DeviceMobile, copy: 'Versi baca untuk kru per divisi' },
  { name: 'Tim & kontak', icon: UsersThree, copy: 'Direktori produksi dan izin cetak' },
  { name: 'Lintas unit', icon: Camera, copy: 'Reservasi dan tautan take' },
  { name: 'Log kamera', icon: FilmSlate, copy: 'Pilih take acuan di continuity' },
  { name: 'Sumber Tanya', icon: Notebook, copy: 'Naskah, catatan dan transkrip' },
  { name: 'Arsip revisi', icon: ClockCounterClockwise, copy: 'Periksa versi yang ditetapkan' },
  { name: 'Reports', icon: ClipboardText, copy: 'PDF, CSV, teks dan JSON' },
  { name: 'Pilot', icon: ChartLine, copy: 'Ukur waktu kerja astrada' },
];
export function Directory({ open, library }: { open: (x: string) => void; library: () => void }) {
  return (
    <div className="directory">
      {pages.map(({ name, copy, icon: Icon }) => (
        <button key={name} onClick={() => (name === 'Proyek lokal' ? library() : open(name))}>
          <Icon size={21} />
          <span>
            {name === 'Stripboard'
              ? 'Papan jadwal'
              : name === 'Reports'
                ? 'Ekspor'
                : name === 'Element Manager'
                  ? 'Bank elemen'
                  : name}
            <small>{copy}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
export function NewProject({
  create,
  busy,
  title,
}: {
  title?: string;
  create: (p: Doc) => void;
  busy: boolean;
}) {
  const [error, say] = useState('');
  return (
    <form
      className="hs-compose"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        try {
          create(
            newProject(
              template as unknown as Project,
              String(data.get('title')),
              String(data.get('start')),
              undefined,
              data.get('zone') as Zone,
            ),
          );
        } catch (err) {
          say(String(err));
        }
      }}
    >
      <div className="hs-form-body">
        <label>
          Judul proyek
          <input
            data-example="Senja di Glodok"
            aria-description="Beri nama film atau serial agar mudah ditemukan di daftar proyek."
            name="title"
            defaultValue={title}
            required
            maxLength={120}
            autoFocus
            placeholder="Masukkan judul film atau serial"
            pattern=".*\S.*"
          />
        </label>
        <div className="hs-field-grid">
          <label>
            Zona waktu produksi
            <select
              data-example="WITA untuk syuting di Bali"
              aria-description="Gunakan zona waktu lokasi syuting untuk membaca jam kerja kru."
              name="zone"
            >
              <option value="WIB">WIB (UTC+7)</option>
              <option value="WITA">WITA (UTC+8)</option>
              <option value="WIT">WIT (UTC+9)</option>
            </select>
          </label>
          <label>
            <span>
              Hari pertama <small>Opsional</small>
            </span>
            <input
              data-example="12 Januari 2027"
              aria-description="Pilih tanggal mulai produksi jika sudah disepakati. Kamu bisa mengaturnya di Kalender nanti."
              type="date"
              name="start"
              aria-label="Syuting pertama (opsional)"
            />
          </label>
        </div>
        <p className="hs-form-note">
          <CalendarBlank />
          Tanggal syuting bisa diatur nanti di Kalender.
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
      <FormActions label="Buat proyek" busy={busy} />
    </form>
  );
}

export function NewScene({
  seed,
  busy,
  v,
  s,
  add,
}: {
  busy: boolean;
  v: PanelProps['v'];
  s?: PanelProps['s'];
  seed?: Partial<SceneSpec>;
  add: (spec: SceneSpec, day: number, after: string) => void;
}) {
  const p = v.source;
  const active = s ? sheet(p, s.id) : undefined;
  const [error, say] = useState('');
  const first = !sheets(p).length;
  return (
    <form
      className="hs-compose"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget),
          get = (k: string) => String(data.get(k) ?? '').trim();
        const props = Object.fromEntries(dimensions.map((k) => [k, get(k)])) as Pick<
          SceneSpec,
          (typeof dimensions)[number]
        >;
        try {
          add(
            {
              ...props,
              no: get('no'),
              minutes: readDuration(data),
              pages: +get('pages') * 8 + +get('part'),
              players: get('players'),
              synopsis: get('synopsis'),
            },
            +get('day'),
            get('after'),
          );
        } catch (err) {
          say(String(err));
        }
      }}
    >
      <div className="hs-form-body">
        {seed && (
          <p className="hs-form-note">
            Isian dari HongFilms AI. Periksa nomor, tempat, durasi dan karakter sebelum menambahkan
            adegan.
          </p>
        )}
        <SceneFields seed={seed} p={p} current={active} first={first} />
        {!first && (
          <div className="hs-field-grid">
            <label>
              Urutan cerita
              <select
                data-example="Setelah 12 untuk menyisipkan 12A"
                aria-description="Tentukan posisi di naskah, misalnya sesudah adegan yang sedang dibuka."
                name="after"
                defaultValue={s?.id}
              >
                <option value="">Akhir naskah</option>
                {sheets(p).map((x) => (
                  <option key={x.id} value={x.id}>
                    Setelah {[name(p, x.sequence), x.scenes].filter(Boolean).join(' · ')}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Jadwal syuting
              <select
                data-example="Belum terjadwal bila tanggal belum pasti"
                aria-description="Masukkan ke hari syuting tertentu atau biarkan di Belum terjadwal sampai jadwal siap."
                name="day"
              >
                <option value="0">Belum terjadwal</option>
                {days(p).list.map((d) => (
                  <option key={d.day} value={d.day}>
                    Hari {d.day} · {date(d.date)}
                  </option>
                ))}
                {board(p).main.calendar.prodStart && <option value="-1">Hari baru</option>}
              </select>
            </label>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <FormActions label="Tambahkan adegan" busy={busy} />
    </form>
  );
}
export function Bank({ v, s, go, change }: { change: Action } & PanelProps) {
  const p = v.source;
  const [q, find] = useState(''),
    [group, filter] = useState('');
  const [newName, editName] = useState<string>();
  const [newGroup, editGroup] = useState<string>();
  const cats = Object.entries(p.contents.category)
    .filter(([, c]) => !c.code || c.code === 'castMember')
    .sort((a, b) => a[1].sortOrder - b[1].sortOrder);
  const items = Object.values(p.contents.element)
    .filter(
      (x) =>
        cats.some(([k]) => k === x.category_id) &&
        (!group || group === x.category_id) &&
        [x.name, x.properties?.actor].join(' ').toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className="hs-bank-filter">
        <label>
          <MagnifyingGlass />
          <input
            data-example="Nara atau sepeda"
            aria-description="Cari kebutuhan yang sudah ada sebelum membuat nama baru."
            type="search"
            aria-label="Cari elemen atau pemeran"
            value={q}
            placeholder="Cari elemen atau pemeran"
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <select
          data-example="Pemain"
          aria-description="Batasi pencarian ke satu kelompok, misalnya Pemain."
          aria-label="Kategori"
          value={group}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Semua kategori</option>
          {cats.map(([k, c]) => (
            <option key={k} value={k}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <details className="hs-bank-new" open={!items.length || undefined}>
        <summary aria-description="Buka formulir jika kebutuhan belum ditemukan di daftar.">
          <Plus />
          Tambah elemen ke adegan {s.no}
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            change((next) => {
              const id = element(
                next,
                String(data.get('group')),
                String(data.get('label')),
                String(data.get('actor') || '').trim(),
              );
              if (sheet(next, s.id).elements[id]) throw Error('Elemen sudah ada di adegan ini.');
              setUse(next, s.id, id, defaultUse(next, id));
            }, 'Elemen ditautkan ke adegan ' + s.no);
          }}
        >
          <label>
            Nama elemen atau karakter
            <input
              data-example="Nara atau sepeda merah"
              aria-description="Pakai nama karakter untuk pemain atau nama barang yang dikenal kru."
              name="label"
              required
              value={newName ?? q}
              onChange={(e) => editName(e.target.value)}
              placeholder="Nama baru"
            />
          </label>
          <label>
            Kategori
            <select
              data-example="Pemain untuk Nara"
              aria-description="Kelompokkan kebutuhan agar muncul di laporan divisi yang sesuai."
              name="group"
              onChange={(e) => editGroup(e.target.value)}
              required
              value={
                newGroup ||
                group ||
                cats.find(([, c]) => c.code === 'castMember')?.[0] ||
                cats[0]?.[0] ||
                ''
              }
            >
              {cats.map(([k, c]) => (
                <option key={k} value={k}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nama pemeran bila ada
            <input
              data-example="Sari Putri untuk karakter Nara"
              aria-description="Bedakan nama orang yang berperan dari nama karakter dalam cerita."
              name="actor"
            />
          </label>
          <button
            aria-description="Buat kebutuhan dan langsung hubungkan ke adegan ini."
            className="solid"
          >
            Tambah ke adegan
          </button>
        </form>
      </details>
      <div className="hs-bank-info">
        <b>{items.length} elemen</b>
        <span>
          Adegan {s.no} · {label(s)}
        </span>
      </div>
      <div className="hs-bank">
        {!items.length && (
          <p className="desc">Belum ada yang cocok. Isi nama baru di atas atau ubah pencarian.</p>
        )}
        {items.map((x) => {
          const rows = v.scenes.filter((y) => sheet(p, y.id).elements[x.id]);
          return (
            <details key={x.id}>
              <summary
                aria-description="Buka rincian untuk melihat adegan pemakai dan pilihan menautkan kebutuhan."
                data-help-group="Daftar kebutuhan"
              >
                <span>
                  {x.name}
                  <small>
                    {category(p, x.id).name} · {rows.length} adegan
                  </small>
                </span>
                {rows.some((y) => y.id === s.id) && (
                  <CheckCircle weight="fill" aria-label="Sudah ditautkan" />
                )}
              </summary>
              {x.properties.actor && <p>{x.properties.actor}</p>}
              {rows.some((y) => y.id === s.id) ? (
                <button
                  type="button"
                  className="text"
                  aria-description="Lepas kebutuhan hanya dari adegan aktif. Daftar elemen dan adegan lain tetap utuh."
                  data-help-group="Lepas dari adegan"
                  onClick={() =>
                    change(
                      (next) => detach(next, sheet(next, s.id), x.id),
                      'Elemen dilepas dari adegan ini.',
                    )
                  }
                >
                  Lepas dari {s.no}
                </button>
              ) : (
                <button
                  aria-description="Gunakan kebutuhan ini di adegan aktif agar jumlah dan jadwalnya ikut dihitung."
                  data-help-group="Tautkan ke adegan"
                  className="text"
                  onClick={() => change((next) => setUse(next, s.id, x.id, defaultUse(next, x.id)))}
                >
                  Tautkan ke {s.no}
                </button>
              )}
              {rows.map((y) => (
                <button
                  aria-description="Buka adegan lain yang menggunakan kebutuhan ini."
                  data-help-group="Adegan pemakai"
                  className="linkrow"
                  key={y.id}
                  onClick={() => go(y)}
                >
                  <span>
                    {y.ep && y.ep + ' / '}
                    {y.no} · {label(y)}
                  </span>
                  <ArrowUpRight />
                </button>
              ))}
            </details>
          );
        })}
      </div>
    </>
  );
}
export function SchedulePage({
  v,
  s,
  go,
  open,
  review,
  conflict,
}: { review: (proposal: Proposal) => void; conflict: boolean } & PanelProps) {
  const p = v.source;
  const list = days(p).list.map((d) => ({
    ...d,
    issues: blockers(p, d.day),
    plan: slots(p, d.day),
  }));
  const filtered = list.filter((d) => !conflict || d.issues.length);
  return (
    <>
      <div className="line">
        <h3>{v.name}</h3>
        <button className="text" onClick={() => open(conflict ? 'Kalender' : 'Bentrok')}>
          {conflict ? 'Kalender' : 'Cek bentrok'} <ArrowUpRight />
        </button>
      </div>
      {!conflict &&
        Object.entries(board(p).main.calendar.specialDays).map(([k, x]) => (
          <p className="desc" key={k}>
            {date(k.replace(/^(....)(..)(..)$/, '$1-$2-$3'))} ·{' '}
            {x === 'travel' ? 'Perjalanan' : x === 'workday' ? 'Hari kerja' : 'Libur'}
          </p>
        ))}
      {!filtered.length && (
        <p className="desc">Tidak ada bentrok yang terdeteksi pada jadwal ini.</p>
      )}
      {filtered.map((d) => (
        <section className="meta" key={d.day}>
          <div className="line">
            <h3>
              Hari {d.day} · {date(d.date)}
            </h3>
            <small>
              {d.plan.timed.length} scene · {dot(d.plan.cfg.crew)} – {dot(d.plan.wrap)}
            </small>
          </div>
          <div className="actions">
            {d.ids.map((id) => (
              <button
                className={'outline ' + (id === s.id ? 'picked' : '')}
                onClick={() => go(v.scenes.find((x) => x.id === id)!)}
                key={id}
              >
                Sc. {sheet(p, id).scenes}
              </button>
            ))}
          </div>
          {d.issues.map((m, i) => (
            <p key={i} className="alert">
              {m}
            </p>
          ))}
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault();
              review(
                propose(p, {
                  kind: 'date',
                  day: d.day,
                  date: String(new FormData(e.currentTarget).get('date')),
                }),
              );
            }}
          >
            <input
              type="date"
              aria-label={'Tanggal hari ' + d.day}
              name="date"
              required
              defaultValue={d.date}
            />
            <button className="text">Tinjau tanggal</button>
          </form>
        </section>
      ))}
    </>
  );
}
export function Archives({ p, open }: { p: Doc; open: (k: string) => void }) {
  const [chosen, pick] = useState(''),
    [i, tab] = useState(0),
    [note, say] = useState('');
  const all = prod(p).archives ?? [],
    a = all.find((x) => x.id === chosen);
  if (!a)
    return (
      <>
        <p className="desc">
          {all.length
            ? all.length + ' revisi tersimpan.'
            : 'Belum ada revisi yang ditetapkan. Periksa bentrok di papan jadwal dahulu.'}
        </p>
        <button className="outline next" onClick={() => open('Stripboard')}>
          Buka papan jadwal
        </button>
        {all
          .slice()
          .reverse()
          .map((x) => (
            <button key={x.id} className="linkrow" onClick={() => pick(x.id)}>
              Hari {x.day} · Revisi {x.revision} · {new Date(x.at).toLocaleString('id-ID')}
            </button>
          ))}
      </>
    );
  const doc = a.docs[i];
  return (
    <>
      <button onClick={() => pick('')}>Semua revisi</button>
      <div className="actions">
        {a.docs.map((d, k) => (
          <button key={d.title} onClick={() => tab(k)} className={i === k ? 'solid' : 'outline'}>
            {d.title}
          </button>
        ))}
      </div>
      <Preview doc={doc} />
      <div className="actions">
        {['pdf', 'csv', 'txt'].map((k) => (
          <button
            key={k}
            className="outline"
            onClick={() =>
              output(doc, prod(p).template.paper, k)
                .then(say)
                .catch((e) => say(String(e)))
            }
          >
            {k.toUpperCase()}
          </button>
        ))}
      </div>
      <p>{note}</p>
    </>
  );
}
export function Contacts({ p, change }: { p: Doc; change: Action }) {
  const contacts = p.contents.meta.contacts;
  return (
    <>
      <p className="desc">
        Direktori proyek lokal. Hanya kontak yang dipilih di Jam kerja &amp; kontak yang dicetak.
        Menambah nama di sini tidak memberikan akses akun.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            val = (k: string) => String(data.get(k) || '').trim();
          change((next) => {
            const name = val('name'),
              role = val('role');
            if (!name || !role || contacts.some((c) => c.role === role && c.name === name))
              throw Error('Nama dan tugas harus diisi serta unik.');
            next.contents.meta.contacts.push({ name, role, phone: val('phone') });
          });
        }}
      >
        <div className="grid3">
          <label>
            Nama
            <input required name="name" />
          </label>
          <label>
            Divisi / tugas
            <input required name="role" />
          </label>
          <label>
            Nomor
            <input type="tel" name="phone" />
          </label>
        </div>
        <button className="solid">Tambah kontak</button>
      </form>
      {contacts.map((c, i) => (
        <div className="row" key={i}>
          <span>
            {c.role}
            <br />
            {c.name}
          </span>
          <span>
            {c.phone}
            <br />
            {prod(p).contacts.includes(c.role + '|' + c.name) ? 'Boleh dicetak' : 'Privat'}
          </span>
          <button
            className="text"
            onClick={() =>
              change((q) => {
                q.contents.meta.contacts.splice(i, 1);
                prod(q).contacts = prod(q).contacts.filter((k) => k !== c.role + '|' + c.name);
              })
            }
          >
            Hapus
          </button>
        </div>
      ))}
    </>
  );
}
