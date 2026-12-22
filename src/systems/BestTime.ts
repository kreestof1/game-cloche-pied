const key = (levelId: string) => `cathedral-run:best:${levelId}`;

export function getBestTime(levelId: string): number | null {
  const v = localStorage.getItem(key(levelId));
  return v ? Number(v) : null;
}

/** Enregistre le temps s'il bat le record. Retourne true si c'est un nouveau record. */
export function saveBestTime(levelId: string, ms: number): boolean {
  const best = getBestTime(levelId);
  if (best === null || ms < best) {
    localStorage.setItem(key(levelId), String(Math.round(ms)));
    return true;
  }
  return false;
}
