import type { LevelDef } from './types';

/**
 * Zone 1 — Parvis & portail. Zone d'apprentissage :
 * courir → sauter → saut variable → enchaîner des sauts → franchir le portail.
 * (Saut max ≈ 150 px de haut, ≈ 220 px de long à plat.)
 */
export const zone1: LevelDef = {
  id: 'zone1',
  name: 'Le Parvis',
  medals: { bronze: 35, silver: 22, gold: 17 },   // provisoires : à ajuster sur des temps réels
  width: 4500,
  spawn: { x: 100, y: 560 },
  finish: { x: 4265, y: 360, w: 70, h: 220 },
  platforms: [
    { x: 0, y: 640, w: 1000, h: 80 },     // parvis
    { x: 1150, y: 640, w: 600, h: 80 },   // cour de la fontaine
    { x: 1850, y: 580, w: 128 },          // escalier
    { x: 2050, y: 520, w: 128, crumble: true },
    { x: 2250, y: 460, w: 128 },
    { x: 2450, y: 460, w: 560, h: 260 },  // terrasse
    { x: 3090, y: 520, w: 96 },           // passage sur les douves
    { x: 3300, y: 560, w: 96, crumble: true },
    { x: 3510, y: 520, w: 96 },
    { x: 3720, y: 580, w: 780, h: 140 },  // approche du portail
  ],
  checkpoints: [
    { x: 1220, y: 640 },  // cour de la fontaine
    { x: 2490, y: 460 },  // terrasse
    { x: 3750, y: 580 },  // après les douves
  ],
  hazards: [
    { type: 'spikes', x: 1560, y: 640, w: 64 },
    { type: 'pendulum', x: 2800, y: 20, length: 420, amplitude: 22, period: 2400 },
    { type: 'spikes', x: 4010, y: 580, w: 64 },
  ],
  decor: [
    // fond d'arbres
    { type: 'tree', x: 70, y: 640 }, { type: 'tree', x: 960, y: 640, scale: 0.9 },
    { type: 'tree', x: 1680, y: 640 }, { type: 'tree', x: 2800, y: 460, scale: 0.85 },
    // parvis : panneaux, torches, porte d'entrée gardée par deux gargouilles
    { type: 'sign', x: 240, y: 640, text: 'Courir\n← →  ou  Q D', touchText: 'Courir\nBoutons ← →', padText: 'Courir\nStick / croix' },
    { type: 'sign', x: 800, y: 640, text: 'Sauter\nEspace / ↑ / Z', touchText: 'Sauter\nBouton ▲', padText: 'Sauter\nBouton {saut}' },
    { type: 'statue', x: 380, y: 640 },
    { type: 'torch', x: 520, y: 640 },
    { type: 'column', x: 600, y: 640 }, { type: 'gargoyle', x: 600, y: 384 },
    { type: 'column', x: 700, y: 640 }, { type: 'gargoyle', x: 700, y: 384 },
    { type: 'banner', x: 650, y: 400 },
    // cour de la fontaine
    { type: 'torch', x: 1170, y: 640 },
    { type: 'fountain', x: 1400, y: 640 },
    { type: 'torch', x: 1700, y: 640 },
    // escalier
    { type: 'torch', x: 1914, y: 580 },
    { type: 'banner', x: 2000, y: 250 },
    // terrasse
    { type: 'sign', x: 2620, y: 460, text: 'Maintiens Espace :\nsaut plus haut', touchText: 'Maintiens ▲ :\nsaut plus haut', padText: 'Maintiens {saut} :\nsaut plus haut' },
    { type: 'statue', x: 2770, y: 460 },
    { type: 'banner', x: 2540, y: 200 },
    // douves
    { type: 'torch', x: 3138, y: 520 }, { type: 'torch', x: 3558, y: 520 },
    // approche du portail
    { type: 'column', x: 3850, y: 580 }, { type: 'gargoyle', x: 3850, y: 324 },
    { type: 'statue', x: 3940, y: 580 },
    { type: 'torch', x: 4130, y: 580 },
    { type: 'portal', x: 4300, y: 580 },
    { type: 'torch', x: 4470, y: 580 },
    // buissons au premier plan
    { type: 'bush', x: 450, y: 646, front: true }, { type: 'tuft', x: 120, y: 646, front: true },
    { type: 'tuft', x: 900, y: 646, front: true }, { type: 'bush', x: 1250, y: 646, front: true },
    { type: 'bush', x: 2550, y: 466, front: true },
    { type: 'tuft', x: 2950, y: 466, front: true }, { type: 'tuft', x: 3880, y: 586, front: true },
    { type: 'bush', x: 4050, y: 586, front: true },
  ],
};
