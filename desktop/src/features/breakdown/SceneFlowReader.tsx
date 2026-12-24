import { Choice } from '../../components/ui/select';
import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowSquareOut,
  CaretLeft,
  CheckCircle,
  ListChecks,
} from '@phosphor-icons/react';
import { type Scene, type View, duration, label } from '../../lib/data';
import { board, calendarDate, days, dot, laneTitle } from '../../domain/schedule';
import { castIds, members, name, prod, sheet } from '../../domain/model';
import { assigned, iso } from '../../domain/planning';
import { laneOf } from '../../domain/lanes';
import { castGroup, displayCode, grid, reportNames } from '../../domain/planReports';
import { type Destination, sceneFlow, type StageId } from '../../domain/sceneFlow';

type Props = {
  v: View;
  s: Scene;
  issues: number;
  storageStatus: string;
  step: number;
  select: (step: number) => void;
  launch: (destination: Destination) => void;
  finish: () => void;
};

// Show observations, never infer that a department has approved a scene.
function sceneStatus({ v, s, issues, storageStatus }: Props, stage: StageId) {
  const p = v.source,
    data = prod(p),
    item = sheet(p, s.id);
  const ids = members(item),
    cast = castIds(p, item);
  const { main } = board(p),
    cal = main.calendar;
  const plan = days(p);
  const active = plan.list.find((d) => d.ids.includes(s.id));
  const lane = laneOf(p, s.id);
  const elsewhere = lane && lane !== main;
  const position = s.reserve
    ? 'Cadangan · Pindahkan ke papan untuk menjadwalkan.'
    : elsewhere
      ? 'Buka ' + laneTitle(lane) + ' di Subpapan untuk melihat jadwalnya.'
      : active
        ? 'Hari ' + active.day + ' · ' + calendarDate(active.date)
        : 'Belum terjadwal · Pilih kelompok di Papan lalu Akhiri hari.';
  const totals =
    plan.list.length +
    ' hari · ' +
    plan.unscheduled.length +
    ' belum terjadwal · ' +
    plan.reserve.length +
    ' cadangan';
  const prepGaps =
    v.calls
      .find((call) => call.day === active?.day)
      ?.cast.filter((c) => c.scenes[0] === s.id && c.late > 0)
      .map(
        (c) =>
          c.name +
          ' · Blocking ' +
          dot(c.block) +
          ', persiapan ' +
          duration(c.prep) +
          '. Mulai paling lambat ' +
          dot(c.latestStart) +
          '. Panggilan ' +
          dot(c.call) +
          ' terlambat ' +
          duration(c.late) +
          '. Konfirmasi ulang dengan tim.',
      ) ?? [];
  const roster = cast.length
    ? cast.map((id) => name(p, id)).join(', ')
    : 'Belum ada pemain. Periksa apakah adegan ini memerlukannya.';
  switch (stage) {
    case 'scene':
      return [
        duration(s.minutes) +
          ' syuting · ' +
          cast.length +
          ' pemain · ' +
          (ids.length - cast.length) +
          ' elemen lain',
        roster,
      ];
    case 'use': {
      const uses = data.details[s.id].uses;
      const prep = ids
        .filter((id) => uses[id].minutes > 0)
        .map((id) =>
          [
            name(p, id).replace(/ \(\d+ jam\)$/, ''),
            duration(uses[id].minutes),
            name(p, uses[id].user) || 'Bersama',
          ].join(' · '),
        );
      return prep.length
        ? [...prep, ...prepGaps]
        : [
            ids.length + ' elemen terhubung.',
            ids.length
              ? 'Belum ada durasi khusus. Isi hanya bila perlu.'
              : 'Mulai dengan Tambah elemen di Breakdown.',
          ];
    }
    case 'identity':
      return [roster, 'Periksa juga nama pada ' + v.scenes.length + ' adegan dalam naskah.'];
    case 'calendar':
      return [
        laneTitle(main) +
          ' · ' +
          (cal.prodStart
            ? 'Mulai ' + calendarDate(iso(cal.prodStart))
            : 'Tanggal mulai belum diisi'),
        cal.events.length +
          ' agenda di kalender ini · ' +
          Object.keys(p.contents.redflag).length +
          ' batas ketersediaan di proyek',
      ];
    case 'order':
    case 'days':
      return [
        position,
        laneTitle(main) + ' · ' + totals,
        ...[plan.unscheduled, plan.reserve].flatMap((list, i) =>
          list.length
            ? [
                (i ? 'Cadangan' : 'Belum terjadwal') +
                  ' · ' +
                  list
                    .slice(0, 6)
                    .map((id) => sheet(p, id).scenes)
                    .join(', ') +
                  (list.length > 6 ? ' …' : ''),
              ]
            : [],
        ),
      ];
    case 'review':
      return [
        position,
        (s.slot ? 'Jam adegan ' + dot(s.slot.start) + '–' + dot(s.slot.end) + ' · ' : '') +
          issues +
          ' kendala di ' +
          laneTitle(main),
        ...prepGaps,
      ];
    case 'counts': {
      if (!active)
        return [position, 'Periksa total saat adegan sudah memiliki hari di papan aktif.'];
      const overlaps = ids.flatMap((id) => {
        const others = active.ids.filter((sid) => sid !== s.id && data.details[sid].uses[id]);
        return others.length
          ? [name(p, id) + ' (' + others.map((sid) => sheet(p, sid).scenes).join(', ') + ')']
          : [];
      });
      const skipped = ids.filter((id) => data.details[s.id].uses[id].daily === false);
      return [
        position,
        overlaps.length
          ? 'Dipakai juga di adegan lain hari ini · ' + overlaps.join(', ')
          : 'Tidak ada elemen adegan ini yang dipakai ulang hari itu.',
        skipped.length
          ? 'Dikecualikan dari total di adegan ini · ' + skipped.map((id) => name(p, id)).join(', ')
          : 'Semua ' + ids.length + ' elemen ikut dihitung di adegan ini.',
      ];
    }
    case 'dood': {
      const matrix = grid(p, castGroup(p));
      const conflicts = matrix.rows.flatMap((row) =>
        row.cells.flatMap((cell, i) =>
          cell.includes('W') && cell.includes('X')
            ? [
                row.name +
                  ' · ' +
                  calendarDate(matrix.columns[i].date) +
                  ' · ' +
                  displayCode(p, cell) +
                  ' · Adegan ' +
                  plan.list[matrix.columns[i].day - 1].ids
                    .map((id) => sheet(p, id))
                    .filter((sh) => assigned(sh, row.id))
                    .map((sh) => sh.scenes)
                    .join(', '),
              ]
            : [],
        ),
      );
      const day = matrix.columns.findIndex((col) => active && col.date === active.date);
      const codes = matrix.rows
        .filter((row) => cast.includes(row.id))
        .map((row) => row.name + ' ' + displayCode(p, row.cells[day] || '–'));
      return [
        active && codes.length
          ? 'Hari ' + active.day + ' · ' + codes.join(', ')
          : active
            ? roster
            : position,
        conflicts.length
          ? 'Kerja saat berhalangan di papan aktif · ' + conflicts.join(' / ')
          : 'Belum terdeteksi pemain yang bekerja saat berhalangan di papan aktif.',
      ];
    }
    case 'reports':
      return [position, totals + ' · ' + issues + ' kendala pada papan aktif'];
    case 'save':
      return [
        'Draf ' + data.revision + ' · ' + storageStatus,
        totals + ' · ' + issues + ' kendala pada papan aktif',
      ];
  }
}

