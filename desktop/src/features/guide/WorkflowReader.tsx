import { Choice } from '../../components/ui/select';
import {useAddress,useRouteState} from '../../lib/useAddress';
import { useEffect, useState, useRef } from 'react';
import { ArrowRight, CaretLeft, CaretRight, CheckCircle, BookOpen } from '@phosphor-icons/react';
import { workflow, featureCount, findInstructions } from '../../domain/workflow';

export function WorkflowReader({
  start = 0,
  step = 0,
  inProject = false,
  action,
}: {
  start?: number;
  step?: number;
  inProject?: boolean;
  action?: { label: string; open: (chapter: number, index: number) => void };
}) {
  const [chapter, pick] = useRouteState(r=>r.chapter!==undefined && workflow[r.chapter]?r.chapter:start),
    [query, search] = useState(''),
    [focus, point] = useRouteState(r=>r.chapter!==undefined && r.step!==undefined && workflow[r.chapter]?.steps[r.step]?r.step:step);
  useAddress({chapter,step:focus});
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
  const matches = findInstructions(term);
  return (
    <div className="hf-reader">
      <aside>
        <label>
          <BookOpen weight="duotone" />
          {workflow.length} bab · {featureCount} petunjuk
        </label>
        <input
          data-example="Red Flag atau ekspor"
          aria-description="Cari fungsi dengan nama menu, tombol atau istilah seperti Red Flag."
          type="search"
          aria-label="Cari fitur di panduan"
          placeholder="Cari fitur, misalnya Red Flag"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <Choice
          data-example="Bab 16 untuk laporan pemain"
          aria-description="Pilih bab yang ingin dibaca. Nomornya mengikuti urutan kerja produksi."
          aria-label="Pilih bab"
          value={chapter}
          onValueChange={(nextValue) => go(+nextValue)}
        >
          {workflow.map((c, i) => (
            <option key={c.title} value={i}>
              {i + 1}. {c.title}
            </option>
          ))}
        </Choice>
        <div className="hf-index" ref={index} data-search={!!term || undefined}>
          {term ? (
            !matches.length ? (
              <p>Tidak ditemukan. Coba nama tombol atau menu lain.</p>
            ) : (
              matches.map(({ i, j, path }) => (
                <button
                  aria-description="Buka petunjuk yang cocok di bab terkait."
                  data-help-group="Hasil pencarian"
                  key={i + '-' + j}
                  onClick={() => go(i, j)}
                >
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
                aria-description="Buka tujuan, langkah dan hasil yang perlu diperiksa pada bab pilihan."
                data-help-group="Daftar bab"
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
                {inProject && action && chapter >= 2 && (
                  <button
                    aria-description="Pindah ke layar terkait sambil membawa petunjuk ini. Kamu tetap memutuskan setiap perubahan."
                    data-help-group="Ikuti langkah"
                    onClick={() => action.open(chapter, j)}
                  >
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
          <button
            aria-description="Kembali satu bab. Tombol aktif mulai bab kedua."
            disabled={!chapter}
            onClick={() => go(chapter - 1)}
            aria-label="Bab sebelumnya"
          >
            <CaretLeft />
          </button>
          <span>
            {chapter + 1} / {workflow.length}
          </span>
          {action && (!inProject || chapter >= 2) && (
            <button
              aria-description={
                inProject
                  ? 'Lanjutkan dari petunjuk yang disorot di proyek aktif.'
                  : action.label === 'Ketik adegan'
                    ? 'Buka formulir adegan pertama untuk proyek ini.'
                    : 'Buka formulir untuk memulai proyek sendiri.'
              }
              className="hf-apply"
              onClick={() => action.open(chapter, focus)}
            >
              {action.label}
            </button>
          )}
          <button
            aria-description={
              chapter === workflow.length - 1
                ? 'Baca kembali bab pertama tanpa mengubah data proyek.'
                : 'Baca tujuan dan langkah bab selanjutnya.'
            }
            className="solid"
            onClick={() => go((chapter + 1) % workflow.length)}
          >
            {chapter === workflow.length - 1 ? 'Kembali ke awal' : 'Bab berikutnya'}
            <ArrowRight />
          </button>
        </footer>
      </section>
    </div>
  );
}
