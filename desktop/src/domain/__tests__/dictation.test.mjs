import test from 'node:test';
import assert from 'node:assert/strict';
import { dictation, transcript } from '../../features/assistant/dictation.ts';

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