const actionName = (target: Destination) => {
  if (typeof target === 'number') return reportNames[target][0];
  if (target === 'Edit scene') return 'Edit adegan';
  if (target === 'Element Manager') return 'Tambah elemen';
  return target;
};

export function SceneFlow(props: Props) {
  const { s, step, select, launch, finish } = props;
  const pane = useRef<HTMLDivElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const stage = sceneFlow[step];
  const next = sceneFlow[step + 1];
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
    index.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [step]);
  const lines = sceneStatus(props, stage.id);
  function destination(target: Destination | undefined) {
    if (target === 'Tambah banner' && s.reserve) return 'Pindahkan strip';
    if (target === 'Pindahkan strip' || target === 'Tambah banner') {
      const lane = laneOf(props.v.source, s.id);
      if (lane && lane !== board(props.v.source).main) return 'Subpapan';
    }
    return target;
  }
  return (
    <div className="hf-reader hf-flow">
      <aside>
        <label>
          <ListChecks />
          Dari adegan ke laporan
        </label>
        <Choice
          aria-label="Pilih langkah alur"
          data-example="Cek jumlah harian"
          aria-description="Pindah ke langkah yang ingin dibaca. Data proyek tetap sama."
          value={step}
          onValueChange={(nextValue) => select(Number(nextValue))}
        >
          {sceneFlow.map((part, i) => (
            <option key={part.id} value={i}>
              {i + 1}. {part.title}
            </option>
          ))}
        </Choice>
        <div className="hf-index" ref={index}>
          {sceneFlow.map((part, i) => (
            <button
              key={part.id}
              aria-current={step === i ? 'step' : undefined}
              aria-description={part.task}
              data-help-group="Langkah alur"
              onClick={() => select(i)}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {part.title}
            </button>
          ))}
        </div>
      </aside>
      <section>
        <div className="hf-reader-body" ref={pane} tabIndex={0} data-initial>
          <small>{stage.scope}</small>
          <h3 aria-live="polite">{stage.task}</h3>
          <div className="hf-current">
            <strong>
              Adegan {s.no} · {label(s)}
            </strong>
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
          {stage.steps.map(([path, body, link]) => {
            const target = destination(link);
            return (
              <div className="hf-decision" key={path}>
                <h4>{path}</h4>
                <p>{body}</p>
                {target !== undefined && (
                  <button
                    aria-description={
                      'Buka ' +
                      actionName(target) +
                      ' di proyek. Kembali melalui Alur adegan untuk melanjutkan.'
                    }
                    onClick={() => launch(target)}
                  >
                    Buka {actionName(target)} <ArrowSquareOut />
                  </button>
                )}
              </div>
            );
          })}
          <div className="hf-case">
            <b>Contoh dari Zona Merah</b>
            <p>{stage.example}</p>
          </div>
          <div className="hf-check">
            <CheckCircle weight="duotone" />
            <div>
              <b>Periksa sebelum lanjut</b>
              <p>{stage.check}</p>
            </div>
          </div>
        </div>
        <footer>
          <span>
            {step + 1} / {sceneFlow.length}
          </span>
          <button
            disabled={!step}
            aria-label="Langkah sebelumnya"
            aria-description="Baca kembali langkah sebelumnya."
            onClick={() => select(step - 1)}
          >
            <CaretLeft /> Kembali
          </button>
          <button
            className="solid"
            aria-description={
              next
                ? 'Baca langkah selanjutnya tanpa mengubah proyek.'
                : 'Kembali ke proyek. Buka Alur adegan untuk membaca lagi.'
            }
            onClick={() => (next ? select(step + 1) : finish())}
          >
            {next ? next.title : 'Selesai'} <ArrowRight />
          </button>
        </footer>
      </section>
    </div>
  );
}
