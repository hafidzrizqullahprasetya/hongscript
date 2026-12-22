import * as React from 'react';
import { cn } from '@/lib/utils';

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div
      data-slot="table-container"
      className="tactile-surface w-full overflow-x-auto rounded-xl"
    >
      <table
        data-slot="table"
        className={cn('w-full border-collapse text-left text-sm text-[var(--sk-ink)]', className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        'border-b border-[var(--sk-divider)] bg-gradient-to-b from-[var(--sk-chassis-top)] to-[var(--sk-well)] text-xs font-semibold text-[var(--sk-muted)]',
        className,
      )}
      {...props}
    />
  );
}

export function TableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b border-[var(--sk-divider)]/75 bg-white/80 transition-colors hover:bg-[var(--sk-accent-tint)]/45 data-[selected=true]:bg-[var(--sk-accent-tint)]',
        className,
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      data-slot="table-head"
      className={cn('h-10 px-3.5 text-left align-middle font-semibold whitespace-nowrap', className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      data-slot="table-cell"
      className={cn('px-3.5 py-2.5 align-middle', className)}
      {...props}
    />
  );
}
