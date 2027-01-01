// Chargé dans la page : fait avancer le jeu à la main. Les scènes, la simulation et les transitions sont celles du jeu.
import { InputPlayer, InputRecorder, SIM_VERSION } from '/src/systems/Replay.ts';
import { formatDelta, formatTime } from '/src/systems/RunTimer.ts';
import { levels } from '/src/levels/index.ts';

export { InputPlayer, InputRecorder, SIM_VERSION, formatDelta, formatTime, levels };

const game = globalThis.__game;
export const scene = key => game.scene.getScene(key);
export const active = key => game.scene.isActive(key);

game.loop.stop();
let now = performance.now();

/** Avance de `n` images de `ms` millisecondes, sans affichage. */
export function frames(n = 1, ms = 1000 / 60) {
  for (let i = 0; i < n; i++) { now += ms; game.headlessStep(now, ms); }
}

/** Avance jusqu'à ce que `done()` soit vrai ; faux si `limitMs` de temps de jeu n'ont pas suffi. */
export function until(done, limitMs = 10_000, ms = 1000 / 60) {
  for (let t = 0; t < limitMs; t += ms) { if (done()) return true; frames(1, ms); }
  return done();
}

/** Ferme les scènes en cours et lance une zone (ou une rediffusion). */
export function startLevel(data) {
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.sys.settings.key);
  game.scene.start('Game', data);
  frames(1, 0);
}

/** Rejoue une seule zone jusqu'à son arrivée. */
export function replayZone(zone, log, frameMs) {
  const replay = { v: SIM_VERSION, firstLevel: zone, zones: [log], ticks: 0, deaths: 0 };
  startLevel({ levelIndex: zone, practice: true, replay });
  const s = scene('Game');
  until(() => s.transitioning || !active('Game'), 600_000, frameMs);
  return { finished: s.transitioning, ticks: s.timer.ticks, deaths: s.deaths, x: Math.round(s.player?.x ?? -1), y: Math.round(s.player?.y ?? -1) };
}

/** Rejoue une course entière jusqu'à l'écran de résultats. `frameMs(i)` : durée de l'image i. */
export function replayRun(replay, frameMs) {
  startLevel({ levelIndex: 0, practice: false, replay });
  for (let i = 0; i < 200_000 && !active('Results') && !active('Menu'); i++) frames(1, frameMs(i));
  if (!active('Results')) return null;
  const { splits, deaths, recording } = scene('Results').sys.settings.data;
  return { splits: splits.map(ms => Math.round(ms * 60 / 1000)), deaths, recording };
}
