import { useEffect, useState, useRef, type ReactNode } from 'react';
import { ArrowRight, CaretLeft, CaretRight, CheckCircle, BookOpen } from '@phosphor-icons/react';
import { workflow, featureCount } from './workflow';

export function WorkflowReader({
  start = 0,
  step = 0,
  practice,
  action,
}: {
  start?: number;
  step?: number;
  practice?: ReactNode;
  action?: { label: string; open: (chapter: number, index: number) => void };
}) {
  const [chapter, pick] = useState(start),
    [query, search] = useState(''),
    [focus, point] = useState(step);
  const pane = useRef<HTMLDivElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const here = workflow[chapter];
  const term = query.toLowerCase().trim();
  function go(n: number, item = 0) {
    pick(n);
    point(item);
    search('');
    if (pane.current) pane.current.scrollTop = 0;
  }
  useEffect(() => {
    if (!term) {
      const current = index.current?.querySelector('button[aria-current]');
      current?.scrollIntoView({ block: 'nearest' });
      if (focus > 0)
        pane.current?.querySelector('[data-current]')?.scrollIntoView({ block: 'nearest' });
      else if (pane.current) pane.current.scrollTop = 0;
    }
  }, [chapter, focus, term]);
  const matches = workflow.flatMap((c, i) =>
    c.steps.flatMap(([path, text], j) =>
      (c.title + ' ' + path + ' ' + text).toLowerCase().includes(term) ? [{ i, j, path }] : [],
    ),
  );
  return (
    <div className="hf-reader">
      <aside>
        <label>
          <BookOpen weight="duotone" />
          {workflow.length} bab · {featureCount} petunjuk
        </label>
        <input
          type="search"
          aria-label="Cari fitur di panduan"
          placeholder="Cari fitur, misalnya Red Flag"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Pilih bab" value={chapter} onChange={(e) => go(+e.target.value)}>
          {workflow.map((c, i) => (
            <option key={c.title} value={i}>
              {i + 1}. {c.title}
            </option>
          ))}
        </select>
        <div className="hf-index" ref={index} data-search={!!term || undefined}>
          {term ? (
            !matches.length ? (
              <p>Tidak ditemukan. Coba nama tombol atau menu lain.</p>
            ) : (
              matches.map(({ i, j, path }) => (
                <button key={i + '-' + j} onClick={() => go(i, j)}>
                  <small>
                    {i + 1}.{j + 1}
                  </small>
                  {path}
                </button>
              ))
            )
          ) : (
            workflow.map((c, i) => (
              <button
                key={c.title}
                aria-current={chapter === i ? 'step' : undefined}
                onClick={() => go(i)}
              >
                <small>{String(i + 1).padStart(2, '0')}</small>
                {c.title}
              </button>
            ))
          )}
        </div>
        {practice}
      </aside>
      <section>
        <div ref={pane} className="hf-reader-body" tabIndex={0} data-initial>
          <small>
            Bab {chapter + 1} dari {workflow.length} ·{' '}
            {chapter === 0 ? 'Beranda' : chapter < 3 ? 'Naskah' : here.screen}
          </small>
          <h3>{here.title}</h3>
          <p>{here.why}</p>
          {here.steps.map(([path, body], j) => (
            <div
              className="hf-item"
              key={chapter + '-' + path}
              data-current={focus === j || undefined}
            >
              <i>{j + 1}</i>
              <div>
                <h4>{path}</h4>
                <p>{body}</p>
                {practice && action && chapter >= 2 && (
                  <button onClick={() => action.open(chapter, j)}>
                    Ikuti di {here.screen}
                    <CaretRight />
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="hf-check">
            <CheckCircle weight="fill" />
            <div>
              <b>Periksa sebelum lanjut</b>
              <p>{here.check}</p>
            </div>
          </div>
        </div>
        <footer>
          <button disabled={!chapter} onClick={() => go(chapter - 1)} aria-label="Bab sebelumnya">
            <CaretLeft />
          </button>
          <span>
            {chapter + 1} / {workflow.length}
          </span>
          {action && (!practice || chapter >= 2) && (
            <button className="hf-apply" onClick={() => action.open(chapter, focus)}>
              {action.label}
            </button>
          )}
          <button className="solid" onClick={() => go((chapter + 1) % workflow.length)}>
            {chapter === workflow.length - 1 ? 'Kembali ke awal' : 'Bab berikutnya'}
            <ArrowRight />
          </button>
        </footer>
      </section>
    </div>
  );
}
