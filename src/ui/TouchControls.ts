import type Phaser from 'phaser';
import { InputManager } from '../core/InputManager';

export interface TouchTrackerState {
  readonly moveX: -1 | 0 | 1;
  readonly leftActive: boolean;
  readonly rightActive: boolean;
  readonly jumpHeld: boolean;
  readonly actionHeld: boolean;
}

/**
 * Pure multi-pointer state machine (zero DOM / Phaser dependencies).
 * Guarantees releasing or cancelling one pointer never clears another active pointer.
 */
export class TouchPointerTracker {
  private readonly movePointers = new Map<number, -1 | 1>();
  private readonly jumpPointers = new Set<number>();
  private readonly actionPointers = new Set<number>();

  setMove(pointerId: number, dir: -1 | 1): TouchTrackerState {
    this.movePointers.set(pointerId, dir);
    return this.snapshot();
  }

  hasMovePointer(pointerId: number): boolean {
    return this.movePointers.has(pointerId);
  }

  clearMovePointer(pointerId: number): TouchTrackerState {
    this.movePointers.delete(pointerId);
    return this.snapshot();
  }

  pressJump(pointerId: number): TouchTrackerState {
    this.jumpPointers.add(pointerId);
    return this.snapshot();
  }

  pressAction(pointerId: number): TouchTrackerState {
    this.actionPointers.add(pointerId);
    return this.snapshot();
  }

  releasePointer(pointerId: number): TouchTrackerState {
    this.movePointers.delete(pointerId);
    this.jumpPointers.delete(pointerId);
    this.actionPointers.delete(pointerId);
    return this.snapshot();
  }

  clearAll(): TouchTrackerState {
    this.movePointers.clear();
    this.jumpPointers.clear();
    this.actionPointers.clear();
    return this.snapshot();
  }

  snapshot(): TouchTrackerState {
    let moveX: -1 | 0 | 1 = 0;
    let leftActive = false;
    let rightActive = false;
    for (const v of this.movePointers.values()) {
      moveX = v;
      if (v === -1) leftActive = true;
      if (v === 1) rightActive = true;
    }
    return {
      moveX,
      leftActive,
      rightActive,
      jumpHeld: this.jumpPointers.size > 0,
      actionHeld: this.actionPointers.size > 0,
    };
  }
}

/** Checks if this browser/device supports coarse touch input. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches === true ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

/**
 * Viewport-native CSS-pixel multi-touch overlay rendered exclusively on touch devices.
 * Preserves the 1280x720 Phaser canvas, physics, camera, and desktop experience verbatim.
 * No duplicate Phaser canvas buttons are created.
 */
export class TouchControls {
  private readonly input: InputManager;
  private readonly tracker = new TouchPointerTracker();
  private readonly cleanups: Array<() => void> = [];
  private rootEl?: HTMLDivElement;
  private leftBtn?: HTMLButtonElement;
  private rightBtn?: HTMLButtonElement;
  private jumpBtn?: HTMLButtonElement;
  private actionBtn?: HTMLButtonElement;
  private echoBtn?: HTMLButtonElement;
  private hudTitleEl?: HTMLSpanElement;
  private hudTimerEl?: HTMLSpanElement;
  private hudStatusEl?: HTMLDivElement;
  private destroyed = false;
  private lastActionIsPhase: boolean | null = null;
  private lastEchoLabel = '';
  private lastEchoRecording: boolean | null = null;
  private lastHudTimer = '';
  private lastHudStatus = '';

