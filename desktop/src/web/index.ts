export function configureWeb() {
  document.documentElement.dataset.surface = 'web';
  if (
    document.querySelector('meta[name="hongfilms-ai"]') ||
    import.meta.env.DEV ||
    !['http:', 'https:'].includes(location.protocol) ||
    !('serviceWorker' in navigator)
  )
    return;
  void navigator.serviceWorker.register('./offline.js').catch(() => {});
}
import type { Project } from '../../production/model';
import type { Copy } from '../../data';
// One transaction for the project, previous good version and crash recovery.
async function transaction<T>(
  write: boolean,
  run: (s: IDBObjectStore, resolve: (v: T) => void) => void,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('hongscript-local', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('documents');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      let result: T;
      const t = db.transaction('documents', write ? 'readwrite' : 'readonly');
      t.oncomplete = () => resolve(result);
      t.onabort = () => reject(t.error ?? Error('Transaksi dibatalkan.'));
      run(t.objectStore('documents'), (v) => {
        result = v;
      });
    });
  } finally {
    db.close();
  }
}
export const projects = () =>
  transaction<Copy[]>(false, (s, done) => {
    const entries: Copy[] = [],
      other = new Set<string>();
    const cursor = s.openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (row) {
        const key = String(row.key);
        if (key.includes(':')) other.add(key);
        else entries.push({ name: row.value.name, key, draft: false, backup: false });
        row.continue();
        return;
      }
      done(
        entries.map((x) => ({
          ...x,
          draft: other.has('draft:' + x.key),
          backup: other.has('bak:' + x.key),
        })),
      );
    };
  });
export const getProject = (key: string) =>
  transaction<Project | undefined>(false, (s, done) => {
    const read = s.get(key);
    read.onsuccess = () => done(read.result);
  });
export const writeProject = (key: string, value: Project, draft = false) =>
  transaction<void>(true, (s, done) => {
    const read = s.get(key);
    read.onsuccess = () => {
      if (draft) {
        if (JSON.stringify(read.result) === JSON.stringify(value)) s.delete('draft:' + key);
        else s.put(value, 'draft:' + key);
      } else {
        if (read.result) s.put(read.result, 'bak:' + key);
        s.put(value, key);
        s.delete('draft:' + key);
      }
      done();
    };
  });
