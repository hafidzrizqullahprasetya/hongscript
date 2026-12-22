import { request } from 'node:http';
import { homedir } from 'node:os';
import { lexical, rank } from '../desktop/src/domain/evidence.ts';
import { ask } from './qwen.mjs';
const root = process.env.HONG_RUNTIME || homedir() + '/.local/share/hongscript';
async function embed(input) {
  return await new Promise((resolve, reject) => {
    const req = request(
      {
        socketPath: root + '/runtime/embed.sock',
        method: 'POST',
        path: '/api/embed',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(18000),
      },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) throw Error();
            resolve(JSON.parse(raw).embeddings);
          } catch {
            reject(Error('Embedding gagal.'));
          }
        });
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ model: 'bge-m3', input }));
  });
}
export function permitted(data) {
  return (
    data?.consent === true &&
    typeof data.question === 'string' &&
    data.question.trim().length > 0 &&
    data.question.length <= 300 &&
    Array.isArray(data.sources) &&
    data.sources.length > 0 &&
    data.sources.length <= 12 &&
    data.sources.every(
      (r) =>
        r &&
        ['id', 'no', 'source', 'text'].every((k) => typeof r[k] === 'string' && r[k].trim()) &&
        r.id.length <= 100 &&
        r.no.length <= 64 &&
        r.source.length <= 320 &&
        r.text.length <= 1400,
    )
  );
}
export async function search(question, rows, embedding = embed, generate = ask) {
  let refs, method;
  try {
    const vectors = await embedding([question, ...rows.map((x) => x.text)]);
    refs = rank(rows, question, vectors);
    method = 'BGE-M3 + kata kunci';
  } catch {
    refs = lexical(rows, question).slice(0, 3);
    method = 'Kata kunci';
  }
  if (!refs.length) return { quote: '', method };
  const result = await generate(question, refs);
  const source = refs.find(
    (x) => x.id === result.id && x.source === result.source && x.text.includes(result.quote),
  );
  return source && result.quote?.trim() ? { ...result, method } : { quote: '', method };
}
export const approvedSources = (rows) =>
  rows.map(({ id, no, source, text }) => ({ id, no, source, text }));
