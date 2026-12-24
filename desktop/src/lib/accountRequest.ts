import { invoke, isTauri } from '@tauri-apps/api/core';

export const macRelease = isTauri() && import.meta.env.PROD && location.protocol === 'tauri:' &&
  /^Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;

export async function accountRequest(path: string, init: RequestInit): Promise<Response> {
  if (!macRelease) return fetch('/api/' + path, init);
  init.signal?.throwIfAborted();
  const request = invoke<[number, unknown]>('mac_api', {
    path,
    body: init.body ? JSON.parse(String(init.body)) : null,
  });
  // A stalled native call must not leave the login screen waiting forever.
  const signal = init.signal;
  const [status, data] = signal
    ? await new Promise<[number, unknown]>((resolve, reject) => {
        const abort = () => reject(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        request.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
      })
    : await request;
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}
