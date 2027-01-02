import Phaser from 'phaser';
import { isGhostEnabled, toggleGhost } from '../systems/Ghost';
import { pad } from '../systems/Gamepad';
import { touch } from '../systems/TouchControls';
import { getVolume, isMuted, music, setVolume, sfx, toggleMute } from '../systems/Audio';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const W = 1280;
const RECORD_PREFIX = 'cathedral-run:';   // records du parcours et des zones (voir BestTime)

type Row = { id: 'music' | 'sfx' | 'mute' | 'ghost' | 'keys' | 'reset' | 'back'; label: string };
const ROWS: Row[] = [
  { id: 'music', label: 'Musique' },
  { id: 'sfx', label: 'Effets sonores' },
  { id: 'mute', label: 'Son' },
  { id: 'ghost', label: 'Fantôme du meilleur temps' },
  { id: 'keys', label: 'Touches du clavier' },
  { id: 'reset', label: 'Effacer les records' },
  { id: 'back', label: 'Retour' },
];

/** Options : volumes de la musique et des effets, son coupé, fantôme, remise à zéro des records. */
export class OptionsScene extends Phaser.Scene {
  private sel = 0;
  private dyn: Phaser.GameObjects.GameObject[] = [];
  private confirmReset = false;
  private resetDone = false;
  private resetTimer?: Phaser.Time.TimerEvent;
  private leaving = false;

  constructor() { super('Options'); }

