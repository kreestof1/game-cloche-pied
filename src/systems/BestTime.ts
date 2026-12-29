const key = (levelId: string) => `cathedral-run:best:${levelId}`;

export function getBestTime(levelId: string): number | null {
  const v = localStorage.getItem(key(levelId));
  return v ? Number(v) : null;
}

/** Enregistre le temps s'il bat le record. Retourne true si c'est un nouveau record. */
export function saveBestTime(levelId: string, ms: number): boolean {
  const best = getBestTime(levelId);
  if (best === null || Math.round(ms) < best) {
    localStorage.setItem(key(levelId), String(Math.round(ms)));
    return true;
  }
  return false;
}

const splitKey = (levelId: string) => `cathedral-run:bestzone:${levelId}`;

export function getBestZoneTime(levelId: string): number | null {
  const v = localStorage.getItem(splitKey(levelId));
  return v ? Number(v) : null;
}

/** Enregistre le temps d'une zone s'il bat le meilleur temps de zone. Retourne true si c'est le cas. */
export function saveBestZoneTime(levelId: string, ms: number): boolean {
  const best = getBestZoneTime(levelId);
  if (best === null || Math.round(ms) < best) {
    localStorage.setItem(splitKey(levelId), String(Math.round(ms)));
    return true;
  }
  return false;
}
