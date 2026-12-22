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
