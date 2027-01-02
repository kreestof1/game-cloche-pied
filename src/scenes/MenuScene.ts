import Phaser from 'phaser';
import { levels } from '../levels';
import { isAudioBlocked, music, sfx } from '../systems/Audio';
import { getBestTime, getBestZoneTime } from '../systems/BestTime';
import { MEDAL_NAMES, medalFor, medalTexture, nextMedal } from '../systems/Medals';
import { pad } from '../systems/Gamepad';
import { bindings } from '../systems/KeyBindings';
import { touch } from '../systems/TouchControls';
import { formatTime } from '../systems/RunTimer';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const W = 1280;

type Mode = 'main' | 'zones';
const MAIN_ITEMS = ['Jouer', 'Choisir une zone', 'Options', 'Crédits'];

/** Menu d'accueil : titre, record, lancement de la course complète ou d'une zone au choix (entraînement). */
export class MenuScene extends Phaser.Scene {
  private starting = false;
  private mode: Mode = 'main';
  private sel = 0;
  private title!: Phaser.GameObjects.Text;
  private bell!: Phaser.GameObjects.Image;
  private subtitle!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private dyn: Phaser.GameObjects.GameObject[] = [];

  constructor() { super('Menu'); }

  private st(size: number, color = '#ffffff') {
    return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: Math.round(size / 5) };
  }

  create() {
    this.starting = false;
    this.mode = 'main';
    this.sel = 0;
    this.dyn = [];
    music.play('menu');

    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 330, 'hillsFar').setOrigin(0, 0).setDisplaySize(W, 260);
    this.add.image(0, 400, 'town').setOrigin(0, 0).setDisplaySize(W, 200);
    this.add.image(0, 470, 'hillsNear').setOrigin(0, 0).setDisplaySize(W, 200);
    this.add.rectangle(0, 650, W, 70, 0x6fc46c).setOrigin(0).setStrokeStyle(6, 0x2a1f4d);
    this.add.image(W - 160, 650, 'facade').setOrigin(0.5, 1).setScale(0.36);

    // Cloche qui se balance derrière le titre
    this.bell = this.add.image(W / 2, 40, 'bellSwing').setOrigin(0.5, 0).setScale(1.4).setAngle(-6);
    this.tweens.add({ targets: this.bell, angle: 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.title = this.add.text(W / 2, 270, 'Cloche-Pied', {
      fontFamily: FONT, fontSize: '128px', fontStyle: '900', color: '#ffd23f',
      stroke: '#2a1f4d', strokeThickness: 16,
    }).setOrigin(0.5).setShadow(0, 8, '#2a1f4d', 0, true, true);
    this.tweens.add({ targets: this.title, scale: 1.03, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.subtitle = this.add.text(W / 2, 372, 'Grimpe la cathédrale le plus vite possible', this.st(30));
    this.subtitle.setOrigin(0.5);

    const hero = this.add.image(W / 2 - 330, 650, 'player').setOrigin(0.5, 1).setScale(2);
    this.tweens.add({ targets: hero, y: 610, duration: 450, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });

    this.hint = this.add.text(W / 2, 690, '', this.st(20)).setOrigin(0.5);
    this.add.text(24, 24, 'Un jeu de Kreestof · Jalex Consulting', this.st(22, '#ffffff')).setOrigin(0, 0.5);

    const kb = this.input.keyboard!;
    const on = (ev: string, fn: () => void) => kb.on(`keydown-${ev}`, fn);
    for (const k of ['UP', 'W', 'Z']) on(k, () => this.move(-1));
    for (const k of ['DOWN', 'S']) on(k, () => this.move(1));
    on('ENTER', () => this.confirm());
    on('SPACE', () => this.confirm());
    on('ESC', () => { if (this.mode === 'zones') this.setMode('main'); });
    on('BACKSPACE', () => { if (this.mode === 'zones') this.setMode('main'); });
    pad.bind(this, {
      up: () => this.move(-1), down: () => this.move(1),
      confirm: () => this.confirm(), pause: () => this.confirm(),
      back: () => { if (this.mode === 'zones') { sfx('select'); this.setMode('main'); } },
      device: () => {
        this.setHint(); this.render();
        this.time.delayedCall(400, () => this.setHint());   // le temps de savoir si le son a pu démarrer
      },
    });

    this.setMode('main');
  }

  private count() { return this.mode === 'main' ? MAIN_ITEMS.length : levels.length; }

  private move(d: number) {
    if (this.starting) return;
    const n = this.count();
    this.sel = (this.sel + d + n) % n;
    sfx('pause');
    this.render();
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.sel = 0;
    const zones = m === 'zones';
    this.tweens.add({ targets: this.title, y: zones ? 78 : 270, duration: 220, ease: 'Quad.easeOut' });
    this.title.setFontSize(zones ? 72 : 128).setStroke('#2a1f4d', zones ? 10 : 16);
    this.bell.setVisible(!zones);
    this.subtitle.setVisible(!zones);
    this.setHint();
    this.render();
  }

  private setHint() {
    const zones = this.mode === 'zones', b = pad.names;
    this.hint.setText(touch.active ? '' : pad.active
      ? (zones ? `Stick ou croix : choisir · ${b.confirm} : jouer · ${b.back} : retour`
        : `Stick ou croix : bouger · ${b.confirm} : sauter · ${b.restart} : recommencer · ${b.pause} : pause`)
        + (isAudioBlocked() ? ' · Un clic ou une touche active le son' : '')
      : zones ? '↑/↓ : choisir · Entrée : jouer · Échap : retour'
      : `${bindings.moveText} : bouger · ${bindings.jumpText} : sauter · ${bindings.name('restart')} : recommencer · ${bindings.name('fullscreen')} : plein écran · ${bindings.name('mute')} : son`);
  }

  private render() {
    for (const o of this.dyn) o.destroy();
    this.dyn = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.dyn.push(o); return o; };

    if (this.mode === 'main') {
      MAIN_ITEMS.forEach((label, i) => {
        const on = i === this.sel;
        if (touch.active) {       // au doigt : quatre gros boutons, deux par ligne
          const x = W / 2 + (i % 2 ? 145 : -145), y = 444 + Math.floor(i / 2) * 88;
          add(this.add.rectangle(x, y, 276, 76, 0x2a1f4d, 0.92).setStrokeStyle(5, i === 0 ? 0xffd23f : 0xa99fd6).setInteractive())
            .on('pointerdown', () => { this.sel = i; this.confirm(); });
          add(this.add.text(x, y, label, this.st(30, i === 0 ? '#ffd23f' : '#ffffff')).setOrigin(0.5));
          return;
        }
        const y = 424 + i * 46;
        const t = add(this.add.text(W / 2, y, (on ? '▶ ' : '') + label + (on ? ' ◀' : ''), this.st(on ? 40 : 34, on ? '#ffd23f' : '#ffffff'))
          .setOrigin(0.5).setInteractive({ useHandCursor: true }));
        t.on('pointerover', () => { if (this.sel !== i) { this.sel = i; sfx('pause'); this.render(); } });
        t.on('pointerdown', () => { this.sel = i; this.confirm(); });
      });
      const best = getBestTime('run');
      add(this.add.text(W / 2, 606, best !== null ? `Record : ${formatTime(best)}` : 'Aucun record pour l’instant', this.st(26, '#ffd23f')).setOrigin(0.5));
      return;
    }

    // Sélecteur de zone
    add(this.add.text(40, 78, '◀ Retour', this.st(32)).setOrigin(0, 0.5).setPadding(14, 14, 14, 14).setInteractive({ useHandCursor: true }))
      .on('pointerdown', () => { sfx('select'); this.setMode('main'); });
    const top = 150, rowH = 66, panelH = levels.length * rowH + 44;
    add(this.add.rectangle(W / 2, top + panelH / 2 - 6, 820, panelH, 0x2a1f4d, 0.92).setStrokeStyle(6, 0xffd23f));
    levels.forEach((lvl, i) => {
      const y = top + 54 + i * rowH, on = i === this.sel;
      const bestZone = getBestZoneTime(lvl.id);
      if (on) add(this.add.rectangle(W / 2, y, 780, rowH - 8, 0xffd23f, 0.2).setStrokeStyle(3, 0xffd23f));
      const hit = add(this.add.rectangle(W / 2, y, 780, rowH - 6, 0xffffff, 0.001).setInteractive({ useHandCursor: true }));
      hit.on('pointerover', () => { if (this.sel !== i) { this.sel = i; sfx('pause'); this.render(); } });
      hit.on('pointerdown', () => { this.sel = i; this.confirm(); });
      add(this.add.text(W / 2 - 360, y, `${i + 1}`, this.st(34, on ? '#ffd23f' : '#a99fd6')).setOrigin(0.5));
      add(this.add.text(W / 2 - 310, y - 8, lvl.name, this.st(on ? 32 : 28, on ? '#ffd23f' : '#ffffff')).setOrigin(0, 0.5));
      const medal = medalFor(lvl, bestZone), next = nextMedal(lvl, bestZone);
      const goal = next ? ` · ${MEDAL_NAMES[next.tier]} à ${formatTime(next.ms)}` : '';
      add(this.add.text(W / 2 - 310, y + 19, (i === 0 ? 'Course complète' : 'Entraînement') + goal, this.st(17, '#a99fd6')).setOrigin(0, 0.5));
      if (medal) add(this.add.image(W / 2 + 180, y, medalTexture(medal)));
      add(this.add.text(W / 2 + 370, y, bestZone !== null ? formatTime(bestZone) : '--:--.---', this.st(26, bestZone !== null ? '#d9d2f0' : '#6f679a')).setOrigin(1, 0.5));
    });
    add(this.add.text(W / 2 - 310, top + 14, 'Temps et médailles se gagnent en course complète', this.st(16, '#a99fd6')).setOrigin(0, 0.5));
    add(this.add.text(W / 2 + 370, top + 14, 'Meilleur', this.st(16, '#a99fd6')).setOrigin(1, 0.5));
  }

  private confirm() {
    if (this.starting) return;
    if (this.mode === 'main') {
      const item = MAIN_ITEMS[this.sel];
      if (item === 'Jouer') this.start(0);
      else if (item === 'Choisir une zone') { sfx('select'); this.setMode('zones'); }
      else { this.starting = true; sfx('select'); this.scene.start(item === 'Options' ? 'Options' : 'Credits'); }
    } else {
      this.start(this.sel);
    }
  }

  /** Zone 1 = course complète (record) ; les autres = entraînement. */
  private start(levelIndex: number) {
    this.starting = true;
    sfx('select');
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game', { levelIndex, practice: levelIndex > 0 }));
  }
}
