import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 'surface' = raised beveled studio card, 'well' = recessed containment tray */
  tone?: 'surface' | 'well';
}

export function Card({ className, tone = 'surface', ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(
        'rounded-xl text-[var(--sk-ink)]',
        tone === 'well' ? 'tactile-well' : 'tactile-surface',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'flex flex-wrap items-start justify-between gap-2 border-b border-[var(--sk-divider)]/80 px-4 py-3.5 sm:px-5',
        className,
      )}
      {...props}
    />
  );
}

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h2' | 'h3' | 'h4';
}

export function CardTitle({ className, as: Tag = 'h2', ...props }: CardTitleProps) {
  return (
    <Tag
      data-slot="card-title"
      className={cn('text-sm font-semibold tracking-[-0.01em] text-[var(--sk-ink)] sm:text-[15px]', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-xs leading-relaxed text-[var(--sk-muted)] sm:text-[13px]', className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn('p-4 sm:p-5', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 border-t border-[var(--sk-divider)]/80 bg-[var(--sk-chassis-top)]/60 px-4 py-3 sm:px-5 rounded-b-xl',
        className,
      )}
      {...props}
    />
  );
}
