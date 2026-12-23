import { FpsTracker, GraphicsPreset } from '../core/GraphicsSettings';

/**
 * Lightweight optional FPS & frame-time HUD badge (DOM-based, zero canvas redraw cost).
 * Updates only every 350 ms via FpsTracker so the monitor itself adds negligible overhead.
 */
export class FpsOverlay {
  private readonly tracker = new FpsTracker(60, 350);
  private el: HTMLDivElement | null = null;
  private rafId: number | null = null;
  private lastNowMs = 0;
  private visible = false;
  private preset: GraphicsPreset = 'quality';

  setConfig(visible: boolean, preset: GraphicsPreset): void {
    this.preset = preset;
    if (this.visible === visible) {
      if (this.el) this.el.dataset.preset = preset;
      return;
    }
    this.visible = visible;
    if (visible) {
      this.mount();
      this.startLoop();
    } else {
      this.stopLoop();
      this.unmount();
    }
  }

  destroy(): void {
    this.stopLoop();
    this.unmount();
    this.visible = false;
  }

  private mount(): void {
    if (this.el || typeof document === 'undefined') return;
    const node = document.createElement('div');
    node.id = 'dl-fps-overlay';
    node.setAttribute('aria-hidden', 'true');
    node.dataset.preset = this.preset;
    node.style.cssText = [
      'position:fixed',
      'left:calc(env(safe-area-inset-left, 0px) + 10px)',
      'bottom:calc(env(safe-area-inset-bottom, 0px) + 10px)',
      'z-index:750',
      'padding:4px 9px',
      'border-radius:4px',
      'background:rgba(12,9,18,0.82)',
      'border:1px solid rgba(245,136,53,0.45)',
      'color:#e9e1ee',
      'font-family:"Oxanium","Segoe UI",monospace',
      'font-size:11px',
      'font-weight:700',
      'letter-spacing:0.06em',
      'font-variant-numeric:tabular-nums',
      'pointer-events:none',
      'user-select:none',
      'white-space:nowrap',
    ].join(';');
    node.textContent = 'FPS -- · AVG -- · --ms';
    document.body.appendChild(node);
    this.el = node;
  }

  private unmount(): void {
    this.el?.remove();
    this.el = null;
    this.tracker.reset();
  }

  private startLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame === 'undefined') return;
    this.lastNowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now: number): void => {
      if (!this.visible) {
        this.rafId = null;
        return;
      }
      const delta = now - this.lastNowMs;
      this.lastNowMs = now;
      const snap = this.tracker.recordFrame(delta, now);
      if (snap && this.el) {
        this.el.textContent = `FPS ${snap.currentFps} · AVG ${snap.avgFps} · ${snap.frameTimeMs}ms · ${this.preset.toUpperCase()}`;
        this.el.style.color =
          snap.avgFps >= 52 ? '#38d9a9' : snap.avgFps >= 36 ? '#ffbe5c' : '#ff7b8a';
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

export const fpsOverlay = new FpsOverlay();
