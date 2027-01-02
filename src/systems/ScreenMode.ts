/**
 * Écran : plein écran (bouton ou touche, F par défaut) et invitation à tourner l'appareil quand on joue au doigt en portrait.
 * L'affichage suit les classes posées sur `body` (voir index.html). Le plein écran porte sur toute la page, et non sur
 * le seul canevas (`scale.startFullscreen` de Phaser), sinon les boutons tactiles disparaîtraient.
 */
import { bindings } from './KeyBindings';
import { touch } from './TouchControls';

// Safari (anciens iPad) n'expose que les versions préfixées ; l'iPhone peut n'en proposer aucune
type WebkitDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => void };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };
type KeyboardNavigator = Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } };

const doc = document as WebkitDocument;
const page = document.documentElement as WebkitElement;

class ScreenMode {
  private portrait = window.matchMedia('(orientation: portrait)');
  private portraitAccepted = false;   // « Continuer ainsi » : ne plus insister jusqu'au rechargement

  /** Vrai tant que l'invitation à tourner l'appareil recouvre le jeu : la course doit être en pause. */
  get rotatePrompt() { return touch.active && this.portrait.matches && !this.portraitAccepted; }

  private get canFullscreen() { return !!(page.requestFullscreen ?? page.webkitRequestFullscreen); }
  private get isFullscreen() { return !!(doc.fullscreenElement ?? doc.webkitFullscreenElement); }

  install() {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'fullscreen';
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 V4 H9 M15 4 H20 V9 M20 15 V20 H15 M9 20 H4 V15"/></svg>';

    const rotate = document.createElement('div');
    rotate.id = 'rotate';
    rotate.setAttribute('role', 'dialog');
    rotate.setAttribute('aria-label', 'Tourne ton appareil');
    rotate.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10.5 19 H13.5"/></svg>
      <strong>Tourne ton appareil</strong>
      <p>Cloche-Pied se joue à l’horizontale.</p>
      <button type="button" class="full">Plein écran</button>
      <button type="button" class="stay">Continuer ainsi</button>`;
    document.body.append(button, rotate);

    // `click` et non `pointerdown` : au doigt, le navigateur n'accorde le plein écran qu'une fois le doigt levé
    const bind = (el: HTMLElement, action: () => void) => el.addEventListener('click', () => {
      el.blur();      // sinon Espace et Entrée réactiveraient le bouton pendant le jeu
      action();
    });
    bind(button, () => this.toggleFullscreen());
    bind(rotate.querySelector('.full') as HTMLElement, () => this.toggleFullscreen());
    bind(rotate.querySelector('.stay') as HTMLElement, () => {
      this.portraitAccepted = true;
      document.body.classList.add('portrait-ok');
    });
    window.addEventListener('keydown', e => {
      if (bindings.matches('fullscreen', e) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.toggleFullscreen();
    });

    const paint = () => {
      document.body.classList.toggle('is-fullscreen', this.isFullscreen);
      button.setAttribute('aria-label', this.isFullscreen ? 'Quitter le plein écran' : 'Plein écran');
    };
    document.body.classList.toggle('no-fullscreen', !this.canFullscreen);
    document.addEventListener('fullscreenchange', paint);
    document.addEventListener('webkitfullscreenchange', paint);
    paint();
  }

  private async toggleFullscreen() {
    if (!this.canFullscreen) return;
    try {
      if (this.isFullscreen) {
        await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
        return;
      }
      await (page.requestFullscreen ? page.requestFullscreen({ navigationUI: 'hide' }) : page.webkitRequestFullscreen?.());
    } catch { return; }   // refusé par le navigateur : on reste comme on est
    // Selon le navigateur : bascule en paysage (Android), et Échap garde son rôle de pause (Chrome, Edge)
    (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape').catch(() => {});
    (navigator as KeyboardNavigator).keyboard?.lock?.(['Escape']).catch(() => {});
  }
}

export const screenMode = new ScreenMode();
