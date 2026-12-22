import type { LevelDef } from './types';
import { zone1 } from './zone1';
import { zone2 } from './zone2';
import { zone3 } from './zone3';
import { zone4 } from './zone4';
import { zone5 } from './zone5';
import { zone6 } from './zone6';

/** Ordre du parcours : le chrono court sans interruption d'une zone à l'autre. */
export const levels: LevelDef[] = [zone1, zone2, zone3, zone4, zone5, zone6];
