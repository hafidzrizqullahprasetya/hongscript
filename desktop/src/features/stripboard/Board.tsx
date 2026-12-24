import { Choice } from '../../components/ui/select';
import { useState, useLayoutEffect, useRef } from 'react';
import { name, prod, sheet, type Doc } from '../../domain/model';
import { days, board, conflicts } from '../../domain/schedule';
import { blockers, preview, propose, publish, type Proposal, type Operation } from '../../domain/revisions';
import { Preview, output } from '../workspace/Documents';
import { date as formatDate, type Scene, type View } from '../../lib/data';
function destination(p: Doc, id: string) {
  const cal = days(p),
    d = cal.list.find((x) => x.ids.includes(id));
  return d ? 'Hari ' + d.day : cal.reserve.includes(id) ? 'Cadangan' : 'Belum terjadwal';
}
export function ReviewPanel({
  p,
  proposal,
  apply,
  cancel,
}: {
  p: Doc;
  proposal: Proposal;
  apply: (p: Doc) => void;
  cancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('.popup')?.scrollTo(0, 0);
  }, [proposal.id]);
  let result;
  try {
    result = preview(p, proposal, true, 'schedule');
  } catch (err) {
    return (
      <div className="summary">
        <p role="alert">{err instanceof Error ? err.message : String(err)}</p>
        <button
          aria-description="Kembali ke papan untuk mengoreksi usulan yang belum bisa diterapkan."
          onClick={cancel}
        >
          Kembali
        </button>
      </div>
    );
  }
  const boundary = proposal.op.kind === 'break' ? sheet(p, proposal.op.sid) : undefined;
  const day = boundary && days(result.next).list.find((d) => d.ids.includes(boundary.id));
  return (
    <section className="board">
      <h3 ref={heading} tabIndex={-1}>
        {day && boundary
          ? 'Akhiri Hari ' + day.day + ' setelah adegan ' + boundary.scenes
          : 'Periksa sebelum menerapkan'}
      </h3>
      <p className="desc">
        {day
          ? formatDate(day.date) + ' · ' + day.ids.length +
            ' adegan. Batas hari baru berlaku setelah kamu memilih Terapkan ke draf.'
          : 'Draf ' + proposal.version + ' · Cek tanggal, urutan syuting dan pemain. Urutan naskah tetap sama.'}
      </p>
      {['sort', 'restore', 'join', 'auto', 'calendar'].includes(proposal.op.kind) && (
        <p className="summary">Periksa kembali jam mulai dan akhir setelah menerapkan perubahan.</p>
      )}
      {proposal.op.kind === 'move' && (
        <h2>
          {sheet(p, proposal.op.sid).scenes} · {destination(p, proposal.op.sid)} →{' '}
          {destination(result.next, proposal.op.sid)}
        </h2>
      )}
      {result.diffs.map((d) => (
        <div key={d.day} className="meta">
          <h3>
            {d.day
              ? 'Hari ' + d.day + ' · ' + formatDate(days(result.next).list[d.day - 1].date)
              : 'Strip'}
          </h3>
          {d.changes.map((line, i) => (
            <p className="review-change" key={i}>
              {line}
            </p>
          ))}
          <details>
            <summary aria-description="Buka atau lipat perbandingan jadwal saat ini dengan usulan.">
              Lihat perbandingan lengkap
            </summary>
            <div className="grid2">
              <div className="summary">
                <small>Saat ini</small>
                <p>{d.before}</p>
              </div>
              <div className="summary changed">
                <small>Usulan</small>
                <p>{d.after}</p>
              </div>
            </div>
          </details>
          {d.notes.map((n, i) => (
            <p
              className={
                'review-note ' +
                (n.startsWith('Selesai') ? 'resolved' : n.startsWith('Baru') ? 'new' : '')
              }
              key={i}
            >
              {n}
            </p>
          ))}
        </div>
      ))}
      <div className="actions end">
        <button aria-description="Tutup pratinjau dan pertahankan jadwal semula." onClick={cancel}>
          Batal
        </button>
        <button
          aria-description="Periksa kendala sebelum menerapkan usulan. Perubahan tersimpan otomatis di draf aktif."
          className="solid"
          onClick={() => apply(preview(p, proposal, true, 'schedule').next)}
        >
          Terapkan ke draf
        </button>
      </div>
    </section>
  );
}
export function Board({
  v,
  active,
  apply,
  go,
  initial,
}: {
  v: View;
  active: Scene;
  apply: (p: Doc) => void;
  go: (s: Scene) => void;
  initial?: Proposal;
}) {
  const p = v.source,
    pr = prod(p),
    calendar = days(p),
    main = board(p).main;
  const [pending, set] = useState(initial),
    [selected, pick] = useState(active.id),
    [archive, read] = useState(''),
    [index, page] = useState(0);
  const [feedback, say] = useState('');
  const [day, choose] = useState(
    initial?.op.kind === 'date' ? initial.op.day : active.slot?.day || 1,
  );
  const d = calendar.list.find((x) => x.day === day);
  const [target, date] = useState(
    initial?.op.kind === 'date'
      ? initial.op.date
      : d?.date || main.calendar.prodStart.replace(/^(....)(..)(..)$/, '$1-$2-$3'),
  );
  const source = pr.archives?.find((x) => x.id === archive);
  const request = (op: Operation) => set(propose(p, op));
  if (pending)
    return <ReviewPanel p={p} proposal={pending} apply={apply} cancel={() => set(undefined)} />;
  if (source)
    return (
      <>
        <button onClick={() => read('')}>← Kembali ke draf</button>
        <div className="actions">
          {source.docs.map((doc, i) => (
            <button className={i === index ? 'solid' : 'outline'} onClick={() => page(i)} key={i}>
              {doc.title}
            </button>
          ))}
        </div>
        <Preview doc={source.docs[index]} />
        <button
          className="outline next"
          onClick={() =>
            output(source.docs[index], pr.template.paper, 'pdf')
              .then(say)
              .catch((e) => say(String(e)))
          }
        >
          Cetak arsip
        </button>
        <p>{feedback}</p>
      </>
    );
  const move = (sid: string, before: string, reserve = false) =>
    request({ kind: 'move', sid, before, reserve });
  const group = (ids: string[], title: string, before: string, reserve = false) => (
    <section
      className="meta"
      key={title}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        move(e.dataTransfer.getData('text/plain'), before, reserve);
      }}
    >
      <div className="line">
        <h3>{title}</h3>
        <button className="text" onClick={() => move(selected, before, reserve)}>
          Pindah {sheet(p, selected).scenes} ke sini
        </button>
      </div>
      {ids.map((id, i) => {
        const s = v.scenes.find((x) => x.id === id)!;
        const at = (dest: string) => main.strips.find((x) => x.sheet === dest)?.id ?? before;
        return (
          <div
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', id)}
            onDrop={(e) => {
              if (reserve) return;
              e.stopPropagation();
              e.preventDefault();
              move(e.dataTransfer.getData('text/plain'), at(id));
            }}
            key={id}
            className={'strip ' + (id === selected ? 'picked' : '')}
          >
            <button
              className="choose"
              aria-pressed={selected === id}
              onClick={() => pick(id)}
              onKeyDown={(e) => {
                if (!e.altKey || reserve) return;
                if (e.key === 'ArrowUp' && i > 0) {
                  e.preventDefault();
                  move(id, at(ids[i - 1]));
                }
                if (e.key === 'ArrowDown' && i < ids.length - 1) {
                  e.preventDefault();
                  move(id, at(ids[i + 2]));
                }
              }}
            >
              <b>{s.no}</b> {s.set}{' '}
              <small>
                {name(p, s.unit)} · {s.minutes} mnt
              </small>
            </button>
            <button onClick={() => go(s)}>Buka</button>
          </div>
        );
      })}
    </section>
  );
  return (
    <div className="board">
      <p className="desc">
        Pilih strip, lalu pindah lewat tombol, seret atau Alt + panah atas/bawah. Perubahan selalu
        ditinjau dahulu.
      </p>
      {!d && calendar.unscheduled.length > 0 && (
        <div className="summary">
          <label>
            Tanggal syuting pertama
            <input type="date" value={target} onChange={(e) => date(e.target.value)} />
          </label>
          <p>Masukkan semua adegan sampai {sheet(p, selected).scenes} ke Hari 1.</p>
          <button
            className="solid"
            disabled={!calendar.unscheduled.includes(selected) || !target}
            onClick={() => request({ kind: 'break', sid: selected, start: target || undefined })}
          >
            Tinjau Hari 1
          </button>
        </div>
      )}
      {d && (
        <>
          <div className="actions">
            <Choice
          data-example="Hari 1"
          aria-description="Pilih hari syuting untuk revisi."
              aria-label="Hari revisi"
              value={day}
              onValueChange={(nextValue) => {
                choose(+nextValue);
                date(calendar.list[+nextValue - 1].date);
              }}
            >
              {calendar.list.map((x) => (
                <option key={x.day} value={x.day}>
                  Hari {x.day} · {formatDate(x.date)}
                </option>
              ))}
            </Choice>
            <input
              aria-label="Tanggal baru"
              type="date"
              value={target}
              onChange={(e) => date(e.target.value)}
            />
            <button
              className="solid"
              disabled={target === d.date}
              onClick={() => request({ kind: 'date', day, date: target })}
            >
              Tinjau tanggal
            </button>
            <button className="outline" onClick={() => request({ kind: 'break', sid: selected })}>
              Tutup Hari
            </button>
          </div>
          <p className="desc">
            Penundaan menggeser hari berikutnya sesuai kalender.{' '}
            {Object.entries(main.calendar.specialDays)
              .filter(([, v]) => v === 'travel')
              .map(([k]) => 'Perjalanan ' + k.slice(6) + '/' + k.slice(4, 6) + '/' + k.slice(0, 4))
              .join(', ')}
          </p>
          <details>
            <summary>Tetapkan atau lihat arsip revisi</summary>
            <p className="desc">
              Salinan lokal untuk hari {day}. Tidak ada pesan yang dikirim. Koreksi dilakukan pada
              draf berikutnya.
            </p>
            {blockers(p, day).map((m, i) => (
              <p key={i} role="alert">
                {m}
              </p>
            ))}
            <button
              disabled={!!blockers(p, day).length || !d.ids.length}
              className="outline"
              onClick={() => apply(publish(p, day))}
            >
              Tetapkan revisi {pr.revision}
            </button>
            {pr.archives?.map((a) => (
              <button className="linkrow" key={a.id} onClick={() => read(a.id)}>
                Hari {a.day} · Revisi {a.revision} · {new Date(a.at).toLocaleString('id-ID')}
              </button>
            ))}
          </details>
        </>
      )}
      {calendar.list.map((x) => (
        <div key={x.day}>
          {group(x.ids, 'Hari ' + x.day + ' · ' + formatDate(x.date), x.boundary)}
          {conflicts(p, x.day).map((c, i) => (
            <button
              key={i}
              className="text"
              onClick={() => go(v.scenes.find((sh) => sh.id === c.scene)!)}
            >
              {c.who} · {c.note}
            </button>
          ))}
        </div>
      ))}
      {group(calendar.unscheduled, 'Belum terjadwal', '')}
      {group(calendar.reserve, 'Cadangan', '', true)}
    </div>
  );
}
