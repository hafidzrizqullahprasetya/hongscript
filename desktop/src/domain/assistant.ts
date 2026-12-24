import { type Doc, prod, sheet, sheets, name, members } from './model.ts';
import { blockers, calls, days, dot, slots } from './schedule.ts';
import { propose } from './revisions.ts';
import { records, lexical } from './evidence.ts';
export const sources = records;
export function retrieve(p: Doc, ids: string[], q: string) {
  return lexical(records(p, ids), q);
}
const months =
  'januari februari maret april mei juni juli agustus september oktober november desember'.split(
    ' ',
  );
export function answer(p: Doc, sid: string, scope: string, q: string, allow = true) {
  const s = sheet(p, sid),
    day = days(p).list.find((d) => d.ids.includes(sid));
  const ids =
    scope === 'scene' ? [sid] : scope === 'day' ? (day?.ids ?? []) : sheets(p).map((x) => x.id);

  let text = q
    .toLowerCase()
    .trim()
    .replace(/[?!]+$/, '');
  if (day)
    text = text.replace(
      /^(ganti|ubah|geser|pindahkan) tanggal (ke|menjadi) /,
      '$1 hari ' + day.day + ' $2 ',
    );

  if (!allow) return { text: 'Akses dicabut.', refs: [] };
  const ref = sources(p, [sid]).slice(0, 1);
  if (day && /menetapkan|tetapkan revisi|revisi.*terhalang/.test(text)) {
    const checks = blockers(p, day.day);
    return {
      text:
        'Hari ' +
        day.day +
        ' · Draf ' +
        prod(p).revision +
        ' · ' +
        (checks.join('. ') || 'Tidak ada penghalang yang terdeteksi. Tinjau Call sheet.'),
      refs: ref,
    };
  }
  if (day && /sebelum (panggilan|jam) kru/.test(text)) {
    const crew = slots(p, day.day).cfg.crew;
    const early = calls(p, day.day).filter((c) => c.call < crew);
    return {
      text:
        'Kru umum ' +
        dot(crew) +
        '. ' +
        (early
          .map(
            (c) =>
              c.name +
              ' · mulai rias ' +
              dot(c.call) +
              (c.needsEarly && !c.transport.earlyReady ? ' · konfirmasi tim dan akses' : ''),
          )
          .join('. ') || 'Tidak ada rias lebih awal.'),
      refs: ref,
    };
  }
  const movement = text.match(
    /^(?:pindah(?:kan|no)?|geser) (?:scene |sc\. ?)?([a-z0-9]+) (?:ke|dadi) hari (\d+)$/,
  );
  if (movement) {
    const matches = sheets(p).filter(
      (x) => x.scenes.toLowerCase() === movement[1] && ids.includes(x.id),
    );
    const target = days(p).list.find((d) => d.day === +movement[2]);
    if (matches.length !== 1 || !target)
      return { text: 'Pilih satu scene dalam cakupan dan hari tujuan yang ada.', refs: [] };
    const row = matches[0];
    if (target.ids.includes(row.id)) return { text: 'Scene sudah berada di hari itu.', refs: [] };
    return {
      text:
        'Pindahkan ' +
        name(p, row.sequence) +
        ' / ' +
        row.scenes +
        ' ke akhir hari ' +
        target.day +
        '? Periksa panggilan kedua hari.',
      refs: sources(p, [row.id]).slice(0, 1),
      proposal: propose(p, { kind: 'move', sid: row.id, before: target.boundary, reserve: false }),
    };
  }
  if (
    day &&
    /masih|tetap|isih/.test(text) &&
    /datang|hadir|panggil|dipindah|pindah|teka/.test(text)
  ) {
    if (scope === 'scene')
      return { text: 'Pilih Hari aktif untuk memeriksa scene lain pada hari yang sama.', refs: [] };
    const remain = calls(p, day.day).filter(
      (c) => c.scenes.includes(sid) && c.scenes.some((id) => id !== sid),
    );
    const scenes = Array.from(new Set(remain.flatMap((c) => c.scenes.filter((id) => id !== sid))));
    return {
      text: remain.length
        ? remain
            .map(
              (c) =>
                c.name +
                ' tetap dibutuhkan di ' +
                c.scenes
                  .filter((k) => k !== sid)
                  .map((k) => name(p, sheet(p, k).sequence) + ' / ' + sheet(p, k).scenes)
                  .join(', '),
            )
            .join('. ')
        : 'Tidak ada pemain scene ini yang tercatat di scene lain pada hari yang sama.',
      refs: scenes.map((k) => records(p, [k])[0]),
    };
  }
  if (/^(pindah(kan)?|geser|ganti|ubah|pindahno)\b/.test(text)) {
    const parts = text.match(
      /^(?:pindah(?:kan|no)?|geser|ganti|ubah) (?:tanggal )?hari (\d+) (?:ke|dadi|menjadi) (\d{1,2}) ([a-z]+)(?: (\d{4}))?[.!]?$/,
    );
    if (!parts)
      return {
        text: 'Sebutkan hari dan tanggal lengkap, misalnya “Pindahkan hari 3 ke 3 November 2026”.',
        refs: [],
      };
    const d = days(p).list.find((d) => d.day === +parts[1]);
    if (!d) return { text: 'Hari syuting tidak ditemukan.', refs: [] };
    const date = [
      parts[4] || d.date.slice(0, 4),
      String(months.indexOf(parts[3]) + 1).padStart(2, '0'),
      parts[2].padStart(2, '0'),
    ].join('-');
    const stamp = new Date(date + 'T12:00:00Z');
    if (!Number.isFinite(+stamp) || stamp.toISOString().slice(0, 10) !== date)
      return { text: 'Tanggal tidak valid.', refs: [] };
    return {
      text:
        'Usulan hari ' +
        d.day +
        ' · ' +
        d.date +
        ' → ' +
        date +
        '. Tinjau kalender sebelum menerapkan.',
      refs: sources(p, d.ids),
      proposal: propose(p, { kind: 'date', day: d.day, date }),
    };
  }
  if (/dood|rekap hari/.test(text))
    return {
      text: 'Buka Cari perintah, ketik DOOD dan tekan Enter untuk melihat hari kerja pemain.',
      guide: 'DOOD',
      refs: [],
    };
  if (/sisip|pecah/.test(text))
    return {
      text: 'Gunakan satu nomor per adegan dalam setiap episode. Untuk sisipan baru, pilih Tambah adegan dan tentukan posisinya.',
      guide: 'Tambah adegan',
      refs: [],
    };
  if (/kirim|kirimno|terbitkan|hapus data/.test(text))
    return { text: 'Saya tidak mengirim atau menerbitkan dokumen.', refs: [] };
  if (/\b(wrap|kru masuk|crew call|kru teko|mulai syuting|jam syuting|jam kerja)\b/i.test(text)) {
    if (!day) return { text: 'Scene ini belum terjadwal.', refs: ref };
    const work = slots(p, day.day),
      slot = work.timed.find((x) => x.s.id === sid);
    return {
      text:
        'Hari ' +
        day.day +
        ' · ' +
        day.date +
        '. Kru masuk ' +
        dot(work.cfg.crew) +
        '. Scene ' +
        s.scenes +
        ' ' +
        dot(slot!.start) +
        ' – ' +
        dot(slot!.end) +
        '. Wrap ' +
        dot(work.wrap) +
        '.',
      refs: ref,
    };
  }
  if (day && /jemput|dijemput|panggilan|blocking|dipanggil/.test(text) && !/rias/.test(text)) {
    const crew = calls(p, day.day).filter((c) => c.scenes.includes(sid));
    const who = crew.filter(
      (c) =>
        text.includes(c.name.toLowerCase()) || (c.actor && text.includes(c.actor.toLowerCase())),
    );
    return {
      text:
        (who.length ? who : crew)
          .map(
            (c) =>
              c.name +
              ' · Jemput ' +
              (c.independent
                ? 'datang sendiri'
                : c.invalid
                  ? 'perlu dikonfirmasi'
                  : dot(c.pickup)) +
              ' · Panggilan ' +
              dot(c.call) +
              ' · Blocking ' +
              dot(c.block) +
              ' · Set ' +
              dot(c.on),
          )
          .join('\n') || 'Belum ada panggilan.',
      refs: ref,
    };
  }
  if (/\b(pemain|cast|pemaine|pemainge)\b/.test(text) && !/rias/.test(text)) {
    const rows = sheets(p).filter((sh) => ids.includes(sh.id));
    const people = Array.from(
      new Set(
        rows.flatMap((sh) =>
          members(sh).filter(
            (x) => p.contents.category[p.contents.element[x].category_id].code === 'castMember',
          ),
        ),
      ),
    );
    return {
      text:
        people
          .map((k) =>
            [name(p, k), p.contents.element[k].properties.actor].filter(Boolean).join(' · '),
          )
          .join('\n') || 'Pemain belum ditentukan.',
      refs: rows
        .filter((r) => people.some((k) => r.elements[k]))
        .map((sh) => records(p, [sh.id])[0]),
    };
  }
  if (day && /rias|prostetik|bentrok/.test(text)) {
    const c = calls(p, day.day).find(
      (x) => x.scenes.includes(sid) && x.uses.some((u) => u.use.department === 'Makeup FX'),
    );
    if (c)
      return {
        text:
          c.name +
          ' · Rias ' +
          dot(c.call) +
          ' – ' +
          dot(c.end) +
          '. Blocking ' +
          dot(c.block) +
          '. ' +
          (c.late ? 'Kurang ' + c.late + ' menit. ' : 'Sisa ' + (c.block - c.end) + ' menit. ') +
          'Paling lambat mulai ' +
          dot(c.latestStart) +
          ' sebelum memperhitungkan perjalanan. ' +
          (c.invalid
            ? c.independent
              ? 'Periksa jam tiba. '
              : 'Jemput lama tidak berlaku. '
            : '') +
          (p.contents.meta.days[day.day]?.note || ''),
        refs: ref,
      };
  }
  if (/catatan continuity/.test(text))
    return { text: s.comments || 'Belum ada catatan.', refs: ref };
  const hits = retrieve(p, ids, text).slice(0, 3);
  return {
    retrieval: true as const,
    text: hits.length ? hits[0].text : 'Bukti belum ditemukan dalam cakupan ini.',
    refs: hits,
  };
}
export function suggestions(p: Doc, id: string) {
  const s = sheet(p, id),
    prev = sheets(p)[sheets(p).indexOf(s) - 1],
    out: { key: string; reason: string; a: string; b: string }[] = [];
  if (prev && prev.set === s.set && prev.scriptDay === s.scriptDay) {
    for (const k of members(prev))
      if (
        !s.elements[k] &&
        p.contents.category[p.contents.element[k].category_id].code === 'castMember'
      )
        out.push({
          key: k,
          reason: name(p, k) + ' mungkin masih di set',
          a: prev.scenes + ' · ' + prev.synopsis,
          b: s.scenes + ' · ' + s.synopsis,
        });
  }
  const rule = prod(p).details[id].shared;
  if (/(hindari|dilarang|jangan|tanpa).*hijau/i.test(rule)) {
    for (const k of members(s))
      if (
        /hijau/i.test(name(p, k)) &&
        p.contents.category[p.contents.element[k].category_id].name === 'Kostum'
      )
        out.push({
          key: k,
          reason: 'Periksa kostum terhadap aturan warna',
          a: rule,
          b: name(p, k),
        });
  }
  return out;
}
