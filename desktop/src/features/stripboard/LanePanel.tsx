import { Choice } from '../../components/ui/select';
import { RecordActions } from '../workspace/RecordActions';
import { manageLane } from '../../domain/manage';
import { useState } from 'react';
import { ArrowRight, CalendarBlank, CheckCircle, Plus } from '@phosphor-icons/react';
import { type Doc } from '../../domain/model';
import { board, days, laneKey, laneTitle, calendarDate } from '../../domain/schedule';
import { activateLane, addLane, laneOf, laneText, stripTitle, transfer } from '../../domain/lanes';
import { iso } from '../../domain/planning';
import type { Action } from '../workspace/Documents';

export function LanePanel({
  p,
  ids,
  change,
  pick,
}: {
  p: Doc;
  ids: string[];
  change: Action;
  pick: (id: string) => void;
}) {
  const { lanes, main, reserve } = board(p);
  const [target, set] = useState('');
  const [to, place] = useState('new');
  const dest = lanes.find((g) => laneKey(g) === target);
  const selected = ids.map((id) => stripTitle(p, id)).join(', ');
  const from = laneOf(p, ids[0]);
  return (
    <>
      <p className="desc">
        Setiap subpapan punya kalender dan jam kru sendiri. Satu adegan hanya ada di satu subpapan.
        Cadangan tersedia untuk semua unit.
      </p>
      <div className="hs-lanes">
        {lanes.map((g) => (
          <section key={laneKey(g)} data-active={main === g}>
            <div>
              <strong>{laneTitle(g)}</strong>
              <small>
                {iso(g.calendar.prodStart) || 'Mulai belum diatur'} · {laneText(p, g)}
              </small>
            </div>
            {g === main ? (
              <b>
                <CheckCircle /> Aktif
              </b>
            ) : (
              <button
                aria-description="Jadikan jadwal tim ini aktif untuk diedit dan diperiksa."
                data-help-group="Buka subpapan"
                onClick={() => {
                  change((q) => activateLane(q, laneKey(g)), 'Subpapan aktif · ' + laneTitle(g));
                  const next = [...g.strips, ...reserve.strips].find((st) => st.sheet)?.sheet;
                  if (next) pick(next);
                }}
              >
                Buka <ArrowRight />
              </button>
            )}
            <RecordActions
              compact
              kind="subpapan"
              name={laneTitle(g)}
              change={change}
              example="Unit malam"
              rename={(q, title) => manageLane(q, laneKey(g), title)}
              remove={
                g === lanes[0] || laneKey(g) === 'main'
                  ? undefined
                  : (q) => manageLane(q, laneKey(g))
              }
              impact="Kalender, agenda, banner dan pengaturan kru di subpapan ini ikut terhapus. Pindahkan dulu adegan ke subpapan lain atau Cadangan."
            />
          </section>
        ))}
      </div>
      {lanes.length > 1 && (
        <div className="hs-lane-move">
          <strong>Pindahkan {selected}</strong>
          <p className="desc">Asal · {from ? laneTitle(from) : 'Cadangan'}</p>
          <label>
            Tujuan
            <Choice
              data-example="Unit kedua"
              aria-description="Pilih jadwal tim yang akan menerima adegan terpilih."
              value={target}
              onValueChange={(nextValue) => {
                set(nextValue);
                place('new');
              }}
            >
              <option value="">Pilih subpapan</option>
              {lanes
                .filter((l) => ids.every((id) => laneOf(p, id) !== l))
                .map((l) => (
                  <option key={laneKey(l)} value={laneKey(l)}>
                    {laneTitle(l)}
                  </option>
                ))}
              {ids.every((id) => laneOf(p, id)) && <option value="reserve">Cadangan</option>}
            </Choice>
          </label>
          {dest && (
            <label>
              Jadwal tujuan
              <Choice
                data-example="Belum terjadwal"
                aria-description="Tentukan posisi adegan di subpapan tujuan."
                value={to}
                onValueChange={place}
              >
                <option value="new">Akhiri hari baru bersama strip yang belum terjadwal</option>
                <option value="">Belum terjadwal</option>
                {days(p, dest).list.map((d) => (
                  <option key={d.boundary} value={d.boundary}>
                    Hari {d.day} · {calendarDate(d.date)}
                  </option>
                ))}
              </Choice>
            </label>
          )}
          {target && (
            <button
              aria-description="Pindahkan adegan terpilih dari subpapan asal. Periksa jadwal kedua tim setelahnya."
              className="solid"
              onClick={() => {
                change((q) => {
                  transfer(q, ids, target, to === 'new' ? '' : to, to === 'new');
                  if (dest) activateLane(q, target);
                }, 'Strip dipindahkan. Periksa ulang jam dan kendala di kedua unit.');
                pick(ids[0]);
              }}
            >
              Pindahkan ke {dest ? laneTitle(dest) : 'Cadangan'} <ArrowRight />
            </button>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          change((q) => {
            addLane(q, String(f.get('title')), String(f.get('date')));
          }, 'Subpapan dibuat. Pilih strip lalu buka Subpapan untuk memindahkannya.');
        }}
      >
        <strong>
          <CalendarBlank /> Tambah subpapan
        </strong>
        <div className="grid2">
          <label>
            Nama unit atau blok
            <input
              data-example="Unit kedua"
              aria-description="Beri nama yang mudah dibedakan, misalnya Unit kedua."
              name="title"
              required
              maxLength={38}
              placeholder="Unit kedua"
            />
          </label>
          <label>
            Tanggal mulai
            <input
              data-example="12 Januari 2027"
              aria-description="Tentukan tanggal mulai syuting tim ini."
              name="date"
              type="date"
              required
              defaultValue={iso(main.calendar.prodStart)}
            />
          </label>
        </div>
        <button
          aria-description="Tambahkan jadwal terpisah untuk tim yang bekerja paralel."
          className="solid"
        >
          <Plus /> Buat subpapan
        </button>
      </form>
    </>
  );
}
