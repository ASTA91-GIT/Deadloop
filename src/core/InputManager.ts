import Phaser from 'phaser';

export interface InputSnapshot {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean;
  dashOrPhaseHeld: boolean;
  dashOrPhasePressed: boolean;
  switchCharacterPressed: boolean;
  echoTogglePressed: boolean;
  restartPressed: boolean;
  pausePressed: boolean;
}

interface ActionKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
  action: Phaser.Input.Keyboard.Key[];
  switchChar: Phaser.Input.Keyboard.Key[];
  echo: Phaser.Input.Keyboard.Key[];
  restart: Phaser.Input.Keyboard.Key[];
  pause: Phaser.Input.Keyboard.Key[];
}

/**
 * Centralized input polling abstraction.
 * Supports keyboard bindings now and exposes virtual touch state hooks
 * so Milestone 2+ player physics and Echo recording consume a single snapshot.
 */
export class InputManager {
  private readonly keys: ActionKeys | null;
  private virtualMoveX: -1 | 0 | 1 = 0;
  private virtualJumpHeld = false;
  private virtualJumpQueued = false;
  private virtualActionHeld = false;
  private virtualActionQueued = false;
  private virtualEchoQueued = false;
  private virtualSwitchQueued = false;
  private virtualRestartQueued = false;
  private virtualPauseQueued = false;

  // Reusable snapshot object to avoid per-frame allocations inside update loops.
  private readonly snapshot: InputSnapshot = {
    moveX: 0,
    moveY: 0,
    jumpHeld: false,
    jumpPressed: false,
    dashOrPhaseHeld: false,
    dashOrPhasePressed: false,
    switchCharacterPressed: false,
    echoTogglePressed: false,
    restartPressed: false,
    pausePressed: false,
  };

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) {
      this.keys = null;
      return;
    }

    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(K.A, true), kb.addKey(K.LEFT, true)],
      right: [kb.addKey(K.D, true), kb.addKey(K.RIGHT, true)],
      up: [kb.addKey(K.W, true), kb.addKey(K.UP, true)],
      down: [kb.addKey(K.S, true), kb.addKey(K.DOWN, true)],
      jump: [
        kb.addKey(K.SPACE, true),
        kb.addKey(K.W, true),
        kb.addKey(K.UP, true),
        kb.addKey(K.Z, true),
        kb.addKey(K.K, true),
      ],
      action: [kb.addKey(K.SHIFT, true), kb.addKey(K.X, true), kb.addKey(K.J, true)],
      switchChar: [kb.addKey(K.C, true), kb.addKey(K.TAB, true)],
      echo: [kb.addKey(K.E, true)],
      restart: [kb.addKey(K.R, true)],
      pause: [kb.addKey(K.ESC, true), kb.addKey(K.P, true)],
    };
  }

  private anyDown(list: Phaser.Input.Keyboard.Key[]): boolean {
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].isDown) return true;
    }
    return false;
  }

  private anyJustDown(list: Phaser.Input.Keyboard.Key[]): boolean {
    for (let i = 0; i < list.length; i += 1) {
      if (Phaser.Input.Keyboard.JustDown(list[i])) return true;
    }
    return false;
  }

  setVirtualMove(x: -1 | 0 | 1): void {
    this.virtualMoveX = x;
  }

  setVirtualJump(held: boolean): void {
    if (held && !this.virtualJumpHeld) {
      this.virtualJumpQueued = true;
    }
    this.virtualJumpHeld = held;
  }

  setVirtualAction(held: boolean): void {
    if (held && !this.virtualActionHeld) {
      this.virtualActionQueued = true;
    }
    this.virtualActionHeld = held;
  }

  triggerVirtualEcho(): void {
    this.virtualEchoQueued = true;
  }

  triggerVirtualSwitch(): void {
    this.virtualSwitchQueued = true;
  }

  triggerVirtualRestart(): void {
    this.virtualRestartQueued = true;
  }

  triggerVirtualPause(): void {
    this.virtualPauseQueued = true;
  }

  /** Polls and returns a reused input snapshot for the current frame/tick. */
  poll(): Readonly<InputSnapshot> {
    const s = this.snapshot;
    if (!this.keys) {
      s.moveX = this.virtualMoveX;
      s.moveY = 0;
      s.jumpHeld = this.virtualJumpHeld;
      s.jumpPressed = this.virtualJumpQueued;
      s.dashOrPhaseHeld = this.virtualActionHeld;
      s.dashOrPhasePressed = this.virtualActionQueued;
      s.switchCharacterPressed = this.virtualSwitchQueued;
      s.echoTogglePressed = this.virtualEchoQueued;
      s.restartPressed = this.virtualRestartQueued;
      s.pausePressed = this.virtualPauseQueued;
      this.virtualJumpQueued = false;
      this.virtualActionQueued = false;
      this.virtualEchoQueued = false;
      this.virtualSwitchQueued = false;
      this.virtualRestartQueued = false;
      this.virtualPauseQueued = false;
      return s;
    }

    const left = this.anyDown(this.keys.left) || this.virtualMoveX < 0;
    const right = this.anyDown(this.keys.right) || this.virtualMoveX > 0;
    const up = this.anyDown(this.keys.up);
    const down = this.anyDown(this.keys.down);

    s.moveX = left === right ? 0 : left ? -1 : 1;
    s.moveY = up === down ? 0 : up ? -1 : 1;
    s.jumpHeld = this.anyDown(this.keys.jump) || this.virtualJumpHeld;
    s.jumpPressed = this.anyJustDown(this.keys.jump) || this.virtualJumpQueued;
    s.dashOrPhaseHeld = this.anyDown(this.keys.action) || this.virtualActionHeld;
    s.dashOrPhasePressed = this.anyJustDown(this.keys.action) || this.virtualActionQueued;
    s.switchCharacterPressed = this.anyJustDown(this.keys.switchChar) || this.virtualSwitchQueued;
    s.echoTogglePressed = this.anyJustDown(this.keys.echo) || this.virtualEchoQueued;
    s.restartPressed = this.anyJustDown(this.keys.restart) || this.virtualRestartQueued;
    s.pausePressed = this.anyJustDown(this.keys.pause) || this.virtualPauseQueued;

    this.virtualJumpQueued = false;
    this.virtualActionQueued = false;
    this.virtualEchoQueued = false;
    this.virtualSwitchQueued = false;
    this.virtualRestartQueued = false;
    this.virtualPauseQueued = false;
    return s;
  }

  /** Clears stuck key/virtual states (called on window blur or pause). */
  resetAll(): void {
    this.virtualMoveX = 0;
    this.virtualJumpHeld = false;
    this.virtualJumpQueued = false;
    this.virtualActionHeld = false;
    this.virtualActionQueued = false;
    this.virtualEchoQueued = false;
    this.virtualSwitchQueued = false;
    this.virtualRestartQueued = false;
    this.virtualPauseQueued = false;
    if (!this.keys) return;
    const groups = Object.values(this.keys) as Phaser.Input.Keyboard.Key[][];
    for (const group of groups) {
      for (const key of group) {
        key.reset();
      }
    }
  }

  destroy(): void {
    this.resetAll();
  }
}
