import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, Cursor, Monitor, X, ArrowClockwise } from '@phosphor-icons/react';
import { fieldChanges, type FieldChange } from '../../domain/agent/agentChanges';
import type { Result } from '../../domain/agent/agentPlan';
import { SceneFields } from '../breakdown/SceneFields';

function PreviewForm({ result, change }: { result: Result; change: FieldChange }) {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = container.current;
    const field = box?.querySelector<HTMLElement>('[name="' + change.field + '"]');
    if (!box || !field) return;
    const group = field.closest<HTMLElement>('.hs-duration,.hs-pages,.hs-control') ?? field;
    group.classList.add('hai-target');
    function position() {
      if (!box || !group) return;
      box.scrollTop =
        group.getBoundingClientRect().top -
        box.getBoundingClientRect().top +
        box.scrollTop -
        box.clientHeight / 2;
      const cursor = box.querySelector<HTMLElement>('.hai-pointer');
      if (!cursor) return;
      const rect = group.getBoundingClientRect();
      cursor.style.left = rect.right - box.getBoundingClientRect().left - 25 + 'px';
      cursor.style.top = rect.bottom - box.getBoundingClientRect().top + box.scrollTop - 12 + 'px';
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(box);
    const input =
      field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null;
    let frame = 0;
    if (input && input.type !== 'number' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now();
      const chars = Array.from(change.after);
      const duration = Math.min(950, chars.length * 60);
      input.value = change.before;
      const type = (now: number) => {
        const elapsed = now - start - 400;
        if (elapsed >= 0)
          input.value = chars.slice(0, Math.ceil((chars.length * elapsed) / (duration || 1))).join('');
        if (elapsed < duration) frame = requestAnimationFrame(type);
      };
      frame = requestAnimationFrame(type);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      if (input && input.type !== 'number') input.value = change.after;
      group.classList.remove('hai-target');
    };
  }, [change]);
  return (
    <div className="hs-compose" inert aria-hidden="true">
      <div className="hs-form-body" ref={container}>
        {change.row ? (
          <SceneFields key={change.row.id} p={result.next} current={change.row} editing preview />
        ) : (
          <label>
            {change.label}
            <input
              name={change.field}
              data-example="Senja"
              readOnly
              value={change.after}
              aria-description="Nilai dalam pratinjau draf."
            />
          </label>
        )}
        <span className="hai-pointer" key={change.field}>
          <Cursor weight="fill" />
        </span>
      </div>
    </div>
  );
}

export function AgentActivity({ result, fresh }: { result: Result; fresh: boolean }) {
  const changes = useMemo(() => fieldChanges(result), [result]);
  const [index, select] = useState(0);
  const [open, show] = useState(fresh);
  const [play, run] = useState(fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const change = changes[index];
  useEffect(() => {
    if (!play || !open || index >= changes.length - 1) return;
    const timer = setTimeout(() => select(index + 1), 1900);
    return () => clearTimeout(timer);
  }, [index, changes.length, open, play]);
  if (!change) return null;
  function go(n: number) {
    run(false);
    select(n);
  }
  return (
    <section className="hai-activity">
      <button
        type="button"
        aria-description="Lihat isian yang berubah di salinan draf. Perubahan belum diterapkan."
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <Monitor /> Pratinjau isian <span>{changes.length}</span>
        <CaretRight />
      </button>
      {open && (
        <section className="hai-window" aria-label="Pratinjau isian">
          <header>
            <Monitor />
            <b>{change.title}</b>
            <span>
              {index + 1} / {changes.length}
            </span>
            <button
              type="button"
              aria-label="Tutup pratinjau isian"
              aria-description="Sembunyikan pratinjau dan pertahankan usulan di chat."
              onClick={() => show(false)}
            >
              <X />
            </button>
          </header>
          <PreviewForm result={result} change={change} />
          <footer>
            <div className="hai-caption">
              <b>{change.label}</b>
              {change.before && <del>{change.before}</del>}
              <strong key={index}>{change.after || 'Kosong'}</strong>
            </div>
            {changes.length > 1 && (
              <nav>
                <button
                  type="button"
                  aria-label="Isian sebelumnya"
                  aria-description="Sorot perubahan sebelumnya."
                  disabled={!index}
                  onClick={() => go(index - 1)}
                >
                  <CaretLeft />
                </button>
                <button
                  type="button"
                  aria-label="Putar ulang"
                  aria-description="Perlihatkan lagi perubahan satu per satu."
                  onClick={() => {
                    select(0);
                    run(true);
                  }}
                >
                  <ArrowClockwise />
                </button>
                <button
                  type="button"
                  aria-label="Isian berikutnya"
                  aria-description="Sorot perubahan berikutnya."
                  disabled={index === changes.length - 1}
                  onClick={() => go(index + 1)}
                >
                  <CaretRight />
                </button>
              </nav>
            )}
          </footer>
        </section>
      )}
    </section>
  );
}
