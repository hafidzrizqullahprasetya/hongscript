// Zero-re-render 60fps Freefall cursor physics controller.
// Discrete UI state (HUD, highlight, ripple, confirm) notifies React;
// continuous pointer flight and canvas trail push directly to DOM refs in rAF.

export type Point = { x: number; y: number };
export type RectBox = { left: number; top: number; width: number; height: number };

export type Highlight = { rect: RectBox; label?: string; persistent?: boolean };
export type Ripple = { x: number; y: number; key: number };
export type ConfirmPrompt = {
  rect: RectBox;
  label: string;
  resolve: (allowed: boolean) => void;
};

export type CursorUiState = {
  live?: {
    status: string;
    paused: boolean;
    chat: boolean;
    review: boolean;
    transcript: string;
    reply: string;
    togglePause: () => void;
    toggleChat: () => void;
    end: () => void;
  };
  active: boolean;
  running: boolean;
  thinking: boolean;
  pressing: boolean;
  caption: string;
  hudText: string;
  ripple: Ripple | null;
  highlight: Highlight | null;
  confirm: ConfirmPrompt | null;
};

export type FramePose = {
  x: number;
  y: number;
  tilt: number;
  scale: number;
  pressing: boolean;
  trail: Array<{ x: number; y: number; alpha: number }>;
};

type StateListener = (state: CursorUiState) => void;
type FrameListener = (pose: FramePose) => void;

const initialUi = (): CursorUiState => ({
  active: false,
  running: false,
  thinking: false,
  pressing: false,
  caption: '',
  hudText: '',
  ripple: null,
  highlight: null,
  confirm: null,
});

function easeInOutQuart(u: number) {
  return u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2;
}

