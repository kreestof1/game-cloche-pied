// Chargé dans la page par `npm run test:record` : cherche tout seul un chemin jusqu'à l'arrivée d'une zone.
// Méthode : garder un instantané de chaque endroit atteint, repartir de l'un d'eux avec des entrées au hasard, recommencer.
// Les instantanés ne servent qu'à la recherche : chaque résultat est ensuite rejoué par le jeu normal.
import { InputRecorder, levels, scene, startLevel } from './harness.js';

const LEFT = 1, RIGHT = 2, JUMP = 4;
const isVec = v => v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number' && !v.scene;
const FLAGS = ['blocked', 'touching', 'wasTouching', 'checkCollision'];

/** Copie les champs simples d'un objet (nombres, booléens…), ses vecteurs et ses drapeaux de contact. */
function save(o) {
  const simple = {}, nested = {};
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === null || typeof v === 'number' || typeof v === 'boolean') simple[k] = v;
    else if (isVec(v)) nested[k] = { x: v.x, y: v.y };
    else if (FLAGS.includes(k)) nested[k] = { ...v };
  }
  return () => { Object.assign(o, simple); for (const k in nested) Object.assign(o[k], nested[k]); };
}

function snapshot(s) {
  const bodies = [s.player, ...s.movers.map(m => m.image)];
  const restores = bodies.map(b => { const { x, y } = b, body = save(b.body); return () => { b.setPosition(x, y); body(); }; });
  const { coyote, buffer, jumping } = s.player, { simMs, deaths, wasGrounded, lastVy } = s;
  const { current, released, blockedUntil, lastJumpMs, needRelease } = s.ropes;
  const { index, spawn } = s.checkpoints, { state, ticks } = s.timer;
  const stones = s.enemies.stones.map(e => [e, e.startedAt, e.falling]);
  const ledges = s.ledges.map(l => [l, l.state, l.nextAt, l.tile.body.enable]);
  return () => {
    for (const r of restores) r();
    Object.assign(s.player, { coyote, buffer, jumping });
    Object.assign(s, { simMs, deaths, wasGrounded, lastVy });
    Object.assign(s.ropes, { current, released, blockedUntil, lastJumpMs, needRelease });
    Object.assign(s.checkpoints, { index, spawn });
    Object.assign(s.timer, { state, ticks });
    for (const [l, st, at, on] of ledges) { l.state = st; l.nextAt = at; l.tile.body.enable = on; }
    for (const [e, at, falling] of stones) { e.startedAt = at; e.falling = falling; }
    s.phases.update(simMs);
  };
}

function random(seed) {      // mulberry32 : même graine, même recherche
  return () => {
    let t = seed += 0x6d2b79f5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** `dieFirst` : court droit devant jusqu'à une première mort, pour couvrir aussi le retour au checkpoint. */
export function explore(zone, { seed = 1, budgetMs = 20_000, dieFirst = false } = {}) {
  startLevel({ levelIndex: zone, practice: true });
  const s = scene('Game'), rnd = random(seed), tower = !!levels[zone].height;
  let finished = false, died = false;
  const realDie = s.die;
  s.finish = () => { finished = true; };
  s.die = () => { died = true; };
  s.checkpoints.onActivate = () => {};
  s.ghostRecorder.push = () => {};

  const step = (mask, pressed) => s.simStep({ left: !!(mask & LEFT), right: !!(mask & RIGHT), jumpHeld: !!(mask & JUMP), jumpPressed: pressed });
  const cells = new Map(), list = [];
  const progress = () => (s.checkpoints.index + 1) * 10_000 + (tower ? -s.player.y : s.player.x);
  const keep = (parent, moves) => {
    const b = s.player.body, phase = Math.floor((s.simMs % 5100) / 425);
    const key = [s.checkpoints.index, s.player.x >> 5, s.player.y >> 5, Math.round(b.velocity.x / 200), phase, b.blocked.down, s.ropes.attached].join();
    const old = cells.get(key);
    if (old && old.ticks <= s.timer.ticks) return { parent, moves };   // endroit connu : simple maillon du chemin en cours
    const cell = { restore: snapshot(s), parent, moves, ticks: s.timer.ticks, progress: progress(), visits: 0 };
    if (old) list[cell.at = old.at] = cell; else { cell.at = list.length; list.push(cell); }
    cells.set(key, cell);
    return cell;
  };

  // Premier pas vers la droite : le chrono part au pas 1, comme dans les zones suivantes d'une course
  const first = [[RIGHT, 1, false]];
  step(RIGHT, false);
  if (dieFirst) {
    let n = 0;
    while (!died && n++ < 2000) step(RIGHT, false);
    first[0][1] += n;
    died = false;
    realDie.call(s);
  }
  let top = [keep(null, first)], best = null, tries = 0;
  const end = performance.now() + budgetMs;
  while (performance.now() < end) {
    if (tries++ % 200 === 0) top = [...list].sort((a, b) => b.progress - a.progress).slice(0, 150);
    const pool = rnd() < 0.6 ? top : list;
    let from = pool[Math.floor(rnd() * pool.length)];
    for (let i = 0; i < 2; i++) { const c = pool[Math.floor(rnd() * pool.length)]; if (c.visits < from.visits) from = c; }
    from.visits++;
    if (best && from.ticks >= best.ticks) continue;
    from.restore();
    finished = died = false;
    let parent = from;
    for (let m = 0; m < 10 && !finished && !died; m++) {
      const r = rnd(), dir = tower ? (r < 0.42 ? RIGHT : r < 0.84 ? LEFT : 0) : (r < 0.65 ? RIGHT : r < 0.8 ? LEFT : 0);
      const n = 3 + Math.floor(rnd() * 24), jump = rnd() < 0.5 ? JUMP : 0;
      let used = 0;
      while (used < n && !finished && !died) { step(dir | jump, !!jump && used === 0); used++; }
      const moves = [[dir | jump, used, !!jump]];
      if (finished) { if (!best || s.timer.ticks < best.ticks) best = { ticks: s.timer.ticks, parent, moves }; }
      else if (!died) parent = keep(parent, moves);
    }
  }
  delete s.finish;      // rend à la scène ses vraies méthodes, pour pouvoir rejouer le résultat dans la même page
  delete s.die;
  if (!best) return { log: null, tries, cells: list.length, reached: Math.max(...list.map(c => c.progress)) };

  const path = [];
  for (let c = best; c; c = c.parent) path.unshift(...c.moves);
  const rec = new InputRecorder();
  for (const [mask, n, pressed] of path)
    for (let i = 0; i < n; i++) rec.push({ left: !!(mask & LEFT), right: !!(mask & RIGHT), jumpHeld: !!(mask & JUMP), jumpPressed: pressed && i === 0 });
  return { log: rec.encode(), ticks: best.ticks, tries, cells: list.length };
}
