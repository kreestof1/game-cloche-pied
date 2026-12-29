import Phaser from 'phaser';
import { SIM_VERSION } from './Replay';

/**
 * Fantôme : trajectoire de la meilleure course, rejouée en transparence. On stocke les positions (et non les entrées),
 * pour l'afficher sans simuler une seconde partie. Purement visuel : aucun effet sur la simulation.
 */
const KEY = 'cathedral-run:ghost:';          // même préfixe que les records : « Effacer les records » l'efface aussi
const ENABLED_KEY = 'cloche-pied:ghost';
const ZERO = 80, MAX_DELTA = 45;             // un écart de -45 à +45 px tient sur un caractère imprimable

/** Passage à chaque cloche d'une zone, en pas depuis l'entrée dans la zone (null : cloche manquée). */
export type Marks = (number | null)[];

/** `ticks` : durée du parcours ou de la zone. `tracks`, `marks` : une trajectoire et ses temps de passage par zone. */
interface GhostData { v: number; ticks: number; tracks: string[]; marks?: Marks[] }

/** Masqué par défaut : à activer dans les Options. Les trajectoires sont enregistrées dans tous les cas. */
export const isGhostEnabled = () => localStorage.getItem(ENABLED_KEY) === '1';
export const toggleGhost = () => localStorage.setItem(ENABLED_KEY, isGhostEnabled() ? '0' : '1');

/** Fantôme enregistré (`id` = 'run' ou identifiant de zone), ou null s'il n'existe pas ou date d'une autre version du jeu. */
export function loadGhost(id: string): GhostData | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY + id) ?? 'null') as GhostData | null;
    return g && g.v === SIM_VERSION && Array.isArray(g.tracks) ? g : null;
  } catch { return null; }
}

/** Garde cette course comme fantôme si elle est plus rapide que l'actuel. */
export function saveGhost(id: string, ticks: number, tracks: string[], marks: Marks[]) {
  const prev = loadGhost(id);
  if (prev && prev.ticks <= ticks) return;
  try { localStorage.setItem(KEY + id, JSON.stringify({ v: SIM_VERSION, ticks, tracks, marks })); }
  catch { /* stockage plein ou bloqué : tant pis pour le fantôme, la course continue */ }
}

/** Enregistre la trajectoire d'une zone, une position par pas : écarts d'une position à l'autre, ou « !x,y; » pour un saut (départ, réapparition). */
export class GhostRecorder {
  private out: string[] = [];
  private x = NaN;
  private y = NaN;

  /** À appeler une fois par pas de chrono. */
  push(px: number, py: number) {
    const x = Math.round(px), y = Math.round(py), dx = x - this.x, dy = y - this.y;
    this.out.push(Math.abs(dx) <= MAX_DELTA && Math.abs(dy) <= MAX_DELTA
      ? String.fromCharCode(ZERO + dx, ZERO + dy) : `!${x},${y};`);
    this.x = x; this.y = y;
  }

  encode() { return this.out.join(''); }
}

interface Point { x: number; y: number }

export function decodeTrack(track: string): Point[] {
  const pts: Point[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < track.length;) {
    if (track[i] === '!') {
      const end = track.indexOf(';', i);
      if (end < 0) break;
      [x, y] = track.slice(i + 1, end).split(',').map(Number);
      i = end + 1;
    } else {
      x += track.charCodeAt(i) - ZERO; y += track.charCodeAt(i + 1) - ZERO;
      i += 2;
    }
    pts.push({ x, y });
  }
  return pts;
}

/** Affiche le fantôme d'une zone. */
export class Ghost {
  private img: Phaser.GameObjects.Image;
  private pts: Point[];

  constructor(scene: Phaser.Scene, track: string) {
    this.pts = decodeTrack(track);
    this.img = scene.add.image(0, 0, 'player').setDepth(4).setAlpha(0.55).setTint(0x9fd8ff).setVisible(false);
  }

  /** `ticks` : pas de chrono écoulés dans la zone. Caché avant le départ et une fois la zone terminée. */
  update(ticks: number) {
    const p = this.pts[ticks - 1], prev = this.pts[ticks - 2];
    this.img.setVisible(!!p);
    if (!p) return;
    this.img.setPosition(p.x, p.y);
    if (prev && prev.x !== p.x) this.img.setFlipX(p.x < prev.x);
  }
}
