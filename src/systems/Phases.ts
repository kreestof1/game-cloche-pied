import Phaser from 'phaser';
import type { LevelDef, PhaseColor, PlatformDef } from '../levels/types';
import { OUT } from '../art/textures';

export const PHASE_HEX: Record<PhaseColor, number> = { red: 0xe0525f, blue: 0x4a9be8, gold: 0xffcc33, green: 0x5cbf5a };
const WARN_MS = 600;          // clignotement avant extinction / lueur avant allumage
const GHOST_ALPHA = 0.3;

interface Pane { tile: Phaser.GameObjects.TileSprite; gfx: Phaser.GameObjects.Graphics; color: PhaseColor }

/**
 * Lumière colorée cyclique : seules les plateformes de verre de la couleur éclairée sont solides.
 * Pilotée par le temps de jeu (déterministe). Affiche un indicateur de cycle en haut de l'écran.
 */
export class Phases {
  readonly group: Phaser.Physics.Arcade.StaticGroup;
  private panes: Pane[] = [];
  private order: PhaseColor[];
  private interval: number;
  private hud: Phaser.GameObjects.Graphics | null = null;

  constructor(scene: Phaser.Scene, level: LevelDef) {
    this.group = scene.physics.add.staticGroup();
    this.order = level.phases?.order ?? [];
    this.interval = level.phases?.interval ?? 1000;
    for (const p of level.platforms) if (p.phase) this.panes.push(this.make(scene, p));
    if (this.panes.length) this.hud = scene.add.graphics().setScrollFactor(0).setDepth(12);
    this.update(0);
  }

  private make(scene: Phaser.Scene, p: PlatformDef): Pane {
    const h = 32, color = p.phase!;
    const tile = scene.add.tileSprite(p.x + p.w / 2, p.y + h / 2, p.w, h, `glass_${color}`).setDepth(1);
    scene.physics.add.existing(tile, true);
    this.group.add(tile);
    const gfx = scene.add.graphics({ x: p.x, y: p.y }).setDepth(2);
    gfx.lineStyle(4, OUT, 1).strokeRect(0, 0, p.w, h);
    return { tile, gfx, color };
  }

  update(ms: number) {
    if (!this.panes.length) return;
    const n = this.order.length, slot = Math.floor(ms / this.interval);
    const active = this.order[slot % n], next = this.order[(slot + 1) % n];
    const left = this.interval - (ms % this.interval);
    for (const pane of this.panes) {
      let alpha = GHOST_ALPHA;
      const on = pane.color === active;
      if (on) alpha = left < WARN_MS ? (Math.floor(ms / 90) % 2 ? 0.55 : 1) : 1;            // va s'éteindre : clignote
      else if (pane.color === next && left < WARN_MS) alpha = GHOST_ALPHA + 0.4 * (1 - left / WARN_MS); // va s'allumer
      pane.tile.setAlpha(alpha); pane.gfx.setAlpha(alpha);
      (pane.tile.body as Phaser.Physics.Arcade.StaticBody).enable = on;
    }
    this.drawHud(active, left);
  }

  /** Pastilles de couleur (la couleur éclairée est agrandie) + barre de temps restant. */
  private drawHud(active: PhaseColor, left: number) {
    const g = this.hud!, cx = 520, y = 40;
    g.clear();
    this.order.forEach((c, i) => {
      const x = cx + (i - (this.order.length - 1) / 2) * 56, on = c === active;
      g.fillStyle(PHASE_HEX[c], on ? 1 : 0.35).fillCircle(x, y, on ? 20 : 15);
      g.lineStyle(4, OUT, on ? 1 : 0.5).strokeCircle(x, y, on ? 20 : 15);
    });
    g.fillStyle(OUT, 0.8).fillRoundedRect(cx - 80, y + 28, 160, 10, 5);
    g.fillStyle(PHASE_HEX[active], 1).fillRoundedRect(cx - 80, y + 28, 160 * (left / this.interval), 10, 5);
  }
}
