// Touches modifiables : écran de réglage, refus, sauvegarde, et effet en jeu.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { openBrowser } from './browser.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const open = () => browser.newPage(() => {
  const CODES = { Escape: 27, Enter: 13, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, F5: 116, Shift: 16 };
  globalThis.key = (type, k) => { document.body.dispatchEvent(new KeyboardEvent(type, { bubbles: true, key: k, keyCode: CODES[k] ?? k.toUpperCase().charCodeAt(0), cancelable: true })); T.frames(2); };
  globalThis.press = (...keys) => { for (const k of keys) { key('keydown', k); key('keyup', k); } };
  globalThis.text = name => T.scene(name).children.list.filter(o => o.type === 'Text').map(o => o.text).join(' | ');
  globalThis.go = (name, data) => {
    for (const s of __game.scene.getScenes(true)) __game.scene.stop(s.sys.settings.key);
    __game.scene.start(name, data); T.frames(30);
  };
  /** Réaffecte la ligne n (0 = gauche, 1 = droite, 2 = saut, 3 = recommencer, 4 = pause, 5 = son). */
  globalThis.rebind = (row, k) => { go('Controls'); for (let i = 0; i < row; i++) press('ArrowDown'); press('Enter', k); return text('Controls'); };
  globalThis.game = () => T.scene('Game');
});

async function reload(page) {
  await page.reload();
  await page.waitForFunction(() => globalThis.__game?.scene.isActive('Menu'));
  await page.evaluate(async () => { globalThis.T = await import('/tests/harness.js'); });
}

describe('touches', { concurrency: 4 }, () => {
  test('par défaut, toutes les touches d’origine répondent', async () => {
    const page = await open();
    const r = await page.evaluate(() => {
      const moved = k => { go('Game', { levelIndex: 0 }); const x = game().player.x; key('keydown', k); T.frames(10); key('keyup', k); return Math.sign(Math.round(game().player.x - x)); };
      const jumped = k => { go('Game', { levelIndex: 0 }); T.frames(30); key('keydown', k); T.frames(3); key('keyup', k); return game().player.body.velocity.y < 0 || game().timer.state === 'running'; };
      return { left: ['ArrowLeft', 'q', 'a'].map(moved), right: ['ArrowRight', 'd'].map(moved), jump: [' ', 'ArrowUp', 'z', 'w'].map(jumped), help: text('Game') };
    });
    assert.deepEqual(r.left, [-1, -1, -1]);
    assert.deepEqual(r.right, [1, 1]);
    assert.deepEqual(r.jump, [true, true, true, true]);
    assert.match(r.help, /←\/→ ou Q\/D : bouger · Espace\/↑\/Z : sauter · R : recommencer · Échap : pause/);
  });

  test('accès depuis Options, réaffectation, effet en jeu et après rechargement', async () => {
    const page = await open();
    const first = await page.evaluate(() => {
      const out = {};
      go('Options'); for (let i = 0; i < 4; i++) press('ArrowDown'); press('Enter');
      out.opened = T.until(() => T.active('Controls'));
      rebind(1, 'l'); rebind(2, 'k'); rebind(3, 't'); rebind(4, 'p');
      return out;
    });
    assert.ok(first.opened);
    await reload(page);
    const r = await page.evaluate(() => {
      const out = { menu: text('Menu') };
      go('Game', { levelIndex: 0 }); T.frames(40); out.help = text('Game');
      const x = game().player.x;
      press('ArrowRight', ' ', 'r'); T.frames(5); out.oldKeys = game().timer.state;
      key('keydown', 'l'); T.frames(10); key('keyup', 'l'); out.moved = game().player.x - x;
      key('keydown', 'k'); T.frames(3); out.jumped = game().player.body.velocity.y < 0; key('keyup', 'k'); T.frames(60);
      press('p'); out.paused = game().paused; out.pauseText = text('Game');
      press('Escape'); out.resumed = !game().paused; press('Escape'); out.escape = game().paused; press('p');
      press('t'); T.frames(5); out.restarted = game().timer.state;
      return out;
    });
    assert.match(r.menu, /←\/L : bouger · K : sauter · T : recommencer/);
    assert.match(r.help, /P : pause/);
    assert.match(r.help, /Sauter\nK/, 'les panneaux suivent aussi');
    assert.equal(r.oldKeys, 'idle');
    assert.ok(r.moved > 5 && r.jumped);
    assert.ok(r.paused && r.resumed && r.escape, 'Échap met toujours en pause');
    assert.match(r.pauseText, /P : reprendre/);
    assert.equal(r.restarted, 'idle');
    assert.deepEqual(page.errors, []);
  });

  test('conflits, touches refusées, annulation, valeurs par défaut', async () => {
    const page = await open();
    const r = await page.evaluate(() => {
      const muted = () => localStorage.getItem('cloche-pied:muted');
      const out = { taken: rebind(2, 'r'), fKey: rebind(2, 'F5'), menuKey: rebind(3, 'm') };
      const before = muted();
      out.mute = rebind(2, 'n'); out.muteUntouched = muted() === before;
      go('Controls'); press('Enter'); out.waiting = text('Controls'); press('Escape'); out.cancelled = text('Controls'); out.still = T.active('Controls');
      out.stolen = rebind(0, 'z');                       // Z n'est qu'une touche de rechange du saut
      rebind(5, 'j'); press('j'); out.newMute = muted() !== before;
      go('Controls'); press('ArrowUp', 'ArrowUp', 'Enter'); out.reset = text('Controls'); out.stored = localStorage.getItem('cloche-pied:keys');
      return out;
    });
    assert.match(r.taken, /R sert déjà à : recommencer/);
    assert.match(r.fKey, /ne peut pas être utilisée/);
    assert.match(r.menuKey, /M sert déjà dans les menus/);
    assert.match(r.mute, /N sert déjà à : couper le son/);
    assert.ok(r.muteUntouched, 'la touche choisie ne doit pas agir pendant le réglage');
    assert.match(r.waiting, /Appuie sur une touche…/);
    assert.doesNotMatch(r.cancelled, /Appuie/);
    assert.ok(r.still);
    assert.match(r.stolen, /Aller à gauche \| Z \|/);
    assert.match(r.stolen, /Sauter \| Espace · ↑ · W \|/);
    assert.ok(r.newMute);
    assert.match(r.reset, /Aller à gauche \| ← · Q · A \|/);
    assert.match(r.reset, /Touches par défaut rétablies/);
    assert.equal(r.stored, null);
    assert.deepEqual(page.errors, []);
  });

  test('réglage enregistré illisible : touches par défaut', async () => {
    const page = await open();
    await page.evaluate(() => localStorage.setItem('cloche-pied:keys', '{"jump":[],"left":"x","right":[{"code":"a"}]}'));
    await reload(page);
    assert.match(await page.evaluate(() => text('Menu')), /←\/→ ou Q\/D : bouger · Espace\/↑\/Z : sauter/);
  });
});
