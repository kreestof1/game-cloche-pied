/**
 * Mesure d'audience anonyme : signale au serveur les étapes atteintes pendant une course complète
 * (départ, cloches, zones, arrivée). Le serveur ne fait qu'ajouter 1 au compteur du jour (voir `api/`).
 *
 * Aucun identifiant, et rien n'est écrit sur l'appareil : chaque étape compte une fois par chargement
 * de page, pour que les redémarrages (touche R) ne passent pas pour des abandons.
 */
const HOST = 'clochepied.jalex.fr';   // ni le développement local, ni les préversions des PR ne comptent
const sent = new Set<string>();

export type Step = 'start' | 'finish' | `zone${number}` | `z${number}-bell${number}`;

export function countStep(step: Step) {
  if (location.hostname !== HOST || sent.has(step)) return;
  sent.add(step);
  try { navigator.sendBeacon('/api/step', step); } catch { /* la mesure ne doit jamais gêner le jeu */ }
}
