import { randomUUID } from 'node:crypto';
import { fieldCopy, divisions } from '../desktop/production/field.ts';
export async function initializeTeam(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS field_access(
 id text PRIMARY KEY, owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 project text NOT NULL, archive text NOT NULL, label text NOT NULL, recipient text NOT NULL,
 member_id text REFERENCES "user"(id) ON DELETE CASCADE, division text NOT NULL,
 state text NOT NULL DEFAULT 'pending', snapshot jsonb NOT NULL,
 feedback text NOT NULL DEFAULT '', version int NOT NULL DEFAULT 0,
 created timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,project,archive,recipient))`);
}
const denied = [403, { error: 'Akses tidak tersedia.' }];
export async function team(db, user, data) {
  if (!user?.id || !user.emailVerified || !user.email) return denied;
  const owner = user.id,
    mail = user.email.toLowerCase();
  const { id, action, key } = data;
  if (action === 'list') {
    const { rows } = await db.query(
      `SELECT id,label,division,state,created,owner_id=$1 as mine,
 CASE WHEN owner_id=$1 THEN recipient ELSE NULL END AS recipient,
 CASE WHEN state='active' AND (owner_id=$1 OR member_id=$2) THEN feedback ELSE NULL END AS feedback,version
 FROM field_access WHERE (owner_id=$1 AND project=$3) OR (recipient=$4 AND state='pending') OR
 (member_id=$2 AND state IN ('active','waiting')) ORDER BY created DESC`,
      [owner, owner, key, mail],
    );
    return [200, { rows }];
  }
  if (action === 'invite') {
    const recipient = String(data.recipient || '')
      .trim()
      .toLowerCase();
    if (
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient) ||
      recipient === mail ||
      recipient.length > 254 ||
      data.confirm !== true
    )
      return [400, { error: 'Periksa penerima dan persetujuan.' }];
    const result = await db.query('SELECT payload FROM workspace WHERE owner_id=$1 AND key=$2', [
      owner,
      key,
    ]);
    const doc = result.rows[0]?.payload;
    const archive = doc?.contents.production?.archives?.find((a) => a.id === data.archive);
    const docs = data.unit ? archive?.units?.find((u) => u.id === data.unit)?.docs : archive?.docs;
    if (!docs || !divisions(docs).includes(data.division))
      return [409, { error: 'Cadangkan revisi yang ditetapkan dahulu.' }];
    const previous = doc.contents.production.archives
      .filter((a) => a.day === archive.day && a.revision < archive.revision)
      .at(-1);
    const prior = data.unit
      ? previous?.units?.find((u) => u.id === data.unit)?.docs
      : previous?.docs;
    const snapshot = fieldCopy(docs, data.division, prior, previous?.revision);
    const label = doc.name + ' · Hari ' + archive.day + ' · Revisi ' + archive.revision;
    const r = await db.query(
      `INSERT INTO field_access(id,owner_id,project,archive,label,recipient,division,snapshot)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(owner_id,project,archive,recipient) DO UPDATE SET
 id=EXCLUDED.id, division=EXCLUDED.division,snapshot=EXCLUDED.snapshot,member_id=NULL,feedback='',version=0,state='pending',created=now()
 WHERE field_access.state IN ('revoked','declined') RETURNING id`,
      [
        randomUUID(),
        owner,
        key,
        archive.id,
        label,
        recipient,
        data.division,
        JSON.stringify(snapshot),
      ],
    );
    return r.rowCount ? [200, r.rows[0]] : [409, { error: 'Undangan sudah ada.' }];
  }
  if (!id || typeof id !== 'string') return denied;
  let result;
  if (action === 'accept' || action === 'decline') {
    result = await db.query(
      "UPDATE field_access SET state=$1,member_id=$2 WHERE id=$3 AND recipient=$4 AND state='pending'",
      [action === 'accept' ? 'waiting' : 'declined', owner, id, mail],
    );
  } else if (action === 'approve') {
    result = await db.query(
      "UPDATE field_access SET state='active' WHERE id=$1 AND owner_id=$2 AND state='waiting'",
      [id, owner],
    );
  } else if (action === 'revoke') {
    result = await db.query(
      "UPDATE field_access SET state='revoked',snapshot='[]'::jsonb,feedback='' WHERE id=$1 AND owner_id=$2 AND state IN ('pending','waiting','active')",
      [id, owner],
    );
  } else if (action === 'read') {
    result = await db.query(
      "SELECT snapshot,division,feedback,version FROM field_access WHERE id=$1 AND member_id=$2 AND state='active'",
      [id, owner],
    );
  } else if (action === 'feedback') {
    if (typeof data.note !== 'string' || data.note.length > 1500 || !Number.isInteger(data.version))
      return [400, { error: 'Periksa catatan.' }];
    result = await db.query(
      "UPDATE field_access SET feedback=$1,version=version+1 WHERE id=$2 AND member_id=$3 AND version=$4 AND state='active' AND division<>'Pembaca' RETURNING version",
      [data.note, id, owner, data.version],
    );
    if (!result.rowCount) {
      const fresh = await db.query(
        "SELECT version FROM field_access WHERE id=$1 AND member_id=$2 AND state='active' AND division<>'Pembaca'",
        [id, owner],
      );
      if (fresh.rowCount)
        return [409, { error: 'Versi catatan berubah. Muat ulang sebelum mengirim lagi.' }];
    }
  }
  return result?.rowCount ? [200, result.rows[0] ?? { ok: true }] : denied;
}
