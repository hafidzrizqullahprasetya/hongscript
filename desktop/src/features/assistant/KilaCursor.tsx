// Freefall-inspired 60fps AI cursor overlay:
// Direct DOM transform + HiDPI canvas comet trail (zero React re-renders during flight),
// upright floating badge, click ripple, target highlight callout, confirm pill, and mobile HUD.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Sparkle, Stop, ChatCircleText, Check, X, Play, Pause } from '@phosphor-icons/react';
import { kilaCursor, type CursorUiState, type FramePose } from './kilaCursorStore';

export function KilaCursorOverlay() {
  const [state, setState] = useState<CursorUiState>({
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

  const pointerRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => kilaCursor.subscribeState(setState), []);

  const live = state.live;
  const isLive = !!live && !live.paused;
  const showPointer = state.active || isLive;
  const showOverlay = live || showPointer || state.running || state.highlight || state.confirm;
  const bubble = live && !state.confirm && !live.chat
    ? state.running ? state.hudText : live.transcript || live.reply
    : '';
  const listening = !state.running && !!live?.transcript && live.status === 'Mendengarkan…';

  useLayoutEffect(() => {
    if (!showPointer) return;
    const syncCanvasSize = () => {
      if (isLive) kilaCursor.park();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const applyFrame = (frame: FramePose) => {
      const pointer = pointerRef.current;
      if (pointer) {
        pointer.style.transform = `translate3d(${frame.x}px, ${frame.y}px, 0)`;
      }
      const arrow = arrowRef.current;
      if (arrow) {
        arrow.style.transform = `scale(${frame.scale}) rotate(${frame.tilt}deg)`;
      }
      const badge = badgeRef.current;
      if (badge) {
        const nearRight = frame.x > window.innerWidth - 334;
        const nearBottom = frame.y > window.innerHeight - 210;
        badge.style.left = nearRight ? 'auto' : '22px';
        badge.style.right = nearRight ? '14px' : 'auto';
        badge.style.top = nearBottom ? 'auto' : '18px';
        badge.style.bottom = nearBottom ? '20px' : 'auto';
      }
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if (frame.trail.length > 1) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 0; i < frame.trail.length - 1; i++) {
            const a = frame.trail[i];
            const b = frame.trail[i + 1];
            const ratio = 1 - i / frame.trail.length;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(200, 29, 61, ${(a.alpha * 0.42).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.2, 5.5 * ratio);
            ctx.stroke();
          }
        }
      }
    };

    const unsub = kilaCursor.subscribeFrame(applyFrame);
    return () => {
      unsub();
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [showPointer, state.active, isLive]);

  useEffect(() => {
    if (!live && !state.running && !state.confirm && !state.highlight?.persistent) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (live) {
        event.preventDefault();
        event.stopPropagation();
        live.end();
      } else if (state.running || state.confirm) {
        event.preventDefault();
        event.stopPropagation();
        kilaCursor.stop();
      } else if (state.highlight?.persistent) {
        kilaCursor.clearHighlight();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [live, state.running, state.confirm, state.highlight?.persistent]);

  if (!showOverlay) return null;

  const confirmLeft = state.confirm
    ? Math.max(16, Math.min(window.innerWidth - 296, state.confirm.rect.left))
    : 16;
  const confirmBottom = state.confirm ? state.confirm.rect.top + state.confirm.rect.height : 16;
  const confirmTop = state.confirm
    ? confirmBottom + 76 < window.innerHeight
      ? confirmBottom + 12
      : Math.max(16, state.confirm.rect.top - 72)
    : 16;

  return (
    <div id="kila-cursor-overlay" className="kila-overlay" aria-live="polite"
      data-chat={live?.chat || undefined}
      data-live={live?.paused ? 'paused' : live ? (state.running ? 'control' : 'ready') : undefined}>
      {isLive && <div className="kila-edge" aria-hidden="true" />}
      <canvas ref={canvasRef} className="kila-trail-canvas" aria-hidden="true" />

      {state.highlight && (
        <div
          className="kila-highlight-box"
          style={{
            left: Math.max(2, state.highlight.rect.left - 4),
            top: Math.max(2, state.highlight.rect.top - 4),
            width: state.highlight.rect.width + 8,
            height: state.highlight.rect.height + 8,
          }}
        >
          {state.highlight.label && state.highlight.persistent && (
            <div
              className="kila-callout-tag"
              style={
                state.highlight.rect.left > window.innerWidth * 0.45
                  ? { left: 'auto', right: 0 }
                  : undefined
              }
            >
              <Sparkle weight="fill" size={13} />
              <span>{state.highlight.label}</span>
            </div>
          )}
        </div>
      )}

      {state.ripple && (
        <span
          key={state.ripple.key}
          className="kila-ripple"
          style={{ left: state.ripple.x, top: state.ripple.y }}
        />
      )}

      {showPointer && (
        <div
          ref={pointerRef}
          className="kila-pointer"
          data-thinking={state.thinking || undefined}
          data-pressing={state.pressing || undefined}
        >
          {state.thinking && <span className="kila-thinking-ring" aria-hidden="true" />}
          <svg
            ref={arrowRef}
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            className="kila-pointer-svg"
            aria-hidden="true"
          >
            <path
              d="M4.5 3.5L22.5 11.4L14.5 14.3L11.6 22.3L4.5 3.5Z"
              fill="#17171c"
              stroke="white"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          {(live || !(state.highlight?.persistent && state.highlight.label)) && (
            <span ref={badgeRef} className="kila-pointer-badge" data-bubble={!!bubble || undefined}
              data-listening={listening || undefined}>
              <span className="kila-badge-label">
                <Sparkle weight="fill" size={11} />
                {bubble ? (listening ? 'Kamu' : live?.transcript && !state.running ? 'Perintah' : 'Kila')
                  : state.caption || 'Kila'}
              </span>
              {bubble && <span className="kila-bubble-text">{bubble}</span>}
            </span>
          )}
        </div>
      )}

      {state.confirm && (
        <div
          className="kila-confirm-pill"
          role="alertdialog"
          aria-label="Konfirmasi tindakan Kila"
          style={{ left: confirmLeft, top: confirmTop }}
        >
          <div className="kila-confirm-text">
            <Sparkle weight="fill" size={14} />
            <span>Izinkan Kila: {state.confirm.label}?</span>
          </div>
          <div className="kila-confirm-actions">
            <button
              type="button"
              className="kila-confirm-allow"
              aria-description="Izinkan Kila melanjutkan klik tombol sensitif ini."
              onClick={() => state.confirm?.resolve(true)}
            >
              <Check weight="bold" size={13} />
              Izinkan
            </button>
            <button
              type="button"
              className="kila-confirm-deny"
              aria-description="Tolak tindakan Kila ini tanpa menekan tombol target."
              onClick={() => state.confirm?.resolve(false)}
            >
              <X weight="bold" size={13} />
              Batal
            </button>
          </div>
        </div>
      )}

      {live && (
        <div className="kila-live-hud" role="status">
          <Sparkle size={17} weight="fill" aria-hidden="true" />
          <strong>Kila Live</strong>
          <span>{state.confirm ? 'Menunggu izin' : state.running ? 'Mengendalikan HongScript' : live.status}</span>
          <button type="button" className="kila-live-tool" onClick={live.togglePause}
            aria-label={live.paused ? 'Lanjutkan mikrofon' : 'Jeda mikrofon'}
            title={live.paused ? 'Lanjutkan mikrofon' : 'Jeda mikrofon'}
            aria-description="Jeda mikrofon dan hentikan tindakan Kila, atau lanjutkan mendengarkan.">
            {live.paused ? <Play size={15} weight="fill" /> : <Pause size={15} weight="fill" />}
          </button>
          <button type="button" className="kila-live-tool" onClick={live.toggleChat}
            aria-expanded={live.chat} aria-controls="tanya-hongfilms"
            aria-label={live.chat ? 'Sembunyikan chat' : live.review ? 'Tinjau perintah' : 'Buka chat'}
            title={live.chat ? 'Sembunyikan chat' : 'Buka chat'}
            aria-description="Buka atau sembunyikan riwayat dan pratinjau tanpa mengakhiri Kila Live.">
            <ChatCircleText size={16} weight="bold" />{live.review && !live.chat && 'Tinjau'}
          </button>
          <button type="button" className="kila-end" onClick={live.end} aria-keyshortcuts="Escape"
            aria-description="Hentikan kontrol Kila dan matikan mikrofon sekarang. Pintasan Esc.">
            <Stop weight="fill" size={13} aria-hidden="true" /> Akhiri <kbd>Esc</kbd>
          </button>
        </div>
      )}
      {!live && (state.running || state.hudText) && (
        <div className="kila-hud-pill" role="status">
          <span className="kila-hud-dot" aria-hidden="true">
            <Sparkle weight="fill" size={14} />
          </span>
          <span className="kila-hud-text">{state.hudText || 'Kila sedang bekerja…'}</span>
          <button
            type="button"
            className="kila-hud-btn"
            aria-label="Buka panel Kila"
            aria-description="Buka percakapan Kila AI untuk melihat ringkasan atau memberi perintah lanjutan."
            onClick={() => kilaCursor.openChat()}
          >
            <ChatCircleText size={15} />
            Chat
          </button>
          {state.running ? (
            <button
              type="button"
              className="kila-hud-stop"
              aria-label="Hentikan Kila"
              aria-description="Hentikan gerakan kursor dan eksekusi Kila sekarang (Esc)."
              onClick={() => kilaCursor.stop()}
            >
              <Stop weight="fill" size={13} />
              Berhenti
            </button>
          ) : (
            <button
              type="button"
              className="kila-hud-btn"
              aria-label="Tutup bilah Kila"
              aria-description="Sembunyikan bilah status mengambang Kila."
              onClick={() => kilaCursor.dismiss()}
            >
              <X weight="bold" size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
