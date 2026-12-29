import type { LevelDef } from './types';

/**
 * Zone 5 — La Charpente. Sous la toiture : des cordes à saisir et à lâcher avec l'élan, des poutres qui cèdent,
 * des plateformes suspendues à des chaînes qui se balancent.
 */
export const zone5: LevelDef = {
  id: 'zone5',
  name: 'La Charpente',
  theme: 'attic',
  width: 5640,
  spawn: { x: 100, y: 520 },
  finish: { x: 5415, y: 300, w: 70, h: 220 },
  platforms: [
    { x: 0, y: 600, w: 700, h: 120 },                                          // départ
    { x: 1180, y: 600, w: 320, h: 120 },                                       // après la première corde
    { x: 1600, y: 560, w: 110, crumble: true, style: 'wood' },                 // poutres qui cèdent
    { x: 1790, y: 520, w: 110, crumble: true, style: 'wood' },
    { x: 1980, y: 560, w: 110, crumble: true, style: 'wood' },
    { x: 2170, y: 520, w: 110, crumble: true, style: 'wood' },
    { x: 2350, y: 520, w: 350, h: 200 },                                       // plancher
    { x: 2850, y: 20, w: 128, swing: { length: 440, amplitude: 18, period: 3000 } },                      // balançoires
    { x: 3250, y: 20, w: 128, swing: { length: 440, amplitude: 18, period: 3000, phase: Math.PI } },
    { x: 3560, y: 520, w: 340, h: 200 },                                       // plancher avant les grandes cordes
    { x: 4850, y: 520, w: 790, h: 200 },                                       // porte du clocher
  ],
  ropes: [
    { x: 925, y: 20, length: 460, amplitude: 24, period: 2600 },
    { x: 4150, y: 20, length: 460, amplitude: 26, period: 2600 },
    { x: 4520, y: 20, length: 460, amplitude: 26, period: 2600, phase: Math.PI },
  ],
  checkpoints: [
    { x: 1210, y: 600 },
    { x: 2380, y: 520 },
    { x: 3590, y: 520 },
    { x: 4880, y: 520 },
  ],
  hazards: [
    { type: 'spikes', x: 5050, y: 520, w: 64 },
    { type: 'flame', x: 5220, y: 520, period: 3000, on: 1000 },
  ],
  decor: [
    { type: 'sign', x: 260, y: 600, text: 'La Charpente\nEspace en l\'air :\nsaisir la corde !', touchText: 'La Charpente\n▲ en l\'air :\nsaisir la corde !' },
    { type: 'post', x: 420, y: 600 }, { type: 'crate', x: 560, y: 600 }, { type: 'lantern', x: 480, y: 0 },
    { type: 'candelabra', x: 120, y: 600 },
    { type: 'post', x: 1480, y: 600 }, { type: 'lantern', x: 1300, y: 0 }, { type: 'crate', x: 1250, y: 600 },
    { type: 'lantern', x: 1900, y: 0 }, { type: 'lantern', x: 2100, y: 0 },
    { type: 'sign', x: 2450, y: 520, text: 'Les balançoires\nsuivent leur rythme' },
    { type: 'post', x: 2670, y: 520 }, { type: 'crate', x: 2600, y: 520 }, { type: 'lantern', x: 2560, y: 0 },
    { type: 'candelabra', x: 3600, y: 520 }, { type: 'lantern', x: 3200, y: 0 },
    { type: 'crate', x: 3800, y: 520 }, { type: 'post', x: 3880, y: 520 },
    { type: 'lantern', x: 4320, y: 0 },
    { type: 'candelabra', x: 4900, y: 520 }, { type: 'crate', x: 5130, y: 520 },
    { type: 'torch', x: 5330, y: 520 },
    { type: 'portal', x: 5450, y: 520 },
    { type: 'torch', x: 5570, y: 520 },
  ],
};
