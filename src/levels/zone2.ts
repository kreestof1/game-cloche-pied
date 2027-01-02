import type { LevelDef } from './types';

/**
 * Zone 2 — La Nef. Intérieur de la cathédrale : sauts de précision, bancs en bois,
 * plateformes mobiles, jets de flamme, boules pendulaires, ascension vers le triforium.
 */
export const zone2: LevelDef = {
  id: 'zone2',
  name: 'La Nef',
  theme: 'nave',
  medals: { bronze: 45, silver: 29, gold: 22 },   // provisoires : à ajuster sur des temps réels
  width: 5400,
  spawn: { x: 100, y: 560 },
  finish: { x: 5245, y: 240, w: 70, h: 220 },
  platforms: [
    { x: 0, y: 640, w: 900, h: 80 },                                   // entrée de la nef
    { x: 1050, y: 640, w: 400, h: 80 },                                // allée centrale (flamme + piques)
    { x: 1560, y: 600, w: 96, style: 'wood' },                         // bancs
    { x: 1740, y: 560, w: 96, style: 'wood' },
    { x: 1920, y: 600, w: 96, style: 'wood' },
    { x: 2040, y: 640, w: 160, h: 80 },                                // départ du pont mobile
    { x: 2480, y: 560, w: 128, move: { axis: 'x', range: 200, period: 4200 } }, // plateforme mobile
    { x: 2800, y: 560, w: 750, h: 160 },                               // chœur : boules pendulaires
    { x: 3690, y: 470, w: 128, move: { axis: 'y', range: 130, period: 4600, phase: Math.PI / 2 } }, // ascenseur
    { x: 3830, y: 340, w: 280, h: 40, style: 'wood' },                 // triforium
    { x: 4190, y: 380, w: 96, crumble: true },                         // passerelles fragiles
    { x: 4390, y: 420, w: 96, crumble: true },
    { x: 4590, y: 380, w: 96, crumble: true },
    { x: 4790, y: 460, w: 610, h: 260 },                               // porte du transept
  ],
  checkpoints: [
    { x: 1080, y: 640 },
    { x: 2830, y: 560 },
    { x: 3870, y: 340 },
    { x: 4830, y: 460 },
  ],
  hazards: [
    { type: 'flame', x: 1250, y: 640, period: 3000, on: 1000 },
    { type: 'spikes', x: 1350, y: 640, w: 64 },
    { type: 'pendulum', x: 3100, y: 20, length: 500, amplitude: 18, period: 2600 },
    { type: 'pendulum', x: 3300, y: 20, length: 500, amplitude: 18, period: 2600, phase: Math.PI },
    { type: 'flame', x: 4960, y: 460, period: 3000, on: 1100 },
    { type: 'flame', x: 5100, y: 460, period: 3000, on: 1100, offset: 1500 },
  ],
  enemies: [
    { type: 'stone', x: 600, y: 0, floor: 640, reach: 240 },
  ],
  decor: [
    // entrée
    { type: 'column', x: 330, y: 640, scale: 1.4 }, { type: 'column', x: 640, y: 640, scale: 1.4 },
    { type: 'pew', x: 480, y: 640 }, { type: 'pew', x: 190, y: 640 }, { type: 'pew', x: 780, y: 640 },
    { type: 'chandelier', x: 480, y: 0 },
    { type: 'candelabra', x: 40, y: 640 }, { type: 'candelabra', x: 860, y: 640 },
    { type: 'sign', x: 250, y: 640, text: 'La Nef\nSauts précis !' },
    // allée centrale
    { type: 'candelabra', x: 1060, y: 640 }, { type: 'column', x: 1440, y: 640, scale: 1.4 },
    { type: 'chandelier', x: 1250, y: 0 }, { type: 'banner', x: 1150, y: 70 },
    // bancs
    { type: 'candelabra', x: 1608, y: 600 }, { type: 'candelabra', x: 1968, y: 600 },
    { type: 'chandelier', x: 1800, y: 0 },
    // pont mobile
    { type: 'candelabra', x: 2100, y: 640 }, { type: 'chandelier', x: 2450, y: 0 },
    // chœur
    { type: 'candelabra', x: 2850, y: 560 }, { type: 'statue', x: 3480, y: 560 },
    { type: 'banner', x: 3000, y: 60 }, { type: 'banner', x: 3400, y: 60 },
    // triforium
    { type: 'candelabra', x: 3890, y: 340 }, { type: 'banner', x: 3980, y: 90 },
    { type: 'column', x: 4090, y: 340 }, { type: 'gargoyle', x: 4090, y: 84 },
    { type: 'chandelier', x: 4400, y: 0 },
    // porte du transept
    { type: 'candelabra', x: 4880, y: 460 },
    { type: 'torch', x: 5190, y: 460 },
    { type: 'portal', x: 5280, y: 460 },
    { type: 'torch', x: 5380, y: 460 },
  ],
};
