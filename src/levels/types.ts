export interface PlatformDef {
  x: number; y: number; w: number; // coin haut-gauche (px)
  h?: number;                      // h > 32 : sol (pavés + herbe), sinon corniche en briques
  crumble?: boolean;               // corniche qui s'effondre peu après qu'on a marché dessus (h = 32)
  style?: 'wood' | 'glass' | 'pipe' | 'bell'; // banc en bois, vitre qui se brise (avec crumble), ou tuyau d'orgue
  phase?: PhaseColor;              // plateforme de verre : solide seulement quand sa couleur est éclairée (voir LevelDef.phases)
  /** Plateforme mobile (w = 128, h = 32) : (x, y) = position centrale du mouvement ; oscille de ± range px. */
  move?: { axis: 'x' | 'y'; range: number; period: number; phase?: number };
  /** Plateforme suspendue à des chaînes (w = 128) : (x, y) = point d'attache ; elle se balance en arc, de ± amplitude (°). */
  swing?: { length: number; amplitude: number; period: number; phase?: number };
}

export type Theme = 'outdoor' | 'nave' | 'vitrail' | 'organ' | 'attic' | 'tower';
export type PhaseColor = 'red' | 'blue' | 'gold' | 'green';

export type DecorType =
  | 'torch' | 'banner' | 'column' | 'gargoyle' | 'statue' | 'tree'
  | 'bush' | 'tuft' | 'fountain' | 'sign' | 'portal' | 'pew' | 'candelabra' | 'chandelier' | 'organ' | 'lantern' | 'post' | 'crate';

/** Élément de décor (non collidable). x = centre ; y = point de contact au sol (haut pour `banner`). */
export interface DecorDef {
  type: DecorType; x: number; y: number;
  text?: string;    // pour `sign` ; {bouger}, {sauts} et {saut} = touches choisies (toutes, ou la principale)
  touchText?: string; // pour `sign` : texte affiché à la place sur écran tactile
  padText?: string;   // idem à la manette ; {saut} = nom du bouton de saut
  front?: boolean;  // dessiné devant le joueur
  scale?: number;
}

/** Pièges mortels : le joueur revient au dernier checkpoint. */
export type HazardDef =
  /** Rangée de piques posée sur le sol. x = bord gauche, y = sol, w = multiple de 32. */
  | { type: 'spikes'; x: number; y: number; w: number }
  /** Boule à pointes au bout d'une chaîne. (x, y) = point d'attache ; amplitude en degrés ; période en ms. */
  /** Bourrasque horizontale : pousse le joueur dans la zone (x, y = coin haut-gauche). Sans `period` : permanente. */
  | { type: 'gust'; x: number; y: number; w: number; h: number; dir: 1 | -1; period?: number; on?: number; offset?: number }
  /** Tuyau qui souffle : colonne d'air qui soulève le joueur. (x, y) = centre de la bouche, au sol ; sans `period` : permanent. */
  | { type: 'updraft'; x: number; y: number; w: number; height: number; period?: number; on?: number; offset?: number }
  /** Notes de musique tirées en rythme (mortelles). (x, y) = sortie du tuyau ; `range` = distance parcourue. */
  | { type: 'notes'; x: number; y: number; dir: 1 | -1; speed: number; period: number; range: number; offset?: number }
  | { type: 'flame'; x: number; y: number; period: number; on: number; offset?: number }  // jet de flamme périodique (avertissement 450 ms avant)
  | { type: 'pendulum'; x: number; y: number; length: number; amplitude: number; period: number; phase?: number };

/** Ennemis mortels au contact (voir `entities/Enemies.ts`). */
export type EnemyDef =
  /** Gargouille perchée en (x, y = pied) : crache un boulet en cloche qui retombe en (toX, toY = sol) après `flight` ms (< period). */
  | { type: 'gargoyle'; x: number; y: number; toX: number; toY: number; flight: number; period: number; offset?: number }
  /** Pierre descellée : tremble puis tombe quand le joueur passe à moins de `reach` px. (x, y) = milieu du haut ; `floor` = sol. Revient ensuite. */
  | { type: 'stone'; x: number; y: number; floor: number; reach: number }
  /** Gargouillon : va-et-vient sur le sol `y`, de x à x + range, à `speed` px/s. */
  | { type: 'imp'; x: number; y: number; range: number; speed: number };

/** Corde à saisir (Espace/↑ en l'air près du nœud), qui oscille ; saut pour lâcher avec l'élan. (x, y) = point d'attache. */
export interface RopeDef { x: number; y: number; length: number; amplitude: number; period: number; phase?: number }

export interface CheckpointDef { x: number; y: number } // y = sol

export type MedalTier = 'bronze' | 'silver' | 'gold' | 'dev';

/** Temps à atteindre pour chaque médaille, en secondes. `dev` (temps du développeur) : seulement s'il a été réellement joué. */
export interface MedalTimes { bronze: number; silver: number; gold: number; dev?: number }

export interface LevelDef {
  id: string;
  name: string;
  theme?: Theme;
  medals: MedalTimes;
  /** Cycle de lumière : une couleur à la fois est « éclairée » pendant `interval` ms. */
  phases?: { order: PhaseColor[]; interval: number };
  width: number;
  /** Hauteur du niveau (défaut 720) : au-delà, la caméra défile verticalement. */
  height?: number;
  spawn: { x: number; y: number };
  finish: { x: number; y: number; w: number; h: number };
  platforms: PlatformDef[];
  checkpoints: CheckpointDef[];
  ropes?: RopeDef[];
  hazards: HazardDef[];
  enemies?: EnemyDef[];
  decor: DecorDef[];
}
