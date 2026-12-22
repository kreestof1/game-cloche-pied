import Phaser from 'phaser';
import { music, sfx } from '../systems/Audio';
import { getBestTime } from '../systems/BestTime';
import { formatTime } from '../systems/RunTimer';

const FONT = 'system-ui, "Segoe UI", sans-serif';

/** Menu d'accueil : titre, record, lancement de la course. */
export class MenuScene extends Phaser.Scene {
  private starting = false;

  constructor() { super('Menu'); }

  create() {
    this.starting = false;
    music.play('menu');
    const W = 1280;
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 330, 'hillsFar').setOrigin(0, 0).setDisplaySize(W, 260);
    this.add.image(0, 400, 'town').setOrigin(0, 0).setDisplaySize(W, 200);
    this.add.image(0, 470, 'hillsNear').setOrigin(0, 0).setDisplaySize(W, 200);
    this.add.rectangle(0, 650, W, 70, 0x6fc46c).setOrigin(0).setStrokeStyle(6, 0x2a1f4d);
    this.add.image(W - 160, 650, 'facade').setOrigin(0.5, 1).setScale(0.36);

    // Cloche qui se balance derrière le titre
    const bell = this.add.image(W / 2, 40, 'bellSwing').setOrigin(0.5, 0).setScale(1.4).setAngle(-6);
    this.tweens.add({ targets: bell, angle: 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const title = this.add.text(W / 2, 270, 'Cloche-Pied', {
      fontFamily: FONT, fontSize: '128px', fontStyle: '900', color: '#ffd23f',
      stroke: '#2a1f4d', strokeThickness: 16,
    }).setOrigin(0.5).setShadow(0, 8, '#2a1f4d', 0, true, true);
    this.tweens.add({ targets: title, scale: 1.03, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.add.text(W / 2, 372, 'Grimpe la cathédrale le plus vite possible', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#2a1f4d', strokeThickness: 6,
    }).setOrigin(0.5);

    const hero = this.add.image(W / 2 - 330, 650, 'player').setOrigin(0.5, 1).setScale(2);
    this.tweens.add({ targets: hero, y: 610, duration: 450, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });

    const play = this.add.text(W / 2, 480, 'Appuie sur Entrée ou Espace pour jouer', {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#2a1f4d', strokeThickness: 7,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: play, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    play.on('pointerdown', () => this.start());

    const best = getBestTime('run');
    this.add.text(W / 2, 548, best !== null ? `Record : ${formatTime(best)}` : 'Aucun record pour l’instant', {
      fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffd23f',
      stroke: '#2a1f4d', strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(W / 2, 690, '←/→ ou Q/D : bouger · Espace/↑/Z : sauter · R : recommencer · N : son', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#2a1f4d', strokeThickness: 5,
    }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.once('keydown-ENTER', () => this.start());
    kb.once('keydown-SPACE', () => this.start());
  }

  private start() {
    if (this.starting) return;
    this.starting = true;
    sfx('select');
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game', {}));
  }
}
