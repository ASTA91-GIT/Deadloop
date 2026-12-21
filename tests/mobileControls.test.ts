import { afterEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { InputManager } from '../src/core/InputManager';
import { TouchControls, TouchPointerTracker } from '../src/ui/TouchControls';

class FakeClassList {
  private readonly set = new Set<string>();
  add(name: string): void { this.set.add(name); }
  remove(name: string): void { this.set.delete(name); }
  toggle(name: string, force?: boolean): boolean {
    const next = force ?? !this.set.has(name);
    if (next) this.set.add(name);
    else this.set.delete(name);
    return next;
  }
  contains(name: string): boolean { return this.set.has(name); }
}

class FakeElement {
  className = '';
  textContent = '';
  type = '';
  removed = false;
  readonly children: FakeElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  readonly classList = new FakeClassList();
  readonly style = { setProperty: () => {} };

  constructor(readonly tagName: string) {}
  setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
  append(...els: FakeElement[]): void { this.children.push(...els); }
  appendChild(el: FakeElement): FakeElement { this.children.push(el); return el; }
  remove(): void { this.removed = true; }
  setPointerCapture(): void {}
  getBoundingClientRect() {
    return { left: 0, right: 64, top: 0, bottom: 64, width: 64, height: 64 };
  }
  addEventListener(type: string, fn: EventListenerOrEventListenerObject): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: EventListenerOrEventListenerObject): void {
    this.listeners.get(type)?.delete(fn);
  }
  listenerCount(): number {
    let total = 0;
    for (const s of this.listeners.values()) total += s.size;
    return total;
  }
  allListenerCount(): number {
    return this.listenerCount() + this.children.reduce((acc, c) => acc + c.allListenerCount(), 0);
  }
  dispatch(type: string, event: Partial<PointerEvent> = {}): void {
    const ev = { preventDefault: () => {}, ...event } as Event;
    for (const fn of this.listeners.get(type) ?? []) {
      if (typeof fn === 'function') fn(ev);
      else fn.handleEvent(ev);
    }
  }
}

function createFakeInput(): InputManager & {
  state: { move: number; jump: boolean; action: boolean; echo: number; sw: number; rst: number; pause: number };
} {
  const state = { move: 0, jump: false, action: false, echo: 0, sw: 0, rst: 0, pause: 0 };
  return {
    state,
    setVirtualMove: (x: -1 | 0 | 1) => { state.move = x; },
    setVirtualJump: (h: boolean) => { state.jump = h; },
    setVirtualAction: (h: boolean) => { state.action = h; },
    triggerVirtualEcho: () => { state.echo += 1; },
    triggerVirtualSwitch: () => { state.sw += 1; },
    triggerVirtualRestart: () => { state.rst += 1; },
    triggerVirtualPause: () => { state.pause += 1; },
  } as unknown as InputManager & { state: typeof state };
}

describe('Mobile TouchPointerTracker (Multi-Pointer Safety)', () => {
  it('supports simultaneous movement, jump, and dash/phase across independent pointers', () => {
    const t = new TouchPointerTracker();
    t.setMove(1, 1);
    t.pressJump(2);
    let s = t.pressAction(3);

    expect(s.moveX).toBe(1);
    expect(s.rightActive).toBe(true);
    expect(s.jumpHeld).toBe(true);
    expect(s.actionHeld).toBe(true);

    // Releasing pointer 2 (jump) must NOT release move (1) or action (3).
    s = t.releasePointer(2);
    expect(s.moveX).toBe(1);
    expect(s.jumpHeld).toBe(false);
    expect(s.actionHeld).toBe(true);
  });

  it('keeps second active pointer alive when first pointer on the same control cancels', () => {
    const t = new TouchPointerTracker();
    t.setMove(10, -1);
    t.setMove(11, 1);
    let s = t.releasePointer(10);
    expect(s.moveX).toBe(1);
    expect(s.rightActive).toBe(true);

    t.pressJump(20);
    t.pressJump(21);
    s = t.releasePointer(20);
    expect(s.jumpHeld).toBe(true);

    s = t.releasePointer(21);
    expect(s.jumpHeld).toBe(false);
    expect(s.moveX).toBe(1);
  });

  it('supports sliding thumb direction reversal and clearAll() resets every input', () => {
    const t = new TouchPointerTracker();
    expect(t.setMove(1, -1).moveX).toBe(-1);
    expect(t.setMove(1, 1).moveX).toBe(1);
    t.pressJump(2);
    t.pressAction(3);

    const cleared = t.clearAll();
    expect(cleared).toEqual({
      moveX: 0,
      leftActive: false,
      rightActive: false,
      jumpHeld: false,
      actionHeld: false,
    });
  });
});

