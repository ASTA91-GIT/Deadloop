import { describe, expect, it } from 'vitest';
import { EchoManager } from '../src/systems/EchoManager';

describe('Echo System (M4)', () => {
  it('records frames deterministically and loops playback pressing switches', () => {
    const manager = new EchoManager(2);
    expect(manager.toggleRecording('male', 0x00e5ff, 'sheet-builtin-kai')).toBe('started');

    for (let i = 0; i < 6; i += 1) {
      manager.recordPlayerTick(100 + i * 10, 200, 22, 30, 1, 'run', 'none');
    }

    expect(manager.toggleRecording('male', 0x00e5ff, 'sheet-builtin-kai')).toBe('spawned');
    expect(manager.echoCount).toBe(1);

    const switchRect = { x: 118, y: 196, width: 32, height: 34 };
    const f0 = manager.stepAll()[0];
    expect(f0.x).toBe(100);
    manager.stepAll(); // cursor moves to index 2 (x=120)
    expect(manager.anyEchoPressing(switchRect)).toBe(true);

    // Advance past end -> loops cleanly back to tick 0.
    manager.stepAll();
    manager.stepAll();
    manager.stepAll();
    manager.stepAll();
    expect(manager.activePlaybacks[0].currentTick).toBe(0);
  });

  it('supports multiple Echoes and enforces maxEchoes cap', () => {
    const manager = new EchoManager(2);
    for (let e = 0; e < 3; e += 1) {
      manager.toggleRecording('female', 0xff4d6d, 'sheet-builtin-nova');
      for (let i = 0; i < 4; i += 1) {
        manager.recordPlayerTick(50 * e, 100, 22, 30, 1, 'idle', 'none');
      }
      manager.toggleRecording('female', 0xff4d6d, 'sheet-builtin-nova');
    }
    expect(manager.echoCount).toBe(2);
  });

  it('discards accidental ultra-short recordings', () => {
    const manager = new EchoManager(2);
    manager.toggleRecording('male', 0x00e5ff, 'sheet-builtin-kai');
    manager.recordPlayerTick(0, 0, 22, 30, 1, 'idle', 'none');
    expect(manager.toggleRecording('male', 0x00e5ff, 'sheet-builtin-kai')).toBe('disabled');
    expect(manager.echoCount).toBe(0);
  });
});
