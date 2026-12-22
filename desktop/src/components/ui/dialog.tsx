import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogClose = BaseDialog.Close;

export interface DialogContentProps extends React.ComponentProps<typeof BaseDialog.Popup> {
  showClose?: boolean;
}

export function DialogContent({
  className,
  children,
  showClose = true,
  ...props
}: DialogContentProps) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-[#14151b]/45 backdrop-blur-[2px] transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Viewport className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
        <BaseDialog.Popup
          data-slot="dialog-content"
          className={cn(
            'tactile-floating relative w-full max-w-lg rounded-t-2xl p-5 transition-all duration-150 sm:rounded-xl sm:p-6',
            'max-h-[90dvh] overflow-y-auto safe-bottom',
            'data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0 data-[ending-style]:translate-y-2 data-[ending-style]:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
          {showClose && (
            <BaseDialog.Close
              aria-label="Tutup dialog"
              className="tactile-control absolute top-3.5 right-3.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-[var(--sk-muted)] hover:text-[var(--sk-ink)] sm:min-h-8 sm:min-w-8 sm:h-8 sm:w-8"
            >
              <X size={16} weight="bold" aria-hidden="true" />
            </BaseDialog.Close>
          )}
        </BaseDialog.Popup>
      </BaseDialog.Viewport>
    </BaseDialog.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 grid gap-1 pr-10', className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      className={cn('text-base font-semibold tracking-[-0.01em] text-[var(--sk-ink)]', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      className={cn('text-xs leading-relaxed text-[var(--sk-muted)] sm:text-sm', className)}
      {...props}
    />
  );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}
