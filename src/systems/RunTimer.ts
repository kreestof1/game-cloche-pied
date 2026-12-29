export type TimerState = 'idle' | 'running' | 'finished';

/** Fréquence de la simulation : toute la logique de jeu (physique, contrôles, pièges, chrono)
 *  avance par pas fixes de 1/60 s, quelle que soit la fréquence de l'écran. */
export const SIM_HZ = 60;
export const STEP_MS = 1000 / SIM_HZ;

/**
 * Chrono de course. Compte des pas de simulation (pas Date.now() ni le delta des images) :
 * mêmes entrées = même temps, à 60 comme à 144 Hz. Démarre au premier input, s'arrête à l'arrivée.
 */
export class RunTimer {
  state: TimerState = 'idle';
  ticks = 0;

  get elapsedMs() { return this.ticks * STEP_MS; }
  set elapsedMs(ms: number) { this.ticks = Math.round(ms / STEP_MS); }

  start() { if (this.state === 'idle') this.state = 'running'; }
  stop() { if (this.state === 'running') this.state = 'finished'; }
  get finished() { return this.state === 'finished'; }
  reset() { this.state = 'idle'; this.ticks = 0; }

  /** Un pas de simulation. */
  tick() { if (this.state === 'running') this.ticks++; }
}

/** Écart en pas, en secondes signées : « −0.42 s », « +1.30 s ». */
export function formatDelta(ticks: number): string {
  const sign = ticks < 0 ? '−' : ticks > 0 ? '+' : '±';
  return `${sign}${(Math.abs(ticks) * STEP_MS / 1000).toFixed(2)} s`;
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(3, '0')}`;
}
