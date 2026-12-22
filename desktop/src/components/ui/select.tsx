import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { CaretUpDown, Check } from '@phosphor-icons/react';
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
      className={cn(
        'tactile-control inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-[9px] px-3 text-left text-sm font-medium text-[var(--sk-ink)] sm:min-h-9 sm:h-9',
        'disabled:opacity-55',
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <BaseSelect.Icon className="shrink-0 text-[var(--sk-muted)]">
        <CaretUpDown size={16} weight="bold" aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof BaseSelect.Popup>) {
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner sideOffset={6} className="z-50 outline-none">
        <BaseSelect.Popup
          data-slot="select-content"
          className={cn(
            'tactile-floating min-w-[var(--anchor-width)] max-h-72 overflow-y-auto rounded-xl p-1.5 text-sm',
            className,
          )}
          {...props}
        >
          <BaseSelect.List className="grid gap-0.5">{children}</BaseSelect.List>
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
      className={cn(
        'flex min-h-10 select-none items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm text-[var(--sk-ink)] outline-none sm:min-h-8',
        'data-[highlighted]:bg-[var(--sk-accent-tint)] data-[highlighted]:text-[var(--sk-accent-bot)]',
        'data-[selected]:font-semibold',
        className,
      )}
      {...props}
    >
      <BaseSelect.ItemText>{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="text-[var(--sk-accent)]">
        <Check size={15} weight="bold" aria-hidden="true" />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}
