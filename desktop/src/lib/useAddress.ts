import { useLayoutEffect, useRef, useState } from 'react';
import { native } from './data';
import { parseAddress, pathFor, type Address } from '../domain/routes';
const web = !location.pathname.startsWith('/akses/') && !native && /^https?:$/.test(location.protocol);
const base = location.pathname.startsWith('/hongscript/') ? '/hongscript/' : '/';
export const currentAddress = () => (web ? parseAddress(new URL(location.href), base) : {});
const parts = new Map<symbol, Address>();
let queued = false;
let initial = true;

function write() {
  queued = false;
  if (!parts.size) return;
  const route: Address = Object.assign({}, ...parts.values());
  const url = pathFor(route, base);
  const replace = initial || url.split('?')[0] === location.pathname;
  initial = false;
  if (url !== location.pathname + location.search)
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
}
// All mounted views contribute their own fields. Flush once per React commit,
// including transitions where one form unmounts as another opens.
export function useAddress(part: Address, enabled = true) {
  const id = useRef(Symbol());
  const json = JSON.stringify(part);
  useLayoutEffect(() => {
    if (!web || !enabled) return;
    const key = id.current;
    const schedule = () => {
      if (!queued) {
        queued = true;
        queueMicrotask(write);
      }
    };
    parts.set(key, JSON.parse(json));
    schedule();
    return () => {
      parts.delete(key);
      schedule();
    };
  }, [json, enabled]);
}
// Dispatch once, after every active guard has checked the transition. The
// window itself is the event target, so capture order alone isn't sufficient.
const guards = new Set<() => boolean>();
const listeners = new Set<(route: Address) => void>();
function onPop() {
  for (const block of guards) {
    if (!block()) continue;
    window.history.pushState(null, '', pathFor(Object.assign({}, ...parts.values()), base));
    return;
  }
  const route = currentAddress();
  for (const listener of [...listeners]) listener(route);
}

export function useBack(fn: (route: Address) => void) {
  const callback = useRef(fn);
  callback.current = fn;
  useLayoutEffect(() => {
    if (!web) return;
    const handle = (r: Address) => callback.current(r);
    if (!listeners.size) window.addEventListener('popstate', onPop);
    listeners.add(handle);
    return () => {
      listeners.delete(handle);
      if (!listeners.size) window.removeEventListener('popstate', onPop);
    };
  }, []);
}
export function useRouteState<T>(read: (r: Address) => T) {
  const [value, set] = useState<T>(() => read(currentAddress()));
  useBack((r) => set(read(r)));
  return [value, set] as const;
}

// Guard browser navigation before route listeners replace an in-progress form.
export function useBackGuard(block: () => boolean) {
  const check = useRef(block);
  check.current = block;
  useLayoutEffect(() => {
    if (!web) return;
    const guard = () => check.current();
    guards.add(guard);
    return () => {
      guards.delete(guard);
    };
  }, []);
}
