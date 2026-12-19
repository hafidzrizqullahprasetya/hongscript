// Run only on a disposable DB. Temporary tables shadow the production schema.
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { initializeTeam, team } from './team.mjs';
import { reports } from '../desktop/production/outputs.ts';
import zona from '../desktop/production/zona.json' with { type: 'json' };
import { initialize } from '../desktop/production/model.ts';
import { divisions } from '../desktop/production/field.ts';
if (process.env.PGDATABASE !== 'hongscript_test') throw Error('Use hongscript_test');
const db = new Client();
await db.connect();
try {
  await db.query('BEGIN');
  await db.query(
    'CREATE TEMP TABLE "user"(id text PRIMARY KEY);CREATE TEMP TABLE workspace(owner_id text,key text,payload jsonb)',
  );
  await db.query("INSERT INTO \"user\" VALUES ('owner'),('reader'),('wrong')");
  await initializeTeam({ query: (sql) => db.query(sql.replace('CREATE TABLE', 'CREATE TEMP TABLE')) });
  const user = (id) => ({ id, email: id + '@example.invalid', emailVerified: true });
  const owner = user('owner'),
    reader = user('reader'),
    wrong = user('wrong');
  const doc = initialize(zona),
    docs = reports(doc, 3);
  doc.contents.production.archives = [{ id: 'arch', day: 3, revision: 2, docs }];
  await db.query("INSERT INTO workspace VALUES ('owner','one',$1)", [doc]);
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
    assert.ok(snapshot.length > 0);
    for (const sec of snapshot.flatMap((d) => d.sections)) {
      assert.notEqual(sec.name, 'Kontak diizinkan');
      assert.ok(!sec.headers.includes('Sinopsis'));
      if (sec.name === 'Kebutuhan per pemakaian') assert.ok(sec.rows.every((r) => r[0] === division));
    }
    await run(reader, 'feedback', division === 'Pembaca' ? 403 : 200, { version: 0, note: 'Uji' });
    if (division !== 'Pembaca') await run(reader, 'feedback', 409, { version: 0, note: 'lama' });
    await run(owner, 'revoke', 200);
    await run(reader, 'read', 403);
    await run(reader, 'feedback', 403, { version: 1, note: 'ditolak' });
    console.log(division, 'ok');
  }
} finally {
  await db.query('ROLLBACK');
  await db.end();
}
