import Phaser from 'phaser';
import { DISPLAY, FONT_FAMILY } from '../core/Constants';
import { InputManager } from '../core/InputManager';

interface PadRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly label: string;
  readonly accent: number;
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly text: Phaser.GameObjects.Text;
}

/** Checks if this browser/device supports touch input. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches === true ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

/**
 * Full multi-touch mobile & tablet controller:
 *  - Independent pointer tracking across up to 5 simultaneous fingers
 *  - Smooth sliding-thumb directional pad (drag seamlessly between ◀ and ▶)
 *  - Tactile visual press feedback matching DEADLOOP's sleek obsidian-gold UI
 *  - Full action coverage: ◀, ▶, JUMP, DASH/PHASE, ECHO, SWAP, RESET, PAUSE
 */
export class TouchControls {
  private readonly scene: Phaser.Scene;
  private readonly input: InputManager;
  private readonly container?: Phaser.GameObjects.Container;
  private readonly movePointers = new Map<number, -1 | 1>();
  private readonly jumpPointers = new Set<number>();
  private readonly actionPointers = new Set<number>();
  private readonly pads: Record<string, PadRect> = {};

  private readonly onMoveBound: (pointer: Phaser.Input.Pointer) => void;
  private readonly onUpBound: (pointer: Phaser.Input.Pointer) => void;

  constructor(scene: Phaser.Scene, input: InputManager) {
    this.scene = scene;
    this.input = input;

    this.onMoveBound = (p) => this.handlePointerMove(p);
    this.onUpBound = (p) => this.handlePointerUp(p);

    if (!isTouchDevice()) return;

    const c = scene.add.container(0, 0).setDepth(55);

    const makePad = (
      id: string,
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      accent: number,
      fontSize: string,
      onDown: (pointerId: number) => void,
      onUp: (pointerId: number) => void,
    ): PadRect => {
      const bg = scene.add
        .rectangle(x, y, w, h, 0x1a1020, 0.68)
        .setStrokeStyle(2, accent, 0.88)
        .setInteractive();
      const text = scene.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize,
          fontStyle: 'bold',
          color: '#fff6e9',
        })
        .setOrigin(0.5);

