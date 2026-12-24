import { compact, eventNames } from '../planning.ts';
import { checkDate } from '../projects.ts';
import { readDate } from './hongAgent.ts';
import { castIds, durationLabel, minutes, name, prod, sheet, type Doc } from '../model.ts';
import {
  board,
  laneTitle,
  planningIssues,
  calendarDate,
  datedTime,
  dayOffset,
  days,
  slots,
} from '../schedule.ts';
import type { Reply } from './hongAgent.ts';

const zones = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };

export function dayReply(
  p: Doc,
  sid: string | undefined,
  target: string,
  preview: boolean,
  now = new Date(),
): Reply {
  const board = days(p).list;
  if (!board.length)
    return {
      text: 'Belum ada hari syuting di papan ini. Susun jadwal atau tutup hari pertama di Papan.',
    };
  const zone = prod(p).zone;
  const today = now.toLocaleDateString('sv-SE', { timeZone: zone && zones[zone] });
  const date = target === 'today' ? today : target === 'tomorrow' ? dayOffset(today, 1440) : target;
  const selected = board.find((d) => sid && d.ids.includes(sid));
  let day =
    target === 'selected' ? selected : board.find((d) => d.date === date || String(d.day) === target);
  const lines: string[] = [];
  if (!day) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      dayOffset(date, 0) !== date
    )
      return {
        text:
          target === 'selected'
            ? 'Adegan aktif belum terjadwal. Coba tulis “Breakdown hari 1”.'
            : 'Hari itu tidak ada di papan. Pilih hari 1 sampai ' + board.length + '.',
      };
    lines.push('Tidak ada jadwal syuting pada ' + calendarDate(date) + '.');
    if (target !== 'today' || !selected) return { text: lines.join('') };
    day = selected;
    lines.push('Berikut jadwal untuk adegan yang sedang kamu lihat.');
  }
  const { timed, cfg, wrap } = slots(p, day.day);
  const time = (value: number) => datedTime(day.date, value);
  lines.push('## Hari ' + day.day + ' · ' + calendarDate(day.date) + (preview ? ' (pratinjau)' : ''));
  if (timed.length) {
    lines.push(
      '**' +
        timed.length +
        ' adegan** · Kru ' +
        time(cfg.crew) +
        ' · Selesai ' +
        time(wrap) +
        (zone ? ' ' + zone : ' (zona waktu belum diatur)'),
    );
  } else lines.push('Belum ada adegan pada hari ini.');
  if (timed.length) lines.push('| Waktu | Adegan | Lokasi & pemain |','| --- | --- | --- |');
  const cell = (value:string) => value.replace(/[|\r\n]/g,' ');
  for (const { s, start, end } of timed) {
    const cast = castIds(p, s)
      .map((id) => name(p, id))
      .filter(Boolean);
    const details = [name(p, s.location), name(p, s.unit), cast.length && cast.join(', ')]
      .filter(Boolean)
      .join(' · ');
    const title = ['Adegan ' + s.scenes, name(p, s.set)].filter(Boolean).join(' · ');
    const row = '| '+time(start)+'–'+time(end)+' · '+durationLabel(minutes(s))+' | '+cell(title)+' | '+cell(details || '—')+' |';
    if (lines.join('\n').length + row.length > 5800) {
      lines.push('Buka Kalender untuk melihat seluruh jadwal.');
      break;
    }
    lines.push(row);
  }
  return {
    text: lines.join('\n'),
    ...(preview
      ? {}
      : {
          label: 'Buka Kalender',
          action: { kind: 'page', page: 'Kalender', sid: day.ids[0] } as const,
        }),
  };
}

// Calendar events exist independently of shooting days. Read both from the
// active lane, including when the project has no day boundaries yet.
export function agendaReply(p: Doc, target: string, preview = false, now = new Date()): Reply {
  const zone = prod(p).zone;
  const today = now.toLocaleDateString('sv-SE', { timeZone: zone && zones[zone] });
  const date = target === 'today' ? today : target === 'tomorrow' ? dayOffset(today, 1440) : target;
  checkDate(date);
  const key = compact(date);
  const cal = board(p).main.calendar;
  const events = cal.events.filter((e) => e.startDate <= key && e.endDate >= key);
  const unavailable = Object.values(p.contents.redflag).filter(
    (f) => f.startDate <= key && f.endDate >= key,
  );
  const day = days(p).list.find((d) => d.date === date);
  const lines = [
    '## ' + calendarDate(date) + (zone ? ' · ' + zone : '') + (preview ? ' (pratinjau)' : ''),
  ];
  if (events.length) {
    lines.push('### Agenda');
    for (const event of events.slice(0, 15)) {
      const people = event.elements.map((id) => name(p, id)).filter(Boolean);
      const title = event.note || eventNames[event.type] || 'Kegiatan';
      const detail = [
        event.note && event.type !== 'other' ? eventNames[event.type] : '',
        people.join(', '),
      ]
        .filter(Boolean)
        .join(' · ');
      lines.push('- **' + title.slice(0, 150) + '**' + (detail ? ': ' + detail.slice(0, 100) : ''));
    }
    if (events.length > 15) lines.push('Buka Kalender untuk melihat semua agenda.');
  } else lines.push('Belum ada agenda di Kalender untuk tanggal ini.');
  if (day) {
    const { timed, cfg, wrap } = slots(p, day.day);
    lines.push(
      '### Syuting hari ' + day.day,
      timed.length
        ? timed.length + ' adegan · ' + datedTime(date, cfg.crew) + '–' + datedTime(date, wrap)
        : 'Belum ada adegan.',
    );
    for (const { s, start } of timed.slice(0, 8))
      lines.push(
        '- **' +
          datedTime(date, start) +
          '** · Adegan ' +
          s.scenes +
          ' · ' +
          name(p, s.set).slice(0, 76),
      );
    if (timed.length > 8) lines.push('Lihat ' + (timed.length - 8) + ' adegan lainnya di Kalender.');
  } else lines.push('Tidak ada syuting terjadwal.');
  if (unavailable.length)
    lines.push(
      '### Tidak tersedia',
      unavailable
        .map((f) => name(p, f.elementId))
        .join(', ')
        .slice(0, 360),
    );
  return {
    text: lines.join('\n'),
    ...(!preview
      ? { label: 'Buka Kalender', action: { kind: 'page' as const, page: 'Kalender' as const, date } }
      : {}),
  };
}

