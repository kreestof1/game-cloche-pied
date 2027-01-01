import Phaser from 'phaser';
import { music, sfx } from '../systems/Audio';
import { pad } from '../systems/Gamepad';
import { ACTIONS, ESCAPE, bindings, type Action } from '../systems/KeyBindings';
import { touch } from '../systems/TouchControls';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const W = 1280;
const ROWS: { id: Action | 'reset' | 'back'; label: string }[] = [
  ...ACTIONS, { id: 'reset', label: 'Touches par défaut' }, { id: 'back', label: 'Retour' },
];

/** Choix des touches du clavier : valider une ligne, puis appuyer sur la nouvelle touche. */
export class ControlsScene extends Phaser.Scene {
  private sel = 0;
  private waiting: Action | null = null;      // action dont on attend la nouvelle touche
  private message = '';
  private hint!: Phaser.GameObjects.Text;
  private dyn: Phaser.GameObjects.GameObject[] = [];
  private leaving = false;

  constructor() { super('Controls'); }

  private st(size: number, color = '#ffffff') {
    return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: Math.round(size / 5) };
  }

  create() {
    this.sel = 0; this.waiting = null; this.message = ''; this.dyn = []; this.leaving = false;
    music.play('menu');
    this.cameras.main.fadeIn(250, 0, 0, 0);
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 400, 'town').setOrigin(0).setDisplaySize(W, 200).setAlpha(0.8);
    this.add.image(0, 470, 'hillsNear').setOrigin(0).setDisplaySize(W, 200);
    this.add.rectangle(0, 650, W, 70, 0x6fc46c).setOrigin(0).setStrokeStyle(6, 0x2a1f4d);
    this.add.rectangle(0, 0, W, 720, 0x140f2b, 0.45).setOrigin(0);
    this.add.text(W / 2, 76, 'Touches du clavier', this.st(64, '#ffd23f')).setOrigin(0.5);
    this.hint = this.add.text(W / 2, 690, '', this.st(20)).setOrigin(0.5);

    // Pendant l'attente, la touche est interceptée avant tout le reste : elle ne doit ni couper le son, ni naviguer
    const capture = (e: KeyboardEvent) => {
      if (!this.waiting) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.keyCode === ESCAPE) { this.cancel(); return; }
      if (['Control', 'Alt', 'AltGraph', 'Meta'].includes(e.key)) return;
      const refusal = bindings.assign(this.waiting, e);
      this.message = refusal ?? '';
      if (!refusal) this.waiting = null;
      sfx(refusal ? 'death' : 'select');
      this.render();
    };
    window.addEventListener('keydown', capture, true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', capture, true));

    const kb = this.input.keyboard!;
    const on = (ev: string, fn: () => void) => kb.on(`keydown-${ev}`, fn);
    on('UP', () => this.move(-1));
    on('DOWN', () => this.move(1));
    on('ENTER', () => this.activate());
    on('SPACE', () => this.activate());
    on('ESC', () => this.back());
    on('BACKSPACE', () => this.back());
    pad.bind(this, {
      up: () => this.move(-1), down: () => this.move(1),
      confirm: () => this.activate(),
      back: () => { if (this.waiting) this.cancel(); else this.back(); },
      device: () => this.render(),
    });
    this.render();
  }

  private move(d: number) {
    if (this.waiting) return;
    this.sel = (this.sel + d + ROWS.length) % ROWS.length;
    this.message = '';
    sfx('pause');
    this.render();
  }

  private activate() {
    if (this.leaving) return;
    if (this.waiting) { this.cancel(); return; }
    const { id } = ROWS[this.sel];
    if (id === 'back') { this.back(); return; }
    if (id === 'reset') { bindings.reset(); this.message = 'Touches par défaut rétablies'; }
    else { this.waiting = id; this.message = ''; }
    sfx('select');
    this.render();
  }

  private cancel() {
    this.waiting = null; this.message = '';
    sfx('pause');
    this.render();
  }

  private back() {
    if (this.leaving) return;
    this.leaving = true;
    sfx('select');
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Options'));
  }

  private render() {
    for (const o of this.dyn) o.destroy();
    this.dyn = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.dyn.push(o); return o; };
    const top = 138, rowH = 52;
    add(this.add.rectangle(W / 2, top + (ROWS.length * rowH) / 2, 860, ROWS.length * rowH + 16, 0x2a1f4d, 0.92).setStrokeStyle(6, 0xffd23f));
    ROWS.forEach((row, i) => {
      const y = top + rowH / 2 + i * rowH, on = i === this.sel, color = on ? '#ffd23f' : '#ffffff';
      if (on) add(this.add.rectangle(W / 2, y, 820, rowH - 6, 0xffd23f, 0.2).setStrokeStyle(3, 0xffd23f));
      const hit = add(this.add.rectangle(W / 2, y, 820, rowH - 4, 0xffffff, 0.001).setInteractive({ useHandCursor: true }));
      hit.on('pointerover', () => { if (this.sel !== i && !this.waiting) { this.sel = i; this.message = ''; sfx('pause'); this.render(); } });
      hit.on('pointerdown', () => { if (!this.waiting) this.sel = i; this.activate(); });
      add(this.add.text(W / 2 - 390, y, row.label, this.st(on ? 30 : 27, color)).setOrigin(0, 0.5));
      if (row.id === 'reset' || row.id === 'back') return;
      const waits = this.waiting === row.id;
      add(this.add.text(W / 2 + 390, y, waits ? 'Appuie sur une touche…' : bindings.names(row.id).join(' · '), this.st(27, waits ? '#7dff9a' : color)).setOrigin(1, 0.5));
    });
    if (this.message) add(this.add.text(W / 2, 634, this.message, this.st(24, this.waiting ? '#ff9a9a' : '#7dff9a')).setOrigin(0.5));
    this.hint.setText(this.waiting ? (touch.active ? 'Touche l’écran pour annuler' : `${pad.active ? pad.names.back : 'Échap'} : annuler`)
      : touch.active ? '' : pad.active ? `Stick ou croix : choisir · ${pad.names.confirm} : changer (au clavier) · ${pad.names.back} : retour`
      : '↑/↓ : choisir · Entrée : changer · Échap : retour (et toujours pause en jeu)');
  }
}
