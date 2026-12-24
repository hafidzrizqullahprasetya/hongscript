import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { CaretDown, Check, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export const Select = BaseSelect.Root;
export const SelectValue = BaseSelect.Value;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof BaseSelect.Trigger>) {
  return (
    <BaseSelect.Trigger
      data-slot="select-trigger"
      className={cn('hs-choice', 'disabled:opacity-55', className)}
      {...props}
    >
      <span className="min-w-0 truncate">{children}</span>
      <BaseSelect.Icon className="shrink-0 text-[var(--sk-muted)]">
        <CaretDown size={16} weight="bold" aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export function SelectContent({
  className,
  creatable,
  children,
  ...props
}: React.ComponentProps<typeof BaseSelect.Popup> & { creatable?: boolean }) {
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner
        alignItemWithTrigger={false}
        align="start"
        sideOffset={5}
        className="z-[70] outline-none"
      >
        <BaseSelect.Popup
          data-slot="select-content"
          className={cn('hs-choice-popup tactile-floating', className)}
          {...props}
        >
          <div className="hs-choice-search">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <BaseSelect.Input
              aria-label="Cari pilihan"
              aria-description="Ketik untuk menyaring daftar pilihan."
              data-example="Ketik sebagian nama"
              autoComplete="off"
              placeholder={creatable ? 'Cari atau tambah…' : 'Cari…'}
              onInput={(event) => event.stopPropagation()}
            />
          </div>
          <BaseSelect.Empty className="px-3 py-2 text-sm text-[var(--sk-muted)] empty:hidden">
            {creatable ? 'Nama tidak tersedia' : 'Tidak ada hasil'}
          </BaseSelect.Empty>
          <BaseSelect.List className="min-h-0 overflow-y-auto overscroll-contain">
            {children}
          </BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof BaseSelect.Item>) {
  return (
    <BaseSelect.Item
      data-slot="select-item"
      className={cn('hs-choice-option', className)}
      {...props}
    >
      <BaseSelect.ItemText>{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="shrink-0 text-[var(--sk-accent)]">
        <Check size={15} weight="bold" aria-hidden="true" />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}

type ChoiceProps = {
  children: React.ReactNode;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string) => void;
  onCreate?: (name: string) => void;
  existingNames?: string[];
  required?: boolean;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
  'aria-description': string;
  'data-example': string;
};

type Row = { value: string; label: string; disabled?: boolean; group?: string };

// Treat option/optgroup children as data. Only the Base UI trigger and list are rendered.
function options(children: React.ReactNode, group?: string): Row[] {
  const rows: Row[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<React.ComponentProps<'option'>>(child)) return;
    if (child.type === 'optgroup') {
      rows.push(...options(child.props.children, child.props.label));
    } else if (child.type === 'option') {
      const { children, value, disabled } = child.props;
      const label = React.Children.toArray(children).join('');
      rows.push({ label, value: String(value ?? label), disabled, group });
    }
  });
  return rows;
}

export function Choice({
  children,
  value,
  defaultValue,
  name,
  onValueChange,
  onCreate,
  existingNames,
  required,
  disabled,
  ...trigger
}: ChoiceProps) {
  const rows = options(children);
  const groups = new Map<string | undefined, Row[]>();
  for (const row of rows) {
    const group = groups.get(row.group);
    if (group) group.push(row);
    else groups.set(row.group, [row]);
  }
  const [picked, pick] = React.useState(defaultValue);
  const [query, search] = React.useState('');
  const createId = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const selected =
    rows.find((row) => row.value === String(value ?? picked)) ??
    rows.find((row) => !row.disabled) ??
    rows[0];
  const title = query.trim();
  const canCreate =
    onCreate &&
    title &&
    title.length <= 100 &&
    !(existingNames ?? rows.map((row) => row.label)).some(
      (label) => label.trim().toLowerCase() === title.toLowerCase(),
    );
  function item(row: Row) {
    return (
      <SelectItem key={row.value} value={row.value} disabled={row.disabled} label={row.label}>
        {row.label}
      </SelectItem>
    );
  }
  return (
    <BaseSelect.FilterProvider autoHighlight value={query} onValueChange={search}>
      <Select
        name={name}
        inputRef={input}
        items={rows}
        modal={false}
        value={selected?.value ?? null}
        disabled={disabled || (!rows.length && !onCreate)}
        required={required}
        onValueChange={(next) => {
          if (next === null || next === selected?.value) return;
          // Feed the same unsaved-form guard as a text edit, only on selection.
          input.current?.dispatchEvent(new Event('input', { bubbles: true }));
          if (next === createId) {
            if (canCreate) onCreate(title);
            return;
          }
          if (value === undefined) pick(next);
          onValueChange?.(next);
        }}
      >
        <SelectTrigger {...trigger} data-choice={selected?.value} title={selected?.label}>
          <SelectValue
            placeholder={selected?.label ?? (onCreate ? 'Cari atau tambah…' : 'Tidak ada pilihan')}
          />
        </SelectTrigger>
        <SelectContent creatable={!!onCreate}>
          {Array.from(groups, ([group, entries]) =>
            group ? (
              <BaseSelect.Group key={group}>
                <BaseSelect.GroupLabel className="px-2.5 pt-2 pb-1 text-xs font-semibold text-[var(--sk-muted)]">
                  {group}
                </BaseSelect.GroupLabel>
                {entries.map(item)}
              </BaseSelect.Group>
            ) : (
              entries.map(item)
            ),
          )}
          {canCreate && (
            <SelectItem value={createId} label={title}>
              <Plus className="mr-1 inline" aria-hidden="true" /> Tambah “{title}”
            </SelectItem>
          )}
        </SelectContent>
      </Select>
    </BaseSelect.FilterProvider>
  );
}
