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
