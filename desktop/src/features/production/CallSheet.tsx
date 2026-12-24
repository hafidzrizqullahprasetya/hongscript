import { Notification } from '../../components/layout/Notification';
import { Choice } from '../../components/ui/select';
import { useMemo, useState } from 'react';
import { CheckCircle, Copy, FileText, WarningCircle } from '@phosphor-icons/react';
import { Button } from '../../components/ui/button';
import { divisions, fieldCopy } from '../../domain/field';
import { prod, type Doc } from '../../domain/model';
import { reports, message, type Report } from '../../domain/outputs';
import { publish } from '../../domain/revisions';
import { masterSheet } from '../../domain/callSheet';
import { SheetTemplate } from './SheetTemplate';
import { blockers, calendarDate, days } from '../../domain/schedule';
import { ShareProject } from './ShareProject';
import { Modal } from '../workspace/Modal';

type Props = {
  shared?: boolean;
  viewer?: string;
  setViewer: (id?: string) => void;
  p: Doc;
  day: number;
  chooseDay: (date: string) => void;
  apply: (doc: Doc, note: string) => void;
  busy: boolean;
  board: () => void;
};

// Recipient markup only accepts the public projection. Never pass the editor's full report.
export function ReaderSheet({ sheet }: { sheet: Report }) {
  return (
    <article className="reader-sheet">
      <h2>{sheet.title}</h2>
      <p>{sheet.subtitle}</p>
      {sheet.sections.map((section, index) => (
        <section key={index}>
          <h3>{section.name}</h3>
          <dl>
            {section.rows.map(([key, value], i) => (
              <div key={i}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </article>
  );
}

export function CallSheet({
  viewer,
  setViewer,
  shared,
  p,
  day,
  chooseDay,
  apply,
  busy,
  board,
}: Props) {
  const [version, setVersion] = useState('');
  const [unit, setUnit] = useState('');
  const [recipient, select] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [notice, say] = useState('');
  const pr = prod(p);
  const versions = (pr.archives ?? []).filter((a) => a.day === day).reverse();
  const archive = versions.find((a) => a.id === version);
  const editable = !archive;
  const prev = versions.find((a) => a.revision < (archive?.revision ?? pr.revision));
  const draft = useMemo(() => reports(p, day), [p, day]);
  const calendar = useMemo(() => days(p).list, [p]);
  const master = useMemo(() => (archive ? archive.master : masterSheet(p, day)), [archive, p, day]);
  const selectedUnit = archive?.units?.find((entry) => entry.id === unit);
  const docs = selectedUnit?.docs ?? archive?.docs ?? draft;
  const prior = selectedUnit ? prev?.units?.find((entry) => entry.id === unit)?.docs : prev?.docs;
  const teams = divisions(docs);
  const players = docs[0]?.crew?.players ?? [];
  const options = [
    ...teams.map((team) => ({
      id: 'team/' + team,
      label: team === 'Pembaca' ? 'Kru umum' : team,
      team,
      player: undefined,
    })),
    ...players.map((player) => ({
      id: 'cast/' + player.id,
      label: player.label,
      team: 'Pembaca',
      player: player.id,
    })),
  ];
  const target = options.find((o) => o.id === recipient) ?? options[0];
  const demo = options.find(
    (o) => o.id === viewer || (!o.player && o.team.toLowerCase() === viewer?.toLowerCase()),
  );
  const preview = demo && fieldCopy(docs, demo.team, prior, prev?.revision, demo.player)[0];
  const showMaster = !recipient && !selectedUnit && !!master;
  const sheet =
    !showMaster && target
      ? fieldCopy(docs, target.team, prior, prev?.revision, target.player)[0]
      : undefined;
  const issues = useMemo(() => blockers(p, day), [p, day]);
  const setRevision = (id: string) => {
    setVersion(id);
    setUnit('');
    select('');
    say('');
  };
  const establish = () => {
    try {
      const next = publish(p, day);
      const saved = prod(next).archives!.at(-1)!;
      apply(next, 'Call sheet hari ' + day + ' ditetapkan sebagai revisi ' + saved.revision + '.');
      setVersion(saved.id);
      say('');
    } catch (e) {
      say((e as Error).message);
    }
    setConfirm(false);
  };
  const copy = async () => {
    if (!archive || !sheet) return;
    try {
      await navigator.clipboard.writeText(message(sheet));
      say('Lembar ' + target.label + ' disalin.');
    } catch {
      say('Tidak bisa mengakses papan klip. Pilih teks lembar untuk menyalin.');
    }
  };
  return (
    <div className="call-layout" data-date={calendar.find((d) => d.day === day)?.date}>
      <aside className="sheet-days" aria-label="Hari syuting">
        <h2>Hari syuting</h2>
        <div className="sheet-day-list">
          {calendar.map((d) => (
            <button
              key={d.boundary}
              type="button"
              aria-pressed={d.day === day}
              ref={(el) => {
                if (el && d.day === day && el.parentElement) {
                  const list = el.parentElement;
                  if (
                    el.offsetTop < list.scrollTop ||
                    el.offsetTop + el.clientHeight > list.scrollTop + list.clientHeight
                  )
                    list.scrollTop = el.offsetTop;
                  if (
                    el.offsetLeft < list.scrollLeft ||
                    el.offsetLeft + el.clientWidth > list.scrollLeft + list.clientWidth
                  )
                    list.scrollLeft = el.offsetLeft;
                }
              }}
              aria-description="Buka lembar produksi pada hari ini."
              onClick={() => chooseDay(d.date)}
            >
              <b>Hari {d.day}</b>
              <small>{d.ids.length} adegan</small>
              <span>{calendarDate(d.date)}</span>
            </button>
          ))}
        </div>
      </aside>
      <div className="call-paper">
        <div className="sheet-filters">
          <label>
            Versi
            <Choice
              aria-description="Bandingkan draf dengan lembar yang sudah ditetapkan."
              data-example="Draf aktif"
              value={archive?.id ?? ''}
              onValueChange={setRevision}
            >
              <option value="">Draf aktif · {pr.revision}</option>
              {versions.map((a) => (
                <option key={a.id} value={a.id}>
                  Revisi {a.revision} · Ditetapkan
                </option>
              ))}
            </Choice>
          </label>
          {!!archive?.units?.length && (
            <label>
              Unit
              <Choice
                aria-description="Batasi lembar terbitan ke satu unit syuting."
                data-example="Unit utama"
                value={unit}
                onValueChange={(nextValue) => {
                  setUnit(nextValue);
                  select('');
                  say('');
                }}
              >
                <option value="">Semua unit</option>
                {archive.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Choice>
            </label>
          )}
          <label>
            Lembar
            <Choice
              className="recipient-select"
              aria-label="Penerima"
              aria-description="Pilih lembar umum, divisi, atau satu pemain."
              data-example="Kostum"
              value={showMaster ? '' : (target?.id ?? '')}
              onValueChange={(nextValue) => {
                select(nextValue);
                say('');
              }}
            >
              {master && !selectedUnit && <option value="">Call Sheet lengkap</option>}
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.player ? 'Pemain · ' : ''}
                  {o.label}
                </option>
              ))}
            </Choice>
          </label>
        </div>
        <div className="call-tools">
          <span>
            {editable ? <FileText /> : <CheckCircle />}
            {editable ? 'Pratinjau draf' : 'Revisi ' + archive.revision}
          </span>
          <Button
            aria-description="Lihat lembar baca saja dari sudut pandang divisi atau pemain tanpa mengirim undangan."
            onClick={() => setViewer(target.id)}
          >
            Simulasi penerima
          </Button>
          {!showMaster && (
            <ShareProject
              archive={archive?.id}
              division={target?.team}
              player={target?.player}
              unit={unit}
              label={target?.label}
            />
          )}
          {shared ? (
            <small>Penetapan oleh pemilik</small>
          ) : editable ? (
            <Button
              variant="primary"
              aria-description="Tinjau sebelum menyimpan salinan tetap untuk hari ini."
              disabled={busy || !!issues.length || !draft[0]?.crew?.work.length}
              onClick={() => setConfirm(true)}
            >
              Tetapkan Call Sheet
            </Button>
          ) : (
            !showMaster && (
              <Button
                variant="primary"
                aria-description="Salin teks lembar penerima terpilih tanpa data pribadi editor."
                disabled={!sheet}
                onClick={copy}
              >
                <Copy />
                Salin lembar
              </Button>
            )
          )}
        </div>
        {editable && !!issues.length && (
          <div className="call-issues">
            <b>
              <WarningCircle />
              Perlu diperiksa sebelum menetapkan
            </b>
            {issues.map((issue, i) => (
              <p key={i}>{issue}</p>
            ))}
            <Button
              variant="ghost"
              aria-description="Atur ulang hari, durasi dan kebutuhan di papan."
              onClick={board}
            >
              Periksa papan
            </Button>
          </div>
        )}
        {notice && <Notification title="Call Sheet" detail={notice} close={() => say('')} />}
        {showMaster && master ? (
          <SheetTemplate p={p} data={master} apply={apply} busy={busy} />
        ) : sheet ? (
          <ReaderSheet sheet={sheet} />
        ) : (
          <p>Rincian untuk penerima ini belum tersedia.</p>
        )}
      </div>
      {viewer && (
        <Modal name="Simulasi penerima" close={() => setViewer()}>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label>
              Hari syuting
              <Choice
                aria-label="Hari simulasi"
                aria-description="Lihat draf pada hari syuting lain."
                data-example="Hari 1"
                value={calendar.find((d) => d.day === day)?.date ?? ''}
                onValueChange={chooseDay}
              >
                {calendar.map((d) => (
                  <option key={d.boundary} value={d.date}>
                    Hari {d.day} · {calendarDate(d.date)}
                  </option>
                ))}
              </Choice>
            </label>
            <label>
              Lihat sebagai
              <Choice
                aria-label="Peran simulasi"
                aria-description="Hanya tampilkan informasi yang diterima peran ini."
                data-example="Kostum"
                value={demo?.id ?? ''}
                onValueChange={setViewer}
              >
                {!demo && <option value="">Pilih penerima</option>}
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.player ? 'Pemain · ' : ''}
                    {o.label}
                  </option>
                ))}
              </Choice>
            </label>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">
            {archive ? 'Revisi ' + archive.revision : 'Draf aktif'} · Hanya baca · Tidak ada
            undangan yang dikirim
          </p>
          {preview ? (
            <CrewMenu sheet={preview} />
          ) : (
            <p>Penerima ini tidak tercantum pada hari yang dipilih.</p>
          )}
        </Modal>
      )}
      {confirm && (
        <Modal name="Tetapkan Call Sheet" close={() => setConfirm(false)}>
          <p>
            Simpan jadwal hari {day} dan seluruh lembar penerimanya sebagai revisi {pr.revision}?
            Perubahan berikutnya masuk ke draf baru. Belum ada lembar yang dikirim.
          </p>
          <div className="flex justify-end gap-2 mt-5">
            <Button
              aria-description="Kembali ke pratinjau tanpa menetapkan jadwal."
              onClick={() => setConfirm(false)}
            >
              Batal
            </Button>
            <Button
              aria-description="Simpan versi ini ke arsip proyek."
              variant="primary"
              disabled={busy}
              onClick={establish}
            >
              Tetapkan revisi
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Both the demo and recipient surface receive only the projected report.
export function CrewMenu({
  sheet,
  children,
}: {
  sheet: Report;
  children?: import('react').ReactNode;
}) {
  const [page, choose] = useState('Panggilan');
  const category = (name: string) =>
    name === 'Siapkan'
      ? 'Persiapan'
      : name === 'Urutan syuting'
        ? 'Adegan'
        : name === 'Tim produksi'
          ? 'Tim'
          : 'Panggilan';
  const pages = ['Panggilan', 'Persiapan', 'Adegan', 'Tim'].filter((title) =>
    sheet.sections.some((s) => category(s.name) === title),
  );
  if (children) pages.push('Draf divisi');
  const selected = pages.includes(page) ? page : pages[0];
  return (
    <>
      <nav aria-label="Menu divisi" className="flex flex-wrap gap-2 my-3">
        {pages.map((title) => (
          <Button
            key={title}
            variant={selected === title ? 'primary' : 'default'}
            aria-pressed={selected === title}
            aria-description={'Tampilkan ' + title.toLowerCase() + ' sesuai akses penerima.'}
            onClick={() => choose(title)}
          >
            {title}
          </Button>
        ))}
      </nav>
      {selected !== 'Draf divisi' && (
        <ReaderSheet
          sheet={{
            ...sheet,
            sections: sheet.sections.filter((s) => category(s.name) === selected),
          }}
        />
      )}
      {children && <div hidden={selected !== 'Draf divisi'}>{children}</div>}
    </>
  );
}
