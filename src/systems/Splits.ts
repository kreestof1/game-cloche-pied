import type { LevelDef } from '../levels/types';
import { firstReached } from './Checkpoints';
import { decodeTrack, loadGhost, type Marks } from './Ghost';

/**
 * Temps de passage : écart avec le meilleur parcours à chaque cloche et à l'arrivée de la zone. Même référence que le
 * fantôme : le record du parcours en course ; la meilleure traversée de la zone en entraînement, ou tant qu'aucun
 * parcours n'est fini. Purement visuel : aucun effet sur la simulation.
 */
export class Splits {
  /** Passages de cette traversée, en pas depuis l'entrée dans la zone (null : cloche manquée). */
  readonly marks: Marks;
  private ref: { marks: Marks; end: number } | null = null;
  private lead = 0;        // écart déjà acquis à l'entrée dans la zone (course complète)

  /** `zoneStart` : chrono (en pas) à l'entrée dans la zone. */
  constructor(level: LevelDef, levelIndex: number, zoneStart: number, runId: string | null) {
    this.marks = level.checkpoints.map(() => null);
    const run = runId ? loadGhost(runId) : null;
    const best = run?.tracks[levelIndex] ? run : loadGhost(level.id);
    if (!best) return;
    const i = best === run ? levelIndex : 0;
    const points = decodeTrack(best.tracks[i]);       // une position par pas : la longueur est la durée de la zone
    this.ref = { marks: best.marks?.[i] ?? marksFromTrack(level, points), end: points.length };
    if (best === run) this.lead = zoneStart - run.tracks.slice(0, i).reduce((n, t) => n + decodeTrack(t).length, 0);
  }

  /** Cloche `i` atteinte après `ticks` pas dans la zone. Retourne l'écart en pas (négatif : en avance), ou null sans référence. */
  pass(i: number, ticks: number): number | null {
    this.marks[i] = ticks;
    return this.delta(ticks, this.ref?.marks[i]);
  }

  /** Écart à l'arrivée de la zone. */
  finish(ticks: number) { return this.delta(ticks, this.ref?.end); }

  private delta(ticks: number, ref: number | null | undefined) { return ref == null ? null : this.lead + ticks - ref; }
}

/** Fantômes enregistrés avant les temps de passage : on les retrouve dans la trajectoire (arrondie au pixel, donc à un pas près). */
function marksFromTrack(level: LevelDef, points: { x: number; y: number }[]): Marks {
  const marks: Marks = level.checkpoints.map(() => null);
  let index = -1;
  points.forEach((p, n) => {
    for (let i; (i = firstReached(level.checkpoints, index, p.x, p.y)) >= 0; index = i) marks[i] = n + 1;
  });
  return marks;
}
