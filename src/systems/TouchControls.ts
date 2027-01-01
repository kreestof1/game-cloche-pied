/**
 * Commandes tactiles : boutons HTML posés par-dessus le jeu (et non dessinés dans le canevas), pour garder une taille
 * de doigt sur petit écran, profiter des bandes noires sur les côtés et suivre plusieurs doigts à la fois.
 * Ils n'apparaissent que sur appareil tactile. Le jeu lit `left`, `right`, `jumpHeld` et `takeJumpPress()` à chaque image.
 */
type View = 'hidden' | 'play' | 'pauseOnly';

const arrow = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

class TouchControls {
  private root!: HTMLElement;
  private pad!: HTMLElement;
  private jump!: HTMLElement;
  private leftBtn!: HTMLElement;
  private rightBtn!: HTMLElement;
  private view: View = 'hidden';
  private touch = false;
  private padFingers = new Map<number, 'left' | 'right'>();   // doigt → côté
  private jumpFingers = new Set<number>();
  private jumpLatch = false;
  private onPause: () => void = () => {};

  /** Vrai si le joueur utilise l'écran tactile (devient faux dès qu'il se sert du clavier, et inversement). */
  get active() { return this.touch; }
  get left() { return this.pressed('left'); }
  get right() { return this.pressed('right'); }
  get jumpHeld() { return this.jumpFingers.size > 0; }

  private pressed(side: 'left' | 'right') { return [...this.padFingers.values()].includes(side); }

  /** Vrai une seule fois par appui sur le bouton de saut. */
  takeJumpPress() { const j = this.jumpLatch; this.jumpLatch = false; return j; }

  install() {
    this.touch = window.matchMedia('(pointer: coarse)').matches;
    const root = this.root = document.createElement('div');
    root.id = 'touch';
    root.innerHTML = `
      <div class="pad" role="group" aria-label="Se déplacer">
        <div class="btn left">${arrow('M16 4 L7 12 L16 20 Z')}</div><div class="btn right">${arrow('M8 4 L17 12 L8 20 Z')}</div>
      </div>
      <button type="button" class="btn jump" aria-label="Sauter">${arrow('M4 16 L12 7 L20 16 Z')}</button>
      <button type="button" class="btn pause" aria-label="Pause">${arrow('M6 5 H10 V19 H6 Z M14 5 H18 V19 H14 Z')}</button>`;
    document.body.appendChild(root);
    const find = (s: string) => root.querySelector(s) as HTMLElement;
    this.pad = find('.pad'); this.jump = find('.jump'); this.leftBtn = find('.left'); this.rightBtn = find('.right');

    // Croix : un doigt peut glisser de gauche à droite sans se lever
    const steer = (e: PointerEvent) => {
      const r = this.pad.getBoundingClientRect();
      this.padFingers.set(e.pointerId, e.clientX < r.left + r.width / 2 ? 'left' : 'right');
      this.paint();
    };
    this.pad.addEventListener('pointerdown', e => { e.preventDefault(); steer(e); });
    this.jump.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.jumpFingers.add(e.pointerId);
      this.jumpLatch = true;
      this.paint();
    });
    find('.pause').addEventListener('pointerdown', e => { e.preventDefault(); this.onPause(); });
    // Suivi au niveau de la fenêtre : un doigt qui sort du bouton (ou un bouton masqué) ne reste jamais bloqué
    window.addEventListener('pointermove', e => { if (this.padFingers.has(e.pointerId)) steer(e); });
    const lift = (e: PointerEvent) => {
      if (this.padFingers.delete(e.pointerId) || this.jumpFingers.delete(e.pointerId)) this.paint();
    };
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    root.addEventListener('contextmenu', e => e.preventDefault());

    // Appareils hybrides : on suit le dernier périphérique utilisé
    window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.setTouch(true); }, true);
    window.addEventListener('keydown', () => this.setTouch(false), true);
    this.paint();
  }

  /** Choisit les boutons affichés ; `onPause` est appelé par le bouton pause. */
  show(view: View, onPause: () => void = this.onPause) {
    this.view = view;
    this.onPause = onPause;
    this.jumpLatch = false;
    this.paint();
  }

  /** Relâche tout (pause, perte de focus). */
  release() {
    this.padFingers.clear(); this.jumpFingers.clear(); this.jumpLatch = false;
    this.paint();
  }

  /** Le joueur est passé à la manette : masque les boutons. */
  dismiss() { this.setTouch(false); }

  private setTouch(on: boolean) {
    if (on === this.touch) return;
    this.touch = on;
    if (!on) this.release();
    this.paint();
  }

  private paint() {
    this.root.dataset.view = this.touch ? this.view : 'hidden';
    document.body.dataset.view = this.view;                 // lus par le style de ScreenMode
    document.body.classList.toggle('touch', this.touch);
    this.leftBtn.classList.toggle('on', this.left);
    this.rightBtn.classList.toggle('on', this.right);
    this.jump.classList.toggle('on', this.jumpHeld);
  }
}

export const touch = new TouchControls();
