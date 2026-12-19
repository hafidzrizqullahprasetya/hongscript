import { ask } from '../server/qwen.mjs';
// Only the repository's synthetic fixture is used for this benchmark.
import raw from '../desktop/production/zona.json' with { type: 'json' };
import questions from '../desktop/production/questions.json' with { type: 'json' };
import { initialize, sheets } from '../desktop/production/model.ts';
import { sources, retrieve } from '../desktop/production/assistant.ts';
const p = initialize(raw),
  ids = sheets(p).map((s) => s.id),
  corpus = sources(p, ids);
const endpoint = 'http://127.0.0.1:19437/api/';
async function invoke(path, body) {
  const r = await fetch(endpoint + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(135000),
  });
  if (!r.ok) throw Error(await r.text());
  return r.json();
}
const { embeddings } = await invoke('embed', {
  model: 'bge-m3',
  input: [...corpus.map((x) => x.text), ...questions.map((x) => x.q)],
});
const result = [];
for (const [i, { q, no, fact }] of questions.entries()) {
  const direct = retrieve(p, ids, q)[0]?.no;
  const v = embeddings[corpus.length + i];
  const top = corpus
    .map((s, j) => ({ ...s, score: embeddings[j].reduce((sum, x, k) => sum + x * v[k], 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const answer = await ask(q, top);
  const source = top.find((row) => row.no === String(answer.scene));
  const supported = !!(source && answer.quote && source.text.includes(answer.quote));
  result.push({
    q,
    direct: direct === no,
    retrieved: top[0].no === no,
    generated: supported && source.no === no && answer.quote.toLowerCase().includes(fact),
    source: source?.source,
    quote: answer.quote,
  });
}
console.log(JSON.stringify(result, null, 2));
