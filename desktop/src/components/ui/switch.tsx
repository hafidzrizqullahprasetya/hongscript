import * as React from 'react';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { cn } from '@/lib/utils';

export function Switch({ className, ...props }: React.ComponentProps<typeof BaseSwitch.Root>) {
  return (
    <BaseSwitch.Root
      data-slot="switch"
      className={cn(
        'inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-[var(--sk-control-border)] bg-[var(--sk-well)] p-0.5 shadow-[var(--sk-shadow-inset)] transition-colors duration-150 sm:h-6 sm:w-11',
        'data-[checked]:border-[var(--sk-accent-border)] data-[checked]:bg-gradient-to-b data-[checked]:from-[var(--sk-accent-top)] data-[checked]:to-[var(--sk-accent-bot)]',
        'disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseSwitch.Thumb
        className={cn(
          'block h-5.5 w-5.5 rounded-full border border-[var(--sk-divider)] bg-gradient-to-b from-white to-[var(--sk-surface-bot)] shadow-[var(--sk-bevel),0_1px_3px_rgba(20,22,32,0.22)] transition-transform duration-150 sm:h-4.5 sm:w-4.5',
          'translate-x-0 data-[checked]:translate-x-5',
        )}
      />
    </BaseSwitch.Root>
  );
}
