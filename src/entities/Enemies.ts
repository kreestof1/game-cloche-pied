import Phaser from 'phaser';
import { OUT } from '../art/textures';
import { sfx } from '../systems/Audio';
import type { EnemyDef, LevelDef } from '../levels/types';

type Def<T extends EnemyDef['type']> = Extract<EnemyDef, { type: T }>;
const { Rectangle, Circle } = Phaser.Geom;
const { RectangleToRectangle, CircleToRectangle } = Phaser.Geom.Intersects;

const BALL_GRAVITY = 500;      // px/s² : trajectoire lente et lisible
const SPIT_WARN_MS = 500;      // gueule ouverte, yeux rouges
const STONE_GRAVITY = 2200;
const STONE_WARN_MS = 350;     // tremblement avant la chute
const STONE_BACK_MS = 2500;    // entre l'impact et le retour de la pierre
const STONE_H = 46;

interface Gargoyle { def: Def<'gargoyle'>; image: Phaser.GameObjects.Image; ball: Phaser.GameObjects.Image; hit: Phaser.Geom.Circle; alive: boolean }
interface Stone {
  def: Def<'stone'>; image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse; hit: Phaser.Geom.Rectangle;
  startedAt: number;           // instant du déclenchement, ou -1 : seul état conservé, le reste s'en déduit
  falling: boolean; fallMs: number;
}
interface Imp { def: Def<'imp'>; image: Phaser.GameObjects.Image; hit: Phaser.Geom.Rectangle }

/**
 * Ennemis, décrits dans `LevelDef.enemies`. Gargouilles et gargouillons suivent le seul temps de simulation ;
 * les pierres partent quand le joueur approche. Toucher un boulet, une pierre qui tombe ou un gargouillon est mortel.
 */
export class Enemies {
  private gargoyles: Gargoyle[] = [];
  private stones: Stone[] = [];
  private imps: Imp[] = [];
  private playerRect = new Rectangle();

  constructor(private scene: Phaser.Scene, level: LevelDef) {
    for (const d of level.enemies ?? []) {
      if (d.type === 'gargoyle') {
        scene.add.rectangle(d.x, d.y, 60, 14, 0xc4b48f).setOrigin(0.5, 0).setStrokeStyle(4, OUT).setDepth(2);   // console de pierre
        const image = scene.add.image(d.x, d.y, 'gargoyle').setOrigin(0.5, 1).setDepth(3);
        this.gargoyles.push({ def: d, image, ball: scene.add.image(d.x, d.y, 'stoneBall').setDepth(6), hit: new Circle(0, 0, 13), alive: false });
      } else if (d.type === 'stone') {
        const shadow = scene.add.ellipse(d.x, d.floor + 3, 54, 10, OUT, 0.25).setDepth(3);
        const image = scene.add.image(d.x, d.y, 'looseStone').setOrigin(0.5, 0).setDepth(6);
        const fallMs = Math.sqrt((2 * (d.floor - d.y - STONE_H)) / STONE_GRAVITY) * 1000;
        this.stones.push({ def: d, image, shadow, hit: new Rectangle(0, 0, 42, STONE_H - 4), startedAt: -1, falling: false, fallMs });
      } else {
        this.imps.push({ def: d, image: scene.add.image(d.x, d.y, 'imp').setOrigin(0.5, 1).setDepth(4), hit: new Rectangle(0, 0, 28, 28) });
      }
    }
    this.update(0, -1e6, -1e6);
  }

  /** Un pas de simulation. (px, py) = centre du joueur. */
  update(ms: number, px: number, py: number) {
    for (const g of this.gargoyles) this.updateGargoyle(g, ms);
    for (const s of this.stones) this.updateStone(s, ms, px, py);
    for (const i of this.imps) {
      const d = i.def, leg = (d.range / d.speed) * 1000, t = ms % (2 * leg), back = t >= leg;
      const x = d.x + (back ? 2 * leg - t : t) / leg * d.range;
      i.image.setPosition(x, d.y - 3 * Math.abs(Math.sin(ms * 0.012))).setFlipX(back);
      i.hit.setPosition(x - 14, d.y - 30);
    }
  }

