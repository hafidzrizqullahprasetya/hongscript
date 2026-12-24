import { workflow } from '../desktop/src/domain/workflow.ts';
import { inScope, scopeReply, unrelatedQuestion } from '../desktop/src/domain/agent/agentScope.ts';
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
    Object.keys(data).some(
      (k) =>
        !['text', 'count', 'mode', 'history'].includes(k) &&
        !(data.mode === 'explain' && ['screen', 'topic'].includes(k)),
    )
  )
    throw Error('input');
  const input = clean(data.text);
  const history = data.history === undefined ? [] : data.history;
  if (!Array.isArray(history) || history.length > 6) throw Error('history');
  // Only pairs of text are accepted. Clients cannot supply roles, tool calls or project state.
  const messages = history.flatMap((turn) => {
    if (
      !turn ||
      typeof turn.question !== 'string' ||
      !turn.question.trim() ||
      turn.question.length > 400 ||
      typeof turn.reply !== 'string' ||
      turn.reply.length > 480 ||
      Object.keys(turn).some((key) => !['question', 'reply'].includes(key))
    )
      throw Error('history');
    return [
      { role: 'user', content: clean(turn.question) },
      { role: 'assistant', content: clean(turn.reply) || 'Pesan sebelumnya.' },
    ];
  });
  if (data.mode === 'explain' && data.count === undefined) {
    if (
      !['Beranda', 'Papan', 'Breakdown', 'Elemen', 'Kalender', 'DOOD', 'Laporan'].includes(
        data.screen,
      ) ||
      !['proyek', 'ringkasan', 'percakapan'].includes(data.topic)
    )
      throw Error('context');
    const chapter =
      workflow[
        { Beranda: 0, Breakdown: 3, Elemen: 5, Papan: 6, Kalender: 9, DOOD: 13, Laporan: 14 }[
          data.screen
        ]
      ];
    const guide = [
      chapter.title,
      chapter.why,
      ...chapter.steps.slice(0, 2).map((a) => a.join(' — ')),
    ].join('\n');
    const context =
      'Tab HongScript yang terbuka adalah ' +
      data.screen +
      '. ' +
      (data.topic === 'proyek'
        ? 'Pengguna ingin tahu proyek yang sedang terbuka. Aplikasi mencantumkan judulnya di atas balasanmu. Jawab dengan satu kalimat singkat yang menjelaskan apa yang bisa dikerjakan di tab aktif. Jangan menebak judul atau meminta data.'
        : data.topic === 'ringkasan'
          ? 'Pengguna melihat ringkasan proyek. Aplikasi sudah mencantumkan angka dari draf. Jelaskan secara praktis arti adegan belum terjadwal, cadangan, dan kendala jadwal. Belum terjadwal berarti adegan yang belum mendapat hari. Cadangan berarti adegan yang sengaja dipisahkan dari urutan syuting. Kendala berarti potensi masalah yang perlu ditinjau, tanpa menyimpulkan penyebabnya. Sarankan perintah Cek bentrok. Gunakan tiga poin singkat.'
          : 'Bantu memahami percakapan atau tampilan HongScript saat ini. Balas pertanyaan lanjutan dengan memperhatikan topik terakhir. Jika masih ambigu, ajukan satu pertanyaan terarah.');
    const prompt =
      'Kamu Tanya HongFilms, asisten kerja produksi di HongScript. Jawab hanya seputar HongScript dan pekerjaan produksi film, termasuk sapaan serta pertanyaan lanjutan tentang layar atau hasil sebelumnya. Untuk topik lain pilih lingkup lain. Kembalikan JSON berisi lingkup (hongscript atau lain) dan jawaban. Tulis maksimal 75 kata dalam bahasa Indonesia yang profesional, jelas, dan langsung. Hindari basa-basi pembuka, penutup chatbot, bahasa terlalu informal, tanda seru berlebih, dan tanda pisah panjang (em dash). Jangan mengaku menjalankan tindakan dan jangan mengarang fakta, nama, angka, atau isi proyek. ' +
      context +
      '\nGunakan panduan resmi tab ini sebagai acuan.\n' +
      guide;
    return {
      explain: true,
      input,
      messages,
      context: prompt,
      prompt: prompt + '\nPertanyaan: ' + input,
      limit: 360,
      schema: object({ lingkup: { enum: ['hongscript', 'lain'] }, jawaban: str(900) }),
    };
  }
  const style =
    'Kamu HongFilms AI, penulis skenario Indonesia. Tulis JSON dalam bahasa Indonesia yang alami.';
  if (data.mode === 'scenes' && Number.isInteger(data.count) && data.count >= 1 && data.count <= 8) {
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
      messages,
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
      input,
      context,
      messages,
      schema: object({ jawaban: str(860) }),
      limit: 320,
      prompt:
        'Kamu Tanya HongFilms, asisten produksi film di HongScript. ' +
        context +
        '\nJawab langsung, ringkas, profesional, maksimal 75 kata tanpa basa-basi chatbot atau tanda pisah panjang. Berikan ide kreatif hanya bila diminta. Data proyek dan catatan pribadi tidak disertakan. Gunakan kunci jawaban.\nPertanyaan: ' +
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
    /deep[\s-]*seek|qwen|alibaba|openai|chatgpt|llama|ollama|<think|<\||[\u3400-\u9fff]/iu.test(value)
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
  if (job.explain && data.lingkup !== 'hongscript') return { answer: scopeReply, offTopic: true };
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
    : '<|im_start|>user\n' + job.prompt + '<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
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
      if (
        (input.mode === 'ask' && !inScope(input.text, job.messages.length > 0)) ||
        (job.explain && unrelatedQuestion(input.text))
      )
        return [200, { answer: scopeReply, offTopic: true }];
      if (input.mode === 'scenes' && unrelatedQuestion(input.text)) return [400, { error: scopeReply }];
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
        return [503, { error: 'Belum bisa menyusun jawaban. Coba lagi atau gunakan rincian adegan.' }];
      } finally {
        busy = false;
      }
    },
  };
}
