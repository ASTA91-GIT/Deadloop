import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';

describe('EventBus', () => {
  it('dispatches typed payloads to listeners and supports unsubscribe', () => {
    const bus = new EventBus();
    const handler = vi.fn();

    const unsub = bus.on('game:paused', handler);
    bus.emit('game:paused', { paused: true });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ paused: true });

    unsub();
    bus.emit('game:paused', { paused: false });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(bus.listenerCount('game:paused')).toBe(0);
  });

  it('invokes once listeners exactly one time', () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.once('app:ready', handler);
    bus.emit('app:ready');
    bus.emit('app:ready');

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('handles unsubscription safely during emission', () => {
    const bus = new EventBus();
    const order: string[] = [];

    let unsubA: () => void = () => {};
    unsubA = bus.on('window:blur', () => {
      order.push('a');
      unsubA();
    });
    bus.on('window:blur', () => {
      order.push('b');
    });

    bus.emit('window:blur');
    bus.emit('window:blur');

    expect(order).toEqual(['a', 'b', 'b']);
  });

  it('clears single event or all events', () => {
    const bus = new EventBus();
    bus.on('window:blur', () => {});
    bus.on('window:focus', () => {});

    bus.clear('window:blur');
    expect(bus.listenerCount('window:blur')).toBe(0);
    expect(bus.listenerCount('window:focus')).toBe(1);

    bus.clear();
    expect(bus.listenerCount('window:focus')).toBe(0);
  });
});
