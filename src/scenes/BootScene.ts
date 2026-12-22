import Phaser from 'phaser';
import { generateTextures } from '../art/textures';

/** Génère les textures cartoon (dessinées par code) puis lance le jeu. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    generateTextures(this);
    this.scene.start('Game');
  }
}
