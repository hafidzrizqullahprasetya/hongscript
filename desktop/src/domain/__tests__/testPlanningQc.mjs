import assert from 'node:assert/strict';
import test from 'node:test';
import raw from '../fixtures/zona.json' with { type: 'json' };
import { initialize, prod, sheets, castIds } from '../model.ts';
import { board, dailyWork, days } from '../schedule.ts';
import { addEvent, applyPlan, restoreBoard, saveBoard } from '../planning.ts';
import { activateLane, addLane, transfer } from '../lanes.ts';
import { castGroup, displayCode, grid, planReport } from '../planReports.ts';

test('DOOD dan laporan ketersediaan memuat batas di luar hari syuting', () => {
  const p = initialize(raw);
  const actor = castIds(p, sheets(p)[0])[0];
  addEvent(p, 'flag', '2027-01-02', '2027-01-04', [actor], 'Izin');
  addEvent(p, 'unavailable', '2027-01-06', '2027-01-06', [actor], 'Tidak hadir');
  assert.throws(() => addEvent(p, 'unavailable', '2027-01-07', '2027-01-07', [], ''));
  const matrix = grid(p, castGroup(p));
  const row = matrix.rows.find((r) => r.id === actor);
  for (const date of ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-06']) {
    const i = matrix.columns.findIndex((c) => c.date === date);
    assert.ok(i >= 0, date);
    assert.equal(matrix.columns[i].day, 0);
    assert.equal(row.cells[i], 'X');
  }
  const report = planReport(p, 11, castGroup(p), '', '2027-01-06', '2027-01-06');
  assert.equal(report.sections[0].rows.length, 1);
  assert.deepEqual(report.sections[0].rows[0].slice(1), ['2027-01-06', '2027-01-06', '–']);
  assert.equal(
    planReport(p, 11, castGroup(p), '', '2027-01-06', '2027-01-06', { clashes: true }).sections
      .length,
    0,
  );
});

test('Rentang agenda dan batas DOOD melintasi pergantian tahun', () => {
  const p = initialize(raw);
  const actor = castIds(p, sheets(p)[0])[0];
  addEvent(p, 'flag', '2027-12-31', '2029-01-02', [actor], 'Perjalanan');
  const matrix = grid(p, castGroup(p));
  const i = matrix.columns.findIndex((c) => c.date === '2029-01-02');
  assert.ok(i >= 0);
  assert.equal(matrix.rows.find((r) => r.id === actor).cells[i], 'X');
});

test('Aturan lepas dan panggil kembali berlaku pada setiap jeda meski Hold mati', () => {
  const p = initialize(raw);
  const rows = sheets(p).slice(0, 5);
  const actor = castIds(p, rows[0])[0];
  rows.forEach((s, i) => {
    if (i % 2 === 0) s.elements[actor] = true;
    else delete s.elements[actor];
  });
  board(p).main.strips = rows.flatMap((s) => [
    { id: crypto.randomUUID(), type: 'breakdown', sheet: s.id },
    { id: crypto.randomUUID(), type: 'day' },
  ]);
  prod(p).dayRules = { [actor]: { hold: false, drop: true, gap: 1 } };
  const work = dailyWork(p, [actor]).work[0];
  assert.deepEqual(work.days, ['SWD', '', 'PWD', '', 'PWF']);
  assert.equal(work.hold, 0);
  assert.equal(days(p).list.length, 5);
});