describe('TouchControls Viewport-Native DOM Overlay & Lifecycle Cleanup', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalDocument = (globalThis as { document?: unknown }).document;
  const originalNavigator = (globalThis as { navigator?: unknown }).navigator;

  afterEach(() => {
    (globalThis as { window?: unknown }).window = originalWindow;
    (globalThis as { document?: unknown }).document = originalDocument;
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
  });

  function installFakeDom(coarse: boolean) {
    const body = new FakeElement('body');
    const winListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
    const docListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

    const win = {
      matchMedia: (q: string) => ({ matches: coarse && q.includes('coarse') }),
      ontouchstart: coarse ? {} : undefined,
      addEventListener: (t: string, fn: EventListenerOrEventListenerObject) => {
        if (!winListeners.has(t)) winListeners.set(t, new Set());
        winListeners.get(t)!.add(fn);
      },
      removeEventListener: (t: string, fn: EventListenerOrEventListenerObject) => {
        winListeners.get(t)?.delete(fn);
      },
      dispatch: (t: string, ev: Partial<PointerEvent> = {}) => {
        for (const fn of winListeners.get(t) ?? []) {
          if (typeof fn === 'function') fn(ev as Event);
        }
      },
      count: () => Array.from(winListeners.values()).reduce((a, s) => a + s.size, 0),
    };
    const doc = {
      hidden: false,
      body,
      createElement: (tag: string) => new FakeElement(tag),
      addEventListener: (t: string, fn: EventListenerOrEventListenerObject) => {
        if (!docListeners.has(t)) docListeners.set(t, new Set());
        docListeners.get(t)!.add(fn);
      },
      removeEventListener: (t: string, fn: EventListenerOrEventListenerObject) => {
        docListeners.get(t)?.delete(fn);
      },
      dispatch: (t: string) => {
        for (const fn of docListeners.get(t) ?? []) {
          if (typeof fn === 'function') fn({ preventDefault: () => {} } as Event);
        }
      },
      count: () => Array.from(docListeners.values()).reduce((a, s) => a + s.size, 0),
    };

    if (!coarse) delete (win as { ontouchstart?: unknown }).ontouchstart;
    (globalThis as { window?: unknown }).window = win;
    (globalThis as { document?: unknown }).document = doc;
    Object.defineProperty(globalThis, 'navigator', {
      value: { maxTouchPoints: coarse ? 5 : 0 },
      configurable: true,
    });
    return { body, win, doc };
  }

  it('creates zero DOM nodes and zero listeners on desktop (non-touch) devices', () => {
    const { body, win, doc } = installFakeDom(false);
    const input = createFakeInput();
    const tc = new TouchControls({} as Phaser.Scene, input);

    expect(body.children.length).toBe(0);
    expect(win.count()).toBe(0);
    expect(doc.count()).toBe(0);

    tc.destroy();
  });

  it('mounts overlay on touch devices, clears inputs on visibilitychange/blur, and cleans up every node/listener on destroy()', () => {
    const { body, win, doc } = installFakeDom(true);
    const input = createFakeInput();
    const tc = new TouchControls({} as Phaser.Scene, input);

    expect(body.children.length).toBe(1);
    const root = body.children[0];
    expect(root.className).toBe('dl-touch-root');
    expect(root.allListenerCount()).toBeGreaterThan(0);
    expect(win.count()).toBe(3); // pointercancel, touchcancel, blur
    expect(doc.count()).toBe(2); // visibilitychange, gesturestart

    // Trigger jump press, then hide document -> must release stuck jump input.
    const actionsDiv = root.children[1];
    const mainRow = actionsDiv.children[1];
    const jumpBtn = mainRow.children[1];
    jumpBtn.dispatch('pointerdown', { pointerId: 7 });
    expect(input.state.jump).toBe(true);

    doc.hidden = true;
    doc.dispatch('visibilitychange');
    expect(input.state.jump).toBe(false);

    // Update Echo & Action labels cleanly.
    tc.updateActionLabel(true);
    expect(mainRow.children[0].textContent).toBe('PHASE');
    tc.updateEchoStatus(true, 1, 2);
    expect(actionsDiv.children[0].children[1].textContent).toBe('● REC');
    expect(actionsDiv.children[0].children[1].classList.contains('is-recording')).toBe(true);

    // Hide overlay (pause/clear modal) clears inputs and toggles hidden class.
    jumpBtn.dispatch('pointerdown', { pointerId: 8 });
    expect(input.state.jump).toBe(true);
    tc.setVisible(false);
    expect(input.state.jump).toBe(false);
    expect(root.classList.contains('is-hidden')).toBe(true);

    // destroy() must remove root DOM node and zero out EVERY listener.
    tc.destroy();
    expect(root.removed).toBe(true);
    expect(root.allListenerCount()).toBe(0);
    expect(win.count()).toBe(0);
    expect(doc.count()).toBe(0);
  });
});
