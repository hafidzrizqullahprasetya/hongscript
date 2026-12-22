import * as React from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from './dialog';

export interface CommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function CommandDialog({ open, onOpenChange, children }: CommandDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showClose={false} className="max-w-xl overflow-hidden p-0 sm:p-0">
        <CommandPrimitive className="flex w-full flex-col bg-white text-[var(--sk-ink)]">
          {children}
        </CommandPrimitive>
      </DialogContent>
    </Dialog>
  );
}

export function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex items-center gap-2.5 border-b border-[var(--sk-divider)] bg-[var(--sk-chassis-top)] px-4">
      <MagnifyingGlass size={18} weight="bold" aria-hidden="true" className="shrink-0 text-[var(--sk-muted)]" />
      <CommandPrimitive.Input
        className={cn(
          'flex h-12 w-full bg-transparent text-sm text-[var(--sk-ink)] placeholder:text-[var(--sk-subtle)] focus:outline-none',
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn('max-h-[340px] overflow-y-auto p-2', className)}
      {...props}
    />
  );
}

export function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      className={cn('py-8 text-center text-sm text-[var(--sk-muted)]', className)}
      {...props}
    />
  );
}

export function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn(
        'overflow-hidden py-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--sk-muted)]',
        className,
      )}
      {...props}
    />
  );
}

export function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'flex min-h-10 cursor-pointer select-none items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-[var(--sk-ink)] outline-none sm:min-h-9',
        'data-[selected=true]:bg-[var(--sk-accent-tint)] data-[selected=true]:text-[var(--sk-accent-bot)] data-[selected=true]:font-semibold',
        className,
      )}
      {...props}
    />
  );
}
