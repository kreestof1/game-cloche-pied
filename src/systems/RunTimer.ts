export type TimerState = 'idle' | 'running' | 'finished';

/**
 * Chrono de course. Accumule le delta de la scène (pas Date.now()) pour rester
 * cohérent avec la boucle de jeu. Démarre au premier input, s'arrête à l'arrivée.
 */
export class RunTimer {
  state: TimerState = 'idle';
  elapsedMs = 0;

  start() { if (this.state === 'idle') this.state = 'running'; }
  stop() { if (this.state === 'running') this.state = 'finished'; }
  reset() { this.state = 'idle'; this.elapsedMs = 0; }

  update(deltaMs: number) {
    if (this.state === 'running') this.elapsedMs += Math.min(deltaMs, 100);
  }
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(3, '0')}`;
}
