// The signed application includes the model. Runtime dictation requires no model download.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, renameSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const file = 'src-tauri/models/ggml-base.bin';
const expected = '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe';
async function valid(path: string) {
  if (!existsSync(path)) return false;
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex') === expected;
}
if (!(await valid(file))) {
  const partial = file + '.' + process.pid + '.part';
  try {
    execFileSync('curl', ['--fail', '--location', '--retry', '3', '--proto', '=https',
      '--max-time', '600', '-o', partial,
      'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin'], { stdio: 'inherit' });
    if (!(await valid(partial))) throw Error('Checksum Whisper Base tidak cocok.');
    renameSync(partial, file);
  } finally {
    rmSync(partial, { force: true });
  }
}
