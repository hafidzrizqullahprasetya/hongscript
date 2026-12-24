import { destinations } from '../desktop/src/domain/agent/agentTools.ts';
// Selalu ambil pemilik dari sesi. Daftar hanya mengirim metadata.
export async function workspace(db, owner, data) {
  if (!owner) return [401, { error: 'Masuk dahulu.' }];
  if (data.account !== owner) return [409, { error: 'Akun berubah. Buka ulang ruang kerja.' }];
  if (data.action === 'list') {
    const { rows } = await db.query(
      `SELECT key, left(payload->>'name',160) AS name, revision, updated
       FROM workspace WHERE owner_id=$1 ORDER BY updated DESC, key`,
      [owner],
    );
    return [200, { projects: rows }];
  }
  const { key, revision, payload } = data;
  if (typeof key !== 'string' || !/^[a-zA-Z0-9-]{1,75}$/.test(key))
    return [400, { error: 'ID proyek salah.' }];
  if (data.action === 'status') {
    const { rows } = await db.query(
      'SELECT revision,updated FROM workspace WHERE owner_id=$1 AND key=$2',
      [owner, key],
    );
    return [200, rows[0] ?? { revision: 0 }];
  }
  if (data.action === 'read') {
    const { rows } = await db.query(
      'SELECT payload,revision,updated FROM workspace WHERE owner_id=$1 AND key=$2',
      [owner, key],
    );
    return rows.length ? [200, rows[0]] : [404, { error: 'Salinan tidak ditemukan.' }];
  }
  if (
    data.action !== 'save' ||
    data.consent !== true ||
    !payload?.contents?.breakdown ||
    typeof payload.name !== 'string' ||
    !payload.name.trim() ||
    payload.type !== 'schedule' ||
    key !== payload.id ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return [400, { error: 'Periksa proyek dan persetujuan pencadangan.' }];
  const result =
    revision === 0
      ? await db.query(
          'INSERT INTO workspace(owner_id,key,revision,payload) VALUES($1,$2,1,$3) ON CONFLICT DO NOTHING RETURNING revision,updated',
          [owner, key, payload],
        )
      : await db.query(
          'UPDATE workspace SET payload=$3,revision=revision+1,updated=now() WHERE owner_id=$1 AND key=$2 AND revision=$4 RETURNING revision,updated',
          [owner, key, payload, revision],
        );
  if (!result.rowCount)
    return [
      409,
      {
        error: 'Versi akun lebih baru. Buka sebagai salinan untuk membandingkan. Draf lokal tetap aman.',
      },
    ];
  return [200, result.rows[0]];
}

// Keep only display text, scoped to the authenticated owner and project. The
// transcript is separate from published documents and from the inference input.
export async function initializeChat(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS chat_history(
    owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    scope text NOT NULL, turns jsonb NOT NULL, PRIMARY KEY(owner_id,scope))`);
}

export async function chat(db, owner, data) {
  if (!owner) return [401, { error: 'Masuk dahulu.' }];
  if (data.account !== owner) return [409, { error: 'Akun berubah. Muat ulang halaman.' }];
  const { scope, action, question, answer, session = '', destination } = data;
  if (destination !== undefined && (typeof destination !== 'string' || !destinations.includes(destination)))
    return [400, { error: 'Tujuan tidak dikenal.' }];
  if (typeof scope !== 'string' || !/^(home|project-[a-zA-Z0-9-]{1,75})$/.test(scope))
    return [400, { error: 'Periksa proyek.' }];
  if (
    typeof session !== 'string' ||
    (session !== '' && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(session))
  )
    return [400, { error: 'Periksa sesi.' }];
  // The empty session retains the original key for pre-existing conversations.
  const key = session ? scope + ':' + session : scope;
  if (action === 'list') {
    const { rows } = await db.query(
      `SELECT scope, left(turns->0->>'question',100) AS title
      FROM chat_history WHERE owner_id=$1 AND (scope=$2 OR starts_with(scope,$2||':'))
      AND jsonb_array_length(turns)>0 ORDER BY scope`,
      [owner, scope],
    );
    return [
      200,
      {
        sessions: rows.map((row) => ({ session: row.scope.slice(scope.length + 1), title: row.title })),
      },
    ];
  }
  if (action === 'delete' && data.confirm === true && Object.hasOwn(data, 'session')) {
    await db.query('DELETE FROM chat_history WHERE owner_id=$1 AND scope=$2', [owner, key]);
    return [200, { deleted: true }];
  }
  if (action === 'read') {
    const { rows } = await db.query('SELECT turns FROM chat_history WHERE owner_id=$1 AND scope=$2', [
      owner,
      key,
    ]);
    return [200, { turns: rows[0]?.turns ?? [] }];
  }
  if (
    action !== 'append' ||
    typeof question !== 'string' ||
    !question.trim() ||
    question.length > 2400 ||
    typeof answer !== 'string' ||
    !answer.trim() ||
    answer.length > 6000
  )
    return [400, { error: 'Periksa isi pesan.' }];
  const entry = destination ? { question, answer, destination } : { question, answer };
  await db.query(
    `INSERT INTO chat_history (owner_id,scope,turns) VALUES ($1,$2,$3::jsonb)
    ON CONFLICT (owner_id,scope) DO UPDATE SET turns =
    (CASE WHEN jsonb_array_length(chat_history.turns) >= 20
          THEN chat_history.turns - 0 ELSE chat_history.turns END) || excluded.turns`,
    [owner, key, JSON.stringify([entry])],
  );
  return [200, { saved: true }];
}
