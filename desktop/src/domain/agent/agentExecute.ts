import {
  castIds,
  category,
  minutes,
  prod,
  setUse,
  sheet,
  sheets,
  split,
  update,
  type Doc,
} from '../model.ts';
import {
  addBanner,
  addEvent,
  assignUnit,
  attach,
  categoryIds,
  duplicateSheet,
  eventNames,
  iso,
  saveBoard,
  sortFields,
} from '../planning.ts';
import { element } from '../projects.ts';
import { symbols } from '../planReports.ts';
import { board, days, calendarDate } from '../schedule.ts';
import { addLane } from '../lanes.ts';
import { mergeElements, renumber } from '../catalog.ts';
import { nextNumber } from './hongAgent.ts';
import { preview, propose, type Operation } from '../revisions.ts';
import { operations, type Call } from './agentActions.ts';

export type Focus = { cid: string; ids: string[] };
const key = (s: string) => s.trim().toLowerCase();
function required(s: string, label: string) {
  if (!s.trim() || s.trim().length > 100 || /^(?:null|undefined|n\/a|-)$/i.test(s.trim()))
    throw Error('Sebutkan ' + label + ' (maksimal 100 karakter).');
  return s.trim();
}
function names(s: string) {
  const list = [...new Set(s.split('|').map((n) => required(n, 'nama elemen')))];
  if (list.length > 12) throw Error('Gunakan paling banyak 12 nama per langkah.');
  return list;
}
function group(p: Doc, text: string) {
  const term = key(text);
  const label = /^(karakter|tokoh|cast|aktor|pemeran)$/.test(term)
    ? 'pemain'
    : /^(props?|property|barang)$/.test(term)
      ? 'properti'
      : term;
  const cid = categoryIds(p).find((id) => key(p.contents.category[id].name) === label);
  if (!cid) throw Error('Sebutkan kategori yang ada, misalnya Properti, Kostum atau Pemain.');
  return cid;
}
function find(p: Doc, label: string) {
  const matches = Object.values(p.contents.element).filter((e) => key(e.name) === key(label));
  if (matches.length !== 1)
    throw Error('Perlu satu elemen bernama “' + label + '”. Periksa ejaan atau nama ganda.');
  return matches[0];
}
function scene(p: Doc, no: string, current?: string) {
  if (current && /^(ini|aktif)$/i.test(no)) return sheet(p, current);
  const matches = sheets(p).filter((s) => key(s.scenes) === key(no));
  if (matches.length !== 1)
    throw Error('Sebutkan nomor adegan yang unik atau pilih adegannya lalu tulis “adegan ini”.');
  return matches[0];
}
function usable(p: Doc, id: string) {
  const code = category(p, id).code;
  if (code && code !== 'castMember') throw Error('Ubah isian adegan untuk kategori ini.');
  return id;
}
export function attachRemembered(p: Doc, sid: string | undefined, focus: Focus, target: string) {
  const row = scene(p, target, sid);
  return update(p, (q) => {
    for (const id of focus.ids) attach(q, row.id, usable(q, id));
  });
}
export function execute(p: Doc, sid: string | undefined, call: Call) {
  let focus: Focus | undefined;
  let direct = false;
  let created = '';
  let note: string = operations[call.name][0];
  function schedule(op: Operation) {
    return preview(p, propose(p, op), true, 'schedule').next;
  }
  function run() {
    const cal = board(p).main.calendar;
    if (call.name === 'pulihkan_papan') {
      const saved = prod(p).boards?.find((item) => key(item.title) === key(call.nama));
      if (!saved) throw Error('Papan tersimpan tidak ditemukan.');
      note += ' · ' + saved.title;
      return schedule({ kind: 'restore', id: saved.id });
    }
    if (call.name === 'pindah_strip') {
      const ids = names(call.adegan).map((no) => scene(p, no, sid).id);
      const day = days(p).list.find((d) => String(d.day) === call.tujuan);
      if (!day && !['bebas', 'cadangan'].includes(call.tujuan))
        throw Error('Pilih hari syuting, cadangan atau belum terjadwal.');
      note += ' · ' + call.adegan + ' → ' + (day ? 'Hari ' + day.day : call.tujuan);
      return schedule({
        kind: 'many',
        ids,
        before: day?.boundary ?? '',
        reserve: call.tujuan === 'cadangan',
      });
    }
    if (call.name === 'tutup_hari') {
      const row = scene(p, call.adegan, sid);
      note += ' ' + row.scenes;
      return schedule({ kind: 'break', sid: row.id, start: call.tanggal });
    }
    if (call.name === 'kalender') {
      if (!['workday', 'offday', 'travel', 'hold'].includes(call.jenis))
        throw Error('Periksa jenis hari.');
      note += ' · ' + call.tanggal + ' · ' + call.jenis;
      return schedule({
        kind: 'calendar',
        date: call.tanggal,
        value: call.jenis,
        week: cal.daysOff,
        start: '',
      });
    }
    if (call.name === 'urutkan') {
      if (!Object.hasOwn(sortFields, call.kolom) || !['asc', 'desc'].includes(call.arah))
        throw Error('Periksa urutan strip.');
      const field = call.kolom as keyof typeof sortFields;
      note += ' · ' + sortFields[field] + (call.arah === 'desc' ? ' menurun' : ' menaik');
      return schedule({
        kind: 'sort',
        scope: 'all',
        day: 0,
        rules: [{ key: field, desc: call.arah === 'desc' }],
      });
    }
    const next = update(p, (q) => {
      const pr = prod(q);
      const name = 'nama' in call && call.name !== 'buat_elemen' ? required(call.nama, 'nama') : '';
      const row = () => scene(q, 'adegan' in call ? call.adegan : '', sid);
      if (name) note += ' · ' + name;
      switch (call.name) {
        case 'ganti_teks': {
          const field = call.kolom;
          if (field !== 'synopsis' && field !== 'set' && field !== 'location')
            throw Error('Pilih sinopsis, set atau lokasi.');
          const match = required(call.cari, 'teks yang dicari');
          const replacement = required(call.ganti, 'pengganti');
          const targets = call.adegan === 'semua' ? sheets(q) : [row()];
          let count = 0;
          for (const r of targets) {
            const original = field === 'synopsis' ? r.synopsis : q.contents.element[r[field]]?.name;
            if (!original?.includes(match)) continue;
            const value = original.replaceAll(match, () => replacement);
            if (field === 'synopsis') r.synopsis = value;
            else r[field] = element(q, q.contents.element[r[field]].category_id, value);
            count++;
          }
          if (!count) throw Error('Teks pencarian tidak ditemukan.');
          note += ' · ' + match + ' → ' + replacement + ' · ' + count + ' adegan';
          break;
        }
        case 'kode_dood': {
          const code = call.kode.toUpperCase(),
            value = call.baru.toUpperCase();
          if (
            !Object.hasOwn(symbols, code) ||
            !/^[A-Z0-9]{1,4}$/.test(value) ||
            Object.keys(symbols).some((k) => k !== code && (pr.codes?.[k] || k) === value)
          )
            throw Error('Pilih kode DOOD yang unik, maksimal empat huruf atau angka.');
          (pr.codes ??= {})[code] = value;
          note += ' · ' + symbols[code] + ' → ' + value;
          break;
        }
        case 'buat_kategori': {
          const cid = crypto.randomUUID();
          if (categoryIds(q).some((k) => key(q.contents.category[k].name) === key(name)))
            throw Error('Kategori ini sudah ada.');
          q.contents.category[cid] = { id: cid, name, sortOrder: categoryIds(q).length + 1 };
          focus = { cid, ids: [] };
          direct = true;
          break;
        }
        case 'buat_elemen':
        case 'buat_unit': {
          const cid = group(q, call.name === 'buat_unit' ? 'Unit' : call.kategori);
          const ids = [...new Set(names(call.nama).map((label) => element(q, cid, label)))];
          focus = { cid, ids };
          const added = ids.filter((id) => !p.contents.element[id]);
          note =
            q.contents.category[cid].name +
            ' · ' +
            ids.map((id) => q.contents.element[id].name).join(', ') +
            ' · ' +
            added.length +
            ' baru' +
            (ids.length > added.length ? ', ' + (ids.length - added.length) + ' sudah ada' : '');
          if (call.adegan) {
            const target = row();
            if (call.name === 'buat_unit') assignUnit(q, [target.id], name);
            else for (const id of ids) attach(q, target.id, usable(q, id));
            note += ' · adegan ' + target.scenes;
          } else direct = true;
          break;
        }
        case 'tautkan_elemen':
        case 'jumlah': {
          const target = row();
          const id = usable(q, find(q, name).id);
          attach(q, target.id, id);
          if (call.name === 'jumlah') {
            setUse(q, target.id, id, {
              ...pr.details[target.id].uses[id],
              quantity: Number(call.jumlah),
            });
            note += ' × ' + call.jumlah;
          }
          note += ' · adegan ' + target.scenes;
          break;
        }
        case 'kebutuhan': {
          const id = usable(q, find(q, name).id);
          const target = usable(q, find(q, call.kebutuhan).id);
          if (target === id) throw Error('Pilih kebutuhan yang berbeda.');
          const links = (pr.links ??= {});
          links[id] = [...new Set([...(links[id] ?? []), target])];
          note += ' → ' + call.kebutuhan;
          break;
        }
        case 'ubah_elemen': {
          const item = find(q, name);
          const value = required(call.baru, 'nama baru');
          if (
            Object.values(q.contents.element).some(
              (e) =>
                e.id !== item.id && e.category_id === item.category_id && key(e.name) === key(value),
            )
          )
            throw Error('Nama elemen itu sudah ada.');
          item.name = value;
          note += ' → ' + value;
          break;
        }
        case 'nomor_id':
          renumber(q, group(q, call.kategori));
          note += ' · ' + call.kategori;
          break;
        case 'gabung_elemen':
          mergeElements(q, find(q, name).id, find(q, call.tujuan).id);
          note += ' → ' + call.tujuan;
          break;
        case 'buat_papan':
          saveBoard(q, name);
          direct = true;
          break;
        case 'buat_subpapan':
          addLane(q, name, call.tanggal || iso(cal.prodStart));
          note += ' · ' + (call.tanggal || iso(cal.prodStart));
          break;
        case 'buat_banner':
          addBanner(q, row().id, name, Number(call.menit));
          note += ' · sebelum adegan ' + row().scenes + ' · ' + Number(call.menit) + ' menit';
          break;
        case 'batas':
        case 'buat_agenda': {
          const flag = call.name === 'batas';
          if (!flag && !Object.hasOwn(eventNames, call.jenis)) throw Error('Periksa jenis agenda.');
          const ids = flag
            ? [find(q, name).id]
            : call.peserta
              ? names(call.peserta).map((n) => find(q, n).id)
              : [];
          addEvent(
            q,
            flag ? 'flag' : call.jenis,
            call.tanggal,
            call.akhir || call.tanggal,
            ids,
            flag ? '' : name,
          );
          note +=
            ' · ' +
            calendarDate(call.tanggal) +
            (call.akhir ? ' – ' + calendarDate(call.akhir) : '') +
            (!flag && call.peserta ? ' · ' + call.peserta : '');
          break;
        }
        case 'dood':
          if (!['name', 'work', 'hold'].includes(call.kolom)) throw Error('Periksa urutan DOOD.');
          pr.doodSort = [call.kolom];
          note += ' · ' + call.kolom;
          break;
        case 'duplikat': {
          const no = call.nomor || nextNumber(q);
          created = duplicateSheet(q, row().id, no);
          note += ' ' + row().scenes + ' → ' + no;
          break;
        }
        case 'pecah': {
          const r = row(),
            duration = minutes(r);
          const part = (n: number, i: number) => Math.floor(n / 3) + Number(i < n % 3);
          split(
            q,
            r.id,
            ['A', 'B', 'C'].map((letter, i) => ({
              no: r.scenes + letter,
              eighths: part(r.eigths, i),
              minutes: part(duration, i),
              set: r.set,
              cast: castIds(q, r),
            })),
          );
          note += ' · ' + r.scenes;
          break;
        }
        case 'info': {
          const id = row().id;
          if (
            !['pages', 'sunrise', 'sunset', 'screen'].includes(call.kolom) ||
            (call.kolom !== 'pages' &&
              !(call.kolom === 'screen' ? /^\d{1,3}:[0-5]\d$/ : /^(?:[01]\d|2[0-3]):[0-5]\d$/).test(
                call.nilai,
              ))
          )
            throw Error('Periksa format informasi tambahan.');
          const all = (pr.sceneInfo ??= {});
          all[id] = {
            ...(all[id] ?? { pages: '', sunrise: '', sunset: '', screen: '' }),
            [call.kolom]: required(call.nilai, 'nilai'),
          };
          note += ' ' + row().scenes + ' · ' + call.kolom + ' · ' + call.nilai;
          break;
        }
      }
    });
    return direct && focus?.ids.length && focus.ids.every((id) => p.contents.element[id]) ? p : next;
  }
  const next = run();
  const date =
    ['kalender', 'buat_agenda', 'batas'].includes(call.name) && 'tanggal' in call
      ? call.tanggal
      : undefined;
  return { next, note, focus, direct, created, date };
}
