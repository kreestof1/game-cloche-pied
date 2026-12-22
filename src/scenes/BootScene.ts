import Phaser from 'phaser';
import { generateTextures } from '../art/textures';

/** Génère les textures cartoon (dessinées par code) puis lance le jeu. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    generateTextures(this);
    // En dev, ?zone=N saute le menu et lance directement la zone
    const direct = import.meta.env.DEV && new URLSearchParams(location.search).has('zone');
    this.scene.start(direct ? 'Game' : 'Menu');
  }
}
