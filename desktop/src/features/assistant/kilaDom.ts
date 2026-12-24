// Freefall-inspired live DOM ElementTable scanner & safe action executor.
// Never reads password fields, private notes, or Kila's own overlay controls.

export type DomElementEntry = {
  id: number;
  el: HTMLElement;
  role: string;
  name: string;
  value?: string;
  disabled: boolean;
  layer?: 'dialog' | 'menu' | 'popover';
  destructive: boolean;
  cx: number;
  cy: number;
  rect: DOMRect;
};

export type ScreenSnapshot = {
  screen: string;
  dialogTitle?: string;
  viewport: { width: number; height: number };
  elements: DomElementEntry[];
  lines: string[];
};

const INTERACTIVE_SELECTOR = [
  'button',
  '[role="button"]',
  'a[href]',
  'input:not([type="hidden"])',
  'textarea',
  'select',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="combobox"]',
  'summary',
  '[data-strip-id]',
  '[data-scene-id]',
].join(',');

const DESTRUCTIVE_RE =
  /\b(?:hapus|buang|sampah|cabut|revoke|delete|reset|kosongkan|keluar|sign\s*out|nonaktifkan)\b/i;
const PRIVATE_RE = /\b(?:pribadi|private|rahasia|sandi|password|passcode|token)\b/i;

let currentTable = new Map<number, DomElementEntry>();

function cleanText(raw: string | null | undefined, max = 90): string {
  if (!raw) return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, max);
}

function isHiddenOrOutside(el: HTMLElement): DOMRect | null {
  if (!el.isConnected) return null;
  // Never inspect Kila's own cursor overlay or docked chat sidebar so Kila only operates the app workspace.
  if (el.closest('#kila-cursor-overlay, #tanya-hongfilms, [inert], [aria-hidden="true"]')) return null;
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')
    return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return null;
  if (
    rect.bottom < 0 ||
    rect.top > window.innerHeight ||
    rect.right < 0 ||
    rect.left > window.innerWidth
  )
    return null;
  return rect;
}

function detectLayer(el: HTMLElement): DomElementEntry['layer'] {
  if (el.closest('[role="menu"], [role="listbox"], .hs-choice-menu')) return 'menu';
  if (el.closest('[role="dialog"], [role="alertdialog"]')) return 'dialog';
  if (el.closest('[data-popover], [role="tooltip"]')) return 'popover';
  return undefined;
}

function inferRole(el: HTMLElement): string {
  const explicit = el.getAttribute('role');
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  if (tag === 'a') return 'link';
  if (tag === 'textarea') return 'textarea';
  if (tag === 'input') return (el as HTMLInputElement).type === 'search' ? 'search' : 'input';
  if (tag === 'summary') return 'summary';
  return tag;
}

function inferName(el: HTMLElement): string {
  const aria = cleanText(el.getAttribute('aria-label'));
  if (aria) return aria;
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const joined = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    const cleaned = cleanText(joined);
    if (cleaned) return cleaned;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const placeholder = cleanText(el.placeholder);
    if (placeholder) return placeholder;
    const label = el.closest('label');
    if (label) {
      const cleaned = cleanText(label.textContent);
      if (cleaned) return cleaned;
    }
  }
  const title = cleanText(el.getAttribute('title'));
  const text = cleanText(el.innerText || el.textContent);
  return text || title || '';
}

function inferSafeValue(el: HTMLElement, name: string): string | undefined {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'password') return undefined;
    if (el.closest('[data-private]') || PRIVATE_RE.test(name) || PRIVATE_RE.test(el.name))
      return undefined;
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked ? 'checked' : 'unchecked';
    return cleanText(el.value, 60);
  }
  if (el instanceof HTMLTextAreaElement) {
    if (el.closest('[data-private]') || PRIVATE_RE.test(name) || PRIVATE_RE.test(el.name))
      return undefined;
    return cleanText(el.value, 60);
  }
  return undefined;
}

function isDestructiveElement(el: HTMLElement, name: string): boolean {
  if (el.hasAttribute('data-destructive') || el.classList.contains('hai-delete')) return true;
  const cls = typeof el.className === 'string' ? el.className : '';
  if (/\b(?:destructive|danger)\b/i.test(cls)) return true;
  return DESTRUCTIVE_RE.test(name);
}

export function currentScreenName(): string {
  const root = document.querySelector<HTMLElement>('.studio-root, .shared-entry');
  return root?.getAttribute('data-screen') || 'Beranda';
}

