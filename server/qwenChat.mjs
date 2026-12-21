import { request as http } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { decode, hostedAgent } from './hongAI.mjs';

const endpoint = 'http://127.0.0.1:8082/v1/chat/completions';
const model = 'qwen4-35b-a3b';

export function qwenAgent(key, request = fetch) {
  if (!key?.trim()) throw Error('Isi HONGFILMS_QWEN_KEY di proses server lokal.');
  return hostedAgent(true, async (job, signal) => {
    const schema = job.keys
      ? job.schema
      : {
          ...job.schema,
          properties: { ...job.schema.properties, perintah: { type: 'string', maxLength: 600 } },
          required: ['jawaban', 'perintah'],
        };
    const instruction = job.keys
      ? 'Susun adegan dari ide yang diberikan.'
      : 'Kamu Tanya HongFilms, asisten produksi film di HongScript. Jawab langsung dengan bahasa Indonesia yang hangat dan ringkas. Balas sapaan secara alami. Saat ditanya kemampuanmu jelaskan bantuan yang tersedia seperti breakdown, revisi adegan, jadwal, cek bentrok dan laporan PDF, Excel atau CSV. Beri contoh perintah yang bisa dicoba. Jangan mengaku melihat isi proyek. Aplikasi menghitung data dari draf pengguna dan meminta konfirmasi sebelum perubahan. Jangan mengarang isi proyek, jadwal atau jam kerja. Untuk permintaan revisi yang jelas, isi perintah dengan satu instruksi persis dalam format berikut: Ubah judul proyek jadi X, Ubah lokasi adegan 1 jadi X, Ubah set adegan 1 jadi X, Ubah pemain adegan 1 jadi X, Ubah sinopsis adegan 1 jadi X, Ubah unit adegan 1 jadi X, Ubah durasi adegan 1 jadi 60 menit, atau Pindahkan adegan 1 ke hari 2. Ganti angka dan X sesuai permintaan. Jangan mengarang nomor, nama atau waktu. Jika pengguna menyebut adegan ini gunakan kata ini sebagai nomor. Untuk pertanyaan, ide atau permintaan yang ambigu isi perintah dengan string kosong. Jangan mengaku sudah mengubah proyek.';
    const response = await request(endpoint, {
      method: 'POST',
      signal: AbortSignal.any([signal, AbortSignal.timeout(65000)]),
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key.trim() },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: instruction + ' Keluarkan JSON saja sesuai skema ' + JSON.stringify(schema),
          },
          { role: 'user', content: job.prompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'hongscript', strict: true, schema },
        },
        chat_template_kwargs: { enable_thinking: false, reasoning_effort: 'off' },
        temperature: 0.2,
        max_tokens: job.limit + 512,
        stream: false,
      }),
    });
    if (!response.ok) throw Error('Qwen tidak tersedia.');
    const output = (await response.json()).choices[0].message.content;
    const result = decode(job, output);
    if (!job.keys) {
      const command = JSON.parse(output).perintah;
      if (typeof command === 'string' && command.length <= 600 && command.trim())
        return { ...result, command: command.trim() };
    }
    return result;
  });
}

// Production already mounts the private tunnel used for grounded answers.
export function socketAgent(root) {
  const socketPath = root + '/runtime/model.sock';
  const keyFile = root + '/secrets/qwen';
  if (!existsSync(socketPath) || !existsSync(keyFile)) return hostedAgent(false);
  return qwenAgent(
    readFileSync(keyFile, 'utf8'),
    (_, { headers, body, signal }) =>
      new Promise((resolve, reject) => {
        const req = http(
          { socketPath, method: 'POST', path: '/v1/chat/completions', headers, signal },
          (res) => {
            let output = '';
            res.setEncoding('utf8');
            res.on('data', (part) => {
              output += part;
              if (output.length > 131072) res.destroy(Error('Respons melebihi batas.'));
            });
            res.on('error', reject);
            res.on('end', () =>
              resolve({ ok: res.statusCode === 200, json: () => JSON.parse(output) }),
            );
          },
        );
        req.on('error', reject);
        req.end(body);
      }),
  );
}
