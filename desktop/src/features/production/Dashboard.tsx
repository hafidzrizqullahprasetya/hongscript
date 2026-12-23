import { useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Clock,
  FilmSlate,
  MapPin,
  UsersThree,
  WarningCircle,
  ArrowRight,
} from '@phosphor-icons/react';
import { Button } from '../../components/ui/button';
import { type View, label, duration, sceneCode } from '../../lib/data';
import { calendarDate, days, dot } from '../../domain/schedule';
import { prod } from '../../domain/model';
import type { ShootDay } from '../planner/types';

export function DayPicker({
  list,
  day,
  choose,
}: {
  list: ShootDay[];
  day: ShootDay;
  choose: (d: ShootDay) => void;
}) {
  const i = list.indexOf(day);
  return (
    <div className="day-picker">
      <Button
        variant="ghost"
        size="icon"
        disabled={!list[i - 1]}
        aria-label="Hari sebelumnya"
        aria-description="Lihat hari syuting sebelumnya."
        onClick={() => choose(list[i - 1])}
      >
        <CaretLeft />
      </Button>
      <select
        aria-label="Hari syuting"
        aria-description="Pilih tanggal untuk melihat jadwal dan panggilan."
        data-example="Hari 3"
        value={i}
        onChange={(e) => choose(list[Number(e.target.value)])}
      >
        {list.map((d, index) => (
          <option key={d.boundary} value={index}>
            Hari {d.day} · {calendarDate(d.date)}
          </option>
        ))}
      </select>
      <Button
        variant="ghost"
        size="icon"
        disabled={!list[i + 1]}
        aria-label="Hari berikutnya"
        aria-description="Lihat hari syuting selanjutnya."
        onClick={() => choose(list[i + 1])}
      >
        <CaretRight />
      </Button>
    </div>
  );
}

export function PanelTitle({
  title,
  action,
  onClick,
}: {
  title: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      {action && onClick && (
        <Button
          variant="ghost"
          size="sm"
          className="px-1 text-[var(--hf-text)]"
          aria-description={'Buka ' + action + ' untuk proyek ini.'}
          onClick={onClick}
        >
          {action} <ArrowUpRight />
        </Button>
      )}
    </div>
  );
}

function Meter({
  label,
  count,
  total,
  caption,
}: {
  label: string;
  count: number;
  total: number;
  caption: string;
}) {
  const percent = total ? Math.round((100 * count) / total) : 0;
  return (
    <section className="dash-panel dash-stat">
      <h2>{label}</h2>
      <div>
        <strong>
          {count}
          <small> / {total}</small>
        </strong>
        <span>{caption}</span>
      </div>
      <div className="dash-meter" aria-hidden="true">
        <div style={{ width: percent + '%' }} />
      </div>
    </section>
  );
}

