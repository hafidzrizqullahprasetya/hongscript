import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap select-none [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        neutral:
          'border-[var(--sk-divider)] bg-[var(--sk-well)] text-[var(--sk-ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
        accent:
          'border-[var(--sk-accent-edge)] bg-[var(--sk-accent-tint)] text-[var(--sk-accent-bot)]',
        success:
          'border-[var(--sk-success-edge)] bg-[var(--sk-success-bg)] text-[var(--sk-success)]',
        warning:
          'border-[var(--sk-warning-edge)] bg-[var(--sk-warning-bg)] text-[var(--sk-warning)]',
        danger:
          'border-[var(--sk-danger-edge)] bg-[var(--sk-danger-bg)] text-[var(--sk-danger)]',
        /* Industry film stripboard color strips (all verified WCAG AA) */
        dayExt: 'border-[#c5b55a] bg-[#fbf4cc] text-[#3c3305]',
        dayInt: 'border-[#c4c8d4] bg-[#ffffff] text-[#191a20]',
        nightExt: 'border-[#2f5b43] bg-[#d9f0e2] text-[#103824]',
        nightInt: 'border-[#3b5785] bg-[#dce8fa] text-[#142c54]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
