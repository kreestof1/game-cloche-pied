import Phaser from 'phaser';
import { sfx } from './Audio';
import type { HazardDef, LevelDef, PlatformDef } from '../levels/types';
import { OUT } from '../art/textures';

const { Rectangle, Circle } = Phaser.Geom;
const BELL_DY = 32;   // image « cloche » 128x96 : le plateau (32 px) est en haut, son centre est 32 px au-dessus du centre de l'image
const { RectangleToRectangle, CircleToRectangle } = Phaser.Geom.Intersects;

type FlameDef = Extract<HazardDef, { type: 'flame' }>;
const FLAME_WARN_MS = 450;

interface Flame {
  def: FlameDef;
  jet: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  hit: Phaser.Geom.Rectangle | null; // non nul uniquement quand le jet est actif
}

type UpdraftDef = Extract<HazardDef, { type: 'updraft' }>;
type NotesDef = Extract<HazardDef, { type: 'notes' }>;
type GustDef = Extract<HazardDef, { type: 'gust' }>;
const GUST_PUSH = 1200;   // accélération horizontale (px/s²) ; doit rester nettement sous PLAYER.airAccel, sinon on ne peut plus avancer face au vent
const UPDRAFT_WARN_MS = 450;
const UPDRAFT_RISE = -480;   // vitesse ascensionnelle visée dans la colonne d'air (px/s)

interface Updraft {
  def: UpdraftDef;
  rect: Phaser.Geom.Rectangle;
  column: Phaser.GameObjects.Rectangle;
  puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  active: boolean;
}

interface Gust {
  def: GustDef;
  rect: Phaser.Geom.Rectangle;
  streaks: Phaser.GameObjects.Particles.ParticleEmitter;
  active: boolean;
}

interface Notes {
  def: NotesDef;
  images: Phaser.GameObjects.Image[];
  circles: Phaser.Geom.Circle[];
  alive: boolean[];
}

interface Pendulum {
  def: Extract<HazardDef, { type: 'pendulum' }>;
  mace: Phaser.GameObjects.Image;
  rope: Phaser.GameObjects.Graphics;
  hit: Phaser.Geom.Circle;
}

/** Pièges mortels : piques et boules à pointes pendulaires. Les collisions sont testées à la main (formes simples). */
export class Hazards {
  private spikes: Phaser.Geom.Rectangle[] = [];
  private pendulums: Pendulum[] = [];
  private flames: Flame[] = [];
  private updrafts: Updraft[] = [];
  private notes: Notes[] = [];
  private gusts: Gust[] = [];
  private playerRect = new Rectangle();

