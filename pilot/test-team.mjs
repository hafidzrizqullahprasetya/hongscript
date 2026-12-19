import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { serve, Device } from './team.mjs';
import { initialize } from '../desktop/production/model.ts';
import { reports, message } from '../desktop/production/outputs.ts';
import demo from '../desktop/production/zona.json' with { type: 'json' };
const auth = resolve(process.argv[2]);
const { createVerifier, remoteJwks } = await import(join(auth, 'src/auth.ts'));
const dir = mkdtempSync(join(tmpdir(), 'hongscript-team-'));
const child = spawn(process.execPath, ['src/devAuth.ts'], {
  cwd: auth,
  env: { ...process.env, HOST: '127.0.0.1', PORT: process.env.HONG_TEST_PORT },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let api;
try {
  const ready = await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('dev-auth berhenti');
    }),
  ]);
  // devAuth logs the configured port, so use the dedicated test port supplied by the runner.
  const base = 'http://127.0.0.1:' + process.env.HONG_TEST_PORT;
  const verify = createVerifier({
    issuer: 'http://dev-auth:8482',
    audience: 'powersync',
    jwks: remoteJwks(base + '/api/auth/jwks'),
  });
  const tokens = {};
  for (const sub of ['ad', 'make', 'costume', 'reader']) {
    const r = await fetch(base + '/dev/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sub }),
    });
    tokens[sub] = (await r.json()).token;
  }
  const file = join(dir, 'group.db');
  api = await serve(file, verify);
  api.seed('zona', 'ad');
  api.seed('lain', 'ad');
  async function post(account, body) {
    const r = await fetch(api.url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + tokens[account] },
      body: JSON.stringify({ project: 'zona', ...body }),
    });
    return { status: r.status, body: await r.json() };
  }
  for (const [account, division] of [
    ['make', 'Makeup'],
    ['costume', 'Wardrobe'],
    ['reader', 'Pembaca'],
  ]) {
    assert.equal((await post('ad', { action: 'invite', division, name: account, account })).status, 200);
    assert.equal((await post(account, { action: 'read' })).status, 403);
    assert.equal((await post('ad', { action: 'approve', account })).status, 200);
  }
  const doc = message(reports(initialize(demo), 3)[0]);
  const shared = {
    account: 'ad',
    action: 'write',
    division: 'Umum',
    field: 'call',
    value: doc,
    base: 0,
    operation: 'one',
  };
  for (let i = 0; i < 2; i++) assert.equal((await post('ad', shared)).body.revision, 1);
  assert.equal((await post('reader', shared)).status, 403);
  assert.equal((await post('costume', { ...shared, division: 'Makeup' })).status, 403);
  assert.equal((await post('make', { action: 'read', project: 'lain' })).status, 403);
  console.log('M5-01/02 · JWT Hong lokal, undangan, dua proyek, peran baca dan divisi lulus.');
  const a = new Device(post),
    b = new Device(post);
  for (const device of [a, b]) {
    device.login('make', 'zona');
    assert.equal(await device.sync(), 200);
  }
  assert.ok(a.cache.at && a.cache.items[0].value.includes('17.15'));
  a.stage('Makeup', '29B.rias', '13.00');
  b.stage('Makeup', '29B.kondisi', 'matte');
  b.stage('Makeup', '29B.rias', '14.00');
  assert.equal(await a.sync(), 200);
  assert.equal(await b.sync(), 409);
  assert.equal(b.conflict.value, '13.00');
  b.resolve(true);
  assert.equal(await b.sync(), 200);
  assert.equal(b.cache.items.length, 3);
  b.stage('Makeup', 'privat', 'uji akun');
  b.login('reader', 'zona');
  assert.equal(b.queue.length, 0);
  assert.equal(await b.sync(), 200);
  assert.equal(b.cache.items.length, 1);
  console.log('M5-03/04 · Cache lokal, dua antrean, konflik, kirim ulang dan ganti akun lulus.');
  const photo = JSON.stringify({
    scene: '29B',
    take: '2',
    image:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBApGplV4AAAAASUVORK5CYII=',
  });
  a.stage('Makeup', 'foto', photo);
  await a.sync();
  api.close();
  api = null;
  const backup = join(dir, 'restored.db');
  copyFileSync(file, backup);
  api = await serve(backup, verify);
  assert.equal(await a.sync(), 200);
  assert.equal(a.cache.items.find((x) => x.field === 'foto').value, photo);
  assert.equal(await b.sync(), 200);
  assert.equal(b.cache.items.length, 1);
  await post('ad', { action: 'revoke', account: 'make' });
  a.stage('Makeup', 'foto', 'lain');
  assert.equal(await a.sync(), 403);
  assert.equal(a.cache, undefined);
  console.log('M5-05 · Bukti foto sintetis, pemulihan basis data dan pencabutan akses lulus.');
} finally {
  api?.close();
  child.kill();
  rmSync(dir, { recursive: true, force: true });
}
