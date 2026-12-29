import type { LevelDef, MedalTier } from '../levels/types';

/** De la plus facile à la meilleure. */
const TIERS: MedalTier[] = ['bronze', 'silver', 'gold', 'dev'];

export const MEDAL_NAMES: Record<MedalTier, string> = { bronze: 'Bronze', silver: 'Argent', gold: 'Or', dev: 'Temps du développeur' };
export const medalTexture = (tier: MedalTier) => `medal-${tier}`;

/** Le temps est comparé à la milliseconde, comme les records. */
const reaches = (level: LevelDef, tier: MedalTier, ms: number) => {
  const seconds = level.medals[tier];
  return seconds !== undefined && Math.round(ms) <= Math.round(seconds * 1000);
};

/** Meilleure médaille que vaut ce temps dans la zone, ou null. */
export function medalFor(level: LevelDef, ms: number | null): MedalTier | null {
  return ms === null ? null : [...TIERS].reverse().find(t => reaches(level, t, ms)) ?? null;
}

/** Prochaine médaille à décrocher avec son temps en ms, ou null si toutes sont gagnées. */
export function nextMedal(level: LevelDef, ms: number | null): { tier: MedalTier; ms: number } | null {
  const tier = TIERS.find(t => level.medals[t] !== undefined && (ms === null || !reaches(level, t, ms)));
  return tier ? { tier, ms: level.medals[tier]! * 1000 } : null;
}