  constructor(scene: Phaser.Scene, level: LevelDef) {
    for (const h of level.hazards) {
      if (h.type === 'spikes') {
        scene.add.tileSprite(h.x, h.y, h.w, 32, 'spikes').setOrigin(0, 1).setDepth(3);
        this.spikes.push(new Rectangle(h.x + 5, h.y - 20, h.w - 10, 20)); // hitbox un peu indulgente
      } else if (h.type === 'flame') {
        scene.add.image(h.x, h.y, 'vent').setOrigin(0.5, 1).setDepth(3);
        const jet = scene.add.image(h.x, h.y - 6, 'jet').setOrigin(0.5, 1).setDepth(3);
        const glow = scene.add.image(h.x, h.y - 50, 'flameGlow').setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
        this.flames.push({ def: h, jet, glow, hit: null });
        this.update(0);
      } else if (h.type === 'updraft') {
        const rect = new Rectangle(h.x - h.w / 2, h.y - h.height, h.w, h.height + 6);   // +6 : touche le joueur debout sur la bouche
        const column = scene.add.rectangle(h.x, h.y - h.height / 2, h.w, h.height, 0xdfffff, 0.1).setDepth(2);
        const puffs = scene.add.particles(h.x, h.y, 'drop', {
          emitZone: { type: 'random', source: new Rectangle(-h.w / 2 + 6, 0, h.w - 12, 4) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
          speedY: { min: -h.height / 1.1, max: -h.height / 1.4 }, speedX: { min: -12, max: 12 }, lifespan: 1200, frequency: 35,
          scale: { start: 0.7, end: 0.25 }, alpha: { start: 0.65, end: 0 }, tint: 0xdfffff,
        }).setDepth(2);
        this.updrafts.push({ def: h, rect, column, puffs, active: false });
        this.update(0);
      } else if (h.type === 'gust') {
        const rect = new Rectangle(h.x, h.y, h.w, h.h);
        const startX = h.dir > 0 ? h.x : h.x + h.w;
        const streaks = scene.add.particles(startX, h.y, 'drop', {
          emitZone: { type: 'random', source: new Rectangle(0, 0, 4, h.h) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
          speedX: { min: h.dir * h.w / 1.1, max: h.dir * h.w / 1.5 }, speedY: { min: -6, max: 6 }, lifespan: 1100, frequency: 45,
          scaleX: { start: 3.2, end: 1.5 }, scaleY: 0.22, rotate: 90, alpha: { start: 0.55, end: 0 }, tint: 0xeaf6ff,
        }).setDepth(2);
        this.gusts.push({ def: h, rect, streaks, active: false });
        this.update(0);
      } else if (h.type === 'notes') {
        const life = (h.range / h.speed) * 1000, n = Math.ceil(life / h.period) + 1;
        scene.add.image(h.x, h.y, 'horn').setFlipX(h.dir > 0).setDepth(3);
        const images: Phaser.GameObjects.Image[] = [], circles: Phaser.Geom.Circle[] = [];
        for (let i = 0; i < n; i++) { images.push(scene.add.image(h.x, h.y, 'note').setDepth(6).setVisible(false)); circles.push(new Circle(h.x, h.y, 14)); }
        this.notes.push({ def: h, images, circles, alive: new Array(n).fill(false) });
        this.update(0);
      } else if (h.type === 'pendulum') {
        const g = scene.add.graphics().setDepth(2);
        { const t = Math.max(-4, h.y - 60); g.fillStyle(0xe6d9b8, 1).fillRect(h.x - 18, t, 36, h.y + 4 - t).lineStyle(4, OUT, 1).strokeRect(h.x - 18, t, 36, h.y + 8 - t); }
        g.fillStyle(0xffcc33, 1).fillCircle(h.x, h.y, 9).strokeCircle(h.x, h.y, 9);
        const rope = scene.add.graphics().setDepth(3);
        const mace = scene.add.image(h.x, h.y + h.length, 'mace').setDepth(6);
        this.pendulums.push({ def: h, mace, rope, hit: new Circle(0, 0, 24) });
        this.update(0);
      }
    }
  }

  /** Positionne les pendules à l'instant `ms` (temps de jeu cumulé, déterministe). */
  update(ms: number) {
    for (const f of this.flames) {
      const d = f.def;
      const t = (((ms + (d.offset ?? 0)) % d.period) + d.period) % d.period;
      const warnAt = d.period - d.on - FLAME_WARN_MS, onAt = d.period - d.on;
      if (t < warnAt) {                       // au repos : petite braise
        f.jet.setScale(0.3, 0.14).setAlpha(0.75); f.glow.setAlpha(0.06).setScale(0.5); f.hit = null;
      } else if (t < onAt) {                  // avertissement : la flamme vacille
        const k = 0.45 + 0.12 * Math.sin(ms * 0.06);
        f.jet.setScale(0.55, k).setAlpha(1); f.glow.setAlpha(0.18).setScale(0.9); f.hit = null;
      } else {                                // actif : jet mortel
        f.jet.setScale(1, 1 + 0.06 * Math.sin(ms * 0.05)).setAlpha(1); f.glow.setAlpha(0.4).setScale(1.6);
        f.hit = (f.hit ?? new Rectangle()).setTo(d.x - 20, d.y - 112, 40, 112);
      }
    }
    for (const u of this.updrafts) {
      const d = u.def;
      let active = true, warn = false;
      if (d.period) {
        const t = (((ms + (d.offset ?? 0)) % d.period) + d.period) % d.period, on = d.on ?? d.period / 2;
        active = t < on; warn = !active && d.period - t < UPDRAFT_WARN_MS;
      }
      u.active = active;
      u.puffs.emitting = active || warn;
      u.puffs.frequency = active ? 35 : 170;
      u.column.setAlpha(active ? 1 : warn ? 0.35 : 0);
    }
    for (const gu of this.gusts) {
      const d = gu.def;
      let active = true, warn = false;
      if (d.period) {
        const t = (((ms + (d.offset ?? 0)) % d.period) + d.period) % d.period, on = d.on ?? d.period / 2;
        active = t < on; warn = !active && d.period - t < UPDRAFT_WARN_MS;
      }
      gu.active = active;
      gu.streaks.emitting = active || warn;
      gu.streaks.frequency = active ? 45 : 200;
    }
    for (const n of this.notes) {
      const d = n.def, life = (d.range / d.speed) * 1000, since = ms - (d.offset ?? 0);
      const n0 = Math.floor(since / d.period);
      for (let j = 0; j < n.images.length; j++) {
        const k = n0 - j, age = since - k * d.period;
        const on = since >= 0 && k >= 0 && age <= life;
        n.alive[j] = on;
        n.images[j].setVisible(on);
        if (!on) continue;
        const x = d.x + d.dir * (d.speed * age) / 1000, y = d.y + 4 * Math.sin(age * 0.012);
        n.images[j].setPosition(x, y).setAngle(8 * Math.sin(age * 0.01)).setAlpha(Math.min(1, age / 150));
        n.circles[j].setPosition(x, y);
      }
    }
    for (const p of this.pendulums) {
      const d = p.def;
      const a = Phaser.Math.DegToRad(d.amplitude) * Math.sin((2 * Math.PI * ms) / d.period + (d.phase ?? 0));
      const bx = d.x + d.length * Math.sin(a), by = d.y + d.length * Math.cos(a);
      p.mace.setPosition(bx, by).setRotation(-a);
      p.hit.setPosition(bx, by);
      p.rope.clear().lineStyle(9, OUT, 1).lineBetween(d.x, d.y, bx, by).lineStyle(4, 0xb9a883, 1).lineBetween(d.x, d.y, bx, by);
    }
  }

  /** Colonnes d'air : le joueur dedans est porté vers le haut (à appeler après les contrôles du joueur). */
  apply(body: Phaser.Physics.Arcade.Body, dt = 16) {
    this.playerRect.setTo(body.x, body.y, body.width, body.height);
    for (const g of this.gusts) {
      if (g.active && RectangleToRectangle(g.rect, this.playerRect)) body.velocity.x += g.def.dir * GUST_PUSH * (dt / 1000);
    }
    for (const u of this.updrafts) {
      if (u.active && RectangleToRectangle(u.rect, this.playerRect)) body.velocity.y += (UPDRAFT_RISE - body.velocity.y) * 0.25;
    }
  }

  /** Vrai si le corps du joueur touche un piège. */
  kills(body: Phaser.Physics.Arcade.Body): boolean {
    this.playerRect.setTo(body.x + 3, body.y + 3, body.width - 6, body.height - 4);
    return this.spikes.some(s => RectangleToRectangle(s, this.playerRect))
      || this.pendulums.some(p => CircleToRectangle(p.hit, this.playerRect))
      || this.flames.some(f => f.hit && RectangleToRectangle(f.hit, this.playerRect))
      || this.notes.some(n => n.circles.some((c, j) => n.alive[j] && CircleToRectangle(c, this.playerRect)));
  }
}

/** Corniche qui tremble puis tombe peu après le premier contact, et revient quelques secondes plus tard.
 *  Variante `glass` : vitre claire qui se brise plus vite en éclats. */
export class CrumblingLedge {
  readonly tile: Phaser.GameObjects.TileSprite;
  private gfx: Phaser.GameObjects.Graphics;
  private state: 'idle' | 'shaking' | 'fallen' = 'idle';
  private glass: boolean;
  private nextAt = 0;   // instant (temps de simulation) de la prochaine transition d'état

  /** `now` : temps de simulation en ms (pas l'horloge de la scène, pour rester déterministe). */
  constructor(private scene: Phaser.Scene, private p: PlatformDef, private now: () => number) {
    const h = 32;
    this.glass = p.style === 'glass';
    this.tile = scene.add.tileSprite(p.x + p.w / 2, p.y + h / 2, p.w, h, this.glass ? 'glass_clear' : p.style === 'wood' ? 'plank' : 'brick').setDepth(1);
    if (!this.glass) this.tile.setTint(0xe8c9a0);
    scene.physics.add.existing(this.tile, true);
    this.tile.setData('ledge', this);
    const g = this.gfx = scene.add.graphics({ x: p.x, y: p.y }).setDepth(2);
    if (!this.glass) g.fillStyle(0x000000, 0.14).fillRect(0, h - 7, p.w, 7);
    g.lineStyle(3, OUT, 1);
    for (let x = 22; x < p.w - 10; x += 44) { // fissures
      g.lineBetween(x, 0, x + 8, 12).lineBetween(x + 8, 12, x + 2, 22).lineBetween(x + 2, 22, x + 10, h);
    }
    g.lineStyle(4, OUT, 1).strokeRect(0, 0, p.w, h);
  }

  /** Appelé quand le joueur se tient dessus. */
  step() {
    if (this.state !== 'idle') return;
    this.state = 'shaking';
    const delay = this.glass ? 320 : 450;
    this.scene.tweens.add({ targets: [this.tile, this.gfx], x: '+=3', duration: 45, yoyo: true, repeat: Math.round(delay / 90) - 1 });
    this.nextAt = this.now() + delay;
  }

  /** À appeler à chaque pas de simulation. */
  update() {
    if (this.state === 'idle' || this.now() < this.nextAt) return;
    if (this.state === 'shaking') this.collapse(); else this.restore();
  }

  private collapse() {
    this.state = 'fallen';
    sfx(this.glass ? 'shatter' : 'crumble');
    (this.tile.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    if (this.glass) {
      const p = this.p;
      const shards = this.scene.add.particles(p.x + p.w / 2, p.y + 16, 'drop', {
        speed: { min: 60, max: 260 }, gravityY: 900, lifespan: 700, scale: { start: 1.3, end: 0.2 },
        tint: [0xcfeeff, 0x4a9be8, 0xffcc33], emitting: false,
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-p.w / 2, -10, p.w, 20) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      }).setDepth(7);
      shards.explode(22);
      this.scene.time.delayedCall(900, () => shards.destroy());
      this.tile.setAlpha(0); this.gfx.setAlpha(0);
    } else {
      this.scene.tweens.add({ targets: [this.tile, this.gfx], y: '+=180', alpha: 0, duration: 380, ease: 'Quad.in' });
    }
    this.nextAt = this.now() + 2800;
  }

  private restore() {
    const p = this.p;
    this.tile.setPosition(p.x + p.w / 2, p.y + 16).setAlpha(1);
    this.gfx.setPosition(p.x, p.y).setAlpha(1);
    (this.tile.body as Phaser.Physics.Arcade.StaticBody).enable = true;
    this.state = 'idle';
  }
}

/** Plateforme mobile : va-et-vient (`move`) ou balançoire suspendue à des chaînes (`swing`), pilotée par le temps de jeu. */
export class MovingPlatform {
  readonly image: Phaser.Physics.Arcade.Image;
  private cx: number; private cy: number;
  private chains: Phaser.GameObjects.Graphics | null = null;
  private bell = false;

  constructor(scene: Phaser.Scene, private p: PlatformDef) {
    this.cx = p.x; this.cy = p.y + 16;
    const t = this.target(0);
    this.bell = p.style === 'bell';          // cloche suspendue : plateau en haut, cloche dessous (décor)
    this.image = scene.physics.add.image(t.x, t.y + (this.bell ? BELL_DY : 0), this.bell ? 'bellSwing' : 'lift').setDepth(1).setImmovable(true);
    const body = this.image.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    if (this.bell) {
      body.setSize(128, 32).setOffset(0, 0);
      // Traversable par le dessous et les côtés : une cloche qui passe au-dessus du joueur ne coupe pas son saut
      body.checkCollision.down = body.checkCollision.left = body.checkCollision.right = false;
    }
    this.image.setData('mover', this);
    if (p.swing) {   // point d'attache + chaînes
      const g = scene.add.graphics().setDepth(2);
      const top = Math.max(-4, p.y - 60);
      g.fillStyle(0xb8814f, 1).fillRect(p.x - 18, top, 36, p.y + 4 - top).lineStyle(4, OUT, 1).strokeRect(p.x - 18, top, 36, p.y + 8 - top);
      g.fillStyle(0x8e8aa8, 1).fillCircle(p.x, p.y, 9).strokeCircle(p.x, p.y, 9);
      this.chains = scene.add.graphics().setDepth(2);
    }
    this.place(0, 0);
  }

  private target(ms: number) {
    const p = this.p;
    if (p.swing) {   // le centre de la plateforme pend à `length` du point d'attache, de plus en plus haut aux extrémités
      const s = p.swing, a = Phaser.Math.DegToRad(s.amplitude) * Math.sin((2 * Math.PI * ms) / s.period + (s.phase ?? 0));
      return { x: p.x + s.length * Math.sin(a), y: p.y + s.length * Math.cos(a) };
    }
    const m = p.move!;
    const off = m.range * Math.sin((2 * Math.PI * ms) / m.period + (m.phase ?? 0));
    return m.axis === 'x' ? { x: this.cx + off, y: this.cy } : { x: this.cx, y: this.cy + off };
  }

  private place(ms: number, dt: number) {
    const t = this.target(ms), body = this.image.body as Phaser.Physics.Arcade.Body, dy = this.bell ? BELL_DY : 0;
    if (dt <= 0) body.reset(t.x, t.y + dy);
    else {
      // Vitesse = dérivée analytique de la trajectoire (lisse), + petite correction de dérive.
      // (L'ancien calcul « écart / dt » oscillait : update() tourne à chaque image affichée,
      // alors que la physique avance par pas fixes de 1/60 s ; la position lue était donc périmée.)
      const h = 8, t1 = this.target(ms + h), t0 = this.target(ms - h);
      const k = 2;   // 1/s
      body.setVelocity(
        (t1.x - t0.x) / (2 * h) * 1000 + (t.x - this.image.x) * k,
        (t1.y - t0.y) / (2 * h) * 1000 + (t.y + dy - this.image.y) * k,
      );
    }
    if (this.chains) {
      const x = this.image.x, y = this.image.y - dy - 16;
      this.chains.clear().lineStyle(7, OUT, 1)
        .lineBetween(this.p.x, this.p.y, x - 54, y).lineBetween(this.p.x, this.p.y, x + 54, y)
        .lineStyle(3, 0xc9c7de, 1)
        .lineBetween(this.p.x, this.p.y, x - 54, y).lineBetween(this.p.x, this.p.y, x + 54, y);
    }
  }

  update(ms: number, dt: number) { this.place(ms, dt); }
}
