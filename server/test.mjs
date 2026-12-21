import test from 'node:test';
import assert from 'node:assert/strict';
const base = process.env.CHECK_ORIGIN || 'http://127.0.0.1:18587';
function post(path, body, origin = 'https://script.hongfilms.com') {
  return fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
test('Better Auth session, unidentified workspace, consent and origin', async () => {
  const r = await fetch(base + '/api/health');
  assert.equal((await r.json()).storage, 'postgres');
  const session = await fetch(base + '/api/auth/get-session');
  assert.equal(session.status, 200);
  assert.equal(await session.json(), null);
  assert.equal((await post('project', { key: 'test', read: true })).status, 401);
  assert.equal((await post('ask', { question: 'test' })).status, 401);
  assert.equal((await post('chat', { action: 'read', scope: 'home' })).status, 401);
  assert.equal((await (await fetch(base + '/api/account')).json()).googleAccount, false);
  assert.equal(
    (await post('hongfilms-ai', { mode: 'ask', text: 'Tes', consent: true })).status,
    401,
  );
  assert.equal((await post('hongfilms-ai', {}, 'https://invalid.example')).status, 403);
  assert.equal('model' in (await (await fetch(base + '/api/account')).json()), false);
  assert.equal((await post('team', { action: 'list' })).status, 401);
  assert.equal((await post('example', { index: 0 }, 'https://invalid.example')).status, 403);
  assert.equal((await post('example', { index: 99 })).status, 400);
});
test('private Qwen4 transport returns a grounded quote on a fixed public example', async () => {
  const r = await post('example', { index: 1 });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal('model' in body, false);
  assert.equal(body.scene, '29A');
  assert.equal('method' in body, false);
  assert.match(body.quote, /dua lilitan/i);
});

test('localhost preview is limited to predefined public examples', async () => {
  const origin = 'http://localhost:8587';
  assert.equal((await post('project', { key: 'test', read: true }, origin)).status, 403);
  assert.equal((await post('ask', {}, origin)).status, 403);
  assert.equal((await post('example', { index: 1 }, origin)).status, 200);
});
