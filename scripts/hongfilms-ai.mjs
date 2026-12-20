// Local companion for the standalone HongScript build. Neither the model nor
// the file system is exposed to the browser. No project payload is accepted.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = join(homedir(), 'Library', 'Application Support', 'HongScript', 'ai');
const bin = process.env.HS_INFERENCE_BIN || join(folder, 'runtime', 'llama-completion');
const engine = process.env.HONGFILMS_AI_ENGINE || 'qwen';
const model =
  process.env.HS_INFERENCE_FILE ||
  join(
    folder,
    engine === 'deepseek'
      ? 'DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M.gguf'
      : 'Qwen3.5-0.8B-Q4_K_M.gguf',
  );
import { task, decode, renderPrompt } from '../server/hongAI.mjs';
export async function generate(job, signal) {
  const input = renderPrompt(job, engine);
  return new Promise((resolveJob, reject) => {
    const child = spawn(
      bin,
      [
        '--offline',
        '-m',
        model,
        '-c',
        '4096',
        '-t',
        '4',
        '-ngl',
        '99',
        '-n',
        String(job.limit),
        '--no-display-prompt',
        '--no-conversation',
        '--color',
        'off',
        '--no-warmup',
        '--temp',
        '0.36',
        '--seed',
        '207',
        '--repeat-penalty',
        '1.12',
        '--repeat-last-n',
        '128',
        '--no-escape',
        '--no-perf',
        '--json-schema',
        JSON.stringify(job.schema),
        '-f',
        '/dev/stdin',
      ],
      {
        cwd: dirname(bin),
        stdio: ['pipe', 'pipe', 'ignore'],
        env: { HOME: homedir(), PATH: '/usr/bin:/bin', LANG: 'en_US.UTF-8' },
      },
    );
    const cancel = () => child.kill('SIGKILL');
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    const timer = setTimeout(cancel, 90000);
    let output = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      output += chunk;
      if (output.length > 15000) cancel();
    });
    child.stdin.on('error', () => {});
    child.on('error', reject);
    child.once('close', (code) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      try {
        if (code !== 0) throw Error('process');
        resolveJob(decode(job, output));
      } catch (e) {
        reject(e);
      }
    });
    child.stdin.end(input);
  });
}

export function localServer(html, infer = generate) {
  let running = false;
  return createServer(async (req, res) => {
    const origin = 'http://127.0.0.1:' + req.socket.localPort;
    const finish = (status, data = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    if ('http://' + req.headers.host !== origin) return finish(403);
    if (req.method === 'GET' && ['/', '/ai'].includes(req.url)) {
      if (req.url === '/') {
        res.writeHead(302, { Location: '/ai' });
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html.replace('<head>', '<head><meta name="hongfilms-ai" content="local">'));
    }
    if (req.method === 'GET' && req.url === '/ready') return finish(200, { hongfilms: true });
    if (req.method !== 'POST' || req.url !== '/local-ai') return finish(404);
    if (
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json' ||
      req.headers['x-hongscript'] !== 'local'
    )
      return finish(403);
    if (running) return finish(429);
    let job;
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 13000) return finish(413);
      }
      job = task(JSON.parse(body));
    } catch {
      return finish(400);
    }
    if (running) return finish(429);
    running = true;
    const controller = new AbortController();
    res.once('close', () => controller.abort());
    try {
      const result = await infer(job, controller.signal);
      finish(200, result);
    } catch {
      if (!res.destroyed) finish(503);
    } finally {
      running = false;
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file =
    process.argv[2] || fileURLToPath(new URL('../desktop/dist/HongScript.html', import.meta.url));
  if (![bin, model, file].every((f) => existsSync(f))) {
    console.error('Komponen HongFilms AI belum lengkap. Periksa instalasi lokal HongScript.');
    process.exit(1);
  }
  const server = localServer(readFileSync(file, 'utf8'));
  server.on('error', () => {
    console.error('Alamat lokal sedang dipakai.');
    process.exit(1);
  });
  server.listen(5197, '127.0.0.1', () =>
    console.log('HongFilms AI siap di http://127.0.0.1:5197/ai'),
  );
}
