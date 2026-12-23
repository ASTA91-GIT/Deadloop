import type { GraphicsPreset } from './GraphicsSettings';

export type EventHandler<TPayload = void> = (payload: TPayload) => void;

/**
 * Strongly typed event map for decoupled communication across scenes and systems.
 */
export interface GameEventMap {
  'app:ready': undefined;
  'scene:changed': { from?: string; to: string };
  'game:paused': { paused: boolean };
  'game:debug-toggled': { enabled: boolean };
  'sim:stats': {
    fps: number;
    tick: number;
    alpha: number;
    paused: boolean;
    debugVisible: boolean;
  };
  'window:blur': undefined;
  'window:focus': undefined;
  'graphics:changed': {
    preset: GraphicsPreset;
    showFpsCounter: boolean;
  };
}

type EventKey = keyof GameEventMap;

export class EventBus {
  private readonly listeners = new Map<EventKey, Set<EventHandler<unknown>>>();

  on<K extends EventKey>(event: K, handler: EventHandler<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = handler as EventHandler<unknown>;
    set.add(wrapped);
    return () => this.off(event, handler);
  }

  once<K extends EventKey>(event: K, handler: EventHandler<GameEventMap[K]>): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  off<K extends EventKey>(event: K, handler: EventHandler<GameEventMap[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as EventHandler<unknown>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<K extends EventKey>(
    event: K,
    ...args: GameEventMap[K] extends undefined ? [] : [payload: GameEventMap[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    const payload = args[0] as unknown;
    // Iterate over a snapshot so handlers can safely unsubscribe during dispatch.
    const snapshot = Array.from(set);
    for (const listener of snapshot) {
      listener(payload);
    }
  }

  clear(event?: EventKey): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }

  listenerCount(event: EventKey): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

export const gameEvents = new EventBus();