  constructor(_scene: Phaser.Scene, input: InputManager) {
    this.input = input;

    if (!isTouchDevice() || typeof document === 'undefined') {
      return;
    }

    const root = document.createElement('div');
    root.className = 'dl-touch-root';
    root.setAttribute('aria-label', 'Touch game controls');

    // Bottom-left sliding directional pad (true CSS pixels, safe-area aware).
    const dpad = document.createElement('div');
    dpad.className = 'dl-touch-dpad';
    const leftBtn = this.createButton('◀', 'dl-touch-btn dl-btn-dir', '#ffe4b8', 'Move left');
    const rightBtn = this.createButton('▶', 'dl-touch-btn dl-btn-dir', '#ffe4b8', 'Move right');
    dpad.append(leftBtn, rightBtn);

    // Bottom-right thumb action cluster.
    const actions = document.createElement('div');
    actions.className = 'dl-touch-actions';

    const subRow = document.createElement('div');
    subRow.className = 'dl-touch-row';
    const swapBtn = this.createButton('SWAP', 'dl-touch-btn dl-btn-sub', '#ff4d6d', 'Switch character');
    const echoBtn = this.createButton('ECHO', 'dl-touch-btn dl-btn-sub', '#38d9a9', 'Record or play Echo');
    subRow.append(swapBtn, echoBtn);

    const mainRow = document.createElement('div');
    mainRow.className = 'dl-touch-row';
    const actionBtn = this.createButton('DASH', 'dl-touch-btn dl-btn-action', '#3a86ff', 'Dash or phase');
    const jumpBtn = this.createButton('JUMP', 'dl-touch-btn dl-btn-jump', '#ffd166', 'Jump');
    mainRow.append(actionBtn, jumpBtn);

    actions.append(subRow, mainRow);

    // Top-right utility buttons (clear of left level title and center playfield).
    const util = document.createElement('div');
    util.className = 'dl-touch-util';
    const fsBtn = this.createButton('⛶', 'dl-touch-btn dl-btn-util', '#38d9a9', 'Enter horizontal fullscreen');
    const resetBtn = this.createButton('↻', 'dl-touch-btn dl-btn-util', '#ff924c', 'Restart level');
    const pauseBtn = this.createButton('⏸', 'dl-touch-btn dl-btn-util', '#ffe4b8', 'Pause game');
    util.append(fsBtn, resetBtn, pauseBtn);

    // Top-left crisp viewport-native HUD strip (readable Retina text at any phone/tablet zoom).
    const hud = document.createElement('div');
    hud.className = 'dl-touch-hud';
    const hudTop = document.createElement('div');
    hudTop.className = 'dl-touch-hud-top';
    const hudTitle = document.createElement('span');
    hudTitle.className = 'dl-touch-hud-title';
    const hudTimer = document.createElement('span');
    hudTimer.className = 'dl-touch-hud-timer';
    hudTimer.textContent = '0.00s';
    hudTop.append(hudTitle, hudTimer);
    const hudStatus = document.createElement('div');
    hudStatus.className = 'dl-touch-hud-status';
    hud.append(hudTop, hudStatus);

    root.append(dpad, actions, util, hud);
    document.body.appendChild(root);

    this.rootEl = root;
    this.leftBtn = leftBtn;
    this.rightBtn = rightBtn;
    this.jumpBtn = jumpBtn;
    this.actionBtn = actionBtn;
    this.echoBtn = echoBtn;
    this.hudTitleEl = hudTitle;
    this.hudTimerEl = hudTimer;
    this.hudStatusEl = hudStatus;

    this.bindDirectionalPad(dpad, leftBtn, rightBtn);
    this.bindHeldButton(
      jumpBtn,
      (pid) => this.tracker.pressJump(pid),
      (pid) => this.tracker.releasePointer(pid),
    );
    this.bindHeldButton(
      actionBtn,
      (pid) => this.tracker.pressAction(pid),
      (pid) => this.tracker.releasePointer(pid),
    );
    this.bindTapButton(echoBtn, () => this.input.triggerVirtualEcho());
    this.bindTapButton(swapBtn, () => this.input.triggerVirtualSwitch());
    this.bindTapButton(fsBtn, () => {
      const enter = (window as unknown as { __deadloopEnterLandscape?: () => void }).__deadloopEnterLandscape;
      if (typeof enter === 'function') {
        enter();
      }
    });
    this.bindTapButton(resetBtn, () => this.input.triggerVirtualRestart());
    this.bindTapButton(pauseBtn, () => this.input.triggerVirtualPause());

    // Global safety listeners prevent stuck inputs on gesture cancel, blur, or tab switch.
    const onWindowCancel = (ev: Event): void => {
      const pe = ev as PointerEvent;
      if (typeof pe.pointerId === 'number') {
        this.applyState(this.tracker.releasePointer(pe.pointerId));
      } else {
        this.clearInputs();
      }
    };
    const onTouchCancel = (): void => this.clearInputs();
    const onBlur = (): void => this.clearInputs();
    const onVisibility = (): void => {
      if (document.hidden) this.clearInputs();
    };
    const onGestureStart = (ev: Event): void => {
      ev.preventDefault();
    };

    this.addListener(window, 'pointercancel', onWindowCancel);
    this.addListener(window, 'touchcancel', onTouchCancel, { passive: true });
    this.addListener(window, 'blur', onBlur);
    this.addListener(document, 'visibilitychange', onVisibility);
    this.addListener(document, 'gesturestart', onGestureStart, { passive: false });
  }

