import * as React from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export function FieldGroup({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="field-group" className={cn('grid gap-4', className)} {...props} />;
}

export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'vertical' | 'horizontal';
}

export function Field({ className, orientation = 'vertical', ...props }: FieldProps) {
  return (
    <div
      data-slot="field"
      className={cn(
        orientation === 'horizontal'
          ? 'flex flex-wrap items-center justify-between gap-3'
          : 'grid gap-1.5',
        className,
      )}
      {...props}
    />
  );
}

export function FieldLabel({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      data-slot="field-label"
      className={cn('text-xs font-semibold text-[var(--sk-ink)] sm:text-[13px]', className)}
      {...props}
    />
  );
}

export function FieldDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="field-description"
      className={cn('text-xs leading-relaxed text-[var(--sk-muted)]', className)}
      {...props}
    />
  );
}

export interface FieldErrorProps extends React.HTMLAttributes<HTMLParagraphElement> {
  errors?: Array<{ message?: string } | undefined>;
}

export function FieldError({ className, errors, children, ...props }: FieldErrorProps) {
  const message =
    children ?? errors?.find((e) => e?.message)?.message;
  if (!message) return null;

  return (
    <p
      role="alert"
      data-slot="field-error"
      className={cn('flex items-center gap-1.5 text-xs font-medium text-[var(--sk-danger)]', className)}
      {...props}
    >
      <WarningCircle size={14} weight="fill" aria-hidden="true" className="shrink-0" />
      <span>{message}</span>
    </p>
  );
}
