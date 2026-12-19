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
        error:
          'Versi akun lebih baru. Buka sebagai salinan untuk membandingkan. Draf lokal tetap aman.',
      },
    ];
  return [200, result.rows[0]];
}
