import * as React from 'react';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Check } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export function Checkbox({ className, ...props }: React.ComponentProps<typeof BaseCheckbox.Root>) {
  return (
    <BaseCheckbox.Root
      data-slot="checkbox"
      className={cn(
        'inline-flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-[6px] border border-[var(--sk-control-border)] bg-white shadow-[inset_0_1px_2px_rgba(20,22,32,0.1)] transition-all sm:h-5 sm:w-5',
        'data-[checked]:border-[var(--sk-accent-border)] data-[checked]:bg-gradient-to-b data-[checked]:from-[var(--sk-accent-top)] data-[checked]:to-[var(--sk-accent-bot)] data-[checked]:text-white data-[checked]:shadow-[var(--sk-shadow-primary)]',
        'disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator className="flex items-center justify-center">
        <Check size={13} weight="bold" aria-hidden="true" />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}
