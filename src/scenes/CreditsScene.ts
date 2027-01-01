import Phaser from 'phaser';
import { music, sfx } from '../systems/Audio';
import { pad } from '../systems/Gamepad';
import { touch } from '../systems/TouchControls';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const W = 1280;

/** Écran de crédits : auteur, société, technologies. Échap / Entrée / Espace pour revenir au menu. */
export class CreditsScene extends Phaser.Scene {
  constructor() { super('Credits'); }

  create() {
    music.play('menu');
    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 400, 'town').setOrigin(0).setDisplaySize(W, 200).setAlpha(0.8);
    this.add.image(0, 470, 'hillsNear').setOrigin(0).setDisplaySize(W, 200);
    this.add.rectangle(0, 650, W, 70, 0x6fc46c).setOrigin(0).setStrokeStyle(6, 0x2a1f4d);
    this.add.rectangle(0, 0, W, 720, 0x140f2b, 0.45).setOrigin(0);

    const st = (size: number, color = '#ffffff') =>
      ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: Math.round(size / 5) });

    const blocks: [string, string, number][] = [
      ['Conception et développement', 'Kreestof', 0],
      ['Société', 'Jalex Consulting', 0],
      ['Technologies', 'TypeScript · Phaser 3 · Vite', 0],
      ['Graphismes, sons et musique', 'Entièrement générés par code', 0],
    ];

    const title = this.add.text(W / 2, 92, 'Crédits', st(80, '#ffd23f')).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.03, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const panelTop = 170, rowH = 84;
    this.add.rectangle(W / 2, panelTop + (blocks.length * rowH) / 2, 780, blocks.length * rowH + 20, 0x2a1f4d, 0.9).setStrokeStyle(6, 0xffd23f);
    blocks.forEach(([label, value], i) => {
      const y = panelTop + 20 + i * rowH + rowH / 2 - 10;
      const a = this.add.text(W / 2, y - 18, label, st(20, '#a99fd6')).setOrigin(0.5).setAlpha(0);
      const b = this.add.text(W / 2, y + 14, value, st(34)).setOrigin(0.5).setAlpha(0);
      this.tweens.add({ targets: [a, b], alpha: 1, delay: 250 + i * 160, duration: 300 });
    });

    this.add.text(W / 2, 560, 'Mesure d’audience anonyme : seul le nombre de passages à chaque étape est compté,\nsans cookie ni identifiant.',
      { ...st(18), align: 'center' }).setOrigin(0.5);
    this.add.text(W / 2, 622, 'Merci d’avoir joué !', st(28, '#ffd23f')).setOrigin(0.5);
    const hint = this.add.text(W / 2, 690, '', st(20)).setOrigin(0.5);
    const setHint = () => hint.setText(touch.active ? 'Touche l’écran pour revenir' : `${pad.active ? pad.names.back : 'Échap / Entrée'} : retour`);
    setHint();
    this.tweens.add({ targets: hint, alpha: 0.5, duration: 800, yoyo: true, repeat: -1 });

    let leaving = false;
    const back = () => {
      if (leaving) return;
      leaving = true;
      sfx('select');
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    };
    const kb = this.input.keyboard!;
    for (const k of ['ESC', 'ENTER', 'SPACE', 'BACKSPACE']) kb.on(`keydown-${k}`, back);
    this.input.on('pointerdown', back);
    pad.bind(this, { confirm: back, back, pause: back, device: setHint });
  }
}
