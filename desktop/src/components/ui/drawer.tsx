import * as React from 'react';
import { Drawer as BaseDrawer } from '@base-ui/react/drawer';
import { X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export const Drawer = BaseDrawer.Root;
export const DrawerTrigger = BaseDrawer.Trigger;
export const DrawerClose = BaseDrawer.Close;

export interface DrawerContentProps extends React.ComponentProps<typeof BaseDrawer.Popup> {
  side?: 'bottom' | 'right' | 'left';
}

export function DrawerContent({
  className,
  children,
  side = 'bottom',
  ...props
}: DrawerContentProps) {
  return (
    <BaseDrawer.Portal>
      <BaseDrawer.Backdrop className="fixed inset-0 z-50 bg-[#14151b]/45 transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDrawer.Viewport
        className={cn(
          'fixed inset-0 z-50 flex',
          side === 'bottom' && 'items-end justify-center',
          side === 'right' && 'items-stretch justify-end',
          side === 'left' && 'items-stretch justify-start',
        )}
      >
        <BaseDrawer.Popup
          data-slot="drawer-content"
          className={cn(
            'tactile-floating relative flex flex-col overflow-hidden transition-transform duration-200',
            side === 'bottom' &&
              'w-full max-w-2xl max-h-[88dvh] rounded-t-2xl border-b-0 safe-bottom data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full',
            side === 'right' &&
              'h-full w-full max-w-md border-r-0 safe-top safe-bottom data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full',
            side === 'left' &&
              'h-full w-[min(86vw,320px)] border-l-0 safe-top safe-bottom data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full',
            className,
          )}
          {...props}
        >
          {side === 'bottom' && (
            <div className="flex justify-center pt-2.5 pb-1" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-[var(--sk-divider)]" />
            </div>
          )}
          <BaseDrawer.Close
            aria-label="Tutup panel"
            className="tactile-control absolute top-3 right-3 z-10 inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-[var(--sk-muted)] hover:text-[var(--sk-ink)] sm:min-h-8 sm:min-w-8 sm:h-8 sm:w-8"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </BaseDrawer.Close>
          <BaseDrawer.Content className="flex-1 overflow-y-auto px-5 py-4">
            {children}
          </BaseDrawer.Content>
        </BaseDrawer.Popup>
      </BaseDrawer.Viewport>
    </BaseDrawer.Portal>
  );
}

export function DrawerHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 grid gap-1 pr-10', className)} {...props} />;
}

export function DrawerTitle({ className, ...props }: React.ComponentProps<typeof BaseDrawer.Title>) {
  return (
    <BaseDrawer.Title
      className={cn('text-base font-semibold tracking-[-0.01em] text-[var(--sk-ink)]', className)}
      {...props}
    />
  );
}

export function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseDrawer.Description>) {
  return (
    <BaseDrawer.Description
      className={cn('text-xs leading-relaxed text-[var(--sk-muted)] sm:text-sm', className)}
      {...props}
    />
  );
}
