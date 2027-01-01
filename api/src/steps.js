// Étapes acceptées : 'start', 'zone2'…'zone6', 'z1-bell1'… et 'finish' (envoyées par src/systems/Stats.ts)
const STEP = /^(start|finish|zone[2-9]|z[1-9]-bell[1-9])$/;

export const isStep = step => STEP.test(step);

/** Rang d'une étape dans le parcours, pour les afficher dans l'ordre. */
export function stepRank(step) {
  if (step === 'start') return 10;
  if (step === 'finish') return 1000;
  const [, zone, bell = 0] = step.match(/^z(?:one)?(\d)(?:-bell(\d))?$/);
  return Number(zone) * 10 + Number(bell);
}

/** Nom lisible d'une étape. */
export function stepLabel(step) {
  if (step === 'start') return 'Départ (zone 1)';
  if (step === 'finish') return 'Arrivée';
  const [, zone, bell] = step.match(/^z(?:one)?(\d)(?:-bell(\d))?$/);
  return bell ? `  cloche ${bell}` : `Zone ${zone}`;
}
