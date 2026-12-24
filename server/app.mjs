import { desktopPlugins } from './desktop.mjs';
import { workspace, chat, initializeChat } from './workspace.mjs';
import { team, initializeTeam } from './team.mjs';
import { betterAuth } from 'better-auth';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { getMigrations } from 'better-auth/db/migration';
import { Pool } from 'pg';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { socketAgent } from './qwenChat.mjs';
import { hostedAgent } from './hongAI.mjs';
import { initialize, sheets } from '../desktop/src/domain/model.ts';
import zona from '../desktop/src/domain/fixtures/zona.json' with { type: 'json' };
import { permitted, search, approvedSources } from './rag.mjs';
import questions from '../desktop/src/domain/fixtures/questions.json' with { type: 'json' };
import { sources } from '../desktop/src/domain/assistant.ts';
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
// Compose runs inside Dokploy. Only the API sees the host's read-only secrets mount.
let oauth = {};
try {
  oauth = parseEnv(readFileSync(secrets + 'oauth.env', 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const providers = {};
for (const provider of ['google', 'apple']) {
  const key = provider.toUpperCase();
  const fromEnv = process.env[key + '_CLIENT_ID'] || process.env[key + '_CLIENT_SECRET'];
  const source = fromEnv ? process.env : oauth;
  const clientId = source[key + '_CLIENT_ID'];
  const clientSecret = source[key + '_CLIENT_SECRET'];
  if (clientId && clientSecret) providers[provider] = { clientId, clientSecret };
}
const opts = {
  database: pool,
  plugins: desktopPlugins(),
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
await initializeChat(pool);
const handler = toNodeHandler(auth);
const example = initialize(zona);
const corpus = sources(
  example,
  sheets(example).map((s) => s.id),
);
const agent = process.env.HONGFILMS_AI_ENABLED === 'socket'
  ? socketAgent(process.env.HONG_RUNTIME)
  : hostedAgent(process.env.HONGFILMS_AI_ENABLED === '1');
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
    // A workspace session from another provider alone does not grant model access.
    const googleAccount = user && (path === '/api/account' || path === '/api/hongfilms-ai' || path === '/api/chat')
      ? (await pool.query(
          'SELECT 1 FROM "account" WHERE "userId"=$1 AND "providerId"=$2 LIMIT 1',
          [user, 'google'],
        )).rowCount > 0
      : false;
    if (req.method === 'GET' && path === '/api/account')
      return send(200, {
        providers: Object.keys(providers),
        name: session?.user.name || null,
        email: session?.user.email || null,
        account: user || null,
        ai: agent.enabled,
        googleAccount,
        desktopLogin: !!providers.google,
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
    if ((path === '/api/hongfilms-ai' || path === '/api/chat') && !googleAccount)
      return send(403, { error: 'Masuk dengan Google untuk memakai Tanya HongFilms.' });
    if (path === '/api/hongfilms-ai' && !agent.enabled)
      return send(503, { error: 'Fitur belum aktif.' });
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > (path === '/api/hongfilms-ai' ? 13000 : path === '/api/chat' ? 40000 : 8000000))
        return send(413, { error: 'Berkas terlalu besar.' });
    }
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return send(400, { error: 'JSON tidak valid.' });
    }
    if (!data || typeof data !== 'object' || Array.isArray(data))
      return send(400, { error: 'Format tidak sesuai.' });
    if (path === '/api/hongfilms-ai') {
      const stop = new AbortController();
      res.once('close', () => stop.abort());
      const [code, result] = await agent.run(user, data, stop.signal);
      if (!res.destroyed) send(code, result);
      return;
    }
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
        const { model: _model, method: _method, ...result } = await search(question, refs);
        if (path === '/api/example' && result.quote) samples.set(question, result);
        return send(200, result);
      } finally {
        busy = false;
      }
    }
    if (path === '/api/chat') {
      const [code, result] = await chat(pool, user, data);
      return send(code, result);
    }
    if (path === '/api/project') {
      const [code, result] = await workspace(pool, user, data);
      return send(code, result);
    }
    return send(404, { error: 'Tidak ditemukan.' });
  } catch {
    if (!res.headersSent)
      send(503, { error: 'Layanan belum tersedia. Data lokal tetap dapat dipakai.' });
  }
});
const samples = new Map();
server.listen(8888, '0.0.0.0');
