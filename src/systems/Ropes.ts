import Phaser from 'phaser';
import type { LevelDef, RopeDef } from '../levels/types';
import { OUT } from '../art/textures';
import type { Player } from '../entities/Player';

const GRAB_RADIUS = 80;          // distance main-nœud pour saisir (généreux : la saisie doit rester facile)
const GRAB_BUFFER_MS = 260;      // la touche de saut compte encore un instant après son relâchement (ou son appui trop précoce)
const HANG_OFFSET = 30;          // le centre du joueur pend sous le nœud
const RELEASE_BOOST = -330;      // petit coup de reins vers le haut au lâcher
const COOLDOWN_MS = 300;         // pas de re-saisie immédiate

interface Rope { def: RopeDef; knot: Phaser.GameObjects.Image; line: Phaser.GameObjects.Graphics; x: number; y: number; vx: number; vy: number }

/**
 * Cordes qui oscillent (mouvement piloté par le temps de jeu, comme les pendules). En l'air près d'un nœud, tenir
 * Espace/↑ (ou le presser) saisit la corde ; le joueur suit alors le nœud. Un nouvel appui lâche avec la vitesse de la corde.
 */
export class Ropes {
  private ropes: Rope[] = [];
  private current: Rope | null = null;
  private released: Rope | null = null;   // corde qu'on vient de lâcher : seul un nouvel appui peut la ressaisir
  private blockedUntil = 0;
  private lastJumpMs = -1e9;   // dernier instant où la touche de saut était pressée ou maintenue
  private needRelease = false;   // après un lâcher : la touche maintenue ne re-saisit pas, il faut la relâcher puis ré-appuyer

  constructor(scene: Phaser.Scene, level: LevelDef) {
    for (const d of level.ropes ?? []) {
      const g = scene.add.graphics().setDepth(2);
      const top = Math.max(-4, d.y - 60);
      g.fillStyle(0xb8814f, 1).fillRect(d.x - 18, top, 36, d.y + 4 - top).lineStyle(4, OUT, 1).strokeRect(d.x - 18, top, 36, d.y + 8 - top);
      g.fillStyle(0x8a5a3c, 1).fillCircle(d.x, d.y, 9).strokeCircle(d.x, d.y, 9);
      const line = scene.add.graphics().setDepth(3);
      const knot = scene.add.image(d.x, d.y + d.length, 'ropeKnot').setDepth(6);
      scene.tweens.add({ targets: knot, scale: { from: 1, to: 1.18 }, duration: 600, yoyo: true, repeat: -1 });
      this.ropes.push({ def: d, knot, line, x: d.x, y: d.y + d.length, vx: 0, vy: 0 });
    }
    this.place(0);
  }

  get attached() { return this.current !== null; }

  /** Position et vitesse du nœud à l'instant `ms`. */
  private place(ms: number) {
    for (const r of this.ropes) {
      const d = r.def, w = (2 * Math.PI) / d.period, A = Phaser.Math.DegToRad(d.amplitude);
      const a = A * Math.sin(w * ms + (d.phase ?? 0)), da = A * w * Math.cos(w * ms + (d.phase ?? 0)); // rad, rad/ms
      r.x = d.x + d.length * Math.sin(a); r.y = d.y + d.length * Math.cos(a);
      r.vx = d.length * Math.cos(a) * da * 1000; r.vy = -d.length * Math.sin(a) * da * 1000; // px/s
      r.knot.setPosition(r.x, r.y);
      r.line.clear().lineStyle(9, OUT, 1).lineBetween(d.x, d.y, r.x, r.y).lineStyle(5, 0xd9b78a, 1).lineBetween(d.x, d.y, r.x, r.y);
    }
  }

  /**
   * Met à jour les cordes ; retourne vrai si le joueur est suspendu (les contrôles normaux sont alors à sauter).
   * `jumpPressed` : front montant de la touche de saut ; `jumpHeld` : touche maintenue (saisit aussi la corde).
   */
  update(ms: number, player: Player, jumpPressed: boolean, jumpHeld = false): boolean {
    this.place(ms);
    const body = player.body as Phaser.Physics.Arcade.Body;
    if (this.current) {
      const r = this.current;
      if (jumpPressed) { this.release(player, r.vx, r.vy + RELEASE_BOOST, ms); return false; }
      body.reset(r.x, r.y + HANG_OFFSET);
      player.setFlipX(r.vx < 0);
      return true;
    }
    if (!jumpHeld) this.needRelease = false;
    if (jumpPressed) this.released = null;
    if (jumpPressed || jumpHeld) this.lastJumpMs = ms;
    const airborne = !body.blocked.down, ready = ms >= this.blockedUntil;
    const hx = player.x, hy = player.y - 16;   // les mains, un peu au-dessus du centre
    const near = (q: Rope) => Phaser.Math.Distance.Between(q.x, q.y, hx, hy) < GRAB_RADIUS;
    for (const q of this.ropes) q.knot.setTint(airborne && ready && near(q) ? 0xfff2a0 : 0xffffff);   // nœud saisissable : il s'éclaire
    const wantsGrab = jumpPressed || (!this.needRelease && ms - this.lastJumpMs < GRAB_BUFFER_MS);
    if (wantsGrab && ready && airborne) {
      const r = this.ropes.filter(q => q !== this.released && near(q)).sort((a, b) =>
        Phaser.Math.Distance.Between(a.x, a.y, hx, hy) - Phaser.Math.Distance.Between(b.x, b.y, hx, hy))[0];
      if (r) { this.current = r; player.setHanging(true); body.reset(r.x, r.y + HANG_OFFSET); return true; }
    }
    return false;
  }

  /** Lâche la corde (saut, mort…) avec la vitesse donnée. */
  release(player: Player, vx = 0, vy = 0, ms = 0) {
    if (!this.current) return;
    this.released = this.current;
    this.current = null;
    this.needRelease = true;
    this.blockedUntil = ms + COOLDOWN_MS;
    player.setHanging(false);
    player.setVelocity(vx, vy);
  }
}
