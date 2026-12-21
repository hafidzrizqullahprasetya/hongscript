// Only the local development server holds the model credential.
import { createServer } from 'vite';
import { qwenAgent } from '../server/qwenChat.mjs';

const agent = qwenAgent(process.env.HONGFILMS_QWEN_KEY);
delete process.env.HONGFILMS_QWEN_KEY;
const port = 5174;
const host = 'localhost:' + port;
const server = await createServer({
  server: { host: 'localhost', port, strictPort: true },
  plugins: [
    {
      name: 'hongscript-qwen',
      transformIndexHtml() {
        return [
          { tag: 'meta', attrs: { name: 'hongfilms-ai', content: 'qwen-dev' }, injectTo: 'head' },
        ];
      },
      configureServer(vite) {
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
