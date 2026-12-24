import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
  'aria-description'?: string;
  'data-example'?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      mono,
      'aria-description': ariaDescription,
      'data-example': dataExample,
      ...props
    },
    ref,
  ) => (
    <input
      ref={ref}
      type={type}
      aria-description={ariaDescription}
      data-example={dataExample}
      data-slot="input"
      className={cn(
        'tactile-field flex min-h-11 w-full rounded-lg px-3 py-2 text-sm placeholder:text-[var(--sk-subtle)] disabled:opacity-55 sm:min-h-9 sm:h-9',
        'aria-[invalid=true]:border-[var(--sk-danger)] aria-[invalid=true]:bg-[var(--sk-danger-bg)]/40',
        mono && 'tabular-code',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  'aria-description'?: string;
  'data-example'?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { className, 'aria-description': ariaDescription, 'data-example': dataExample, ...props },
    ref,
  ) => (
    <textarea
      ref={ref}
      aria-description={ariaDescription}
      data-example={dataExample}
      data-slot="textarea"
      className={cn(
        'tactile-field flex min-h-[88px] w-full rounded-lg px-3 py-2 text-sm leading-relaxed placeholder:text-[var(--sk-subtle)] disabled:opacity-55',
        'aria-[invalid=true]:border-[var(--sk-danger)] aria-[invalid=true]:bg-[var(--sk-danger-bg)]/40',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
