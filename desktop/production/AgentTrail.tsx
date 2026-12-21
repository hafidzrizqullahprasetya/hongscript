import { TerminalWindow, CircleNotch, CaretRight } from '@phosphor-icons/react';

export type Activity = { step: string; done: string[] };

// Let actual tool work start immediately. Pace only the display, so the browser
// can paint synchronous steps separately. Cancellation never waits for the trail.
export function activityTrail(signal: AbortSignal, show: (activity: Activity) => void) {
  const steps: string[] = [];
  let queue = Promise.resolve();
  function add(label: string) {
    if (!label || label === steps.at(-1) || signal.aborted) return;
    const done = steps.slice();
    steps.push(label);
    queue = queue.then(async () => {
      if (signal.aborted) return;
      show({ step: label, done });
      await new Promise<void>((resolve) => {
        const timer = setTimeout(finish, done.length === 0 ? 620 : done.length < 4 ? 480 : 240);
        function finish() {
          clearTimeout(timer);
          signal.removeEventListener('abort', finish);
          resolve();
        }
        signal.addEventListener('abort', finish, { once: true });
      });
    });
  }
  return {
    add,
    steps,
    async flush() {
      await queue;
      signal.throwIfAborted();
    },
  };
}

export function AgentTrail({
  steps,
  running = false,
  compact = false,
}: {
  steps: string[];
  running?: boolean;
  compact?: boolean;
}) {
  if (!steps.length) return null;
  const lines = (
    <div className="hai-steps">
      {steps.map((step, i) => {
        const active = running && i === steps.length - 1;
        return (
          <div key={i} className={active ? 'hai-current' : ''}>
            {active ? <CircleNotch aria-hidden="true" /> : <TerminalWindow aria-hidden="true" />}
            <span>{step}</span>
          </div>
        );
      })}
    </div>
  );
  if (!compact && (running || steps.length <= 5))
    return (
      <section className="hai-trail" aria-label="Aktivitas asisten">
        {lines}
      </section>
    );
  return (
    <details className="hai-trail">
      <summary aria-description="Tampilkan langkah yang dijalankan asisten untuk permintaan ini.">
        <CaretRight aria-hidden="true" />
        {steps.length} langkah
      </summary>
      {lines}
    </details>
  );
}
