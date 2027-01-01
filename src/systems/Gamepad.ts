/**
 * Manette : lue une fois par image, avant les scènes (les navigateurs n'envoient pas d'événement par bouton).
 * En jeu, mêmes informations tout ou rien que le clavier et le tactile (`left`, `right`, `jumpHeld`, `takeJumpPress()`),
 * donc même « feel » et mêmes enregistrements. Dans les menus, les appuis arrivent par `bind()`.
 */
import Phaser from 'phaser';
import { unlockAudio } from './Audio';
import { touch } from './TouchControls';

const STICK_ON = 0.4, STICK_OFF = 0.3;            // deux seuils : pas de tremblement autour de la limite
const REPEAT_DELAY_MS = 400, REPEAT_MS = 120;     // direction maintenue dans un menu

// Numéros de la disposition standard (https://w3c.github.io/gamepad/#remapping)
const BUTTONS = { confirm: 0, back: 1, watch: 3, restart: 8, pause: 9 } as const;
const JUMP = [0, 1];
const DPAD = { up: 12, down: 13, left: 14, right: 15 } as const;

type Dir = keyof typeof DPAD;
type Press = keyof typeof BUTTONS;
/** `device` : le joueur vient de prendre ou de quitter la manette (textes à adapter) ; `lost` : manette débranchée. */
type PadEvent = Dir | Press | 'device' | 'lost';

const DIRS = Object.keys(DPAD) as Dir[];
const PRESSES = Object.keys(BUTTONS) as Press[];

class GamepadControls {
  private events = new Phaser.Events.EventEmitter();
  private using = false;
  private deviceChanged = false;
  private down = new Set<number>();
  private stick = { x: 0, y: 0 };              // -1, 0 ou 1
  private centered = new Set<number>();        // manettes dont le stick a été vu au repos
  private count = 0;
  private id = '';
  private jumpLatch = false;
  private jumpMuted = false;                   // l'appui en cours a servi dans un menu : il ne fait pas sauter
  private menuDir: Dir | null = null;
  private repeatAt = 0;

  /** Vrai si la manette est le dernier périphérique utilisé. */
  get active() { return this.using; }
  get left() { return this.down.has(DPAD.left) || this.stick.x < 0; }
  get right() { return this.down.has(DPAD.right) || this.stick.x > 0; }
  get jumpHeld() { return !this.jumpMuted && this.jumpDown; }
  private get jumpDown() { return JUMP.some(b => this.down.has(b)); }

  /** Vrai une seule fois par appui sur un bouton de saut. */
  takeJumpPress() { const j = this.jumpLatch; this.jumpLatch = false; return j; }

  /** Noms des boutons selon la marque de la manette. */
  get names() {
    if (/054c|sony|playstation|dualshock|dualsense/i.test(this.id)) return { confirm: 'Croix', back: 'Rond', watch: 'Triangle', restart: 'Create/Share', pause: 'Options' };
    if (/057e|nintendo/i.test(this.id)) return { confirm: 'B', back: 'A', watch: 'X', restart: '−', pause: '+' };
    return { confirm: 'A', back: 'B', watch: 'Y', restart: 'View', pause: 'Menu' };
  }

  install(game: Phaser.Game) {
    const other = () => this.setUsing(false);
    window.addEventListener('keydown', other, true);
    window.addEventListener('pointerdown', other, true);
    game.events.on(Phaser.Core.Events.PRE_STEP, (now: number) => this.poll(now));
  }

  /** Branche des actions sur la manette, jusqu'à la fermeture de la scène. */
  bind(scene: Phaser.Scene, handlers: Partial<Record<PadEvent, () => void>>) {
    for (const [e, fn] of Object.entries(handlers)) this.events.on(e, fn);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [e, fn] of Object.entries(handlers)) this.events.off(e, fn);
    });
  }

  /** Oublie le saut en cours (entrée dans une zone, sortie de pause) : il faudra rappuyer. */
  release() { this.jumpLatch = false; this.jumpMuted = this.jumpDown; }

  private setUsing(on: boolean) {
    if (on === this.using) return;
    this.using = on;
    this.deviceChanged = true;      // signalé à la prochaine lecture, pas au milieu d'un clic que Phaser traite encore
  }

  private connected(): Gamepad[] {
    try { return navigator.getGamepads().filter(p => !!p && p.connected) as Gamepad[]; }
    catch { return []; }            // API absente (page sans HTTPS) ou interdite
  }

  private poll(now: number) {
    const pads = this.connected();
    const lost = pads.length < this.count && this.using;
    this.count = pads.length;

    const before = this.down, stickBefore = this.stick;
    this.down = new Set();
    let x = 0, y = 0;
    for (const p of document.hasFocus() ? pads : []) {
      const size = this.down.size;
      p.buttons.forEach((b, i) => { if (b.pressed) this.down.add(i); });
      const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
      // Certains périphériques annoncent un axe bloqué à fond : ignoré tant qu'il n'est pas passé au centre
      if (Math.hypot(ax, ay) < STICK_OFF) this.centered.add(p.index);
      if (this.centered.has(p.index)) {
        if (Math.abs(ax) > Math.abs(x)) x = ax;
        if (Math.abs(ay) > Math.abs(y)) y = ay;
      }
      if (this.down.size > size) this.id = p.id;
    }
    const snap = (v: number, was: number) => Math.abs(v) > (Math.sign(v) === was ? STICK_OFF : STICK_ON) ? Math.sign(v) : 0;
    this.stick = { x: snap(x, stickBefore.x), y: snap(y, stickBefore.y) };

    const pressed = (b: number) => this.down.has(b) && !before.has(b);
    const anyPress = [...this.down].some(pressed);
    if (anyPress || (this.stick.x && !stickBefore.x) || (this.stick.y && !stickBefore.y)) {
      this.setUsing(true);
      touch.dismiss();
      if (anyPress) unlockAudio();
    }
    if (JUMP.some(pressed)) { this.jumpLatch = true; this.jumpMuted = false; }
    if (!this.jumpDown) this.jumpMuted = false;

    if (this.deviceChanged) { this.deviceChanged = false; this.events.emit('device'); }
    if (lost) this.events.emit('lost');
    for (const p of PRESSES) if (pressed(BUTTONS[p])) this.events.emit(p);

    // Une seule direction à la fois dans les menus : la croix, sinon l'axe dominant du stick
    const dir = DIRS.find(d => this.down.has(DPAD[d]))
      ?? (this.stick.y && (!this.stick.x || Math.abs(y) >= Math.abs(x)) ? (this.stick.y < 0 ? 'up' : 'down')
        : this.stick.x ? (this.stick.x < 0 ? 'left' : 'right') : null);
    if (dir && (dir !== this.menuDir || now >= this.repeatAt)) {
      this.repeatAt = now + (dir === this.menuDir ? REPEAT_MS : REPEAT_DELAY_MS);
      this.events.emit(dir);
    }
    this.menuDir = dir;
  }
}

export const pad = new GamepadControls();
