import { Toaster as SonnerToaster, toast, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'tactile-floating rounded-xl border border-[var(--sk-divider)] bg-white text-[var(--sk-ink)] shadow-[var(--sk-shadow-floating)]',
          title: 'text-sm font-semibold text-[var(--sk-ink)]',
          description: 'text-xs text-[var(--sk-muted)]',
          actionButton: 'tactile-primary rounded-lg px-3 py-1.5 text-xs font-semibold text-white',
          cancelButton: 'tactile-control rounded-lg px-3 py-1.5 text-xs font-semibold',
        },
      }}
      {...props}
    />
  );
}

export { toast };
