// Only the local development server holds the model credential.
import { createServer } from 'vite';
import { qwenAgent } from '../server/qwenChat.mjs';

const agent = process.env.HONGSCRIPT_DEV_API ? null : qwenAgent(process.env.HONGFILMS_QWEN_KEY);
delete process.env.HONGFILMS_QWEN_KEY;
// Point to a local Better Auth API only when the developer has configured one.
// In this profile every API call, including AI, requires the normal backend checks.
const backend = process.env.HONGSCRIPT_DEV_API;
if (backend) {
  const url = new URL(backend);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.origin !== backend ||
    !url.port ||
    url.port === '5174' ||
    url.protocol !== 'http:'
  )
    throw Error('HONGSCRIPT_DEV_API harus berupa origin HTTP lokal, misalnya http://127.0.0.1:8888');
}
const port = !backend && process.env.HONGSCRIPT_DEV_PORT === '5175' ? 5175 : 5174;
const host = 'localhost:' + port;
const server = await createServer({
  server: {
    host: 'localhost',
    port,
    strictPort: true,
    proxy: backend ? { '/api/': backend } : undefined,
  },
  plugins: [
    {
      name: 'hongscript-qwen',
      transformIndexHtml() {
        return [
          {
            tag: 'meta',
            attrs: { name: 'hongfilms-ai', content: backend ? 'auth-dev' : 'qwen-dev' },
            injectTo: 'head',
          },
        ];
      },
      configureServer(vite) {
        if (backend) return;
        vite.middlewares.use('/api/account', (req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(
            JSON.stringify({ account: null, providers: [], googleAccount: false, ai: agent.enabled }),
          );
        });
        vite.middlewares.use('/api/hongfilms-ai', async (req, res) => {
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'application/json');
          const send = (code, data) => {
            res.statusCode = code;
            res.end(JSON.stringify(data));
          };
          if (
            req.method !== 'POST' ||
            req.url !== '/' ||
            req.headers.host !== host ||
            req.headers.origin !== 'http://' + host ||
            req.headers['x-hongscript'] !== 'local' ||
            req.headers['content-type'] !== 'application/json'
          )
            return send(403, {});
          const controller = new AbortController();
          res.once('close', () => controller.abort());
          try {
            let body = '';
            req.setEncoding('utf8');
            for await (const part of req) {
              body += part;
              if (body.length > 12000) return send(413, {});
            }
            const [code, data] = await agent.run('localhost', JSON.parse(body), controller.signal);
            send(code, data);
          } catch {
            send(400, {});
          }
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