test('Kode dan urutan DOOD tetap ada setelah proyek dimuat ulang', () => {
  const p = initialize(raw);
  prod(p).codes = { W: 'KER' };
  prod(p).doodSort = ['work', 'first', 'name', ''];
  const reopened = initialize(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(prod(reopened).doodSort, ['work', 'first', 'name', '']);
  assert.equal(displayCode(reopened, 'SWF · X'), 'SKERF · X');
});

test('Pemindahan jamak mempertahankan urutan strip yang terlihat di papan', () => {
  const p = initialize(raw);
  const main = board(p).main;
  const selected = main.strips.filter((s) => s.sheet).slice(0, 3).map((s) => s.sheet);
  const target = main.strips.find((s) => s.type === 'day').id;
  applyPlan(p, { kind: 'many', ids: [...selected].reverse(), before: target, reserve: false });
  assert.deepEqual(main.strips.filter((s) => selected.includes(s.sheet)).map((s) => s.sheet), selected);
  const inside = main.strips.find((s) => s.sheet === selected[0]).id;
  assert.throws(() => applyPlan(p, { kind: 'many', ids: selected, before: inside, reserve: false }));
});

test('Alternatif lama mengembalikan subpapan yang sudah tidak ada', () => {
  const p = initialize(raw);
  const sid = sheets(p)[0].id;
  const lane = addLane(p, 'Unit B', '2027-01-12');
  transfer(p, [sid], lane, '', true);
  activateLane(p, lane);
  saveBoard(p, 'Alternatif lama');
  const alternative = prod(p).boards[0].id;
  activateLane(p, 'main');
  transfer(p, [sid], 'reserve');
  const container = board(p).container;
  container.segments = container.segments.filter((g) => g.laneId !== lane);
  prod(p).settings[1] = { crew: 520, prep: 60, move: 30, change: 0, pause: -1, rest: 60 };
  restoreBoard(p, alternative);
  assert.equal(board(p).main.laneId, lane);
  assert.ok(board(p).main.strips.some((s) => s.sheet === sid));
  activateLane(p, 'main');
  assert.equal(prod(p).settings[1].crew, 520);
});

test('Rute editor memisahkan dasbor, Call Sheet dan ekspor lama', async () => {
  const { editorPages, parseAddress, pathFor } = await import('../routes.ts');
  assert.deepEqual(editorPages, ['Dasbor', 'Breakdown', 'Papan', 'Elemen', 'Kalender', 'DOOD', 'Call Sheet']);
  for (const page of editorPages) {
    const date = ['Dasbor', 'Call Sheet'].includes(page) ? '2026-10-26' : undefined;
    const url = new URL(pathFor({ key: 'film', page, date }), 'https://localhost');
    const restored = parseAddress(url);
    assert.equal(restored.page, page);
    assert.equal(restored.date, date);
  }
  const legacy = parseAddress(new URL('https://localhost/proyek/film/laporan?jenis=7'));
  assert.equal(legacy.page, 'Laporan');
  assert.equal(legacy.report, 7);
  const invalid = parseAddress(new URL('https://localhost/proyek/film/call-sheet?tanggal=2026-02-31'));
  assert.equal(invalid.date, undefined);
});

test('Call Sheet memisahkan perlengkapan divisi dan panggilan pribadi setelah penetapan', async () => {
  const { publish } = await import('../revisions.ts');
  const { fieldCopy } = await import('../field.ts');
  const { message } = await import('../outputs.ts');
  const p = initialize(raw);
  const sid = days(p).list[0].ids[0];
  prod(p).details[sid].private = 'CATATAN_EDITOR_TERBATAS';
  const next = publish(p, 1);
  const archive = prod(next).archives.at(-1);
  assert.equal(prod(next).revision, archive.revision + 1);
  const [wardrobe] = fieldCopy(archive.docs, 'Kostum');
  assert.ok(wardrobe.sections.some(s => s.name === 'Siapkan'));
  const player = archive.docs[0].crew.players[0];
  const [personal] = fieldCopy(archive.docs, 'Pembaca', undefined, undefined, player.id);
  assert.ok(personal.sections.some(s => s.name === 'Jam pemain'));
  assert.ok(!personal.sections.some(s => s.name === 'Siapkan'));
  assert.equal(personal.sections.find(s => s.name === 'Urutan syuting').rows.length, player.scenes.length);
  for (const doc of [wardrobe, personal]) {
    assert.equal(doc.crew, undefined);
    assert.doesNotMatch(message(doc), /CATATAN_EDITOR_TERBATAS/);
  }
});

test('Jabatan ganda tersimpan per revisi, termasuk lembar divisi dan pemain, tanpa menyalin kontak privat', async () => {
  const {publish}=await import('../revisions.ts');
  const {fieldCopy}=await import('../field.ts');
  const {reports}=await import('../outputs.ts');
  const {reviewImport}=await import('../projects.ts');
  const p=initialize(raw);
  p.contents.meta.contacts.push({role:'Producer',name:'KONTAK_PRIVAT',phone:'nomor-privat'});
  prod(p).credits={Producer:['Aruna'],Director:['Damar',' Rani ','Damar',''], 'Show Runner':['Nara']};
  const saved=publish(p,1);
  prod(saved).credits.Director=['Baru'];
  const doc=prod(saved).archives.at(-1);
  assert.equal(reviewImport(JSON.parse(JSON.stringify(saved))).issues.length,0);
  for (const sheet of [doc.docs[0],fieldCopy(doc.docs,'Kostum')[0],fieldCopy(doc.docs,'Pembaca',undefined,undefined,doc.docs[0].crew.players[0].id)[0]]) {
    assert.deepEqual(sheet.sections.find(s=>s.name==='Tim produksi').rows, [['Producer','Aruna'],['Director','Damar · Rani'],['Show Runner','Nara']]);
    assert.doesNotMatch(JSON.stringify(sheet),/KONTAK_PRIVAT|nomor-privat/);
  }
  assert.match(reports(saved,1)[0].sections.find(s=>s.name==='Tim produksi').rows[1][1],/^Baru$/);
});

test('Impor pertama selesai di Breakdown dan Tanya memulihkan konteks editor', async () => {
 const {plannerModal,parseAddress,pathFor}=await import('../routes.ts');
 const first=parseAddress(new URL('http://localhost/proyek/film/persiapan/impor-naskah'));
 assert.equal(plannerModal(first),'');
 assert.equal(plannerModal({...first,page:'Breakdown'}),'Impor naskah');
 const url=pathFor({key:'film',page:'Papan',date:'2027-01-03',scene:'a',chat:true});
 assert.match(url,/^\/proyek\/film\/tanya\?/);
 const route=parseAddress(new URL(url,'http://localhost'));
 assert.equal(route.chat,true);
 assert.equal(route.page,'Papan');
 assert.equal(route.scene,'a');
 assert.equal(route.date,'2027-01-03');
 assert.equal(pathFor({chat:true}),'/tanya');
});

test('Tanya lokal menyiapkan perubahan tanpa akses model dan menunggu persetujuan', async () => {
  const { askHongFilms } = await import('../agent/agentPlan.ts');
  const doc = initialize(raw);
  const scene = sheets(doc)[0];
  const before = structuredClone(doc);
  const ask = (text, prior) => askHongFilms(
    text, doc, scene.id, 'Papan', () => assert.fail('Tidak boleh meminta model daring'),
    prior?.result, [], prior, undefined, undefined, { localOnly: true },
  );
  for (const command of [
    'Tambah adegan 999 di Halte, EXT, pagi, 1 jam',
    'Ubah durasi adegan ' + scene.scenes + ' jadi 47 menit',
  ]) {
    const preview = await ask(command);
    assert.ok(preview.result?.changed);
    assert.ok(!preview.approved);
    assert.equal((await ask('lanjutkan', preview)).approved, true);
    assert.equal((await ask('batal', preview)).result, undefined);
    assert.deepEqual(doc, before);
  }
  assert.equal((await ask('Buka kalender')).destination, 'Kalender');
  assert.equal((await ask('Di papan ada apa?')).destination, 'Papan');
});

test('Nomor film bertitik tetap utuh dan serial bisa memisahkan beberapa episode', async () => {
  const {parseScriptText,scriptNumber,episodeName}=await import('../scriptReader.ts');
  const single=parseScriptText('8.17A INT. RUMAH - DAY\n8.18 OMITTED\n8.19 EXT. TAMAN - DAY');
  assert.equal(single.episode,'Episode 8');
  assert.equal(single.omitted,1);
  assert.equal(scriptNumber(single.rows[0],true),'17A');
  assert.equal(scriptNumber(single.rows[0],false),'8.17A');
  assert.equal(episodeName('ep. 8'),episodeName('8'));
  const serial=parseScriptText('1.1 INT. RUMAH - DAY\n2.1 EXT. TAMAN - DAY');
  assert.ok(serial.multiple);
  assert.deepEqual(serial.rows.map(r=>[r.prefix,r.no]),[['1','1'],['2','1']]);
  const movie=parseScriptText('17A INT. RUMAH - DAY');
  assert.equal(movie.episode,undefined);
  assert.equal(scriptNumber(movie.rows[0],false),'17A');
});

test('Call Sheet mengikuti jam astrada, data kostum dan pemeran tanpa mengubah revisi terbit', async () => {
  const { masterSheet, editSheet } = await import('../callSheet.ts');
  const { publish } = await import('../revisions.ts');
  const { fieldCopy } = await import('../field.ts');
  const { reports } = await import('../outputs.ts');
  const { slots } = await import('../schedule.ts');
  const { reviewImport } = await import('../projects.ts');
  const p = initialize(raw);
  const before = masterSheet(p, 1);
  const need = before.needs.find((x) => x.team === 'Kostum' && x.edit);
  const id = before.scenes[0].id;
  prod(p).details[id].private = 'CATATAN_HANYA_EDITOR';
  p.contents.meta.contacts.push({ role: 'Producer', name: 'PRIVAT', phone: 'NO_RAHASIA' });
  editSheet(p, 1, { kind: 'credit', role: 'Producer' }, { value: 'Aruna' });
  editSheet(p, 1, { kind: 'info', key: 'notice' }, { value: 'Bawa payung' });
  editSheet(p, 1, { kind: 'info', key: 'rules' }, { value: 'Ponsel senyap' });
  editSheet(p, 1, { kind: 'meeting' }, { value: 'Studio Utara' });
  editSheet(p, 1, { kind: 'attendance', team: 'Kostum' }, { value: '05:15', offset: '0' });
  editSheet(p, 1, need.edit, { quantity: '2', condition: 'Jas hujan kuning', minutes:'0' });
  const current = masterSheet(p, 1);
  assert.ok(current.needs.some(n=>n.text.includes('Jas hujan kuning')));
  assert.equal(current.attendance.find(a=>a.team==='Kostum').at,315);
  assert.equal(current.info.notice,'Bawa payung');
  assert.equal(masterSheet(p,2).info.notice,undefined);
  assert.equal(masterSheet(p,2).info.rules,'Ponsel senyap');
  const published = publish(p,1);
  const archive = prod(published).archives.at(-1);
  assert.equal(archive.master.published,true);
  assert.equal(archive.master.meeting,'Studio Utara');
  assert.doesNotMatch(JSON.stringify(archive.master),/CATATAN_HANYA_EDITOR|NO_RAHASIA/);
  const team = fieldCopy(archive.docs, 'Kostum')[0];
  assert.match(JSON.stringify(team),/Jas hujan kuning/);
  assert.doesNotMatch(JSON.stringify(fieldCopy(archive.docs,'Pembaca')), /Jas hujan kuning/);
  editSheet(published,1,{ kind:'meeting' },{value:'Studio Barat'});
  editSheet(published,1,{ kind:'crew' },{value:'08:10'});
  editSheet(published,1,{ kind:'prep' },{value:'75'});
  assert.equal(slots(published,1).cfg.crew,490);
  assert.equal(masterSheet(published,1).first,slots(published,1).timed[0].start);
  assert.equal(reports(published,1)[0].crew.meeting,'Studio Barat');
  assert.equal(archive.master.meeting,'Studio Utara');
  assert.throws(()=>editSheet(published,1,{kind:'crew'},{value:'25:00'}));
  assert.equal(reviewImport(JSON.parse(JSON.stringify(published))).issues.length,0);
});
