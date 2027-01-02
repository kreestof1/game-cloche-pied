import type { LevelDef } from './types';

/**
 * Zone 3 — Les Vitraux. Le sommet de la nef, à hauteur des verrières. Mécanique : la lumière change de couleur
 * (rouge → bleu → or) et seules les plateformes de verre de la couleur éclairée sont solides. Il faut donc
 * attendre le bon moment, enchaîner avec rythme, traverser des vitres qui se brisent, puis monter à la rosace.
 */
export const zone3: LevelDef = {
  id: 'zone3',
  name: 'Les Vitraux',
  theme: 'vitrail',
  medals: { bronze: 50, silver: 33, gold: 25 },   // provisoires : à ajuster sur des temps réels
  width: 5800,
  spawn: { x: 100, y: 520 },
  finish: { x: 5615, y: 240, w: 70, h: 220 },
  phases: { order: ['red', 'blue', 'gold'], interval: 1700 },
  platforms: [
    { x: 0, y: 600, w: 760, h: 120 },                                   // départ
    // 1. escalier de lumière (rouge → bleu → or → rouge)
    { x: 860, y: 560, w: 128, phase: 'red' },
    { x: 1090, y: 520, w: 128, phase: 'blue' },
    { x: 1320, y: 480, w: 128, phase: 'gold' },
    { x: 1550, y: 440, w: 128, phase: 'red' },
    { x: 1730, y: 440, w: 300, h: 280 },                                // palier
    // 2. traversée : il faut attendre sur chaque vitre que la suivante s'allume
    { x: 2160, y: 440, w: 96, phase: 'blue' },
    { x: 2340, y: 440, w: 96, phase: 'gold' },
    { x: 2520, y: 440, w: 96, phase: 'red' },
    { x: 2700, y: 440, w: 96, phase: 'blue' },
    { x: 2880, y: 440, w: 300, h: 280 },                                // palier
    // 3. vitres qui se brisent
    { x: 3280, y: 440, w: 96, crumble: true, style: 'glass' },
    { x: 3450, y: 400, w: 96, crumble: true, style: 'glass' },
    { x: 3620, y: 440, w: 96, crumble: true, style: 'glass' },
    { x: 3790, y: 400, w: 96, crumble: true, style: 'glass' },
    { x: 3960, y: 440, w: 300, h: 280 },                                // palier (jet de flamme)
    // 4. ascension vers la rosace
    { x: 4410, y: 340, w: 128, move: { axis: 'y', range: 120, period: 4400, phase: Math.PI / 2 } },
    { x: 4560, y: 220, w: 260, h: 500 },                                // balcon de la rosace
    // 5. descente en lumière vers le portail
    { x: 4890, y: 270, w: 112, phase: 'red' },
    { x: 5070, y: 320, w: 112, phase: 'blue' },
    { x: 5250, y: 370, w: 112, phase: 'gold' },
    { x: 5420, y: 460, w: 380, h: 260 },                                // porte du ciel
  ],
  checkpoints: [
    { x: 1770, y: 440 },
    { x: 2920, y: 440 },
    { x: 3990, y: 440 },
    { x: 4600, y: 220 },
    { x: 5450, y: 460 },
  ],
  hazards: [
    { type: 'flame', x: 4120, y: 440, period: 3000, on: 1000 },
    { type: 'spikes', x: 5560, y: 460, w: 64 },
  ],
  enemies: [
    { type: 'imp', x: 3020, y: 440, range: 120, speed: 70 },
  ],
  decor: [
    { type: 'sign', x: 240, y: 600, text: 'Les Vitraux\nSuis la lumière !' },
    { type: 'column', x: 420, y: 600, scale: 1.3 }, { type: 'column', x: 640, y: 600, scale: 1.3 },
    { type: 'candelabra', x: 120, y: 600 }, { type: 'candelabra', x: 720, y: 600 },
    { type: 'banner', x: 530, y: 60 },
    { type: 'candelabra', x: 1800, y: 440 }, { type: 'candelabra', x: 1960, y: 440 },
    { type: 'banner', x: 1880, y: 80 }, { type: 'chandelier', x: 1250, y: 0 },
    { type: 'candelabra', x: 2910, y: 440 }, { type: 'column', x: 3130, y: 440 }, { type: 'gargoyle', x: 3130, y: 184 },
    { type: 'chandelier', x: 3500, y: 0 }, { type: 'banner', x: 2990, y: 70 },
    { type: 'candelabra', x: 3990, y: 440 }, { type: 'statue', x: 4200, y: 440 },
    { type: 'candelabra', x: 4590, y: 220 }, { type: 'candelabra', x: 4780, y: 220 },
    { type: 'banner', x: 4690, y: 20 },
    { type: 'torch', x: 5490, y: 460 },
    { type: 'portal', x: 5660, y: 460 },
    { type: 'torch', x: 5770, y: 460 },
  ],
};