type DashboardProps = {
  v: View;
  selected: string;
  choose: (d: ShootDay) => void;
  children?: ReactNode;
  action?: () => void;
  seeCast?: () => void;
  seeScene?: (id: string) => void;
  seeBoard?: () => void;
};
export function Dashboard({
  v,
  selected,
  choose,
  children,
  action,
  seeCast,
  seeScene,
  seeBoard,
}: DashboardProps) {
  const { list, unscheduled, reserve } = days(v.source);
  const [metric, setMetric] = useState('Jam kerja');
  const pr = prod(v.source);
  const day = list.find((d) => d.date === selected) ?? list[0];
  const call = v.calls.find((c) => c.day === day?.day);
  const scenes = v.scenes.filter((s) => s.slot && s.slot.day === day?.day);
  const first = scenes[0];
  const scheduled = list.reduce((n, d) => n + d.ids.length, 0);
  const total = scheduled + unscheduled.length + reserve.length;
  const published = new Set(pr.archives?.map((a) => a.day + '/' + a.docs[0]?.crew?.date));
  const data = list.map((d, i) => ({
    ...d,
    amount: metric === 'Jam kerja' ? v.calls[i].wrap - v.calls[i].crew : d.ids.length,
  }));
  const peak = data.reduce((n, d) => Math.max(n, d.amount), 1);
  const groups = [...new Set(scenes.flatMap((s) => s.groups.map((g) => g.label)))];
  const sets = new Set(scenes.map((s) => s.set).filter(Boolean));
  const time = dot;
  if (!list.length) {
    const active = new Set([...unscheduled, ...reserve]);
    const pending = v.scenes.filter((row) => active.has(row.id));
    const ready = pending.filter((row) => row.minutes > 0).length;
    const places = new Set(pending.map((row) => row.set).filter(Boolean));
    return (
      <div className="production-grid preparing">
        <Meter
          label="Adegan dengan durasi"
          count={ready}
          total={total}
          caption={total - ready + ' perlu durasi'}
        />
        <Meter
          label="Adegan di papan utama"
          count={unscheduled.length}
          total={total}
          caption={reserve.length + ' cadangan'}
        />
        <section className="dash-panel dash-call">
          <h2>Persiapan syuting</h2>
          <div className="call-number">{total} adegan</div>
          <p>{places.size} set dalam naskah</p>
          <ol className="prep-steps">
            <li>Periksa durasi dan elemen di Breakdown.</li>
            <li>Urutkan adegan di Papan lalu pilih Akhiri hari.</li>
            <li>Periksa jam panggilan di Call Sheet.</li>
          </ol>
          {seeBoard && (
            <Button
              variant="ghost"
              className="bg-white text-[var(--hf-text)] hover:bg-[var(--sk-accent-tint)]"
              aria-description="Susun hari syuting pertama di papan."
              onClick={seeBoard}
            >
              Susun hari syuting
              <ArrowRight />
            </Button>
          )}
        </section>
        <section className="dash-panel dash-agenda">
          <PanelTitle title="Adegan sebelum penjadwalan" action="Papan" onClick={seeBoard} />
          <div className="scene-lines">
            {pending.map((row) => (
              <div key={row.id} className="scene-line">
                <span className="scene-index">{sceneCode(row)}</span>
                <div>
                  <b>{label(row)}</b>
                  <small>{[row.ep, row.ie, row.time].filter(Boolean).join(' · ')}</small>
                </div>
                <span>
                  {row.reserve
                    ? 'Cadangan'
                    : row.minutes
                      ? duration(row.minutes)
                      : 'Durasi belum diisi'}
                </span>
                {seeScene && (
                  <Button
                    size="sm"
                    aria-description="Buka breakdown adegan ini."
                    onClick={() => seeScene(row.id)}
                  >
                    Rincian
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
        <aside className="dash-extra">{children}</aside>
      </div>
    );
  }
  return (
    <div className="production-grid">
      <Meter
        label="Adegan terjadwal"
        count={scheduled}
        total={total}
        caption={unscheduled.length + ' belum dijadwalkan'}
      />
      <Meter
        label="Call sheet ditetapkan"
        count={list.filter((d) => published.has(d.day + '/' + d.date)).length}
        total={list.length}
        caption={list.length + ' hari syuting'}
      />
      <section className="dash-panel dash-call">
        <div className="flex items-center justify-between gap-2">
          <h2>Call Sheet</h2>
          <CalendarBlank size={21} />
        </div>
        {day && call ? (
          <>
            <div className="call-number">Hari {String(day.day).padStart(2, '0')}</div>
            <p>{calendarDate(day.date)}</p>
            <div className="call-times">
              <div>
                <span>Kru hadir</span>
                <strong>{first ? time(call.crew) : '—'}</strong>
              </div>
              <div>
                <span>Adegan pertama</span>
                <strong>{first?.slot && first.minutes ? time(first.slot.start) : '—'}</strong>
              </div>
              <div>
                <span>Wrap</span>
                <strong>{first ? time(call.wrap) : '—'}</strong>
              </div>
            </div>
            <p className="call-location">
              <MapPin weight="fill" />
              {first?.place || 'Lokasi belum diisi'} · {pr.zone || 'Cek zona'}
            </p>
          </>
        ) : (
          <p className="my-auto">Tentukan hari syuting di Papan untuk melihat jam hadir.</p>
        )}
        {action && (
          <Button
            className="call-open bg-white text-[var(--hf-text)] justify-between hover:bg-[var(--sk-accent-tint)]"
            variant="ghost"
            aria-description="Periksa jam hadir, adegan, dan lembar tiap penerima."
            onClick={action}
          >
            Buka Call Sheet <ArrowRight />
          </Button>
        )}
      </section>
      <section className="dash-panel dash-agenda">
        <PanelTitle title="Urutan syuting" action="Papan" onClick={seeBoard} />
        {scenes.length ? (
          <div className="scene-lines">
            {scenes.map((s) => {
              const content = (
                <>
                  <time>{s.slot && s.minutes ? time(s.slot.start) : '—'}</time>
                  <span className="scene-index">{sceneCode(s)}</span>
                  <div>
                    <b>{label(s)}</b>
                    <small>{[s.ep, s.ie, s.time, s.story].filter(Boolean).join(' · ')}</small>
                  </div>
                  <span>{s.minutes ? duration(s.minutes) : 'Isi durasi'}</span>
                </>
              );
              return seeScene ? (
                <button
                  className="scene-line"
                  key={s.id}
                  aria-description="Periksa breakdown dan kebutuhan adegan ini."
                  onClick={() => seeScene(s.id)}
                >
                  {content}
                </button>
              ) : (
                <div key={s.id} className="scene-line">
                  {content}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="dash-empty">Belum ada adegan untuk hari ini.</p>
        )}
      </section>
      <section className="dash-panel dash-cast">
        <PanelTitle title="Panggilan pemain" action="DOOD" onClick={seeCast} />
        {call?.cast.length ? (
          <div className="cast-list">
            <div className="cast-row cast-heading">
              <span>Karakter</span>
              <span>Rias</span>
              <span>Di set</span>
            </div>
            {call.cast.map((c) => (
              <div className="cast-row" key={c.id}>
                <b>
                  {c.name}
                  {!!c.late && <WarningCircle aria-label="Rias melewati blocking" />}
                </b>
                <time>{time(c.call)}</time>
                <time>{time(c.on)}</time>
              </div>
            ))}
          </div>
        ) : (
          <p className="dash-empty">Belum ada pemain yang dijadwalkan.</p>
        )}
      </section>
      <section className="dash-panel dash-load">
        <div className="panel-title">
          <h2>Beban syuting</h2>
          <select
            aria-description="Bandingkan perkiraan kerja kru atau jumlah adegan per hari."
            aria-label="Ukuran beban syuting"
            data-example="Jumlah adegan"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            <option>Jam kerja</option>
            <option>Jumlah adegan</option>
          </select>
        </div>
        {data.length ? (
          <div className="load-chart">
            {data.map((d) => {
              const text = metric === 'Jam kerja' ? duration(d.amount) : d.amount + ' adegan';
              return (
                <button
                  type="button"
                  key={d.boundary}
                  aria-pressed={d.date === day.date}
                  title={calendarDate(d.date) + ' · ' + text}
                  aria-label={'Hari ' + d.day + ', ' + text}
                  aria-description="Pilih hari ini untuk memeriksa jadwal dan pemain."
                  onClick={() => choose(list[d.day - 1])}
                >
                  <span>{metric === 'Jam kerja' ? text : d.amount}</span>
                  <i aria-hidden="true">
                    <b style={{ height: (100 * d.amount) / peak + '%' }} />
                  </i>
                  H{d.day}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="dash-empty">Grafik tersedia setelah hari pertama dijadwalkan.</p>
        )}
      </section>
      <aside className="dash-extra">
        {children}
        <div className="dash-panel dash-summary">
          <h2>{day ? 'Kebutuhan hari ' + day.day : 'Kebutuhan harian'}</h2>
          <p>
            <FilmSlate />
            {scenes.length} adegan · {sets.size} set
          </p>
          <p>
            <UsersThree />
            {groups.length} departemen
          </p>
          <p>
            <Clock />
            {first && call ? duration(call.wrap - call.crew) : '—'} kerja kru
          </p>
        </div>
      </aside>
    </div>
  );
}