export function boardReply(p: Doc, preview = false): Reply {
  const { list, unscheduled, reserve } = days(p);
  const scheduled = list.flatMap((d) => d.ids);
  const total = scheduled.reduce((sum, id) => sum + minutes(sheet(p, id)), 0);
  const issues = list.reduce((sum, d) => sum + planningIssues(p, d.day).length, 0);
  const sceneNumbers = (ids: string[]) =>
    ids
      .slice(0, 10)
      .map((id) => sheet(p, id).scenes)
      .join(', ') + (ids.length > 10 ? ' …' : '');
  const lines = [
    '## ' + board(p).container.name + ' · ' + laneTitle(board(p).main) + (preview ? ' (pratinjau)' : ''),
    '**' +
      scheduled.length +
      ' adegan terjadwal** · ' +
      list.length +
      ' hari syuting' +
      (total ? ' · ' + durationLabel(total) : ''),
  ];
  if (list.length) {
    lines.push('### Urutan syuting');
    for (const day of list.slice(0, 7))
      lines.push(
        '- **Hari ' +
          day.day +
          '** · ' +
          calendarDate(day.date) +
          ': ' +
          (day.ids.length ? 'Adegan ' + sceneNumbers(day.ids) : 'Kosong'),
      );
    if (list.length > 7) lines.push('Lihat ' + (list.length - 7) + ' hari berikutnya di Papan.');
  }
  lines.push(
    '### Status papan',
    '- **Belum terjadwal** · ' +
      unscheduled.length +
      ' adegan' +
      (unscheduled.length ? ' (' + sceneNumbers(unscheduled) + ')' : ''),
    '- **Cadangan** · ' +
      reserve.length +
      ' adegan' +
      (reserve.length ? ' (' + sceneNumbers(reserve) + ')' : ''),
    '- **Kendala jadwal** · ' + issues,
  );
  if (issues) lines.push('Ketik **Cek bentrok** untuk melihat rinciannya.');
  return { text: lines.join('\n') };
}

// Match read-only requests before filling slots, including informal spacing.
// Never reinterpret a mutation or a compound task as a lookup.
export function draftLookup(input: string, previous?: string) {
  const text = input
    .toLowerCase()
    .trim()
    .replace(/\bdipapan\b/g, 'di papan')
    .replace(/\bdikalender\b/g, 'di kalender');
  if (
    /\b(?:buat\w*|atur|bikin\w*|tambah\w*|ubah\w*|hapus\w*|pindah\w*|ganti|buka\w*|susun|kirim|unduh|ekspor|siapkan|cara|fungsi\w*|untuk apa|jelaskan|dan kemudian|lalu|laporan|pdf|excel|csv)\b/.test(
      text,
    )
  )
    return;
  const agenda = /\b(?:agenda\w*|kegiatan\w*|acara\w*|kalender)\b/.test(text);
  const date =
    readDate(text) ||
    (/\bbesok\b/.test(text) ? 'tomorrow' : /\b(?:hari ini|sekarang)\b/.test(text) ? 'today' : undefined);
  const follow =
    date &&
    previous &&
    /\b(?:agenda\w*|kegiatan\w*|acara\w*|kalender)\b/i.test(previous) &&
    /^(?:(?:kalau|kalo|terus|dan|yang|untuk) )?(?:besok|hari ini|\d)/.test(text);
  if (
    follow ||
    (date && /^(?:hari ini|besok) ada apa(?: aja| saja)?[?!. ]*$/.test(text)) ||
    (agenda &&
      (date || /\b(?:ada apa|apa aja|apa saja|apa hari ini|cek agenda|lihat agenda)\b/.test(text)))
  )
    return { kind: 'agenda' as const, date: date ?? 'today' };
  if (
    /\b(?:papan\w*|stripboard)\b/.test(text) &&
    /\b(?:ada apa|apa aja|apa saja|isi\w*|ringkas\w*|rangkuman|berapa|status|cek papan|lihat papan)\b/.test(
      text,
    ) &&
    !date
  )
    return { kind: 'board' as const };
}
