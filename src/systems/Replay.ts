import type { PlayerInput } from '../entities/Player';

/**
 * Version de la simulation. À incrémenter dès qu'un changement modifie le déroulé d'une course à entrées égales
 * (réglages `PLAYER`, physique, pièges, plateformes d'un niveau…) : les anciens enregistrements deviennent illisibles.
 */
export const SIM_VERSION = 2;

/** Course enregistrée, sérialisable en JSON : les entrées de chaque pas suffisent à la rejouer à l'identique. */
export interface Recording {
  v: number;            // SIM_VERSION au moment de l'enregistrement
  firstLevel: number;
  zones: string[];      // entrées de chaque zone à partir de `firstLevel`, voir InputRecorder
  ticks: number;        // chrono final, en pas de simulation
  deaths: number;
}

const LEFT = 1, RIGHT = 2, HELD = 4, PRESSED = 8;
const CODE_A = 65;

/**
 * Enregistre les entrées d'une zone, une par pas. Les pas identiques consécutifs sont regroupés :
 * une lettre (A à P, les 4 booléens) suivie du nombre de pas en base 36. Ex. « A1oC2sO1G9 ».
 */
export class InputRecorder {
  private out = '';
  private mask = -1;
  private count = 0;

  push(i: PlayerInput) {
    const m = (i.left ? LEFT : 0) | (i.right ? RIGHT : 0) | (i.jumpHeld ? HELD : 0) | (i.jumpPressed ? PRESSED : 0);
    if (m === this.mask) { this.count++; return; }
    this.out = this.encode();
    this.mask = m;
    this.count = 1;
  }

  /** Texte de tout ce qui a été enregistré jusqu'ici. */
  encode(): string {
    return this.count ? this.out + String.fromCharCode(CODE_A + this.mask) + this.count.toString(36) : this.out;
  }
}

/** Relit les entrées produites par InputRecorder, un pas à la fois. */
export class InputPlayer {
  private runs: { mask: number; count: number }[];
  private run = 0;
  private used = 0;

  constructor(log: string) {
    this.runs = [...log.matchAll(/([A-P])([0-9a-z]+)/g)].map(m => ({ mask: m[1].charCodeAt(0) - CODE_A, count: parseInt(m[2], 36) }));
  }

  /** Entrées du pas suivant, ou null si l'enregistrement est terminé. */
  next(): PlayerInput | null {
    while (this.run < this.runs.length && this.used >= this.runs[this.run].count) { this.run++; this.used = 0; }
    if (this.run >= this.runs.length) return null;
    this.used++;
    const m = this.runs[this.run].mask;
    return { left: !!(m & LEFT), right: !!(m & RIGHT), jumpHeld: !!(m & HELD), jumpPressed: !!(m & PRESSED) };
  }
}