      bg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        onDown(pointer.id);
        this.refreshVisuals();
      });
      bg.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        onUp(pointer.id);
        this.refreshVisuals();
      });

      c.add([bg, text]);
      const pad: PadRect = { x, y, w, h, label, accent, bg, text };
      this.pads[id] = pad;
      return pad;
    };

    const bottomY = DISPLAY.HEIGHT - 74;

    // Left thumb: big ergonomic directional buttons with sliding-thumb support.
    makePad(
      'left',
      100,
      bottomY,
      98,
      82,
      '◀',
      0xffe4b8,
      '22px',
      (pid) => {
        this.movePointers.set(pid, -1);
        this.syncMove();
      },
      (pid) => {
        this.movePointers.delete(pid);
        this.syncMove();
      },
    );
    makePad(
      'right',
      212,
      bottomY,
      98,
      82,
      '▶',
      0xffe4b8,
      '22px',
      (pid) => {
        this.movePointers.set(pid, 1);
        this.syncMove();
      },
      (pid) => {
        this.movePointers.delete(pid);
        this.syncMove();
      },
    );

    // Right thumb cluster: JUMP (primary), DASH/PHASE, ECHO, SWAP.
    makePad(
      'jump',
      DISPLAY.WIDTH - 102,
      bottomY - 6,
      110,
      90,
      'JUMP',
      0xffd166,
      '16px',
      (pid) => {
        this.jumpPointers.add(pid);
        this.syncJump();
      },
      (pid) => {
        this.jumpPointers.delete(pid);
        this.syncJump();
      },
    );
    makePad(
      'action',
      DISPLAY.WIDTH - 226,
      bottomY + 2,
      104,
      78,
      'DASH',
      0x3a86ff,
      '14px',
      (pid) => {
        this.actionPointers.add(pid);
        this.syncAction();
      },
      (pid) => {
        this.actionPointers.delete(pid);
        this.syncAction();
      },
    );
    makePad(
      'echo',
      DISPLAY.WIDTH - 118,
      bottomY - 102,
      86,
      54,
      'ECHO',
      0x38d9a9,
      '12px',
      () => this.input.triggerVirtualEcho(),
      () => undefined,
    );
    makePad(
      'swap',
      DISPLAY.WIDTH - 220,
      bottomY - 102,
      86,
      54,
      'SWAP',
      0xff4d6d,
      '12px',
      () => this.input.triggerVirtualSwitch(),
      () => undefined,
    );

    // Top-center utility buttons (PAUSE & RESET) tucked cleanly inside the top border.
    makePad(
      'reset',
      DISPLAY.WIDTH / 2 - 48,
      26,
      82,
      34,
      '↻ RST',
      0xff924c,
      '11px',
      () => this.input.triggerVirtualRestart(),
      () => undefined,
    );
    makePad(
      'pause',
      DISPLAY.WIDTH / 2 + 48,
      26,
      82,
      34,
      '⏸ PAUSE',
      0xffe4b8,
      '10px',
      () => this.input.triggerVirtualPause(),
      () => undefined,
    );

    // Global move/up listeners so thumbs dragging off buttons never get stuck!
    scene.input.on('pointermove', this.onMoveBound);
    scene.input.on('pointerup', this.onUpBound);
    scene.input.on('pointerupoutside', this.onUpBound);

    this.container = c;
  }

  private insidePad(pad: PadRect, wx: number, wy: number): boolean {
    const padMargin = 14;
    return (
      wx >= pad.x - pad.w * 0.5 - padMargin &&
      wx <= pad.x + pad.w * 0.5 + padMargin &&
      wy >= pad.y - pad.h * 0.5 - padMargin &&
      wy <= pad.y + pad.h * 0.5 + padMargin
    );
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown) return;
    if (!this.movePointers.has(pointer.id)) return;
    const wp = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const left = this.pads.left;
    const right = this.pads.right;
    if (left && this.insidePad(left, wp.x, wp.y)) {
      this.movePointers.set(pointer.id, -1);
    } else if (right && this.insidePad(right, wp.x, wp.y)) {
      this.movePointers.set(pointer.id, 1);
    } else {
      this.movePointers.delete(pointer.id);
    }
    this.syncMove();
    this.refreshVisuals();
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    let changed = false;
    if (this.movePointers.delete(pointer.id)) {
      this.syncMove();
      changed = true;
    }
    if (this.jumpPointers.delete(pointer.id)) {
      this.syncJump();
      changed = true;
    }
    if (this.actionPointers.delete(pointer.id)) {
      this.syncAction();
      changed = true;
    }
    if (changed) this.refreshVisuals();
  }

  private syncMove(): void {
    let dir: -1 | 0 | 1 = 0;
    for (const v of this.movePointers.values()) {
      dir = v;
    }
    this.input.setVirtualMove(dir);
  }

  private syncJump(): void {
    this.input.setVirtualJump(this.jumpPointers.size > 0);
  }

  private syncAction(): void {
    this.input.setVirtualAction(this.actionPointers.size > 0);
  }

  private refreshVisuals(): void {
    const leftHeld = Array.from(this.movePointers.values()).includes(-1);
    const rightHeld = Array.from(this.movePointers.values()).includes(1);
    this.paintPad(this.pads.left, leftHeld);
    this.paintPad(this.pads.right, rightHeld);
    this.paintPad(this.pads.jump, this.jumpPointers.size > 0);
    this.paintPad(this.pads.action, this.actionPointers.size > 0);
  }

  private paintPad(pad: PadRect | undefined, active: boolean): void {
    if (!pad) return;
    pad.bg.setFillStyle(active ? pad.accent : 0x1a1020, active ? 0.42 : 0.68);
    pad.bg.setStrokeStyle(active ? 2.5 : 2, active ? 0xffffff : pad.accent, active ? 1 : 0.88);
    pad.text.setColor(active ? '#160f24' : '#fff6e9');
  }

  updateActionLabel(isPhase: boolean): void {
    const pad = this.pads.action;
    if (!pad) return;
    pad.text.setText(isPhase ? 'PHASE' : 'DASH');
  }

  destroy(): void {
    this.scene.input.off('pointermove', this.onMoveBound);
    this.scene.input.off('pointerup', this.onUpBound);
    this.scene.input.off('pointerupoutside', this.onUpBound);
    this.movePointers.clear();
    this.jumpPointers.clear();
    this.actionPointers.clear();
    this.container?.destroy();
  }
}