  private st(size: number, color = '#ffffff') {
    return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: Math.round(size / 5) };
  }

  create() {
    this.sel = 0; this.dyn = []; this.confirmReset = false; this.resetDone = false; this.leaving = false;
    music.play('menu');
    this.cameras.main.fadeIn(250, 0, 0, 0);
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 400, 'town').setOrigin(0).setDisplaySize(W, 200).setAlpha(0.8);
    this.add.image(0, 470, 'hillsNear').setOrigin(0).setDisplaySize(W, 200);
    this.add.rectangle(0, 650, W, 70, 0x6fc46c).setOrigin(0).setStrokeStyle(6, 0x2a1f4d);
    this.add.rectangle(0, 0, W, 720, 0x140f2b, 0.45).setOrigin(0);
    this.add.text(W / 2, 92, 'Options', this.st(80, '#ffd23f')).setOrigin(0.5);
    const hint = this.add.text(W / 2, 690, '', this.st(20)).setOrigin(0.5);
    const setHint = () => hint.setText(touch.active ? '' : pad.active
      ? `Stick ou croix : choisir et régler · ${pad.names.confirm} : valider · ${pad.names.back} : retour`
      : '↑/↓ : choisir · ←/→ : régler · Entrée : valider · Échap : retour');
    setHint();

    const kb = this.input.keyboard!;
    const on = (ev: string, fn: () => void) => kb.on(`keydown-${ev}`, fn);
    for (const k of ['UP', 'W', 'Z']) on(k, () => this.move(-1));
    for (const k of ['DOWN', 'S']) on(k, () => this.move(1));
    for (const k of ['LEFT', 'Q', 'A']) on(k, () => this.adjust(-1));
    for (const k of ['RIGHT', 'D']) on(k, () => this.adjust(1));
    on('ENTER', () => this.activate());
    on('SPACE', () => this.activate());
    on('ESC', () => this.back());
    on('BACKSPACE', () => this.back());
    pad.bind(this, {
      up: () => this.move(-1), down: () => this.move(1), left: () => this.adjust(-1), right: () => this.adjust(1),
      confirm: () => this.activate(), back: () => this.back(),
      device: () => { setHint(); this.render(); },
    });
    this.render();
  }

  private move(d: number) {
    this.sel = (this.sel + d + ROWS.length) % ROWS.length;
    this.cancelReset();
    sfx('pause');
    this.render();
  }

  private adjust(d: number) {
    const id = ROWS[this.sel].id;
    if (id === 'music' || id === 'sfx') {
      setVolume(id, getVolume(id) + d * 0.1);
      sfx('select');
    } else if (id === 'mute') {
      toggleMute(); sfx('select');
    } else if (id === 'ghost') {
      toggleGhost(); sfx('select');
    } else return;
    this.render();
  }

  private activate() {
    const id = ROWS[this.sel].id;
    if (id === 'mute') { toggleMute(); sfx('select'); }
    else if (id === 'ghost') { toggleGhost(); sfx('select'); }
    else if (id === 'reset') {
      if (!this.confirmReset) {
        this.confirmReset = true; this.resetDone = false;
        this.resetTimer?.remove();
        this.resetTimer = this.time.delayedCall(3000, () => { this.confirmReset = false; this.render(); });
        sfx('pause');
      } else {
        Object.keys(localStorage).filter(k => k.startsWith(RECORD_PREFIX)).forEach(k => localStorage.removeItem(k));
        this.confirmReset = false; this.resetDone = true;
        this.resetTimer?.remove();
        sfx('death');
      }
    } else if (id === 'back') this.back();
    else if (id === 'keys') this.back('Controls');
    else this.adjust(1);
    this.render();
  }

  private cancelReset() { this.confirmReset = false; this.resetDone = false; this.resetTimer?.remove(); }

  private back(to = 'Menu') {
    if (this.leaving) return;
    this.leaving = true;
    sfx('select');
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(to));
  }

  private render() {
    for (const o of this.dyn) o.destroy();
    this.dyn = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.dyn.push(o); return o; };
    const top = 168, rowH = 66;
    add(this.add.rectangle(W / 2, top + (ROWS.length * rowH) / 2 - 10, 860, ROWS.length * rowH + 20, 0x2a1f4d, 0.92).setStrokeStyle(6, 0xffd23f));

    ROWS.forEach((row, i) => {
      const y = top + 30 + i * rowH, on = i === this.sel;
      if (on) add(this.add.rectangle(W / 2, y, 820, rowH - 10, 0xffd23f, 0.2).setStrokeStyle(3, 0xffd23f));
      const hit = add(this.add.rectangle(W / 2, y, 820, rowH - 8, 0xffffff, 0.001).setInteractive({ useHandCursor: true }));
      hit.on('pointerover', () => { if (this.sel !== i) { this.sel = i; this.cancelReset(); sfx('pause'); this.render(); } });
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        this.sel = i;
        if (row.id === 'music' || row.id === 'sfx') {
          const x0 = W / 2 + 40, w = 320;
          if (p.x >= x0 - 10 && p.x <= x0 + w + 10) { setVolume(row.id, (p.x - x0) / w); sfx('select'); this.render(); return; }
        }
        this.activate();
      });
      const color = on ? '#ffd23f' : '#ffffff';
      add(this.add.text(W / 2 - 390, y, row.label, this.st(on ? 34 : 30, color)).setOrigin(0, 0.5));

      if (row.id === 'music' || row.id === 'sfx') {
        const v = getVolume(row.id), x0 = W / 2 + 40, w = 320;
        add(this.add.rectangle(x0, y, w, 22, 0x140f2b).setOrigin(0, 0.5).setStrokeStyle(4, 0xa99fd6));
        if (v > 0) add(this.add.rectangle(x0, y, w * v, 22, on ? 0xffd23f : 0x7dff9a).setOrigin(0, 0.5));
        add(this.add.text(x0 + w + 20, y, `${Math.round(v * 100)}%`, this.st(26, color)).setOrigin(0, 0.5));
      } else if (row.id === 'mute') {
        add(this.add.text(W / 2 + 390, y, isMuted() ? 'Coupé' : 'Activé', this.st(30, isMuted() ? '#ff9a9a' : '#7dff9a')).setOrigin(1, 0.5));
      } else if (row.id === 'ghost') {
        const on = isGhostEnabled();
        add(this.add.text(W / 2 + 390, y, on ? 'Affiché' : 'Masqué', this.st(30, on ? '#7dff9a' : '#ff9a9a')).setOrigin(1, 0.5));
      } else if (row.id === 'reset') {
        const msg = this.confirmReset ? (touch.active ? 'Touche encore pour confirmer' : `${pad.active ? pad.names.confirm : 'Entrée'} pour confirmer`) : this.resetDone ? 'Records effacés' : '';
        if (msg) add(this.add.text(W / 2 + 390, y, msg, this.st(24, this.confirmReset ? '#ff9a9a' : '#7dff9a')).setOrigin(1, 0.5));
      }
    });
  }
}
