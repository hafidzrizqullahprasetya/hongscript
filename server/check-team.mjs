import { workspace, chat, initializeChat } from './workspace.mjs';
// Run only on a disposable DB. Temporary tables shadow the production schema.
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { initializeTeam, team } from './team.mjs';
import { reports } from '../desktop/src/domain/outputs.ts';
import zona from '../desktop/src/domain/fixtures/zona.json' with { type: 'json' };
import { initialize } from '../desktop/src/domain/model.ts';
import { publish } from '../desktop/src/domain/revisions.ts';
import { divisions, fieldCopy } from '../desktop/src/domain/field.ts';
if (process.env.PGDATABASE !== 'hongscript_test') throw Error('Use hongscript_test');
const db = new Client();
await db.connect();
try {
  await db.query('BEGIN');
  await db.query(
    'CREATE TEMP TABLE "user"(id text PRIMARY KEY);CREATE TEMP TABLE workspace(owner_id text,key text,payload jsonb,revision integer DEFAULT 1,updated timestamptz DEFAULT now(),PRIMARY KEY(owner_id,key))',
  );
  await db.query("INSERT INTO \"user\" VALUES ('owner'),('reader'),('wrong')");
  await initializeTeam({
    query: (sql) => db.query(sql.replace('CREATE TABLE', 'CREATE TEMP TABLE')),
  });
  await initializeChat({ query: sql => db.query(sql.replace('CREATE TABLE', 'CREATE TEMP TABLE')) });
  const log = { action: 'append', scope: 'home', account: 'owner', answer: 'Halo' };
  assert.equal((await chat(db, 'reader', log))[0], 409);
  assert.equal((await chat(db, null, log))[0], 401);
  assert.equal((await chat(db, 'owner', log))[0], 400);
  for (let i=0;i<22;i++)
    assert.equal((await chat(db, 'owner', {...log, question: String(i), private: 'x'}))[0], 200);
  const history = async (account, scope) => (await chat(db, account, {action:'read',account,scope}))[1].turns;
  assert.deepEqual(await history('reader','home'), []);
  assert.deepEqual(await history('owner','project-test'), []);
  const turns = await history('owner','home');
  assert.equal(turns.length, 20);
  assert.deepEqual(turns[0], {question:'2',answer:'Halo'});
  assert.equal(turns.at(-1).question, '21');
  const session = 'd93ffecd-db1b-4a97-a272-d60711665d6f';
  const scoped = { ...log, question: 'Pesan baru', session };
  const call = async (data, account = 'owner') => chat(db, account, { ...scoped, account, ...data });
  assert.equal((await call({session:'home:proyek'}))[0], 400);
  assert.equal((await call({destination:'Tab Palsu'}))[0], 400);
  assert.equal((await call({destination:123}))[0], 400);
  assert.equal((await call({destination:'Laporan Hari kerja'}))[0], 200);
  assert.equal((await call({action:'read'}))[1].turns[0].destination, 'Laporan Hari kerja');
  assert.equal((await call({action:'delete',confirm:true}))[1].deleted, true);
  assert.equal((await call({}))[0], 200);
  assert.equal(Object.hasOwn((await call({action:'read'}))[1].turns[0], 'destination'), false);
  assert.equal((await call({}, 'reader'))[0], 200);
  assert.equal((await call({scope:'project-abc'}))[0], 200);
  assert.equal((await call({scope:'project-ab'}))[0], 200);
  assert.equal((await call({action:'list',scope:'project-ab'}))[1].sessions.length,1);
  assert.deepEqual((await call({action:'list'}))[1].sessions.map(s=>s.session).sort(), ['', session]);
  assert.equal((await call({action:'delete'}))[0], 400);
  assert.equal((await call({action:'read'}))[1].turns.length,1);
  assert.equal((await call({action:'delete',confirm:true}))[1].deleted,true);
  assert.equal((await call({action:'read'}))[1].turns.length,0);
  assert.equal((await call({action:'read'},'reader'))[1].turns.length,1);
  assert.equal((await history('owner','home')).length,20);
  console.log('Riwayat sesi terpisah per akun dan proyek');
  const user = (id) => ({ id, email: id + '@example.invalid', emailVerified: true });
  const owner = user('owner'),
    reader = user('reader'),
    wrong = user('wrong');
  const doc = initialize(zona),
    docs = reports(doc, 3);
  const first = publish(doc, 1).contents.production.archives[0];
  doc.contents.production.archives = [first, { id: 'arch', day: 3, revision: 2, docs }];
  await db.query("INSERT INTO workspace(owner_id,key,payload) VALUES ('owner','one',$1)", [doc]);
  const backup = {
    action: 'save',
    account: owner.id,
    key: doc.id,
    payload: doc,
    consent: true,
    revision: 0,
  };
  const status = async (id, params) => (await workspace(db, id, params))[0];
  assert.equal(await status(null, backup), 401);
  assert.equal(await status(reader.id, backup), 409);
  assert.equal(await status(owner.id, { ...backup, consent: false }), 400);
  assert.equal(await status(owner.id, backup), 200);
  assert.equal(await status(owner.id, backup), 409);
  assert.equal(await status(owner.id, { ...backup, revision: 1 }), 200);
  assert.equal(await status(owner.id, { ...backup, revision: 1 }), 409);
  const read = { ...backup, action: 'read' };
  assert.equal(await status(reader.id, { ...read, account: reader.id }), 404);
  const [, project] = await workspace(db, owner.id, read);
  assert.equal(project.revision, 2);
  assert.equal(project.payload.id, doc.id);
  const list = async (account) =>
    (await workspace(db, account, { account, action: 'list' }))[1].projects;
  assert.deepEqual(await list(reader.id), []);
  const mine = (await list(owner.id)).find((x) => x.key === doc.id);
  assert.equal(mine.name, doc.name);
  assert.equal(Object.hasOwn(mine, 'payload'), false);
  console.log('Workspace pemilik, persetujuan, metadata dan konflik versi lulus');
  for (const division of ['Pembaca', divisions(docs)[1]]) {
    let id;
    async function run(u, action, code, extra = {}) {
      const [status, result] = await team(db, u, { action, id, key: 'one', ...extra });
      assert.equal(status, code, action + ' ' + JSON.stringify(result).slice(0, 90));
      return result;
    }
    const invite = { recipient: reader.email, archive: 'arch', confirm: true, division };
    await run(wrong, 'invite', 409, invite);
    id = (await run(owner, 'invite', 200, invite)).id;
    assert.equal((await run(reader, 'list', 200)).rows[0].state, 'pending');
    await run(reader, 'read', 403);
    await run(wrong, 'accept', 403);
    await run(reader, 'accept', 200);
    await run(reader, 'read', 403);
    await run(reader, 'approve', 403);
    await run(owner, 'approve', 200);
    await run(wrong, 'read', 403);
    const { snapshot } = await run(reader, 'read', 200);
    assert.deepEqual(snapshot, fieldCopy(docs, division));
    assert.ok(!Object.hasOwn(snapshot[0], 'crew'));
    for (const sec of snapshot.flatMap((d) => d.sections)) {
      assert.notEqual(sec.name, 'Kontak diizinkan');
      assert.ok(!sec.headers.includes('Sinopsis'));
      if (sec.name === 'Kebutuhan per pemakaian')
        assert.ok(sec.rows.every((r) => r[0] === division));
    }
    await run(reader, 'feedback', division === 'Pembaca' ? 403 : 200, { version: 0, note: 'Uji' });
    if (division !== 'Pembaca') await run(reader, 'feedback', 409, { version: 0, note: 'lama' });
    await run(owner, 'revoke', 200);
    await run(reader, 'read', 403);
    await run(reader, 'feedback', 403, { version: 1, note: 'ditolak' });
    console.log(division, 'ok');
  }
  const unit = first.units[0];
  const invite = {
    action: 'invite',
    key: 'one',
    recipient: reader.email,
    archive: first.id,
    division: 'Pembaca',
    confirm: true,
    unit: unit.id,
  };
  assert.equal((await team(db, owner, { ...invite, unit: 'missing' }))[0], 409);
  const [statusCode, invitation] = await team(db, owner, invite);
  assert.equal(statusCode, 200);
  const id = invitation.id;
  await team(db, reader, { action: 'accept', id });
  await team(db, owner, { action: 'approve', id });
  const [, result] = await team(db, reader, { action: 'read', id });
  assert.deepEqual(result.snapshot, fieldCopy(unit.docs, 'Pembaca'));
  assert.notDeepEqual(result.snapshot, fieldCopy(first.docs, 'Pembaca'));
  console.log('Snapshot per unit sesuai pratinjau lokal');
} finally {
  await db.query('ROLLBACK');
  await db.end();
}
