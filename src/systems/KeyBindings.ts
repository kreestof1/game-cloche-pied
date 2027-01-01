/**
 * Touches du clavier, modifiables dans Options et gardées en localStorage. Repérées par `keyCode`, comme dans Phaser :
 * c'est la lettre tapée qui compte, pas son emplacement (les touches par défaut conviennent en AZERTY et en QWERTY).
 * Les menus gardent des touches fixes (flèches, Entrée, Échap), pour rester utilisables quels que soient les choix.
 */
const STORAGE = 'cloche-pied:keys';
export const ESCAPE = 27;     // met toujours en pause, en plus de la touche choisie : ne peut pas être réaffectée

export type Action = 'left' | 'right' | 'jump' | 'restart' | 'pause' | 'mute' | 'fullscreen';
interface Key { code: number; name: string }

export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'left', label: 'Aller à gauche' },
  { id: 'right', label: 'Aller à droite' },
  { id: 'jump', label: 'Sauter' },
  { id: 'restart', label: 'Recommencer' },
  { id: 'pause', label: 'Pause' },
  { id: 'mute', label: 'Couper le son' },
  { id: 'fullscreen', label: 'Plein écran' },
];

const letter = (name: string): Key => ({ code: name.charCodeAt(0), name });
const DEFAULTS: Record<Action, Key[]> = {
  left: [{ code: 37, name: '←' }, letter('Q'), letter('A')],
  right: [{ code: 39, name: '→' }, letter('D')],
  jump: [{ code: 32, name: 'Espace' }, { code: 38, name: '↑' }, letter('Z'), letter('W')],
  restart: [letter('R')],
  pause: [{ code: ESCAPE, name: 'Échap' }],
  mute: [letter('N')],
  fullscreen: [letter('F')],
};

const NAMES: Record<string, string> = {
  ' ': 'Espace', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Entrée', Shift: 'Maj',
  Backspace: 'Ret. arr.', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page ↑', PageDown: 'Page ↓',
};

/** Nom affichable d'une touche, ou null si elle ne convient pas au jeu (Ctrl, Alt, Tab, F1… : réservées au navigateur). */
function keyName(e: KeyboardEvent): string | null {
  if (!e.keyCode || e.keyCode === 229 || e.ctrlKey || e.altKey || e.metaKey) return null;
  const name = NAMES[e.key] ?? ([...e.key].length === 1 ? e.key.toUpperCase() : null);
  return name && e.location === KeyboardEvent.DOM_KEY_LOCATION_NUMPAD ? `Pavé ${name}` : name;
}

class KeyBindings {
  private keys = this.load();

  private load(): Record<Action, Key[]> {
    const keys = { ...DEFAULTS };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? '{}') as Partial<Record<Action, Key[]>>;
      for (const { id } of ACTIONS) {
        const list = saved[id];
        if (Array.isArray(list) && list.length && list.every(k => typeof k?.code === 'number' && typeof k.name === 'string')) keys[id] = list;
      }
    } catch { /* réglage illisible : touches par défaut */ }
    return keys;
  }

  codes(a: Action) { return this.keys[a].map(k => k.code); }
  names(a: Action) { return this.keys[a].map(k => k.name); }
  /** Touche principale, pour les textes courts. */
  name(a: Action) { return this.keys[a][0].name; }
  matches(a: Action, e: KeyboardEvent) { return this.codes(a).includes(e.keyCode); }

  /** « ←/→ ou Q/D » */
  get moveText() {
    const l = this.names('left'), r = this.names('right');
    return l.slice(0, Math.min(2, r.length)).map((n, i) => `${n}/${r[i]}`).join(' ou ');
  }
  /** « Espace/↑/Z » */
  get jumpText() { return this.names('jump').slice(0, 3).join('/'); }

  /** La touche enfoncée devient la seule de cette action. Retourne la raison du refus, ou null si c'est fait. */
  assign(a: Action, e: KeyboardEvent): string | null {
    const name = keyName(e), code = e.keyCode;
    if (!name) return 'Cette touche ne peut pas être utilisée';
    if (a === 'restart' && (name === 'M' || name === 'V')) return `${name} sert déjà dans les menus`;
    const next = { ...this.keys, [a]: [{ code, name }] };
    for (const { id, label } of ACTIONS) {
      if (id === a || !next[id].some(k => k.code === code)) continue;
      next[id] = next[id].filter(k => k.code !== code);    // simple touche de rechange ailleurs : elle change d'action
      if (!next[id].length) return `${name} sert déjà à : ${label.toLowerCase()}`;
    }
    this.keys = next;
    this.save(JSON.stringify(next));
    return null;
  }

  reset() { this.keys = { ...DEFAULTS }; this.save(null); }

  private save(v: string | null) {
    try { if (v) localStorage.setItem(STORAGE, v); else localStorage.removeItem(STORAGE); }
    catch { /* stockage indisponible : le choix vaut jusqu'au rechargement */ }
  }
}

export const bindings = new KeyBindings();
