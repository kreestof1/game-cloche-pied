// `npm run test:record` : régénère les courses de référence (tests/runs.json), environ une demi-minute.
// À lancer après un changement voulu du gameplay, une fois SIM_VERSION incrémenté. Chaque course est vérifiée par le jeu normal.
import { writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const browser = await openBrowser();
const search = async (zone, options = {}) => {
  const page = await browser.newPage();
  const r = await page.evaluate(async ([zone, options]) => {
    const { explore } = await import('/tests/explorer.js');
    const found = explore(zone, options);
    return { ...found, v: T.SIM_VERSION, name: T.levels[zone].name, played: found.log && T.replayZone(zone, found.log, 250) };
  }, [zone, options]);
  await page.context().close();
  if (!r.played?.finished) throw new Error(`${r.name} : ${r.log ? 'chemin non confirmé par le jeu' : `arrivée non trouvée (progression ${r.reached})`}`);
  const { ticks, deaths } = r.played;
  console.log(`${r.name}${options.dieFirst ? ' (avec chute)' : ''} : ${(ticks / 60).toFixed(2)} s, ${deaths} chute(s)`);
  return { v: r.v, run: { zone, ticks, deaths, log: r.log } };
};
try {
  const found = await Promise.all([...[0, 1, 2, 3, 4, 5].map(z => search(z)), search(0, { dieFirst: true })]);
  writeFileSync(new URL('runs.json', import.meta.url), JSON.stringify({ simVersion: found[0].v, runs: found.map(f => f.run) }, null, 2) + '\n');
  console.log('tests/runs.json mis à jour');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
