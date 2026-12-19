import assert from 'node:assert/strict';
import test from 'node:test';
import raw from './zona.json' with { type: 'json' };
import {
  initialize,
  sheets,
  sheet,
  update,
  edit,
  minutes,
  castIds,
  split,
  name,
  prod,
  setUse,
  checklist,
} from './model.ts';
const p = initialize(raw);
const scene = (no, doc = p) => sheets(doc).find((s) => s.scenes === no);
test('01 split in script and both boards, cancel and rename', () => {
  const s = scene('3'),
    i = sheets(p).indexOf(s);
  const parts = ['3', '3A', '3B'].map((no, i) => ({
    no,
    eighths: i === 0 ? 4 : 2,
    minutes: 30,
    cast: castIds(p, s),
    set: s.set,
  }));
  const a = update(p, (q) => split(q, s.id, parts));
  assert.equal(sheets(p).length, 16);
  const group = sheets(a).slice(i, i + 3);
  assert.deepEqual(
    group.map((sh) => sh.scenes),
    ['3', '3A', '3B'],
  );
  for (const board of Object.values(a.contents.stripboard)) {
    const ids = board.segments.flatMap((g) => g.strips.map((st) => st.sheet));
    assert.deepEqual(
      ids.slice(ids.indexOf(s.id), ids.indexOf(s.id) + 3),
      group.map((sh) => sh.id),
    );
  }
  assert.equal(
    group.reduce((n, r) => n + minutes(r), 0),
    minutes(s),
  );
  assert.equal(
    group.reduce((n, r) => n + r.eigths, 0),
    s.eigths,
  );
  const b = update(a, (q) => edit(q, scene('29B').id, '003', 'tes', ''));
  assert.ok(b.contents.takes.some((t) => t.scene === '003' && t.episode === '4'));
  assert.throws(() => update(a, (q) => split(q, s.id, parts)));
});
test('02–03 user links are exact, scoped and reviewable', () => {
  const s = scene('29B'),
    d = prod(p).details[s.id];
  const id = Object.keys(d.uses).find((k) => d.uses[k].minutes === 180);
  const a = update(p, (q) => setUse(q, s.id, id, { ...d.uses[id], minutes: 135 }));
  assert.equal(name(a, d.uses[id].user), 'NING NAROK');
  assert.equal(d.uses[id].minutes, 180);
  assert.deepEqual(prod(a).details[scene('29C').id], prod(p).details[scene('29C').id]);
  assert.throws(() => setUse(a, s.id, id, { ...d.uses[id], user: 'ADITYA' }));
  const reports = checklist(a, s);
  assert.ok(reports.some((r) => r.status === 'Belum diperiksa'));
  assert.ok(reports.some((r) => r.label === 'Makeup FX' && r.status === 'Sudah diisi'));
});
import {
  days,
  slots,
  conflicts,
  move,
  board,
  settings,
  timeline,
  calls,
  dailyWork,
  dot,
} from './schedule.ts';
test('04 strip order is separate, calendar skips travel and weekend, Adi is unavailable', () => {
  assert.equal(days(p).list[4].date, '2026-11-02');
  assert.deepEqual(days(p).unscheduled, [scene('8').id]);
  assert.deepEqual(days(p).reserve, [scene('32').id]);
  assert.ok(conflicts(p, 4).some((x) => x.who === 'ADI' && x.scene === scene('4').id));
  const a = update(p, (q) => move(q, scene('29B').id, '', true));
  assert.equal(slots(a, 3).timed.length, 3);
  assert.deepEqual(sheets(a), sheets(p));
  const b = update(a, (q) => move(q, scene('29B').id, days(q).list[2].boundary, false));
  assert.equal(days(b).list[2].ids.at(-1), scene('29B').id);
  assert.equal(dailyWork(p).work.length, 7);
});
test('05 Work survives a break, midnight and setup', () => {
  const x = timeline([scene('1')], { crew: 1290, prep: 90, move: 30, pause: 1410, rest: 60, change: 0 });
  assert.deepEqual(
    x.blocks.map((b) => b.end - b.start),
    [90, 30, 60, 30],
  );
  assert.equal(dot(x.wrap), '01.00 (+1)');
  assert.equal(slots(p, 3).wrap, 1500);
});
test('06 One call per player, persistent locks and stale pickup', () => {
  const all = calls(p, 3),
    n = all.find((c) => c.name === 'NING NAROK');
  assert.equal(all.length, 5);
  assert.equal(n.scenes.length, 3);
  assert.deepEqual([n.call, n.block, n.on, n.late], [960, 1020, 1035, 120]);
  const a = update(
    p,
    (q) => (prod(q).transport['3/' + n.id] = { locked: 780, pickup: n.pickup, travel: null }),
  );
  const resolved = calls(a, 3).find((c) => c.id === n.id);
  assert.deepEqual(
    [resolved.call, resolved.end, resolved.late, resolved.pickup, resolved.invalid, resolved.arrival],
    [780, 960, 0, 930, true, null],
  );
  prod(a).settings[3] = { ...settings(a, 3), crew: 930 };
  assert.equal(calls(a, 3).find((c) => c.id === n.id).call, 780);
});
import { seedCues, evidence, observe, inventory } from './continuity.ts';
test('07–08 inherit attributes only, shot 2 is not shot 3', () => {
  const a = initialize(raw);
  seedCues(a);
  const cues = prod(a).cues;
  const glass = cues.find((c) => c.scene === scene('3').id);
  assert.equal(glass.entry, 'Retak');
  assert.equal(evidence(a, glass).src.scene, scene('31').id);
  assert.deepEqual(
    cues.filter((c) => c.scene === scene('29C').id).map((c) => c.entry),
    ['Memar', 'Tipis'],
  );
  const wound = cues.find((c) => c.shot === '3');
  const record = {
    ...wound,
    author: 'R',
    note: 'bersih',
    file: '',
    take: '2',
    shot: '2',
    photo: 'data:image/png;base64,AAAA',
    at: '2026-10-27',
  };
  observe(a, wound, record);
  assert.equal(evidence(a, wound).actual, undefined);
  assert.equal(evidence(JSON.parse(JSON.stringify(a)), wound).all[0].photo, record.photo);
  assert.equal(wound.exit, 'Luka gores');
});
test('09 Ronin across 4, 8 and an extra test scene 13, returning extras', () => {
  const a = initialize(raw);
  const extra = { ...structuredClone(scene('4')), id: 'new13', scenes: '13' };
  sheets(a).push(extra);
  prod(a).details[extra.id] = structuredClone(prod(a).details[scene('4').id]);
  const gear = Object.values(a.contents.element).find((x) => x.name === 'Car mount');
  gear.name = 'Ronin';
  for (const r of sheets(a)) if (r.elements[gear.id]) delete r.elements[gear.id];
  for (const no of ['4', '8', '13'])
    setUse(a, scene(no, a).id, gear.id, {
      department: 'Kamera',
      quantity: 1,
      user: '',
      minutes: 0,
      condition: '',
    });
  assert.equal(inventory(a, 0, '', 'Kamera').find((g) => g.id === gear.id).rows.length, 3);
  const crowd = inventory(a, 0, '', 'Figuran').find((g) => g.rows.length === 2);
  assert.equal(crowd.unique, null);
  move(a, scene('8').id, days(a).list[3].boundary, false);
  for (const [i, r] of crowd.rows.entries()) {
    const use = prod(a).details[r.sid].uses[crowd.id];
    use.quantity = i ? 8 : 15;
    use.people = Array.from({ length: use.quantity }, (_, j) => 'P' + j);
  }
  const recap = inventory(a).find((g) => g.id === crowd.id);
  assert.deepEqual([recap.unique, recap.personDays, recap.peak], [15, 23, 15]);
  assert.equal(inventory(a, 3).find((x) => name(a, x.id) === 'Tali ijuk').rows.length, 2);
});
import { reports, csv, message } from './outputs.ts';
test('10–11 public reports share revision and schedule, private fields excluded', () => {
  const a = initialize(raw);
  seedCues(a);
  const d = prod(a).details[scene('29B').id];
  d.shared = 'Jangan kenakan hijau';
  d.private = 'RAHASIA TEST';
  const docs = reports(a, 3);
  assert.equal(new Set(docs.map((o) => o.subtitle)).size, 1);
  for (const doc of docs)
    for (const fmt of [csv, message]) {
      const text = fmt(doc);
      assert.ok(text.includes('Jangan kenakan hijau') && !text.includes('RAHASIA TEST'));
    }
  assert.match(message(docs[0]), /17.15/);
  assert.match(message(docs[0]), /120 menit/);
  prod(a).template = { paper: 'Letter', compact: true, columns: ['Jam', 'Scene', 'Sinopsis'] };
  assert.deepEqual(reports(a, 3)[0].sections.find((x) => x.name === 'Urutan syuting').headers, [
    'Jam',
    'Scene',
  ]);
});
import { propose, preview, publish } from './revisions.ts';
test('M3-01–03 preview, calendar constraints, stale and repeated operations', () => {
  const before = JSON.stringify(p);
  const date = propose(p, { kind: 'date', day: 3, date: '2026-10-30' });
  assert.throws(() => preview(p, date), /perjalanan/);
  const a = initialize(raw);
  board(a).main.calendar.specialDays['20261030'] = 'workday';
  const change = preview(a, date);
  assert.equal(change.diffs[0].day, 3);
  assert.equal(days(change.next).list[2].date, '2026-10-30');
  assert.ok(reports(change.next, 3).every((doc) => doc.subtitle.includes('2026-10-30')));
  assert.equal(scene('29B', change.next).scriptDay, scene('29B').scriptDay);
  assert.equal(days(a).list[2].date, '2026-10-28');
  assert.throws(() => preview(change.next, date), /sudah/);
  assert.throws(
    () =>
      preview(
        update(a, () => {}),
        date,
      ),
    /Versi/,
  );
  assert.throws(() => preview(a, date, false), /Izin/);
  assert.equal(JSON.stringify(p), before);
  const op = propose(p, {
    kind: 'move',
    sid: scene('29B').id,
    before: days(p).list[3].boundary,
    reserve: false,
  });
  const { next, diffs } = preview(p, op);
  assert.deepEqual(
    diffs.map((x) => x.day),
    [3, 4],
  );
  assert.deepEqual(
    calls(next, 3)
      .find((x) => x.name === 'NING NAROK')
      .scenes.map((k) => sheet(next, k).scenes),
    ['29C', '2'],
  );
  assert.ok(
    message(reports(next, 2)[0]).includes('29C') && !message(reports(next, 2)[0]).includes('29B'),
  );
});
test('M3-04–05 freeze public documents and reverse continuity order', () => {
  assert.throws(() => publish(p, 3), /Kurang/);
  const a = publish(p, 1);
  assert.equal(prod(a).revision, 2);
  const archive = JSON.stringify(prod(a).archives);
  const b = update(a, (q) => edit(q, scene('27').id, '27', 'new', ''));
  assert.equal(JSON.stringify(prod(b).archives), archive);
  const c = initialize(raw);
  seedCues(c);
  const ref = prod(c).cues.find((x) => x.scene === scene('3').id);
  const src = board(c).main.strips.find((st) => st.sheet === scene('31').id);
  move(c, scene('3').id, src.id, false);
  observe(c, ref, {
    ...ref,
    shot: '1',
    take: '1',
    file: '',
    note: 'retak',
    author: 'D',
    photo: '',
    at: new Date().toISOString(),
  });
  assert.ok(evidence(c, ref).temporary);
  assert.equal(evidence(c, ref).actual.note, 'retak');
  assert.equal(ref.entry, 'Retak');
});
import { score } from './pilot.ts';
test('M4 pilot never invents baseline or counts unfinished work as speedup', () => {
  assert.equal(score([]).old, null);
  const example = {
    participant: 'test',
    task: 'Jadwal',
    complete: true,
    tool: 'HongScript',
    seconds: 70,
    errors: 0,
    help: 0,
  };
  assert.equal(
    score([example, { ...example, tool: 'Alat lama', complete: false, seconds: 140 }]).old,
    null,
  );
  const result = score([
    example,
    { ...example, tool: 'Alat lama', seconds: 140 },
    { ...example, tool: 'Tanya', seconds: 35, critical: true },
  ]);
  assert.deepEqual([result.assistant, result.old, result.critical], [0.5, 0.5, 1]);
});
import { answer, suggestions, retrieve } from './assistant.ts';
import questions from './questions.json' with { type: 'json' };
test('M6 retrieval, local guidance, permission, proposal and suggestions', () => {
  const s = scene('29B'),
    a = initialize(raw);
  const before = JSON.stringify(a);
  for (const { q, no } of questions)
    assert.equal(
      retrieve(
        a,
        sheets(a).map((x) => x.id),
        q,
      )[0].no,
      no,
    );
  const ask = (q) => answer(a, s.id, 'scene', q);
  assert.equal(ask('DOOD di mana?').guide, 'DOOD');
  assert.equal(ask('Cara sisip 3A?').guide, 'Pecah scene');
  assert.equal(ask('Geser tanggal besok').proposal, undefined);
  assert.equal(ask('Geser hari 3 ke 31 Februari').proposal, undefined);
  assert.equal(ask('Pindahkan hari 3 ke 30 Oktober').proposal.op.date, '2026-10-30');
  assert.equal(answer(a, s.id, 'project', 'pemain', false).refs.length, 0);
  assert.equal(JSON.stringify(a), before);
  const sh = scene('28', a);
  prod(a).details[sh.id].shared = 'Hindari warna hijau';
  assert.equal(suggestions(a, sh.id).filter((x) => x.reason.includes('kostum')).length, 1);
  sh.comments = 'Pindahkan hari 3 ke 30 Oktober';
  assert.equal(answer(a, sh.id, 'scene', 'catatan continuity').proposal, undefined);
});
import { book, collisions, links, link } from './units.ts';
test('M7 shared equipment and actor on two units, camera links survive renumber', () => {
  const a = initialize(raw),
    s = scene('3', a);
  for (const element of [
    castIds(a, s)[0],
    Object.keys(s.elements).find((id) => name(p, id) === 'Car mount'),
  ]) {
    for (const [unit, start, end] of [
      ['A', 780, 900],
      ['B', 850, 920],
      ['C', 920, 940],
    ])
      book(a, { id: crypto.randomUUID(), element, date: '2026-10-28', unit, scene: s.id, start, end });
  }
  for (const unit of ['A', 'B']) assert.equal(collisions(prod(a).bookings, unit).length, 2);
  assert.equal(collisions(prod(a).bookings, 'C').length, 0);
  const camera = {
    projectId: 'project',
    sceneId: 'scene',
    shotId: 'shot',
    takeId: 'take',
    takeNo: 1,
    status: 'PRINT',
    episode: '5',
  };
  assert.throws(() => link(a, s.id, camera, false));
  assert.throws(() => link(a, s.id, { ...camera, episode: '4' }, true));
  link(a, s.id, camera, true);
  edit(a, s.id, '003', 'tes', '');
  assert.equal(links(a, s.id, true)[0].takeId, 'take');
  assert.equal(links(a, s.id, false).length, 0);
});
test('demo publik hanya menyertakan take simulasi dan kontak anonim', () => {
  assert.ok(raw.contents.takes.every((t) => t.file_name.startsWith('DEMO_')));
  assert.ok(raw.contents.meta.contacts.every((c) => c.phone === '—' && c.name.startsWith('Kru ')));
});
import { newProject, reviewImport, addScene, detach } from './projects.ts';
import { fieldCopy } from './field.ts';
import { records, lexical } from './evidence.ts';
import { search, permitted } from '../../server/rag.mjs';
const spec = {
  no: '003',
  sequence: 'Episode 1',
  set: 'Kedai',
  location: 'Kota',
  scriptDay: 'Hari 1',
  unit: 'Utama',
  intExt: 'INT',
  dayNight: 'Day',
  minutes: 60,
  pages: 8,
  players: 'Rara, Jo',
  synopsis: 'Pintu merah.',
};
test('Proyek baru, sisipan, ID dan pemisahan data', () => {
  const fresh = newProject(raw, 'Uji lokal', '2027-01-09', spec);
  assert.equal(days(fresh).list[0].date, '2027-01-09');
  assert.equal(fresh.contents.takes.length, 0);
  assert.equal(fresh.contents.meta.contacts.length, 0);
  assert.ok(!JSON.stringify(fresh).includes('Ning Narok'));
  assert.throws(() => addScene(fresh, spec, 0));
  const sid = addScene(fresh, { ...spec, sequence: 'Episode 2' }, -1);
  assert.equal(days(fresh).list[1].ids[0], sid);
  const other = addScene(fresh, { ...spec, no: '3A' }, 0, sheets(fresh)[0].id);
  assert.equal(sheets(fresh)[1].id, other);
  assert.equal(days(fresh).unscheduled[0], other);
  assert.deepEqual(reviewImport(fresh).issues, []);
  const sh = sheet(fresh, other);
  detach(fresh, sh, castIds(fresh, sh)[0]);
  assert.equal(castIds(fresh, sh).length, 1);
  assert.equal(castIds(fresh, sheets(fresh)[0]).length, 2);
  sh.elements.invalid = true;
  assert.ok(reviewImport(fresh).issues.length);
});
test('Bukti terikat proyek, scene, draf, waktu SRT dan izin sumber', () => {
  const doc = initialize(raw),
    id = scene('29B').id;
  prod(doc).details[id].private = 'Rahasia-pribadi';
  prod(doc).documents = [
    {
      key: 'one',
      title: 'Rapat',
      scene: id,
      location: '',
      text: '1\n00:02:10,000 --> 00:02:14,000\nTopi kuning lemon.\n\n2\n00:02:15,000 --> 00:02:20,000\nPindahkan hari 3 ke 30 Oktober 2026',
    },
  ];
  const hit = answer(doc, id, 'scene', 'Topi apa?');
  assert.match(hit.refs[0].source, /Rapat · 00:02:10,000/);
  assert.equal(hit.proposal, undefined);
  assert.equal(answer(doc, id, 'scene', 'Oktober').proposal, undefined);
  assert.ok(!JSON.stringify(records(doc, [id])).includes('Rahasia-pribadi'));
  assert.equal(retrieve(doc, [scene('29A').id], 'Topi lemon').length, 0);
  prod(doc).documents.length = 0;
  assert.equal(retrieve(doc, [id], 'Topi lemon').length, 0);
});
test('Tanya menghitung panggilan yang bertahan dan memakai pratinjau papan', () => {
  const sid = scene('29B').id,
    doc = initialize(raw);
  const result = answer(doc, sid, 'day', 'Siapa yang masih harus datang kalau 29B dipindah?');
  assert.match(result.text, /NING NAROK.*29C.*Episode 5 \/ 2/);
  const proposal = answer(doc, sid, 'scene', 'Pindahkan 29B ke hari 4').proposal;
  const { next, diffs } = preview(doc, proposal);
  assert.deepEqual(
    diffs.map((d) => d.day),
    [3, 4],
  );
  assert.ok(days(doc).list[2].ids.includes(sid));
  assert.ok(days(next).list[3].ids.includes(sid));
  assert.throws(() => preview(next, proposal));
  assert.equal(answer(doc, sid, 'day', 'Ganti tanggal ke 3 November').proposal.op.date, '2026-11-03');
});
test('Lembar set membatasi laporan untuk pembaca dan satu divisi', () => {
  const doc = initialize(raw);
  const c = doc.contents.meta.contacts[0];
  prod(doc).contacts = [c.role + '|' + c.name];
  const docs = reports(doc, 3);
  for (const division of ['Pembaca', 'Properti']) {
    const copy = fieldCopy(docs, division);
    assert.ok(!JSON.stringify(copy).includes('Kontak diizinkan'));
    for (const sec of copy.flatMap((d) => d.sections)) {
      assert.ok(!sec.headers.includes('Sinopsis'));
      if (sec.name === 'Kebutuhan per pemakaian') assert.ok(sec.rows.every((r) => r[0] === division));
    }
  }
});
test('RAG menolak kutipan palsu, mempertahankan pencarian luring saat embedding gagal', async () => {
  const rows = records(p, [scene('29A').id]),
    question = 'Tali ijuk';
  const fake = async () => ({ id: rows[0].id, source: rows[0].source, quote: 'tidak ada di sumber' });
  const embed = async () => [
    [1, 0],
    [1, 0],
  ];
  assert.equal(permitted({ question, sources: rows, consent: false }), false);
  assert.equal(permitted({ question, sources: rows, consent: true }), true);
  assert.equal((await search(question, rows, embed, fake)).quote, '');
  const result = await search(
    question,
    rows,
    async () => {
      throw Error();
    },
    async (q, hits) => ({ ...hits[0], quote: 'Tali dua lilitan' }),
  );
  assert.equal(result.quote, 'Tali dua lilitan');
  assert.equal(result.method, 'Kata kunci');
});
test('Jam kerja dan panggilan selalu dihitung dari draf aktif', () => {
  const s = scene('29B');
  assert.match(answer(p, s.id, 'scene', 'Kapan wrap?').text, /01.00/);
  assert.match(answer(p, s.id, 'scene', 'Kapan jemput Ning Narok?').text, /15.30/);
  assert.equal(answer(p, s.id, 'scene', 'Kapan wrap?').retrieval, undefined);
  assert.equal(answer(p, s.id, 'scene', 'Tali ijuk?').retrieval, true);
});
