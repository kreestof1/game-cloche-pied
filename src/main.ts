import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { installAudio } from './systems/Audio';
import { CreditsScene } from './scenes/CreditsScene';
import { ControlsScene } from './scenes/ControlsScene';
import { OptionsScene } from './scenes/OptionsScene';
import { MenuScene } from './scenes/MenuScene';
import { ResultsScene } from './scenes/ResultsScene';
import { touch } from './systems/TouchControls';
import { pad } from './systems/Gamepad';
import { screenMode } from './systems/ScreenMode';
import { SIM_HZ } from './systems/RunTimer';

installAudio();
touch.install();
screenMode.install();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#7ec8e3',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1400 }, fps: SIM_HZ, debug: false } },
  scene: [BootScene, MenuScene, GameScene, ResultsScene, CreditsScene, OptionsScene, ControlsScene],
});

pad.install(game);

// Debug : accès à l'instance depuis la console (ex. __game.scene.getScene('Game'))
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
