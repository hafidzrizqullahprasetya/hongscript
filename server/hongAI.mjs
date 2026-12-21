const clean = (text) => text.replace(/[<>\u0000｜]/gu, ' ').trim();
const str = (maxLength) => ({ type: 'string', minLength: 1, maxLength });
const object = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export function task(data) {
  if (
    !data ||
    typeof data.text !== 'string' ||
    !data.text.trim() ||
    data.text.length > 2400 ||
    Object.keys(data).some((k) => !['text', 'count', 'mode'].includes(k))
  )
    throw Error('input');
  const input = clean(data.text);
  const style =
    'Kamu HongFilms AI, penulis skenario Indonesia. Tulis JSON dalam bahasa Indonesia yang alami.';
  if (
    data.mode === 'scenes' &&
    Number.isInteger(data.count) &&
    data.count >= 1 &&
    data.count <= 8
  ) {
    const item = object({
      tempat: str(55),
      ruang: { enum: ['INT', 'EXT'] },
      waktu: { enum: ['Pagi', 'Siang', 'Sore', 'Malam'] },
      tokoh: str(72),
      aksi: str(140),
    });
    const keys = Array.from({ length: data.count }, (_, i) => 'adegan' + (i + 1));
    const schema = object(Object.fromEntries(keys.map((k) => [k, item])));
    return {
      schema,
      keys,
      limit: 200 * data.count + 80,
      prompt:
        style +
        '\nBuat ' +
        data.count +
        ' adegan film pendek berurutan sesuai ide pengguna. Setiap adegan berbeda, peristiwa saling berkaitan. Gunakan nama tokoh dan tempat persis dari ide pengguna. Setiap adegan berisi aksi berbeda. Pada adegan terakhir tunjukkan hasil tindakan tokoh. Tempat berupa nama set singkat. Tokoh hanya nama karakter dipisah koma. Aksi satu kalimat visual singkat, maksimal 16 kata. Semua teks harus bahasa Indonesia.\nIde pengguna: ' +
        input,
    };
  }
  if (data.mode === 'ask' && data.count === undefined) {
    const context = /\bproperti\b/i.test(input)
      ? 'Dalam produksi film properti berarti benda fisik kecil untuk dipakai pemain. Sebutkan nama benda dan kegunaannya di layar.'
      : '';
    return {
      schema: object({ jawaban: str(860) }),
      limit: 320,
      prompt:
        'Kamu Tanya HongFilms, asisten produksi film. ' +
        context +
        '\nJawab permintaan secara langsung, padat, spesifik, maksimal 75 kata. Berikan ide kreatif hanya jika diminta. Data proyek dan catatan pribadi tidak disertakan. Gunakan kunci jawaban.\nPertanyaan: ' +
        input,
    };
  }
  throw Error('input');
}

function safe(value, max = 180) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    /deep[\s-]*seek|qwen|alibaba|openai|chatgpt|llama|ollama|<think|<\||[\u3400-\u9fff]/iu.test(
      value,
    )
  )
    throw Error('invalid');
  return value.trim();
}
export function decode(job, output) {
  const data = JSON.parse(
    output
      .trim()
      .replace(/(?:\[end of text\]|<\|im_end\|>|<｜end▁of▁sentence｜>)\s*$/u, '')
      .trim(),
  );
  if (!job.keys) return { answer: safe(data.jawaban, 1100) };
  const seen = new Set();
  return {
    scenes: job.keys.map((k) => {
      const item = data[k];
      const key = safe(item.aksi, 320).toLowerCase();
      if (seen.has(key)) throw Error('duplicate');
      seen.add(key);
      if (
        !['INT', 'EXT'].includes(item.ruang) ||
        !['Pagi', 'Siang', 'Sore', 'Malam'].includes(item.waktu)
      )
        throw Error('invalid');
      return {
        set: safe(item.tempat, 80),
        intExt: item.ruang,
        dayNight: item.waktu,
        players: safe(item.tokoh, 120),
        synopsis: safe(item.aksi, 320),
      };
    }),
  };
}
export function renderPrompt(job, engine = 'qwen') {
  return engine === 'deepseek'
    ? '<｜begin▁of▁sentence｜><｜User｜>' + job.prompt + '<｜Assistant｜><think>\n\n</think>\n\n'
    : '<|im_start|>user\n' +
        job.prompt +
        '<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
}
export async function inferServer(job, signal, endpoint = 'http://inference:8080/completion') {
  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.any([signal, AbortSignal.timeout(65000)]),
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    body: JSON.stringify({
      prompt: renderPrompt(job, process.env.HONGFILMS_AI_ENGINE),
      n_predict: job.limit,
      json_schema: job.schema,
      stream: false,
      temperature: 0.36,
      seed: 207,
      repeat_penalty: 1.12,
      repeat_last_n: 128,
      cache_prompt: false,
    }),
  });
  if (!response.ok) throw Error('inference');
  const { content } = await response.json();
  return decode(job, content);
}
// One private inference slot per instance. No prompts, projects or answers in logs.
export function hostedAgent(enabled, infer = inferServer) {
  let busy = false;
  const recent = new Map();
  return {
    enabled,
    async run(user, data, signal) {
      if (!user) return [401, { error: 'Masuk dahulu.' }];
      if (!enabled) return [503, { error: 'Layanan belum aktif.' }];
      const { consent, ...input } = data;
      if (consent !== true) return [400, { error: 'Izinkan pemrosesan instruksi dahulu.' }];
      let job;
      try {
        job = task(input);
      } catch {
        return [400, { error: 'Periksa instruksi dan jumlah adegan.' }];
      }
      const now = Date.now();
      for (const [id, slot] of recent) if (now >= slot.until) recent.delete(id);
      const slot = recent.get(user) || { until: now + 60000, requests: 0 };
      if (busy || slot.requests >= 10) return [429, { error: 'Sedang sibuk. Coba lagi sebentar.' }];
      slot.requests++;
      recent.set(user, slot);
      busy = true;
      try {
        return [200, await infer(job, signal)];
      } catch {
        return [
          503,
          { error: 'Belum bisa menyusun jawaban. Coba lagi atau gunakan rincian adegan.' },
        ];
      } finally {
        busy = false;
      }
    },
  };
}
