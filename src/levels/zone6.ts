import type { LevelDef } from './types';

/**
 * Zone 6 — Le Clocher. Dernière ascension : une tour de 2880 px, du pied du beffroi au sommet.
 * Marches et flammes → cloches balançoires → plateformes mobiles → corde et tuyau soufflant → bourrasques au sommet.
 * (y décroît vers le haut ; le joueur part en bas.)
 */
export const zone6: LevelDef = {
  id: 'zone6',
  name: 'Le Clocher',
  theme: 'tower',
  medals: { bronze: 75, silver: 46, gold: 34 },   // provisoires : à ajuster sur des temps réels
  width: 1280,
  height: 2880,
  spawn: { x: 150, y: 2720 },
  finish: { x: 1075, y: 250, w: 70, h: 220 },
  platforms: [
    // murs de la tour
    { x: 0, y: 0, w: 70, h: 2880 },
    { x: 1210, y: 0, w: 70, h: 2880 },
    // 1. les marches (en bas)
    { x: 70, y: 2800, w: 1140, h: 80 },
    { x: 260, y: 2710, w: 160 },
    { x: 500, y: 2620, w: 128, style: 'wood' },
    { x: 740, y: 2530, w: 128, style: 'wood', crumble: true },
    { x: 980, y: 2440, w: 160 },
    { x: 740, y: 2350, w: 128, style: 'wood' },
    { x: 480, y: 2270, w: 128, style: 'wood', crumble: true },
    { x: 130, y: 2200, w: 330 },                                        // palier 1
    // 2. les cloches (balançoires)
    { x: 700, y: 1850, w: 128, style: 'bell', swing: { length: 380, amplitude: 20, period: 3200 } },
    { x: 1000, y: 1750, w: 128, style: 'bell', swing: { length: 380, amplitude: 20, period: 3200, phase: Math.PI / 2 } },
    { x: 700, y: 1650, w: 128, style: 'bell', swing: { length: 380, amplitude: 20, period: 3200, phase: Math.PI } },
    { x: 130, y: 1930, w: 330 },                                        // palier 2
    // 3. plateformes mobiles
    { x: 640, y: 1830, w: 128, move: { axis: 'x', range: 260, period: 4200 } },
    { x: 640, y: 1730, w: 128, move: { axis: 'x', range: 260, period: 4200, phase: Math.PI } },
    { x: 1000, y: 1640, w: 210 },                                       // palier 3
    // 4. la corde puis le tuyau soufflant
    { x: 260, y: 1640, w: 200 },
    { x: 130, y: 1680, w: 130, h: 40, style: 'pipe' },                  // tuyau soufflant (permanent)
    { x: 300, y: 1100, w: 340 },                                        // palier 4 (hauteur du beffroi)
    // 5. le sommet
    { x: 900, y: 600, w: 128, style: 'bell', swing: { length: 440, amplitude: 20, period: 3000 } },
    { x: 1010, y: 930, w: 200 },
    { x: 800, y: 850, w: 96, style: 'wood', crumble: true },            // poutres qui cèdent sous la bourrasque
    { x: 630, y: 770, w: 96, style: 'wood', crumble: true },
    { x: 460, y: 690, w: 96, style: 'wood', crumble: true },
    { x: 130, y: 610, w: 260 },                                         // palier 5
    { x: 560, y: 170, w: 128, style: 'bell', swing: { length: 390, amplitude: 20, period: 3000 } },
    { x: 780, y: 470, w: 430, h: 40 },                                  // le sommet
  ],
  ropes: [
    { x: 640, y: 1000, length: 520, amplitude: 26, period: 2800 },
  ],
  checkpoints: [
    { x: 190, y: 2200 },
    { x: 190, y: 1930 },
    { x: 1050, y: 1640 },
    { x: 400, y: 1100 },
    { x: 180, y: 610 },
  ],
  hazards: [
    { type: 'flame', x: 215, y: 2800, period: 3000, on: 1000 },
    { type: 'flame', x: 360, y: 1930, period: 3000, on: 1000 },
    { type: 'updraft', x: 195, y: 1680, w: 110, height: 680 },
    { type: 'gust', x: 120, y: 560, w: 980, h: 320, dir: 1, period: 4400, on: 2200 },
    { type: 'flame', x: 840, y: 470, period: 3000, on: 1000 },
    { type: 'spikes', x: 930, y: 470, w: 64 },
  ],
  enemies: [
    { type: 'gargoyle', x: 1178, y: 2330, toX: 804, toY: 2350, flight: 1200, period: 2800 },              // vers la marche en bois
    { type: 'imp', x: 290, y: 2200, range: 130, speed: 70 },                                            // palier 1
    { type: 'stone', x: 380, y: 1132, floor: 1640, reach: 170 },                                        // sous le beffroi
    { type: 'gargoyle', x: 1178, y: 800, toX: 590, toY: 1100, flight: 1600, period: 3200, offset: 800 }, // vers le bord du palier 4
    { type: 'gargoyle', x: 102, y: 490, toX: 345, toY: 610, flight: 1100, period: 3000 },                // palier 5
  ],
  decor: [
    { type: 'sign', x: 330, y: 2800, text: 'Le Clocher\nMonte jusqu\'au sommet !' },
    { type: 'torch', x: 100, y: 2800 }, { type: 'torch', x: 1130, y: 2800 },
    { type: 'candelabra', x: 190, y: 2200 }, { type: 'banner', x: 300, y: 2080 },
    { type: 'candelabra', x: 190, y: 1930 }, { type: 'banner', x: 400, y: 1800 },
    { type: 'candelabra', x: 1060, y: 1640 }, { type: 'gargoyle', x: 1150, y: 1640 },
    { type: 'candelabra', x: 470, y: 1100 }, { type: 'banner', x: 600, y: 960 },
    { type: 'candelabra', x: 1100, y: 930 },
    { type: 'candelabra', x: 190, y: 610 }, { type: 'banner', x: 350, y: 400 },
    { type: 'sign', x: 880, y: 470, text: 'Le sommet !\nPlus qu\'un saut…' },
    { type: 'torch', x: 1040, y: 470 },
    { type: 'portal', x: 1110, y: 470 },
    { type: 'torch', x: 1190, y: 470 },
  ],
};
