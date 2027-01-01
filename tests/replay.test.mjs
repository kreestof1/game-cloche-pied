// Courses de référence : mêmes entrées = même chrono, au pas près. Un échec signifie que le déroulé d'une course a changé.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { openBrowser } from './browser.mjs';

const { simVersion, runs } = JSON.parse(readFileSync(new URL('runs.json', import.meta.url), 'utf8'));
const course = runs.filter(r => r.deaths === 0);      // une course par zone, dans l'ordre
const HELP = 'Le déroulé de la course a changé. Si c’est voulu : incrémenter SIM_VERSION (Replay.ts), puis `npm run test:record`.';
let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

describe('chrono et physique', { concurrency: 4 }, () => {
  test('les références correspondent à la version de la simulation et couvrent chaque zone', async () => {
    const page = await browser.newPage();
    const { v, count } = await page.evaluate(() => ({ v: T.SIM_VERSION, count: T.levels.length }));
    assert.equal(simVersion, v, 'SIM_VERSION a changé : lancer `npm run test:record`');
    assert.deepEqual(course.map(r => r.zone), Array.from({ length: count }, (_, i) => i));
  });

  for (const run of runs) test(`zone ${run.zone + 1}${run.deaths ? ', avec chute' : ''}`, async () => {
    const page = await browser.newPage();
    const r = await page.evaluate(({ zone, log }) => T.replayZone(zone, log, 250), run);
    assert.deepEqual({ finished: r.finished, ticks: r.ticks, deaths: r.deaths }, { finished: true, ticks: run.ticks, deaths: run.deaths },
      `${HELP} Joueur en (${r.x}, ${r.y}), ${r.ticks} pas au lieu de ${run.ticks}.`);
    assert.deepEqual(page.errors, []);
  });

  // Le chrono ne doit dépendre ni de la fréquence de l'écran, ni des ralentissements
  const screens = { '60 Hz': 'i => 1000 / 60', '144 Hz': 'i => 1000 / 144', 'images irrégulières': 'i => [4, 33, 9, 120, 16, 51][i % 6]' };
  for (const [name, frameMs] of Object.entries(screens)) test(`course complète, ${name}`, async () => {
    const page = await browser.newPage();
    const zones = course.map(r => r.log), ticks = course.reduce((n, r) => n + r.ticks, 0);
    const r = await page.evaluate(([replay, f]) => T.replayRun(replay, (0, eval)(f)), [{ v: simVersion, firstLevel: 0, zones, ticks, deaths: 0 }, frameMs]);
    assert.ok(r, `Arrivée non atteinte. ${HELP}`);
    let sum = 0;
    assert.deepEqual(r.splits, course.map(c => sum += c.ticks), HELP);
    assert.equal(r.recording.ticks, ticks);
    assert.equal(r.deaths, 0);
    assert.deepEqual(r.recording.zones, zones, 'les entrées réenregistrées pendant la rediffusion doivent être identiques');
    assert.deepEqual(page.errors, []);
  });

  test('affichage des temps', async () => {
    const page = await browser.newPage();
    const r = await page.evaluate(() => [T.formatTime(0), T.formatTime(83_456.7), T.formatDelta(-25), T.formatDelta(0), T.formatDelta(78)]);
    assert.deepEqual(r, ['00:00.000', '01:23.456', '−0.42 s', '±0.00 s', '+1.30 s']);
  });
});
