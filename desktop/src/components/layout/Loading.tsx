import { Skeleton } from '../ui/skeleton';

export function LoadingRows({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="grid w-full gap-3 py-1" role="status">
      <LoadingStatus label={label} />
      {Array.from({ length: rows }, (_, index) => (
        <div className="flex items-center gap-3" key={index}>
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="grid flex-1 gap-2">
            <Skeleton className={index % 2 ? 'h-3 w-1/2' : 'h-3 w-2/3'} />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProjectSummarySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" role="status">
      <span className="sr-only">Memuat ringkasan proyek…</span>
      {[0, 1].map((i) => (
        <div key={i} className="grid gap-4 rounded-2xl bg-white p-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
      <div className="rounded-2xl bg-white p-5 sm:col-span-2">
        <LoadingRows label="Memuat daftar adegan…" rows={4} />
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <main className="flex h-dvh gap-6 overflow-hidden bg-[var(--hf-terik-surface)] p-4">
      <div
        className="hidden w-[78px] shrink-0 rounded-[21px] bg-[var(--hf-set)] md:block"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <Skeleton className="mb-6 h-9 w-1/3" />
        <Skeleton className="mb-6 h-8 w-1/2 max-w-72" />
        <ProjectSummarySkeleton />
      </div>
    </main>
  );
}

export function LoadingStatus({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-3 text-sm font-medium">
      <span
        aria-hidden="true"
        className="size-4 shrink-0 rounded-full border-2 border-[var(--sk-accent-edge)] border-t-[var(--sk-accent)] motion-safe:animate-spin"
      />
      {label}
    </div>
  );
}

// Give the WebView a paint before starting the next chunk of CPU work.
export function yieldToScreen() {
  return new Promise<void>((done) => {
    if (document.hidden) setTimeout(done, 0);
    else requestAnimationFrame(() => setTimeout(done, 0));
  });
}
