// Manette simulée : menus, pause, et même saut qu'au clavier.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { openBrowser } from './browser.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

/** Page avec une manette et quelques raccourcis globaux : `tap(bouton)`, `hold(bouton, état)`, `text(scène)`. */
async function open() {
  const page = await browser.newPage(() => {
    const pad = globalThis.pad = { id: 'Xbox 360 Controller', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [pad.connected ? pad : null];
    globalThis.hold = (i, on) => { pad.buttons[i] = { pressed: on }; T.frames(3); };
    globalThis.tap = i => { hold(i, true); hold(i, false); };
    globalThis.text = key => T.scene(key).children.list.filter(o => o.type === 'Text').map(o => o.text).join(' | ');
  });
  await page.evaluate(() => { globalThis.game = () => T.scene('Game'); });
  return page;
}
const A = 0, B = 1, Y = 3, VIEW = 8, MENU = 9, UP = 12, DOWN = 13, LEFT = 14;

describe('manette', { concurrency: 4 }, () => {
  test('menus et options', async () => {
    const page = await open();
    const r = await page.evaluate(([A, B, DOWN, LEFT]) => {
      const out = {};
      tap(DOWN); out.main = text('Menu');
      tap(A); out.zones = text('Menu');
      tap(B); tap(DOWN); tap(DOWN); tap(A); out.options = T.until(() => T.active('Options')); T.frames(20);
      const before = text('Options'); tap(LEFT); out.volume = before !== text('Options');
      tap(B); out.back = T.until(() => T.active('Menu')); T.frames(5);
      pad.id = 'DualSense (Vendor: 054c)'; dispatchEvent(new KeyboardEvent('keydown')); T.frames(2); out.keyboard = text('Menu');
      tap(DOWN); out.sony = text('Menu');
      return out;
    }, [A, B, DOWN, LEFT]);
    assert.match(r.main, /▶ Choisir une zone/);
    assert.match(r.main, /A : sauter/);
    assert.match(r.zones, /◀ Retour/);
    assert.ok(r.options && r.volume && r.back);
    assert.match(r.keyboard, /←\/→/);
    assert.match(r.sony, /Croix : sauter/);
    assert.deepEqual(page.errors, []);
  });

  test('pause, reprise, recommencer, débranchement', async () => {
    const page = await open();
    const r = await page.evaluate(([A, B, VIEW, MENU, UP, DOWN]) => {
      const out = {}, play = () => { pad.axes[0] = 1; T.frames(15); pad.axes[0] = 0; T.frames(5); };
      hold(A, true); T.until(() => T.active('Game')); T.frames(40);
      out.noJump = game().timer.state; hold(A, false);
      pad.axes[0] = 0.2; T.frames(10); out.deadZone = game().timer.state;
      play(); out.running = game().timer.state;
      tap(MENU); out.paused = game().paused; tap(DOWN); out.menu = text('Game');
      tap(UP); hold(A, true); T.frames(5); out.resumed = !game().paused && game().player.body.velocity.y >= 0; hold(A, false);
      tap(MENU); tap(B); out.back = !game().paused;
      tap(VIEW); T.frames(5); out.restarted = game().timer.state;
      play(); pad.connected = false; T.frames(3); out.lost = game().paused;
      pad.connected = true; T.frames(2); tap(DOWN); tap(DOWN); tap(A); out.left = T.until(() => T.active('Menu'));
      return out;
    }, [A, B, VIEW, MENU, UP, DOWN]);
    assert.equal(r.noJump, 'idle', 'l’appui du menu ne doit pas faire sauter');
    assert.equal(r.deadZone, 'idle');
    assert.equal(r.running, 'running');
    assert.ok(r.paused);
    assert.match(r.menu, /▶ Recommencer la course/);
    assert.ok(r.resumed, 'A reprend la course sans sauter');
    assert.ok(r.back);
    assert.equal(r.restarted, 'idle');
    assert.ok(r.lost && r.left);
    assert.deepEqual(page.errors, []);
  });

  test('même saut qu’au clavier, court et long', async () => {
    const page = await open();
    const r = await page.evaluate(A => {
      const key = on => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { keyCode: 32, code: 'Space' }));
      const jump = (press, n) => {
        T.startLevel({ levelIndex: 0 }); T.frames(60);
        const y0 = game().player.y; let top = y0;
        press(true);
        for (let i = 0; i < 60; i++) { if (i === n) press(false); T.frames(1); top = Math.min(top, game().player.y); }
        return y0 - top;
      };
      const padJump = on => { pad.buttons[A] = { pressed: on }; };
      return { pad: [jump(padJump, 3), jump(padJump, 40)], keyboard: [jump(key, 3), jump(key, 40)] };
    }, A);
    assert.deepEqual(r.pad, r.keyboard);
    assert.ok(r.pad[0] > 10 && r.pad[0] < r.pad[1] * 0.8, `saut variable : ${r.pad}`);
  });

  test('résultats : revoir, rejouer, menu', async () => {
    const page = await open();
    const r = await page.evaluate(([A, B, Y, MENU, DOWN]) => {
      const finish = () => {
        T.startLevel({ levelIndex: 5, practice: true }); T.frames(5);
        pad.axes[0] = 1; T.frames(5); pad.axes[0] = 0;
        const f = game().level.finish; game().player.respawn(f.x + f.w / 2, f.y + f.h / 2);
        const ok = T.until(() => T.active('Results')); T.frames(60);
        return ok;
      };
      const out = { results: finish(), labels: text('Results') };
      tap(Y); out.replay = T.until(() => T.active('Game')) && !!game().replay;
      finish(); tap(A); out.again = T.until(() => T.active('Game')) && !game().replay;
      finish(); tap(B); out.menu = T.until(() => T.active('Menu'));
      return out;
    }, [A, B, Y, MENU, DOWN]);
    assert.match(r.labels, /Y : revoir la course/);
    assert.ok(r.results && r.replay && r.again && r.menu, JSON.stringify(r));
    assert.deepEqual(page.errors, []);
  });
});
