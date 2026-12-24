import test from 'node:test';
import assert from 'node:assert/strict';
import { dictation, transcript, liveCommand, liveTurn } from '../../features/assistant/dictation.ts';

test('Dikte menampilkan koreksi langsung dan mengirim hasil akhir sekali', () => {
  const preview = [], sent = [];
  const stream = dictation(t => preview.push(t), (text, error) => sent.push([text, error]));
  const row = (text, isFinal) => ({ 0: { transcript: text }, isFinal });
  stream.accept(transcript([row('Buka', false)]));
  stream.accept(transcript([row('Buka', true), row('kalender', false)]));
  assert.deepEqual(preview, ['Buka', 'Buka kalender']);
  assert.deepEqual(sent, []);
  stream.accept(transcript([row('Buka', true), row(' kalender.', true)]));
  stream.accept({text:'', done:true});
  assert.deepEqual(sent, [['Buka kalender.', '']]);
});
test('Dikte batal atau gagal mengabaikan hasil yang terlambat', () => {
  for (const cancel of [true,false]) {
    const seen = [];
    const stream = dictation(t => seen.push(t), (t,e) => seen.push(t || e));
    if (cancel) stream.cancel();
    else stream.accept({text:'Izin ditolak',done:true,error:true});
    stream.accept({text:'belum selesai',done:false});
    stream.accept({text:'kirim',done:true});
    assert.deepEqual(seen, cancel ? [] : ['Izin ditolak']);
  }
});


test('Kila Live menunggu hasil akhir, lalu siap lagi tanpa mengirim jeda kosong', () => {
  const trace = [];
  const turn = () => liveTurn(t => trace.push('teks ' + t), t => trace.push('kirim ' + t),
    action => trace.push(action), () => trace.push('siap'));
  const first = turn();
  first.accept({text:'buka', done:false});
  first.accept({text:'buka kalender', done:true});
  first.accept({text:'buka kalender', done:true});
  turn().accept({text:'...', done:true});
  turn().accept({text:'buka papan', done:true});
  assert.deepEqual(trace, ['teks buka','kirim buka kalender','siap','siap','kirim buka papan','siap']);
  assert.equal(liveCommand('Kila, jeda.'), 'pause');
  assert.equal(liveCommand('Akhiri Kila Live!'), 'end');
  assert.equal(liveCommand('jeda makan siang'), 'command');
  assert.equal(liveCommand('akhiri hari syuting'), 'command');
});

test('Kila Live berhenti saat diminta, saat izin ditolak, atau saat sesi dibatalkan', () => {
  const trace = [];
  for (const [text,error] of [['stop',false],['jeda',false],['izin ditolak',true],['batal',false]]) {
    const turn = liveTurn(assert.fail, assert.fail, action => trace.push(action), assert.fail);
    if (text === 'batal') turn.cancel();
    turn.accept({text,done:true,error});
    turn.accept({text:'kirim',done:true});
  }
  assert.deepEqual(trace,['end','pause','end']);
});

test('Kursor Live siap sebelum aksi pertama, bertahan antaraksi dan bersih setelah sesi berakhir', async (t) => {
  const { kilaCursor } = await import('../../features/assistant/kilaCursorStore.ts');
  const original = globalThis.window;
  globalThis.window = { innerWidth: 1280, innerHeight: 800, clearTimeout,
    cancelAnimationFrame() {}, matchMedia: () => ({matches: true}) };
  let ui, frame;
  const off = kilaCursor.subscribeState(value => { ui = value; });
  const detach = kilaCursor.subscribeFrame(value => { frame = value; });
  t.after(() => {
    kilaCursor.setLive(undefined);
    off();
    detach();
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  const live = { chat: false, status: 'Mendengarkan…', end: () => kilaCursor.setLive(undefined) };
  kilaCursor.setLive(live);
  assert.equal(ui.live, live);
  assert.equal(ui.running, false);
  const parked = frame.x;
  assert.ok(parked > window.innerWidth - 350 && parked < window.innerWidth);
  kilaCursor.setLive({ ...live, chat: true });
  assert.ok(frame.x < window.innerWidth - 350);
  kilaCursor.setLive(live);
  assert.equal(frame.x, parked);
  kilaCursor.startRun('Memeriksa layar');
  await kilaCursor.moveTo({ x: 112, y: 215 });
  assert.equal(ui.running, true);
  assert.equal(frame.x, 112);
  kilaCursor.finish(false, 'Selesai');
  assert.equal(ui.running, false);
  assert.equal(ui.live, live);
  assert.equal(frame.x, parked);
  assert.equal(ui.hudText, '');
  kilaCursor.highlightElement({ left: 1, top: 2, width: 3, height: 4 }, 'Papan');
  ui.live.end();
  assert.equal(ui.live, undefined);
  assert.equal(ui.active, false);
  assert.equal(ui.highlight, null);
});
