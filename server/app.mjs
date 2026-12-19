import { team, initializeTeam } from './team.mjs';
import { betterAuth } from 'better-auth';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { getMigrations } from 'better-auth/db/migration';
import { Pool } from 'pg';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { model } from './qwen.mjs';
import { initialize, sheets } from '../desktop/production/model.ts';
import zona from '../desktop/production/zona.json' with { type: 'json' };
import { permitted, search, approvedSources } from './rag.mjs';
import questions from '../desktop/production/questions.json' with { type: 'json' };
import { sources } from '../desktop/production/assistant.ts';
const origin = process.env.PUBLIC_ORIGIN || 'https://script.hongfilms.com';
const secrets = process.env.HONG_RUNTIME + '/secrets/';
const secret = (k) => readFileSync(secrets + k, 'utf8').trim();
const pool = new Pool({
  host: process.env.PGHOST || 'db',
  database: 'hongscript',
  user: 'hongscript',
  password: secret('db'),
  max: 8,
});
const providers = {};
for (const provider of ['google', 'apple']) {
  const key = provider.toUpperCase();
  if (process.env[key + '_CLIENT_ID'] && process.env[key + '_CLIENT_SECRET'])
    providers[provider] = {
      clientId: process.env[key + '_CLIENT_ID'],
      clientSecret: process.env[key + '_CLIENT_SECRET'],
    };
}
const opts = {
  database: pool,
  secret: secret('auth'),
  baseURL: origin,
  trustedOrigins: [origin],
  socialProviders: providers,
  advanced: { cookiePrefix: 'hongscript' },
  rateLimit: { enabled: true, window: 60, max: 60 },
};
const auth = betterAuth(opts);
const { runMigrations } = await getMigrations(opts);
await runMigrations();
await pool.query(`CREATE TABLE IF NOT EXISTS workspace(
 owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 key text NOT NULL,revision integer NOT NULL, payload jsonb NOT NULL,
 updated timestamptz DEFAULT now(),PRIMARY KEY(owner_id,key))`);
await initializeTeam(pool);
const handler = toNodeHandler(auth);
const example = initialize(zona);
const corpus = sources(
  example,
  sheets(example).map((s) => s.id),
);
let busy = false;
const server = createServer(async (req, res) => {
  const send = (code, data) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };
  try {
    const path = new URL(req.url, origin).pathname;
    if (req.method === 'GET' && path === '/api/health') {
      await pool.query('select 1');
      return send(200, {
        ok: true,
        storage: 'postgres',
        auth: 'better-auth',
        providers: Object.keys(providers),
      });
    }
    if (path.startsWith('/api/auth/')) return await handler(req, res);
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    const user = session?.user.id;
    if (req.method === 'GET' && path === '/api/account')
      return send(200, {
        providers: Object.keys(providers),
        name: session?.user.name || null,
        account: user || null,
        model,
      });
    const localExample =
      path === '/api/example' &&
      ['http://localhost:8587', 'http://127.0.0.1:8587'].includes(req.headers.origin);
    if (
      req.method !== 'POST' ||
      (req.headers.origin !== origin && !localExample) ||
      !req.headers['content-type']?.startsWith('application/json')
    )
      return send(403, { error: 'Permintaan tidak diizinkan.' });
    if (!user && path !== '/api/example') return send(401, { error: 'Masuk dahulu.' });
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8000000) return send(413, { error: 'Berkas terlalu besar.' });
    }
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return send(400, { error: 'JSON tidak valid.' });
    }
    if (!data || typeof data !== 'object' || Array.isArray(data))
      return send(400, { error: 'Format tidak sesuai.' });
    if (path === '/api/team') {
      const [code, result] = await team(pool, session.user, data);
      return send(code, result);
    }
    if (path === '/api/example' || path === '/api/ask') {
      // Anonymous demo can only select server-owned questions; never pass raw public prompts through.
      if (busy) return send(429, { error: 'Model sedang dipakai. Coba lagi.' });
      let question, refs;
      if (path === '/api/example') {
        const exampleQuestions = questions.map((x) => x.q);
        if (!Number.isInteger(data.index) || !exampleQuestions[data.index])
          return send(400, { error: 'Pilih pertanyaan contoh.' });
        question = exampleQuestions[data.index];
        if (samples.has(question)) return send(200, samples.get(question));
        refs = corpus;
      } else {
        if (!permitted(data))
          return send(400, { error: 'Konfirmasi pertanyaan dan sumber yang akan diperiksa.' });
        question = data.question;
        refs = approvedSources(data.sources);
      }
      busy = true;
      try {
        const result = await search(question, refs);
        if (path === '/api/example' && result.quote) samples.set(question, result);
        return send(200, result);
      } finally {
        busy = false;
      }
    }
    if (path === '/api/project') {
      if (typeof data.key !== 'string' || !/^[a-zA-Z0-9-]{1,75}$/.test(data.key))
        return send(400, { error: 'ID proyek salah.' });
      if (data.read === true) {
        const { rows } = await pool.query(
          'SELECT payload,revision,updated FROM workspace WHERE owner_id=$1 AND key=$2',
          [user, data.key],
        );
        return send(200, rows[0] ?? { revision: 0 });
      }
      if (
        !data.payload?.contents?.breakdown ||
        data.key !== data.payload.id ||
        !Number.isSafeInteger(data.revision) ||
        data.revision < 0
      )
        return send(400, { error: 'Salinan tidak valid.' });
      const result =
        data.revision === 0
          ? await pool.query(
              'INSERT INTO workspace(owner_id,key,revision,payload) VALUES($1,$2,1,$3) ON CONFLICT DO NOTHING RETURNING revision',
              [user, data.key, data.payload],
            )
          : await pool.query(
              'UPDATE workspace SET payload=$3,revision=revision+1,updated=now() WHERE owner_id=$1 AND key=$2 AND revision=$4 RETURNING revision',
              [user, data.key, data.payload, data.revision],
            );
      if (!result.rowCount)
        return send(409, { error: 'Versi di server berubah. Periksa salinan terbaru.' });
      return send(200, result.rows[0]);
    }
    return send(404, { error: 'Tidak ditemukan.' });
  } catch {
    if (!res.headersSent)
      send(503, { error: 'Layanan belum tersedia. Data lokal tetap dapat dipakai.' });
  }
});
const samples = new Map();
server.listen(8888, '0.0.0.0');
