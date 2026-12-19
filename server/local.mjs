// The Linux app talks to this user's private socket. No network listener or session cookies.
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { unlinkSync } from 'node:fs';
import { permitted, search, approvedSources } from './rag.mjs';
const address = homedir() + '/.local/share/hongscript/runtime/ask.sock';
process.umask(0o077);
try {
  unlinkSync(address);
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
let running = false;
createServer({ allowHalfOpen: true }, (socket) => {
  let text = '';
  socket.setEncoding('utf8');
  socket.setTimeout(72000, () => socket.destroy());
  socket.on('error', () => socket.destroy());
  socket.on('data', (v) => {
    text += v;
    if (text.length > 64000) socket.destroy();
  });
  socket.on('end', async () => {
    try {
      const data = JSON.parse(text);
      if (!permitted(data) || running) return socket.end('{}');
      running = true;
      try {
        socket.end(JSON.stringify(await search(data.question, approvedSources(data.sources))));
      } finally {
        running = false;
      }
    } catch {
      socket.end('{}');
    }
  });
}).listen(address);