  private updateGargoyle(g: Gargoyle, ms: number) {
    const d = g.def, since = ms - (d.offset ?? 0);
    const age = ((since % d.period) + d.period) % d.period;
    const alive = since >= 0 && age < d.flight;
    if (alive !== g.alive) {
      if (alive) { if (this.visible(g.image)) sfx('spit'); }
      else this.burst(d.toX, d.toY - 8, 8);
      g.alive = alive;
    }
    g.image.setTexture(d.period - age < SPIT_WARN_MS || (alive && age < 150) ? 'gargoyleOpen' : 'gargoyle');
    g.ball.setVisible(alive);
    if (!alive) return;
    // Vitesse de départ déduite du point d'arrivée et de la durée de vol
    const T = d.flight / 1000, t = age / 1000, x0 = d.x, y0 = d.y - 30, y1 = d.toY - 13;
    const vy = (y1 - y0) / T - (BALL_GRAVITY * T) / 2;
    const x = x0 + (d.toX - x0) * (t / T), y = y0 + vy * t + (BALL_GRAVITY * t * t) / 2;
    g.ball.setPosition(x, y).setRotation(t * 6 * Math.sign(d.toX - x0));
    g.hit.setPosition(x, y);
  }

  private updateStone(s: Stone, ms: number, px: number, py: number) {
    const d = s.def;
    if (s.startedAt < 0 && Math.abs(px - d.x) < d.reach && py > d.y && py < d.floor) {
      s.startedAt = ms;
      sfx('crumble');
    }
    const age = s.startedAt < 0 ? -1 : ms - s.startedAt, hitAt = STONE_WARN_MS + s.fallMs;
    if (age >= hitAt + STONE_BACK_MS) { s.startedAt = -1; }
    const falling = age >= STONE_WARN_MS && age < hitAt, t = (age - STONE_WARN_MS) / 1000;
    const y = falling ? d.y + (STONE_GRAVITY * t * t) / 2 : d.y;
    if (s.falling && !falling) { sfx('land', 1); this.burst(d.x, d.floor - 14, 14); }
    s.falling = falling;
    s.hit.setPosition(d.x - 21, y + 2);
    const shaking = age >= 0 && age < STONE_WARN_MS;
    s.image.setPosition(d.x + (shaking ? 3 * Math.sin(ms * 0.09) : 0), y)
      .setAlpha(age < hitAt ? 1 : Phaser.Math.Clamp((age - hitAt - STONE_BACK_MS + 600) / 600, 0, 1));   // revient en fondu
    s.shadow.setAlpha(shaking || falling ? 1 : 0.35);
  }

  private visible(o: Phaser.GameObjects.Image) { return this.scene.cameras.main.worldView.contains(o.x, o.y); }

  /** Éclats de pierre (décor). */
  private burst(x: number, y: number, n: number) {
    const p = this.scene.add.particles(x, y, 'drop', {
      speed: { min: 60, max: 220 }, angle: { min: 200, max: 340 }, gravityY: 900, lifespan: 450, scale: { start: 1.1, end: 0.2 },
      tint: [0x9a97b0, 0xc4b48f], emitting: false,
    }).setDepth(7);
    p.explode(n);
    this.scene.time.delayedCall(600, () => p.destroy());
  }

  /** Vrai si le corps du joueur touche un ennemi. */
  kills(body: Phaser.Physics.Arcade.Body): boolean {
    const r = this.playerRect.setTo(body.x + 3, body.y + 3, body.width - 6, body.height - 4);
    return this.gargoyles.some(g => g.alive && CircleToRectangle(g.hit, r))
      || this.stones.some(s => s.falling && RectangleToRectangle(s.hit, r))
      || this.imps.some(i => RectangleToRectangle(i.hit, r));
  }
}
