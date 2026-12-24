import { invoke, isTauri } from '@tauri-apps/api/core';

export const macRelease = isTauri() && import.meta.env.PROD && location.protocol === 'tauri:' &&
  /^Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;

export async function accountRequest(path: string, init: RequestInit): Promise<Response> {
  if (!macRelease) return fetch('/api/' + path, init);
  init.signal?.throwIfAborted();
  const [status, data] = await invoke<[number, unknown]>('mac_api', {
    path,
    body: init.body ? JSON.parse(String(init.body)) : null,
  });
  init.signal?.throwIfAborted();
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}
