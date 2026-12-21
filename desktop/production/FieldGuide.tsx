import { useLayoutEffect, useRef, useState } from 'react';
import { CaretDown, Lightbulb, WarningCircle } from '@phosphor-icons/react';
import { caption, fieldKind } from './ControlHelp';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const selector = 'input[data-example],textarea[data-example],select[data-example]';

function problem(field: Field) {
  const v = field.validity;
  if (v.valid) return '';
  if (v.valueMissing)
    return field instanceof HTMLSelectElement ? 'Pilih salah satu opsi.' : 'Kolom ini wajib diisi.';
  if (v.badInput) return 'Periksa angka atau tanggal yang dimasukkan.';
  if (field instanceof HTMLInputElement) {
    if (v.rangeUnderflow) return 'Nilai minimal ' + field.min + '.';
    if (v.rangeOverflow) return 'Nilai maksimal ' + field.max + '.';
    if (v.stepMismatch) return 'Masukkan bilangan bulat.';
    if (v.patternMismatch && !field.value.trim()) return 'Isi dengan teks, bukan hanya spasi.';
  }
  return 'Periksa format isian sesuai contoh.';
}

// This stays outside the form. A change of focus must never replace an input,
// change its value, submit the form or mark the project as edited.
export function FieldGuide() {
  const anchor = useRef<HTMLDivElement>(null);
  const [hint, show] = useState<{
    title: string;
    kind: string;
    description: string;
    example: string;
    error: string;
  }>();
  const [collapsed, collapse] = useState(false);
  useLayoutEffect(() => {
    const bar = anchor.current!;
    const root = bar.closest<HTMLElement>('.popup')!;
    const header = root.querySelector<HTMLElement>('.line')!;
    let current: Field | undefined;
    let frame = 0;
    function visible(el: Field) {
      return (
        root.contains(el) &&
        !el.closest('[hidden],details:not([open]) > :not(summary)') &&
        el.getClientRects().length > 0
      );
    }
    function display(field: Field) {
      current = field;
      const error = field.hasAttribute('data-checked') ? problem(field) : '';
      if (!error) field.removeAttribute('data-checked');
      show({
        title: caption(field).replace(/\s*\(?opsional\)?$/i, ''),
        kind: fieldKind(field),
        description: field.getAttribute('aria-description') || '',
        example: field.dataset.example || '',
        error,
      });
    }
    function refresh() {
      const field =
        current && visible(current)
          ? current
          : Array.from(root.querySelectorAll<Field>(selector)).find(visible);
      if (field) display(field);
      else {
        current = undefined;
        show(undefined);
      }
    }
    function focus(e: Event) {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(selector)) return;
      // A taller hint between pointer down and click can move a small checkbox out
      // from under the pointer. Its input event will refresh the hint after the click.
      if (e.type === 'focus' && el.matches('input:is([type=checkbox],[type=radio]):active')) return;
      display(el as Field);
    }
    function invalid(e: Event) {
      const field = e.target as Field;
      if (!field.matches(selector) || !visible(field)) return;
      e.preventDefault();
      field.setAttribute('data-checked', '');
      if (frame) return;
      collapse(false);
      display(field);
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!field.isConnected || field.validity.valid || current !== field) return;
        field.focus({ preventScroll: true });
        field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      });
    }
    function resize() {
      const height = header.offsetHeight;
      bar.style.top = height + 'px';
      root.style.setProperty('--field-inset', height + bar.offsetHeight + 12 + 'px');
    }
    const observer = new ResizeObserver(resize);
    observer.observe(header);
    observer.observe(bar);
    const fields = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            !bar.contains(r.target) && (r.type === 'attributes' || !current || !visible(current)),
        )
      )
        refresh();
    });
    fields.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'hidden',
        'open',
        'disabled',
        'required',
        'data-example',
        'aria-description',
      ],
    });
    // WebKit date fields emit focus without a corresponding focusin.
    root.addEventListener('focus', focus, true);
    root.addEventListener('change', focus);
    root.addEventListener('input', focus);
    root.addEventListener('invalid', invalid, true);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      fields.disconnect();
      root.removeEventListener('focus', focus, true);
      root.removeEventListener('change', focus);
      root.removeEventListener('input', focus);
      root.removeEventListener('invalid', invalid, true);
      root.style.removeProperty('--field-inset');
    };
  }, []);
  return (
    <div ref={anchor} className="hc-guide" hidden={!hint} data-error={!!hint?.error || undefined}>
      {hint && (
        <>
          <button
            type="button"
            className="hc-guide-toggle"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Tampilkan petunjuk isian' : 'Ringkas petunjuk isian'}
            aria-description="Tampilkan atau ringkas petunjuk untuk kolom yang dipilih. Isian tetap tersimpan di formulir."
            onClick={() => collapse(!collapsed)}
          >
            {hint.error ? <WarningCircle weight="bold" /> : <Lightbulb weight="duotone" />}
            <strong>{collapsed ? 'Petunjuk isian' : hint.title}</strong>
            {!collapsed && <span>{hint.kind}</span>}
            <CaretDown weight="bold" />
          </button>
          {!collapsed && (
            <div className="hc-guide-text" aria-live="polite" aria-atomic="true">
              <div>{hint.error || hint.description}</div>
              <div>
                <b>Contoh</b> {hint.example}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