  private createButton(label: string, className: string, accent: string, ariaLabel: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.style.setProperty('--dl-accent', accent);
    btn.setAttribute('aria-label', ariaLabel);
    return btn;
  }

  private addListener(
    target: EventTarget,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  private bindDirectionalPad(
    dpad: HTMLDivElement,
    leftBtn: HTMLButtonElement,
    rightBtn: HTMLButtonElement,
  ): void {
    const hitDir = (clientX: number, clientY: number): -1 | 1 | 0 => {
      const lr = leftBtn.getBoundingClientRect();
      const rr = rightBtn.getBoundingClientRect();
      const pad = 12;
      if (clientY >= Math.min(lr.top, rr.top) - pad && clientY <= Math.max(lr.bottom, rr.bottom) + pad) {
        if (clientX >= lr.left - pad && clientX <= lr.right + 5) return -1;
        if (clientX >= rr.left - 5 && clientX <= rr.right + pad) return 1;
      }
      return 0;
    };

    const onDown = (ev: Event): void => {
      const pe = ev as PointerEvent;
      pe.preventDefault();
      try {
        dpad.setPointerCapture(pe.pointerId);
      } catch {
        // Ignore browsers that deny pointer capture on synthetic events.
      }
      const dir = hitDir(pe.clientX, pe.clientY);
      if (dir !== 0) {
        this.applyState(this.tracker.setMove(pe.pointerId, dir));
      }
    };

    const onMove = (ev: Event): void => {
      const pe = ev as PointerEvent;
      if (!this.tracker.hasMovePointer(pe.pointerId)) return;
      pe.preventDefault();
      const dir = hitDir(pe.clientX, pe.clientY);
      if (dir !== 0) {
        this.applyState(this.tracker.setMove(pe.pointerId, dir));
      } else {
        this.applyState(this.tracker.clearMovePointer(pe.pointerId));
      }
    };

    const onEnd = (ev: Event): void => {
      const pe = ev as PointerEvent;
      this.applyState(this.tracker.releasePointer(pe.pointerId));
    };

    this.addListener(dpad, 'pointerdown', onDown, { passive: false });
    this.addListener(dpad, 'pointermove', onMove, { passive: false });
    this.addListener(dpad, 'pointerup', onEnd);
    this.addListener(dpad, 'pointercancel', onEnd);
    this.addListener(dpad, 'lostpointercapture', onEnd);
  }

  private bindHeldButton(
    btn: HTMLButtonElement,
    onPress: (pointerId: number) => TouchTrackerState,
    onRelease: (pointerId: number) => TouchTrackerState,
  ): void {
    const onDown = (ev: Event): void => {
      const pe = ev as PointerEvent;
      pe.preventDefault();
      try {
        btn.setPointerCapture(pe.pointerId);
      } catch {
        // Non-fatal capture error.
      }
      this.applyState(onPress(pe.pointerId));
    };
    const onEnd = (ev: Event): void => {
      const pe = ev as PointerEvent;
      this.applyState(onRelease(pe.pointerId));
    };
    this.addListener(btn, 'pointerdown', onDown, { passive: false });
    this.addListener(btn, 'pointerup', onEnd);
    this.addListener(btn, 'pointercancel', onEnd);
    this.addListener(btn, 'lostpointercapture', onEnd);
  }

  private bindTapButton(btn: HTMLButtonElement, onTap: () => void): void {
    const onDown = (ev: Event): void => {
      const pe = ev as PointerEvent;
      pe.preventDefault();
      btn.classList.add('is-active');
      onTap();
    };
    const onEnd = (): void => {
      btn.classList.remove('is-active');
    };
    this.addListener(btn, 'pointerdown', onDown, { passive: false });
    this.addListener(btn, 'pointerup', onEnd);
    this.addListener(btn, 'pointercancel', onEnd);
    this.addListener(btn, 'pointerleave', onEnd);
    this.addListener(btn, 'lostpointercapture', onEnd);
  }

  private applyState(state: TouchTrackerState): void {
    this.input.setVirtualMove(state.moveX);
    this.input.setVirtualJump(state.jumpHeld);
    this.input.setVirtualAction(state.actionHeld);
    this.leftBtn?.classList.toggle('is-active', state.leftActive);
    this.rightBtn?.classList.toggle('is-active', state.rightActive);
    this.jumpBtn?.classList.toggle('is-active', state.jumpHeld);
    this.actionBtn?.classList.toggle('is-active', state.actionHeld);
  }

  clearInputs(): void {
    this.applyState(this.tracker.clearAll());
  }

  setVisible(visible: boolean): void {
    if (!this.rootEl) return;
    if (!visible) {
      this.clearInputs();
    }
    this.rootEl.classList.toggle('is-hidden', !visible);
  }

  updateActionLabel(isPhase: boolean): void {
    if (!this.actionBtn || this.lastActionIsPhase === isPhase) return;
    this.lastActionIsPhase = isPhase;
    this.actionBtn.textContent = isPhase ? 'PHASE' : 'DASH';
  }

  updateEchoStatus(recording: boolean, count: number, maxEchoes: number): void {
    if (!this.echoBtn) return;
    const label = recording ? '● REC' : maxEchoes > 0 ? `ECHO ${count}/${maxEchoes}` : 'ECHO';
    if (label !== this.lastEchoLabel) {
      this.lastEchoLabel = label;
      this.echoBtn.textContent = label;
    }
    if (recording !== this.lastEchoRecording) {
      this.lastEchoRecording = recording;
      this.echoBtn.classList.toggle('is-recording', recording);
    }
  }

  setHudTitle(title: string, accentHexColor: string): void {
    if (!this.hudTitleEl) return;
    this.hudTitleEl.textContent = title;
    this.hudTitleEl.style.color = accentHexColor;
  }

  updateHudTimer(label: string): void {
    if (!this.hudTimerEl || label === this.lastHudTimer) return;
    this.lastHudTimer = label;
    this.hudTimerEl.textContent = label;
  }

  updateHudStatus(label: string): void {
    if (!this.hudStatusEl || label === this.lastHudStatus) return;
    this.lastHudStatus = label;
    this.hudStatusEl.textContent = label;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearInputs();
    while (this.cleanups.length > 0) {
      const fn = this.cleanups.pop();
      if (fn) fn();
    }
    this.rootEl?.remove();
    this.rootEl = undefined;
    this.leftBtn = undefined;
    this.rightBtn = undefined;
    this.jumpBtn = undefined;
    this.actionBtn = undefined;
    this.echoBtn = undefined;
    this.hudTitleEl = undefined;
    this.hudTimerEl = undefined;
    this.hudStatusEl = undefined;
  }
}
