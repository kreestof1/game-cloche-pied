import type { LevelDef } from './types';

/**
 * Zone 4 — Les Orgues. Le grand orgue : des tuyaux qui soufflent (colonnes d'air qui portent le joueur, permanentes
 * ou pulsées) et des notes de musique tirées en rythme, qu'il faut sauter ou éviter. Les notes sont à hauteur de
 * pied : on les saute.
 */
export const zone4: LevelDef = {
  id: 'zone4',
  name: 'Les Orgues',
  theme: 'organ',
  medals: { bronze: 50, silver: 32, gold: 24 },   // provisoires : à ajuster sur des temps réels
  width: 5340,
  spawn: { x: 100, y: 520 },
  finish: { x: 5085, y: 120, w: 70, h: 220 },
  platforms: [
    { x: 0, y: 600, w: 720, h: 120 },                                   // départ
    { x: 840, y: 640, w: 140, h: 80, style: 'pipe' },                    // tuyau soufflant (permanent)
    { x: 1050, y: 300, w: 200, h: 420 },                                // balcon haut
    { x: 1400, y: 420, w: 600, h: 300 },                                // « partition » : notes à sauter
    { x: 2130, y: 480, w: 80, h: 240, style: 'pipe' },                  // tuyaux en escalier
    { x: 2260, y: 540, w: 80, h: 180, style: 'pipe' },
    { x: 2400, y: 600, w: 130, h: 120, style: 'pipe' },                  // tuyau soufflant (pulsé)
    { x: 2640, y: 300, w: 300, h: 420 },                                // galerie
    { x: 3120, y: 300, w: 128, move: { axis: 'x', range: 70, period: 3600 } },                 // plateformes mobiles
    { x: 3400, y: 300, w: 128, move: { axis: 'x', range: 70, period: 3600, phase: Math.PI } },
    { x: 3560, y: 300, w: 340, h: 420 },                                // seconde galerie
    { x: 4030, y: 380, w: 96, h: 340, style: 'pipe' },                  // tuyau-relais
    { x: 4240, y: 620, w: 130, h: 100, style: 'pipe' },                  // tuyau soufflant (permanent)
    { x: 4450, y: 340, w: 890, h: 380 },                                // finale : double rangée de notes
  ],
  checkpoints: [
    { x: 1080, y: 300 },
    { x: 2670, y: 300 },
    { x: 3640, y: 300 },
    { x: 4060, y: 380 },
  ],
  hazards: [
    { type: 'updraft', x: 910, y: 640, w: 120, height: 360 },
    { type: 'notes', x: 2060, y: 402, dir: -1, speed: 250, period: 1500, range: 700 },
    { type: 'updraft', x: 2465, y: 600, w: 110, height: 350, period: 3400, on: 2200 },
    { type: 'notes', x: 3560, y: 282, dir: -1, speed: 210, period: 1900, range: 420 },
    { type: 'updraft', x: 4305, y: 620, w: 110, height: 370 },
    { type: 'notes', x: 5340, y: 322, dir: -1, speed: 250, period: 1400, range: 760 },
    { type: 'notes', x: 4450, y: 322, dir: 1, speed: 230, period: 2100, range: 600, offset: 700 },
  ],
  decor: [
    { type: 'sign', x: 240, y: 600, text: 'Les Orgues\nLe souffle te porte !' },
    { type: 'organ', x: 440, y: 600, scale: 1.2 },
    { type: 'candelabra', x: 120, y: 600 }, { type: 'candelabra', x: 700, y: 600 },
    { type: 'sign', x: 1188, y: 300, text: 'Les notes volent\nà hauteur de pied :\nsaute !' },
    { type: 'banner', x: 1100, y: 60 },
    { type: 'organ', x: 1700, y: 420, scale: 1.1 }, { type: 'chandelier', x: 1700, y: 0 },
    { type: 'candelabra', x: 1450, y: 420 },
    { type: 'candelabra', x: 2160, y: 480 }, { type: 'banner', x: 2300, y: 40 },
    { type: 'candelabra', x: 2700, y: 300 }, { type: 'statue', x: 2860, y: 300 },
    { type: 'chandelier', x: 3250, y: 0 }, { type: 'banner', x: 2950, y: 50 },
    { type: 'column', x: 3830, y: 300, scale: 1 }, { type: 'gargoyle', x: 3830, y: 44 },
    { type: 'candelabra', x: 3620, y: 300 },
    { type: 'candelabra', x: 4070, y: 380 },
    { type: 'organ', x: 4800, y: 340, scale: 1.1 },
    { type: 'torch', x: 5000, y: 340 },
    { type: 'portal', x: 5120, y: 340 },
    { type: 'torch', x: 5240, y: 340 },
  ],
};
