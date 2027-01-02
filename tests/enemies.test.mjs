// Ennemis, et sécurité des points de réapparition.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { openBrowser } from './browser.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

/** Page où `place(zone, x, y)` pose le joueur, et `steps(n, entrées)` avance la simulation pas à pas. */
async function open() {
  const page = await browser.newPage();
  await page.evaluate(() => {
    globalThis.game = () => T.scene('Game');
    globalThis.place = (zone, x, y) => { T.startLevel({ levelIndex: zone, practice: true }); game().player.respawn(x, y); };
    globalThis.steps = (n, input = {}) => {
      for (let i = 0; i < n; i++) game().simStep({ left: !!input.left, right: !!input.right, jumpHeld: !!input.jump, jumpPressed: !!input.jump && i === 0 });
    };
    globalThis.enemy = (zone, type, n = 0) => T.levels[zone].enemies.filter(e => e.type === type)[n];
  });
  return page;
}

describe('ennemis', { concurrency: 4 }, () => {
  test('aucun danger à rester immobile 10 s au départ et à chaque cloche', async () => {
    const page = await open();
    const unsafe = await page.evaluate(() => {
      const out = [];
      T.levels.forEach((level, z) => [level.spawn, ...level.checkpoints.map(c => ({ x: c.x, y: c.y - 30 }))].forEach((p, i) => {
        place(z, p.x, p.y);
        steps(600);
        if (game().deaths) out.push(`zone ${z + 1}, point ${i} : ${game().deaths} mort(s)`);
      }));
      return out;
    });
    assert.deepEqual(unsafe, []);
  });

  test('pierre : écrase qui s’arrête dessous, pas qui court, et revient', async () => {
    const page = await open();
    const r = await page.evaluate(() => {
      const s = enemy(1, 'stone'), out = {}, stone = () => game().enemies.stones[0];
      place(1, s.x - s.reach - 60, s.floor - 30); steps(60); out.waits = stone().startedAt < 0;
      steps(110, { right: true }); out.runner = game().deaths; out.triggered = stone().startedAt >= 0 && game().player.x > s.x;
      place(1, s.x, s.floor - 30); steps(120); out.idle = game().deaths;
      steps(240); out.back = stone().startedAt < 0 || stone().image.alpha === 1;
      return out;
    });
    assert.deepEqual(r, { waits: true, runner: 0, triggered: true, idle: 1, back: true });
  });

  test('gargouilles : chaque boulet touche son point de chute, une fois par cycle', async () => {
    const page = await open();
    const r = await page.evaluate(() => T.levels[5].enemies.filter(e => e.type === 'gargoyle').map((g, i) => {
      place(5, g.toX, g.toY - 30);
      const s = game(), at = [];
      s.die = () => { if (!at.length || s.simMs - at.at(-1) > 500) at.push(s.simMs); };     // note l'instant, sans réapparaître
      const hold = s.hazards.apply; s.hazards.apply = () => {};                               // sans le vent, pour rester sur place
      steps(Math.ceil(((g.offset ?? 0) + 2 * g.period) * 60 / 1000));
      s.hazards.apply = hold; delete s.die;
      return { i, hits: at.length, inFlight: at.every(t => ((t - (g.offset ?? 0)) % g.period) < g.flight + 20) };
    }));
    assert.equal(r.length, 3);
    for (const g of r) assert.ok(g.hits === 2 && g.inFlight, JSON.stringify(g));
  });

  test('gargouillon : mortel au contact, franchi d’un saut, reste sur son trajet', async () => {
    const page = await open();
    const r = await page.evaluate(() => {
      const d = enemy(2, 'imp'), out = {}, x = () => game().enemies.imps[0].image.x;
      place(2, d.x + d.range / 2, d.y - 30); steps(240); out.touched = game().deaths;
      place(2, 2920, 410); let min = 1e9, max = 0;
      for (let i = 0; i < 600; i++) { steps(1); min = Math.min(min, x()); max = Math.max(max, x()); }
      out.range = [Math.round(min - d.x), Math.round(max - d.x - d.range)];
      // Essaie plusieurs instants de départ : au moins un saut simple doit passer
      out.jumped = false;
      for (let wait = 30; wait < 240 && !out.jumped; wait += 10) {
        place(2, 2920, 410); steps(wait); steps(8, { right: true }); steps(45, { right: true, jump: true });
        out.jumped = !game().deaths && game().player.x > x() + 30;
      }
      return out;
    });
    assert.equal(r.touched, 1);
    assert.ok(Math.abs(r.range[0]) <= 2 && Math.abs(r.range[1]) <= 2, `${r.range}`);
    assert.ok(r.jumped);
  });
});