export function scanScreenElements(limit = 135): ScreenSnapshot {
  const raw = Array.from(document.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR));
  const candidates: Omit<DomElementEntry, 'id'>[] = [];
  const seen = new Set<HTMLElement>();

  for (const el of raw) {
    if (seen.has(el)) continue;
    seen.add(el);
    const rect = isHiddenOrOutside(el);
    if (!rect) continue;
    const role = inferRole(el);
    const name = inferName(el);
    if (!name && role !== 'input' && role !== 'textarea' && role !== 'search') continue;
    const disabled =
      el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
    const layer = detectLayer(el);
    candidates.push({
      el,
      role,
      name,
      value: inferSafeValue(el, name),
      disabled,
      layer,
      destructive: isDestructiveElement(el, name),
      cx: Math.round(rect.left + rect.width / 2),
      cy: Math.round(rect.top + rect.height / 2),
      rect,
    });
  }

  // Prioritize open menus/popovers/dialogs at the top, just like Freefall LAYERS.
  const rank = (layer?: DomElementEntry['layer']) =>
    layer === 'menu' ? 0 : layer === 'popover' ? 1 : layer === 'dialog' ? 2 : 3;
  candidates.sort((a, b) => rank(a.layer) - rank(b.layer));

  const nextTable = new Map<number, DomElementEntry>();
  const elements: DomElementEntry[] = [];
  const lines: string[] = [];

  for (const item of candidates.slice(0, limit)) {
    const id = elements.length + 1;
    const entry: DomElementEntry = { id, ...item };
    nextTable.set(id, entry);
    elements.push(entry);
    let line = `#${id} ${entry.role}`;
    if (entry.name) line += ` ${JSON.stringify(entry.name)}`;
    if (entry.value !== undefined && entry.value !== '' && entry.value !== entry.name)
      line += ` = ${JSON.stringify(entry.value)}`;
    if (entry.disabled) line += ' (disabled)';
    if (entry.layer) line += ` (in open ${entry.layer})`;
    if (entry.el.getAttribute('aria-current')) line += ' [active]';
    line += ` @${entry.cx},${entry.cy}`;
    lines.push(line);
  }

  currentTable = nextTable;

  const dialog = document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  const dialogHeading = dialog?.querySelector<HTMLElement>('h1, h2, h3, [data-dialog-title]');
  return {
    screen: currentScreenName(),
    dialogTitle: cleanText(dialogHeading?.textContent) || undefined,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    elements,
    lines,
  };
}

export function resolveDomTarget(id: number): DomElementEntry | null {
  const entry = currentTable.get(id);
  if (!entry || !entry.el.isConnected) return null;
  entry.el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  const rect = isHiddenOrOutside(entry.el);
  if (!rect) return null;
  return {
    ...entry,
    rect,
    cx: Math.round(rect.left + rect.width / 2),
    cy: Math.round(rect.top + rect.height / 2),
  };
}

export function performDomClick(el: HTMLElement) {
  el.focus({ preventScroll: true });
  // Single clean click avoids double-toggling Base UI triggers (Choice/Popover/Dialog)
  // that open on pointerdown and immediately close on click.
  el.click();
}

export function performDomType(
  el: HTMLElement,
  text: string,
  options: { clear?: boolean; submit?: boolean } = {},
) {
  el.focus({ preventScroll: true });
  const clear = options.clear !== false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    const next = clear ? text : el.value + text;
    if (setter) setter.call(el, next);
    else el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (el.isContentEditable) {
    el.textContent = clear ? text : (el.textContent ?? '') + text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (options.submit) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
    const form = el.closest('form');
    if (form) form.requestSubmit();
  }
}

export function performDomScroll(direction: 'up' | 'down' | 'left' | 'right', target?: HTMLElement) {
  const scroller =
    target ??
    document.querySelector<HTMLElement>('.hp-space, .hs-home-main, main, .team-log') ??
    document.scrollingElement ??
    document.documentElement;
  const stepY = Math.round(window.innerHeight * 0.55);
  const stepX = Math.round(window.innerWidth * 0.45);
  const dx = direction === 'right' ? stepX : direction === 'left' ? -stepX : 0;
  const dy = direction === 'down' ? stepY : direction === 'up' ? -stepY : 0;
  scroller.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
}

export function performDomKey(key: string) {
  const target = (document.activeElement as HTMLElement | null) ?? document.body;
  const init: KeyboardEventInit = { key, code: key, bubbles: true, cancelable: true };
  target.dispatchEvent(new KeyboardEvent('keydown', init));
  target.dispatchEvent(new KeyboardEvent('keyup', init));
}

export function waitForUiSettle(ms = 220, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      requestAnimationFrame(() => resolve());
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
