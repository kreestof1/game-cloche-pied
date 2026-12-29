import Phaser from 'phaser';
import type { LevelDef } from '../levels/types';

interface Bell { x: number; y: number; bell: Phaser.GameObjects.Image }

/** Première cloche au-delà de `index` à portée de (px, py), ou -1. */
export const firstReached = (bells: readonly { x: number; y: number }[], index: number, px: number, py: number) =>
  bells.findIndex((b, i) => i > index && Math.abs(px - b.x) < 44 && py > b.y - 140 && py < b.y + 30);

/** Cloches de checkpoint : on en sonne une en passant devant, on y revient après une mort. */
export class Checkpoints {
  private bells: Bell[] = [];
  private index = -1;
  private spawn: { x: number; y: number };

  constructor(private scene: Phaser.Scene, level: LevelDef, private onActivate: (i: number) => void) {
    this.spawn = { ...level.spawn };
    for (const c of level.checkpoints) {
      scene.add.image(c.x, c.y, 'bellStand').setOrigin(0.5, 1).setDepth(-5);
      const bell = scene.add.image(c.x, c.y - 98, 'bellOff').setOrigin(0.5, 0.1).setDepth(-4);
      this.bells.push({ x: c.x, y: c.y, bell });
    }
  }

  /** Point de réapparition (le sol du checkpoint, ou le départ). */
  get respawn() { return this.spawn; }

  update(px: number, py: number) {
    for (let i; (i = firstReached(this.bells, this.index, px, py)) >= 0;) this.activate(i);
  }

  private activate(i: number) {
    this.index = i;
    const b = this.bells[i];
    this.spawn = { x: b.x, y: b.y - 30 };
    b.bell.setTexture('bellOn');
    this.scene.tweens.add({ targets: b.bell, angle: { from: -24, to: 24 }, duration: 130, yoyo: true, repeat: 5,
      onComplete: () => b.bell.setAngle(0) });
    this.onActivate(i);
  }
}
