import * as React from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { cn } from '@/lib/utils';

export function Tabs({ className, ...props }: React.ComponentProps<typeof BaseTabs.Root>) {
  return <BaseTabs.Root data-slot="tabs" className={cn('grid gap-3', className)} {...props} />;
}

export function TabsList({ className, ...props }: React.ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      data-slot="tabs-list"
      className={cn(
        'tactile-well flex w-full flex-wrap items-center gap-1 rounded-[11px] p-1 sm:inline-flex sm:w-fit sm:flex-nowrap',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      data-slot="tabs-trigger"
      className={cn(
        'inline-flex min-h-10 flex-1 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-xs font-semibold text-[var(--sk-muted)] transition-all sm:min-h-8 sm:flex-initial sm:px-3.5 sm:text-[13px]',
        'hover:text-[var(--sk-ink)]',
        'data-[active]:border data-[active]:border-[var(--sk-divider)] data-[active]:bg-gradient-to-b data-[active]:from-white data-[active]:to-[var(--sk-surface-bot)] data-[active]:text-[var(--sk-ink)] data-[active]:shadow-[var(--sk-bevel),var(--sk-shadow-control)]',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof BaseTabs.Panel>) {
  return (
    <BaseTabs.Panel
      data-slot="tabs-content"
      className={cn('outline-none', className)}
      {...props}
    />
  );
}
