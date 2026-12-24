import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { desktopPlugins } from './desktop.mjs';

test('Mac device grant requires Google and approval, is single-use, and supports sign-out', async t => {
  const origin = 'https://script.example.test';
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  const options = { database, baseURL: origin, secret: crypto.randomUUID(), plugins: desktopPlugins() };
  const auth = betterAuth(options);
  await (await getMigrations(options)).runMigrations();
  const { internalAdapter: db } = await auth.$context;
  const user = await db.createUser({ name: 'Test', email: 'test@example.test', emailVerified: true });
  const browser = { authorization: 'Bearer ' + (await db.createSession(user.id)).token };
  const call = (path, data, headers) => auth.handler(new Request(origin + '/api/auth/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(data),
  }));
  const client_id = 'hongscript-macos';
  const start = async () => (await call('device/code', { client_id })).json();
  const redeem = ({ device_code }) => call('device/token', {
    device_code, client_id, grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  });
  async function approve({ user_code }) {
    assert.match(user_code, /^[A-Z2-9]{8}$/);
    const path = 'device?user_code=' + user_code;
    assert.equal((await call('device/approve', { userCode: user_code })).ok, false);
    assert.equal((await (await call(path, undefined, browser)).json()).client_id, client_id);
    assert.ok((await call('device/approve', { userCode: user_code }, browser)).ok);
  }
  assert.equal((await call('device/code', { client_id: 'unknown' })).ok, false);
  assert.equal((await (await redeem(await start())).json()).error, 'authorization_pending');
  const other = await start();
  await approve(other);
  assert.equal((await redeem(other)).status, 403);
  await db.linkAccount({ userId: user.id, providerId: 'google', accountId: crypto.randomUUID() });
  const code = await start();
  await approve(code);
  const { access_token } = await (await redeem(code)).json();
  assert.ok(access_token);
  assert.equal((await redeem(code)).ok, false);
  const headers = { authorization: 'Bearer ' + access_token };
  const session = () => auth.api.getSession({ headers: new Headers(headers) });
  assert.equal((await session()).user.id, user.id);
  assert.ok((await call('sign-out', {}, headers)).ok);
  assert.equal(await session(), null);
});

test('workspace status checks the current account and returns only revision metadata', async () => {
  const { workspace } = await import('./workspace.mjs');
  const request = { account: 'me', action: 'status', key: 'project-1' };
  assert.equal((await workspace(null, 'other', request))[0], 409);
  const db = { query: async (query, params) => {
    assert.deepEqual(params, ['me', 'project-1']);
    assert.doesNotMatch(query, /payload/);
    return { rows: [{ revision: 2 }] };
  }};
  assert.deepEqual(await workspace(db, 'me', request), [200, { revision: 2 }]);
  assert.deepEqual(await workspace({ query: async () => ({ rows: [] }) }, 'me', request), [200, { revision: 0 }]);
});
