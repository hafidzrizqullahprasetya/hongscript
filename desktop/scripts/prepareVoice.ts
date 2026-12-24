// The signed application includes the model. Runtime dictation requires no model download.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, renameSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const file = 'src-tauri/models/ggml-small-id-q8_0.bin';
const expected = '4f976a9aeae18e30d2043887302fe35ba45e8f8cb0a9f9f727d56d32cdef33c9';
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
      'https://huggingface.co/maleo-ai/whisper-small-id/resolve/37a5b9a0fa5739e8e859984dabca44337a45fa55/ggml-small-id-q8_0.bin'], { stdio: 'inherit' });
    if (!(await valid(partial))) throw Error('Checksum Maleo Whisper Small ID tidak cocok.');
    renameSync(partial, file);
  } finally {
    rmSync(partial, { force: true });
  }
}
