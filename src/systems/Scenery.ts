import Phaser from 'phaser';
import { pad } from './Gamepad';
import { bindings } from './KeyBindings';
import { touch } from './TouchControls';
import type { DecorDef, LevelDef } from '../levels/types';

const D_BACK = -10, D_FRONT = 8;

/** Fond parallaxe : ciel, soleil, nuages, collines, ville lointaine, façade de la cathédrale. */
export class Scenery {
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];

  constructor(scene: Phaser.Scene, level: LevelDef) {
    if (level.theme === 'nave') { this.buildNave(scene); return; }
    if (level.theme === 'tower') { this.buildTower(scene); return; }
    if (level.theme === 'attic') { this.buildAttic(scene); return; }
    if (level.theme === 'organ') { this.buildOrgan(scene); return; }
    if (level.theme === 'vitrail') { this.buildVitrail(scene, level); return; }
    scene.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    scene.add.image(1060, 120, 'sun').setScrollFactor(0).setDepth(-99);

    const layer = (key: string, y: number, h: number, factor: number, depth: number) => {
      const sprite = scene.add.tileSprite(0, y, 1280, h, key).setOrigin(0).setScrollFactor(0).setDepth(depth);
      this.layers.push({ sprite, factor });
    };
    layer('hillsFar', 420, 260, 0.08, -90);
    layer('town', 480, 200, 0.16, -80);

    // nuages
    for (let i = 0; i < 9; i++) {
      const c = scene.add.image(i * 190 + Phaser.Math.Between(0, 80), Phaser.Math.Between(40, 260), 'cloud')
        .setScrollFactor(0.06 + (i % 3) * 0.03).setScale(0.6 + (i % 4) * 0.2).setAlpha(0.95).setDepth(-95);
      scene.tweens.add({ targets: c, x: c.x + 120, duration: 16000 + i * 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // oiseaux
    for (let i = 0; i < 3; i++) {
      const b = scene.add.image(-40, 120 + i * 55, 'bird').setScrollFactor(0).setDepth(-85);
      scene.tweens.add({ targets: b, x: 1320, y: b.y + 30, duration: 15000 + i * 3500, delay: i * 4000, repeat: -1 });
      scene.tweens.add({ targets: b, scaleY: 0.4, duration: 180 + i * 40, yoyo: true, repeat: -1 });
    }
    // la cathédrale se rapproche à mesure que l'on avance (parallaxe 0.5)
    const maxCam = level.width - 1280;
    scene.add.image(900 + 0.5 * maxCam, 700, 'facade').setOrigin(0.5, 1).setScrollFactor(0.5).setDepth(-70);
    layer('hillsNear', 520, 200, 0.35, -50);
  }

  /** Clocher : murs de pierre de nuit, fenêtres sur le ciel étoilé, rayons de lune, parallaxe verticale. */
  private buildTower(scene: Phaser.Scene) {
    scene.add.image(0, 0, 'towerSky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    const wall = scene.add.tileSprite(0, 0, 1280, 720, 'towerWall').setOrigin(0).setScrollFactor(0).setDepth(-95).setAlpha(0.95);
    this.layers.push({ sprite: wall, factor: 0.35 });
    const win = scene.add.tileSprite(0, 0, 1280, 720, 'towerWindows').setOrigin(0).setScrollFactor(0).setDepth(-90);
    this.layers.push({ sprite: win, factor: 0.35 });
    for (let i = 0; i < 3; i++) {
      const ray = scene.add.image(260 + i * 440, 0, 'ray').setOrigin(0.5, 0).setScrollFactor(0.2).setDepth(-60)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(0x9ec3ff).setAlpha(0.4).setScale(0.9, 1);
      scene.tweens.add({ targets: ray, alpha: 0.12, duration: 3800 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    for (let i = 0; i < 4; i++) {   // chauves-souris
      const b = scene.add.image(-50, 120 + i * 130, 'bat').setScrollFactor(0).setDepth(-55).setScale(0.8 + (i % 3) * 0.2);
      scene.tweens.add({ targets: b, x: 1340, duration: 15000 + i * 4000, delay: i * 3000, repeat: -1 });
      scene.tweens.add({ targets: b, y: b.y + 40, duration: 1500 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      scene.tweens.add({ targets: b, scaleY: b.scaleY * 0.35, duration: 130 + i * 15, yoyo: true, repeat: -1 });
    }
    scene.add.particles(0, 0, 'drop', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, 1280, 720) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      speedY: { min: -12, max: 4 }, speedX: { min: -8, max: 8 }, lifespan: 7000, frequency: 140,
      scale: { start: 0.3, end: 0.1 }, alpha: { start: 0.5, end: 0 }, tint: 0xcfe0ff,
    }).setScrollFactor(0).setDepth(-30);
  }

  /** Charpente : fermes de bois, rayons de lune par les tuiles, poussière, chauves-souris. */
  private buildAttic(scene: Phaser.Scene) {
    scene.add.image(0, 0, 'atticSky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    const far = scene.add.tileSprite(0, 0, 1280, 720, 'truss').setOrigin(0).setScrollFactor(0).setDepth(-90).setTint(0x4a3a60).setAlpha(0.7);
    this.layers.push({ sprite: far, factor: 0.12 });
    const near = scene.add.tileSprite(0, 80, 1280, 720, 'truss').setOrigin(0).setScrollFactor(0).setDepth(-70)
      .setTint(0x9a7a5a).setAlpha(0.45).setTileScale(1.4, 1.4);
    this.layers.push({ sprite: near, factor: 0.38 });
    for (let i = 0; i < 4; i++) {
      const ray = scene.add.image(150 + i * 330, 0, 'ray').setOrigin(0.5, 0).setScrollFactor(0.25 + i * 0.05).setDepth(-40)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(0xbfd8ff).setAlpha(0.45).setScale(0.8, 1);
      scene.tweens.add({ targets: ray, alpha: 0.15, duration: 3500 + i * 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    for (let i = 0; i < 6; i++) {   // chauves-souris
      const b = scene.add.image(-50, 90 + i * 70, 'bat').setScrollFactor(0).setDepth(-60).setScale(0.8 + (i % 3) * 0.2);
      scene.tweens.add({ targets: b, x: 1340, duration: 16000 + i * 3500, delay: i * 2500, repeat: -1 });
      scene.tweens.add({ targets: b, y: b.y + 50, duration: 1400 + i * 260, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      scene.tweens.add({ targets: b, scaleY: b.scaleY * 0.35, duration: 120 + i * 15, yoyo: true, repeat: -1 });
    }
    scene.add.particles(0, 0, 'drop', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, 1280, 720) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      speedY: { min: -10, max: 6 }, speedX: { min: -8, max: 8 }, lifespan: 7000, frequency: 130,
      scale: { start: 0.3, end: 0.1 }, alpha: { start: 0.5, end: 0 }, tint: 0xe9dcc0,
    }).setScrollFactor(0).setDepth(-30);
  }

  /** Grand orgue : forêt de tuyaux en fond, lumière chaude, notes qui flottent. */
  private buildOrgan(scene: Phaser.Scene) {
    scene.add.image(0, 0, 'organSky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    const far = scene.add.tileSprite(0, 0, 1280, 720, 'organWall').setOrigin(0).setScrollFactor(0).setDepth(-90)
      .setTint(0x6a5aa0).setAlpha(0.55).setTileScale(0.7, 0.7);
    this.layers.push({ sprite: far, factor: 0.12 });
    const near = scene.add.tileSprite(0, 140, 1280, 720, 'organWall').setOrigin(0).setScrollFactor(0).setDepth(-75)
      .setTint(0xb89878).setAlpha(0.6).setTileScale(1.15, 1.15);
    this.layers.push({ sprite: near, factor: 0.32 });
    for (let i = 0; i < 4; i++) {
      const ray = scene.add.image(160 + i * 330, 0, 'ray').setOrigin(0.5, 0).setScrollFactor(0.25 + i * 0.05).setDepth(-40)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd27a).setAlpha(0.6).setScale(1.2, 1);
      scene.tweens.add({ targets: ray, alpha: 0.2, duration: 3000 + i * 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    scene.add.particles(0, 0, 'note', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 300, 1280, 420) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      speedY: { min: -30, max: -12 }, speedX: { min: -10, max: 10 }, lifespan: 6000, frequency: 450,
      scale: { start: 0.45, end: 0.2 }, alpha: { start: 0.35, end: 0 }, rotate: { min: -20, max: 20 }, tint: [0xffd27a, 0xff9ad0, 0xcfeeff],
    }).setScrollFactor(0).setDepth(-30);
  }

  /** Verrières : mur de verre sombre, rosaces géantes qui tournent lentement, faisceaux colorés. */
  private buildVitrail(scene: Phaser.Scene, level: LevelDef) {
    scene.add.image(0, 0, 'vitrailSky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    const wall = scene.add.tileSprite(0, 0, 1280, 720, 'vitrailWall').setOrigin(0).setScrollFactor(0).setDepth(-95).setAlpha(0.5);
    this.layers.push({ sprite: wall, factor: 0.1 });
    const span = (level.width - 1280) * 0.3;
    for (let i = 0; i < 4; i++) {
      const rose = scene.add.image(320 + i * ((1280 + span - 640) / 3), 330 + (i % 2) * 40, 'rose')
        .setScrollFactor(0.3).setDepth(-80).setAlpha(0.55).setScale(0.8 + (i % 2) * 0.15);
      scene.tweens.add({ targets: rose, angle: i % 2 ? -360 : 360, duration: 140000, repeat: -1 });
    }
    const arc = scene.add.tileSprite(0, 0, 1280, 720, 'arcade').setOrigin(0).setScrollFactor(0).setDepth(-60).setAlpha(0.45).setTint(0x8f8cff);
    this.layers.push({ sprite: arc, factor: 0.5 });
    const tints = [0xe0525f, 0x4a9be8, 0xffcc33, 0x5cbf5a, 0xe0525f];
    for (let i = 0; i < 5; i++) {
      const ray = scene.add.image(120 + i * 270, 0, 'ray').setOrigin(0.5, 0).setScrollFactor(0.3 + i * 0.04).setDepth(-40)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(tints[i]).setAlpha(0.8).setScale(1.3, 1);
      scene.tweens.add({ targets: ray, alpha: 0.25, duration: 2600 + i * 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    scene.add.particles(0, 0, 'drop', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, 1280, 720) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      speedY: { min: -16, max: -4 }, speedX: { min: -8, max: 8 }, lifespan: 7000, frequency: 120,
      scale: { start: 0.35, end: 0.1 }, alpha: { start: 0.6, end: 0 }, tint: [0xffe9a0, 0xcfeeff, 0xffb0d0],
    }).setScrollFactor(0).setDepth(-30);
  }

  /** Intérieur : voûte sombre, vitraux au loin, arcades, rayons de lumière et poussière en suspension. */
  private buildNave(scene: Phaser.Scene) {
    scene.add.image(0, 0, 'naveSky').setOrigin(0).setDisplaySize(1280, 720).setScrollFactor(0).setDepth(-100);
    const layer = (key: string, factor: number, depth: number, alpha = 1) => {
      const sprite = scene.add.tileSprite(0, 0, 1280, 720, key).setOrigin(0).setScrollFactor(0).setDepth(depth).setAlpha(alpha);
      this.layers.push({ sprite, factor });
    };
    layer('naveWall', 0.18, -90);
    layer('arcade', 0.45, -60, 0.92);
    // rayons de lumière traversant la nef
    for (let i = 0; i < 4; i++) {
      const ray = scene.add.image(180 + i * 330, 0, 'ray').setOrigin(0.5, 0).setScrollFactor(0.25 + i * 0.05)
        .setDepth(-40).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7).setScale(1.2, 1);
      scene.tweens.add({ targets: ray, alpha: 0.25, duration: 3200 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // poussière dorée
    scene.add.particles(0, 0, 'drop', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, 1280, 720) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      speedY: { min: -14, max: -4 }, speedX: { min: -6, max: 6 }, lifespan: 7000, frequency: 160,
      scale: { start: 0.35, end: 0.1 }, alpha: { start: 0.55, end: 0 }, tint: 0xfff2b0,
    }).setScrollFactor(0).setDepth(-30);
  }

  update(cam: Phaser.Cameras.Scene2D.Camera) {
    for (const l of this.layers) {
      l.sprite.tilePositionX = cam.scrollX * l.factor;
      l.sprite.tilePositionY = cam.scrollY * l.factor;   // parallaxe verticale (niveaux hauts)
    }
  }
}

/** Instancie le décor du niveau (avec ses petites animations). */
export function buildDecor(scene: Phaser.Scene, defs: DecorDef[]) {
  for (const d of defs) {
    const depth = d.front ? D_FRONT : D_BACK;
    const scale = d.scale ?? 1;
    const place = (key: string, ox = 0.5, oy = 1) =>
      scene.add.image(d.x, d.y, key).setOrigin(ox, oy).setScale(scale).setDepth(depth);

    switch (d.type) {
      case 'torch': {
        place('torch');
        const glow = scene.add.image(d.x, d.y - 82, 'flameGlow').setAlpha(0.2).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
        const flame = scene.add.image(d.x, d.y - 58, 'flame').setOrigin(0.5, 1).setDepth(depth);
        scene.tweens.add({ targets: flame, scaleY: { from: 0.85, to: 1.12 }, scaleX: { from: 1.05, to: 0.9 },
          duration: 150 + (d.x % 7) * 20, yoyo: true, repeat: -1 });
        scene.tweens.add({ targets: glow, alpha: 0.32, scale: 1.15, duration: 400, yoyo: true, repeat: -1 });
        break;
      }
      case 'lantern': {
        const l = place('lantern', 0.5, 0);
        const flame = scene.add.image(d.x, d.y + 78 * scale, 'flame').setOrigin(0.5, 1).setScale(0.36 * scale).setDepth(depth);
        const glow = scene.add.image(d.x, d.y + 66 * scale, 'flameGlow').setAlpha(0.22).setScale(2.2 * scale).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({ targets: flame, scaleY: { from: 0.3 * scale, to: 0.42 * scale }, duration: 160 + (d.x % 6) * 25, yoyo: true, repeat: -1 });
        scene.tweens.add({ targets: glow, alpha: 0.34, duration: 600, yoyo: true, repeat: -1 });
        void l;
        break;
      }
      case 'candelabra': {
        place('candelabra');
        for (const dx of [-22, 0, 22]) {
          const top = dx === 0 ? 12 : 22;
          const fl = scene.add.image(d.x + dx * scale, d.y - (112 - top) * scale, 'flame').setOrigin(0.5, 1).setScale(0.5 * scale).setDepth(depth);
          scene.tweens.add({ targets: fl, scaleY: { from: 0.42 * scale, to: 0.58 * scale }, duration: 140 + ((d.x + dx) % 9) * 18, yoyo: true, repeat: -1 });
        }
        const glow = scene.add.image(d.x, d.y - 85 * scale, 'flameGlow').setAlpha(0.18).setScale(1.2 * scale).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({ targets: glow, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
        break;
      }
      case 'chandelier': {
        place('chandelier', 0.5, 0);
        for (const dx of [-72, -36, 0, 36, 72]) {
          const fl = scene.add.image(d.x + dx * scale, d.y + 52 * scale, 'flame').setOrigin(0.5, 1).setScale(0.42 * scale).setDepth(depth);
          scene.tweens.add({ targets: fl, scaleY: { from: 0.35 * scale, to: 0.5 * scale }, duration: 150 + ((d.x + dx) % 7) * 20, yoyo: true, repeat: -1 });
        }
        const glow = scene.add.image(d.x, d.y + 70 * scale, 'flameGlow').setAlpha(0.16).setScale(3 * scale).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({ targets: glow, alpha: 0.28, duration: 700, yoyo: true, repeat: -1 });
        break;
      }
      case 'banner': {
        const b = place('banner', 0.5, 0);
        scene.tweens.add({ targets: b, angle: { from: -3, to: 3 }, duration: 1800 + (d.x % 5) * 150,
          yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        break;
      }
      case 'gargoyle': {
        const g = place('gargoyle');
        scene.tweens.add({ targets: g, angle: { from: -2, to: 2 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        g.setDepth(depth + 1);
        break;
      }
      case 'fountain': {
        place('fountain');
        scene.add.particles(d.x, d.y - 100, 'drop', {
          speedY: { min: -330, max: -250 }, speedX: { min: -70, max: 70 }, gravityY: 800,
          lifespan: 900, frequency: 35, scale: { start: 1, end: 0.5 }, alpha: { start: 1, end: 0.2 },
        }).setDepth(depth + 1);
        break;
      }
      case 'sign': {
        place('sign');
        const text = () => (touch.active && d.touchText) || (pad.active && d.padText?.replace('{saut}', pad.names.confirm))
          || (d.text ?? '').replace('{bouger}', bindings.moveText).replace('{sauts}', bindings.jumpText).replace('{saut}', bindings.name('jump'));
        const label = scene.add.text(d.x, d.y - 120 + 38 * scale, text(), {
          fontFamily: 'Arial Black, Arial', fontSize: '13px', color: '#3b2a18', align: 'center',
        }).setOrigin(0.5).setDepth(depth + 1);
        pad.bind(scene, { device: () => label.setText(text()) });
        break;
      }
      case 'portal': {
        place('portal');
        const glow = place('portalGlow');
        scene.tweens.add({ targets: glow, alpha: { from: 0.45, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        break;
      }
      default:
        place(d.type);
    }
  }
}