class KilaCursorController {
  private ui: CursorUiState = initialUi();
  private pose: Point = {
    x: typeof window !== 'undefined' ? Math.round(window.innerWidth * 0.45) : 400,
    y: typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.5) : 300,
  };
  private stateListeners = new Set<StateListener>();
  private frameListeners = new Set<FrameListener>();
  private raf = 0;
  private rippleTimer = 0;
  private hideTimer = 0;
  private rippleSeq = 0;
  private onStop?: () => void;
  private onOpenChat?: () => void;

  subscribeState(fn: StateListener) {
    this.stateListeners.add(fn);
    fn(this.ui);
    return () => {
      this.stateListeners.delete(fn);
    };
  }

  subscribeFrame(fn: FrameListener) {
    this.frameListeners.add(fn);
    fn({ x: this.pose.x, y: this.pose.y, tilt: 0, scale: 1, pressing: this.ui.pressing, trail: [] });
    return () => {
      this.frameListeners.delete(fn);
    };
  }

  private emitState(patch: Partial<CursorUiState>) {
    this.ui = { ...this.ui, ...patch };
    for (const fn of this.stateListeners) fn(this.ui);
  }

  private emitFrame(frame: FramePose) {
    this.pose = { x: frame.x, y: frame.y };
    for (const fn of this.frameListeners) fn(frame);
  }

  bindCallbacks(handlers: { stop?: () => void; openChat?: () => void }) {
    this.onStop = handlers.stop;
    this.onOpenChat = handlers.openChat;
  }

  stop() {
    if (this.ui.confirm) {
      const done = this.ui.confirm.resolve;
      this.emitState({ confirm: null });
      done(false);
    }
    this.onStop?.();
    this.finish(true);
  }

  openChat() {
    this.onOpenChat?.();
  }

  // A Live session can span multiple independent tool runs.
  setLive(live: CursorUiState['live']) {
    const reposition = live && (!this.ui.live || live.chat !== this.ui.live.chat);
    if ((!live || !this.ui.live) && !this.ui.running) this.dismiss();
    this.emitState({ live });
    if (reposition) this.park();
  }

  park() {
    if (this.ui.active || this.ui.running) return;
    // Same dock width as --kila-dock-width in production.css.
    const dock = this.ui.live?.chat ? Math.min(430, Math.max(350, window.innerWidth * 0.29)) : 0;
    const x = Math.max(28, window.innerWidth - dock - 122);
    const y = Math.max(32, window.innerHeight * 0.72);
    this.emitFrame({ x, y, tilt: 0, scale: 1, pressing: false, trail: [] });
  }

  startRun(status: string) {
    window.clearTimeout(this.hideTimer);
    this.emitState({
      running: true,
      thinking: true,
      hudText: status,
      confirm: null,
    });
  }

  setStatus(status: string, caption?: string, thinking = true) {
    this.emitState({
      hudText: status,
      thinking,
      ...(caption !== undefined ? { caption } : {}),
    });
  }

  async moveTo(
    target: Point,
    options: { caption?: string; rect?: RectBox; signal?: AbortSignal } = {},
  ): Promise<void> {
    window.clearTimeout(this.hideTimer);
    window.cancelAnimationFrame(this.raf);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start: Point = this.ui.active || this.ui.live
      ? { x: this.pose.x, y: this.pose.y }
      : {
          x: Math.round(Math.min(window.innerWidth - 120, Math.max(120, target.x + 140))),
          y: Math.round(Math.min(window.innerHeight - 90, Math.max(90, target.y + 90))),
        };
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    this.emitState({
      active: true,
      thinking: false,
      caption: options.caption ?? this.ui.caption,
      highlight: options.rect ? { rect: options.rect } : this.ui.highlight,
    });

    if (reduced || dist < 6) {
      this.emitFrame({ x: target.x, y: target.y, tilt: 0, scale: 1, pressing: false, trail: [] });
      return;
    }

    // Quadratic Bezier curving smoothly upward (Freefall Flight geometry) with damped arrow tilt.
    const mid = { x: (start.x + target.x) / 2, y: (start.y + target.y) / 2 };
    let nx = -dy / dist;
    let ny = dx / dist;
    if (ny > 0 || (ny === 0 && nx > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const lift = Math.min(78, Math.max(18, dist * 0.18));
    const control = { x: mid.x + nx * lift, y: mid.y + ny * lift };
    const duration = Math.min(540, Math.max(260, 200 + dist * 0.36));
    const t0 = performance.now();

    const pointAt = (e: number): Point => {
      const inv = 1 - e;
      return {
        x: inv * inv * start.x + 2 * inv * e * control.x + e * e * target.x,
        y: inv * inv * start.y + 2 * inv * e * control.y + e * e * target.y,
      };
    };

    const tangentAt = (e: number): Point => ({
      x: 2 * (1 - e) * (control.x - start.x) + 2 * e * (target.x - control.x),
      y: 2 * (1 - e) * (control.y - start.y) + 2 * e * (target.y - control.y),
    });

    await new Promise<void>((resolve, reject) => {
      const abort = () => {
        window.cancelAnimationFrame(this.raf);
        this.emitFrame({ x: this.pose.x, y: this.pose.y, tilt: 0, scale: 1, pressing: false, trail: [] });
        reject(options.signal?.reason ?? new DOMException('Aborted', 'AbortError'));
      };
      if (options.signal?.aborted) {
        abort();
        return;
      }
      options.signal?.addEventListener('abort', abort, { once: true });

      const step = (now: number) => {
        const u = Math.min(1, Math.max(0, (now - t0) / duration));
        const e = easeInOutQuart(u);
        const pos = pointAt(e);
        const tan = tangentAt(e);
        const rawTilt = (Math.atan2(tan.y, tan.x) * 180) / Math.PI;
        const clamped = Math.max(-11, Math.min(11, (rawTilt / 180) * 14));
        const bell = Math.sin(Math.PI * u);
        const tilt = clamped * bell;
        const scale = 1 + 0.08 * bell;

        const trail: Array<{ x: number; y: number; alpha: number }> = [];
        if (u < 0.995) {
          const samples = 14;
          for (let i = 0; i < samples; i++) {
            const sampleT = now - i * 11;
            if (sampleT < t0) break;
            const su = Math.min(1, Math.max(0, (sampleT - t0) / duration));
            const sp = pointAt(easeInOutQuart(su));
            trail.push({ x: sp.x, y: sp.y, alpha: (1 - i / samples) * (1 - u * 0.45) });
          }
        }

        this.emitFrame({ x: pos.x, y: pos.y, tilt, scale, pressing: false, trail });

        if (u < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          options.signal?.removeEventListener('abort', abort);
          this.emitFrame({ x: target.x, y: target.y, tilt: 0, scale: 1, pressing: false, trail: [] });
          resolve();
        }
      };
      this.raf = requestAnimationFrame(step);
    });
  }

  async pulseClick(point: Point, rect?: RectBox, signal?: AbortSignal) {
    this.emitState({
      pressing: true,
      thinking: false,
      ripple: { x: point.x, y: point.y, key: ++this.rippleSeq },
      ...(rect ? { highlight: { rect } } : {}),
    });
    this.emitFrame({ x: point.x, y: point.y, tilt: 0, scale: 0.86, pressing: true, trail: [] });
    window.clearTimeout(this.rippleTimer);
    this.rippleTimer = window.setTimeout(() => {
      this.emitState({ ripple: null });
    }, 520);
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
        return;
      }
      const timer = window.setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        this.emitState({ pressing: false, thinking: true });
        this.emitFrame({ x: point.x, y: point.y, tilt: 0, scale: 1, pressing: false, trail: [] });
        resolve();
      }, 135);
      const onAbort = () => {
        window.clearTimeout(timer);
        this.emitState({ pressing: false });
        reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
      };
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  highlightElement(rect: RectBox, label: string) {
    window.clearTimeout(this.hideTimer);
    this.emitState({
      highlight: { rect, label, persistent: true },
      caption: label,
      thinking: false,
    });
  }

  askConfirm(rect: RectBox, label: string, signal?: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve(false);
        return;
      }
      const onAbort = () => {
        this.emitState({ confirm: null });
        resolve(false);
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      this.emitState({
        thinking: false,
        highlight: { rect, label },
        confirm: {
          rect,
          label,
          resolve: (allowed: boolean) => {
            signal?.removeEventListener('abort', onAbort);
            this.emitState({ confirm: null, thinking: allowed });
            resolve(allowed);
          },
        },
      });
    });
  }

  finish(immediate = false, summary?: string) {
    window.cancelAnimationFrame(this.raf);
    this.emitFrame({ x: this.pose.x, y: this.pose.y, tilt: 0, scale: 1, pressing: false, trail: [] });
    window.clearTimeout(this.hideTimer);
    const keepHighlight = !immediate && this.ui.highlight?.persistent;
    if (this.ui.live) {
      window.clearTimeout(this.rippleTimer);
      this.emitState({
        ...initialUi(),
        highlight: keepHighlight ? this.ui.highlight : null,
      });
      this.park();
      return;
    }
    this.emitState({
      running: false,
      thinking: false,
      pressing: false,
      confirm: null,
      ...(summary ? { hudText: summary } : {}),
      ...(immediate ? { active: false, highlight: null, hudText: '', caption: '' } : {}),
    });
    if (!immediate) {
      this.hideTimer = window.setTimeout(
        () => {
          this.emitState({
            active: false,
            caption: '',
            hudText: '',
            ...(keepHighlight ? {} : { highlight: null }),
          });
        },
        keepHighlight || summary ? 5500 : 900,
      );
    }
  }

  dismiss() {
    window.clearTimeout(this.hideTimer);
    this.emitState({ active: false, highlight: null, caption: '', hudText: '', confirm: null });
  }

  clearHighlight() {
    this.emitState({ highlight: null, active: false, caption: '', hudText: '' });
  }
}

export const kilaCursor = new KilaCursorController();
