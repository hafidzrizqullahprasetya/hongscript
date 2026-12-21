// WebKit versions without customizable selects still use the same form value,
// validation, change handlers and accessible label as the primary control.
export function installChoices() {
  if (CSS.supports('appearance', 'base-select') || !('showPopover' in HTMLElement.prototype))
    return;
  let active: HTMLDivElement | undefined;
  function open(field: HTMLSelectElement) {
    active?.hidePopover();
    const menu = document.createElement('div');
    menu.popover = 'auto';
    menu.className = 'hs-options';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute(
      'aria-label',
      field.getAttribute('aria-label') || field.labels?.[0]?.innerText.split('\n')[0] || 'Pilihan',
    );
    const rows: HTMLElement[] = [];
    let group: Element | null = null;
    function choose(option: HTMLOptionElement) {
      menu.hidePopover();
      field.focus({ preventScroll: true });
      if (!field.isConnected || option.selected || !option.isConnected) return;
      field.selectedIndex = option.index;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
    for (const option of field.options) {
      if (option.closest('[hidden]')) continue;
      const parent = option.closest('optgroup');
      if (parent && parent !== group) {
        const heading = document.createElement('strong');
        heading.textContent = parent.label;
        menu.append(heading);
      }
      group = parent;
      const row = document.createElement('div');
      row.textContent = option.label;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(option.selected));
      if (option.matches(':disabled')) row.setAttribute('aria-disabled', 'true');
      else {
        row.tabIndex = -1;
        rows.push(row);
        row.onclick = () => choose(option);
      }
      menu.append(row);
    }
    if (!rows.length) return;
    active = menu;
    const rect = field.getBoundingClientRect();
    const below = innerHeight - rect.bottom;
    const above = below < 220 && rect.top > below;
    const width = Math.min(innerWidth - 16, Math.max(216, rect.width));
    menu.style.width = width + 'px';
    menu.style.left = Math.max(8, Math.min(innerWidth - width - 8, rect.left)) + 'px';
    menu.style.maxHeight = Math.max(60, Math.min(380, (above ? rect.top : below) - 14)) + 'px';
    if (above) menu.style.bottom = innerHeight - rect.top + 5 + 'px';
    else menu.style.top = rect.bottom + 5 + 'px';
    const root = field.closest('.popup, .hp-app, .hs-home') ?? document.body;
    root.append(menu);
    const cleanup = new AbortController();
    const close = () => menu.hidePopover();
    window.addEventListener('resize', close, { signal: cleanup.signal });
    document.addEventListener(
      'scroll',
      (event) => {
        if (event.target !== menu) close();
      },
      { signal: cleanup.signal, capture: true },
    );
    menu.onbeforetoggle = (event) => {
      if (event.newState === 'closed') {
        cleanup.abort();
        if (active === menu) active = undefined;
        queueMicrotask(() => menu.remove());
      }
    };
    let index = Math.max(
      0,
      rows.findIndex((row) => row.getAttribute('aria-selected') === 'true'),
    );
    function focus() {
      rows[index].focus({ preventScroll: true });
      rows[index].scrollIntoView({ block: 'nearest' });
    }
    let prefix = '',
      last = 0;
    menu.onkeydown = (event) => {
      event.stopPropagation();
      const key = event.key;
      if (key === 'Tab') {
        close();
        field.focus();
        return;
      }
      event.preventDefault();
      if (key === 'Escape') {
        close();
        field.focus();
        return;
      }
      if (key === 'Enter' || key === ' ') return rows[index].click();
      if (key === 'ArrowDown') index = Math.min(rows.length - 1, index + 1);
      if (key === 'ArrowUp') index = Math.max(0, index - 1);
      if (key === 'Home') index = 0;
      if (key === 'End') index = rows.length - 1;
      if (key.length === 1) {
        prefix = (event.timeStamp - last < 700 ? prefix : '') + key.toLowerCase();
        last = event.timeStamp;
        const found = rows.findIndex((row) => row.textContent?.toLowerCase().startsWith(prefix));
        if (found >= 0) index = found;
      }
      focus();
    };
    menu.showPopover();
    focus();
  }
  function handle(e: MouseEvent | KeyboardEvent) {
    const field = e.target;
    if (
      !(field instanceof HTMLSelectElement) ||
      field.multiple ||
      field.size > 1 ||
      field.matches(':disabled')
    )
      return;
    if (e instanceof KeyboardEvent && !['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key))
      return;
    if (e instanceof MouseEvent && e.button !== 0) return;
    e.preventDefault();
    field.focus({ preventScroll: true });
    open(field);
  }
  document.addEventListener('mousedown', handle, true);
  document.addEventListener('keydown', handle, true);
}
