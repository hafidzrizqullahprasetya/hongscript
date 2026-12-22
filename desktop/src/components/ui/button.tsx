import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[9px] text-sm font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'tactile-control text-[var(--sk-ink)]',
        primary: 'tactile-primary text-white',
        secondary:
          'tactile-well text-[var(--sk-ink)] hover:bg-[var(--sk-well-deep)] active:translate-y-px',
        ghost:
          'border border-transparent bg-transparent text-[var(--sk-muted)] hover:bg-[var(--sk-well)] hover:text-[var(--sk-ink)] active:bg-[var(--sk-well-deep)]',
        destructive:
          'border border-[var(--sk-danger-edge)] bg-[var(--sk-danger-bg)] text-[var(--sk-danger)] shadow-[var(--sk-shadow-control)] hover:bg-[#fae2e5] active:translate-y-px',
        outline:
          'border border-[var(--sk-control-border)] bg-white text-[var(--sk-ink)] shadow-[var(--sk-shadow-control)] hover:bg-[var(--sk-surface-bot)] active:translate-y-px',
      },
      size: {
        sm: 'min-h-11 px-3 text-xs sm:min-h-8 sm:h-8',
        md: 'min-h-11 px-4 text-sm sm:min-h-9 sm:h-9',
        lg: 'min-h-12 px-5 text-sm sm:min-h-11 sm:h-11',
        icon: 'min-h-11 min-w-11 p-0 sm:min-h-9 sm:min-w-9 sm:h-9 sm:w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  'aria-description'?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, type = 'button', 'aria-description': ariaDescription, ...props },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      aria-description={ariaDescription}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

export { buttonVariants };
