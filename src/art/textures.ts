import Phaser from 'phaser';

/** Toutes les textures sont dessinées par code (style cartoon : contour épais, aplats saturés). */
type G = Phaser.GameObjects.Graphics;
type Pt = number[];
type Shape = { c: Pt } | { p: Pt[] };

export const OUT = 0x2a1f4d;
const LW = 4;
const STONE = 0xe6d9b8, STONE_SHADE = 0xc4b48f, STONE_LIGHT = 0xf5eed9, DARK = 0x3b2a63;
const GREEN = 0x5cbf5a, GOLD = 0xffcc33, RED = 0xd94f5c, BLUE = 0x4a6fa5, WOOD = 0x8a5a3c;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}
const pts = (p: Pt[]) => p.map(([x, y]) => ({ x, y }));
function poly(g: G, color: number, p: Pt[], lw = LW) {
  g.fillStyle(color, 1).fillPoints(pts(p), true, true);
  if (lw) g.lineStyle(lw, OUT, 1).strokePoints(pts(p), true, true);
}
function rect(g: G, color: number, x: number, y: number, w: number, h: number, lw = LW) {
  poly(g, color, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw);
}
function circle(g: G, color: number, x: number, y: number, r: number, lw = LW) {
  g.fillStyle(color, 1).fillCircle(x, y, r);
  if (lw) g.lineStyle(lw, OUT, 1).strokeCircle(x, y, r);
}
/** Union de formes avec un seul contour extérieur (nuages, feuillages, silhouettes). */
function union(g: G, color: number, shapes: Shape[], pad = 3) {
  g.fillStyle(OUT, 1).lineStyle(pad * 2, OUT, 1);
  for (const s of shapes) {
    if ('c' in s) g.fillCircle(s.c[0], s.c[1], s.c[2] + pad);
    else { g.fillPoints(pts(s.p), true, true); g.strokePoints(pts(s.p), true, true); }
  }
  g.fillStyle(color, 1);
  for (const s of shapes) {
    if ('c' in s) g.fillCircle(s.c[0], s.c[1], s.c[2]);
    else g.fillPoints(pts(s.p), true, true);
  }
}
/** Points d'une arche gothique (en ogive) de largeur W, naissance à ys, base à yb. */
function arch(xl: number, W: number, ys: number, yb: number, steps = 14): Pt[] {
  const p: Pt[] = [[xl, yb]];
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (Math.PI / 3) * (i / steps);
    p.push([xl + W + W * Math.cos(a), ys + W * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = (5 * Math.PI) / 3 + (Math.PI / 3) * (i / steps);
    p.push([xl + W * Math.cos(a), ys + W * Math.sin(a)]);
  }
  p.push([xl + W, yb]);
  return p;
}

export function generateTextures(scene: Phaser.Scene) {
  // ---------- Joueur ----------
  make(scene, 'player', 32, 48, g => {
    rect(g, RED, 6, 30, 20, 8, 0);                       // écharpe (dessinée sous le corps)
    g.fillStyle(0xffcc33, 1).fillRoundedRect(2, 2, 28, 44, 12);
    g.lineStyle(LW, OUT, 1).strokeRoundedRect(2, 2, 28, 44, 12);
    g.fillStyle(RED, 1).fillRect(4, 29, 24, 7); g.lineStyle(3, OUT, 1).strokeRect(4, 29, 24, 7);
    circle(g, 0xffffff, 12, 16, 5, 2); circle(g, 0xffffff, 23, 16, 5, 2);
    g.fillStyle(OUT, 1).fillCircle(14, 17, 2.5).fillCircle(25, 17, 2.5);
    g.fillStyle(0xff9aa8, 0.8).fillCircle(7, 24, 3).fillCircle(27, 24, 3);
  });

  // ---------- Terrain ----------
  make(scene, 'brick', 64, 32, g => {
    g.fillStyle(STONE, 1).fillRect(0, 0, 64, 32);
    g.fillStyle(STONE_LIGHT, 1).fillRect(0, 0, 64, 3);
    g.fillStyle(0xb9a883, 1);
    g.fillRect(0, 15, 64, 2);                      // joint horizontal
    g.fillRect(31, 0, 2, 15); g.fillRect(0, 17, 2, 15); g.fillRect(62, 17, 2, 15);
  });
  make(scene, 'cobble', 64, 64, g => {
    g.fillStyle(0x9c8d6e, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(0xd9cdb0, 1);
    for (const [row, xs] of [[1, [2, 34]], [22, [18, 50, -14]], [43, [2, 34]]] as [number, number[]][])
      for (const x of xs) g.fillRoundedRect(x, row, 28, 19, 6);
  });

  // ---------- Ciel & fonds ----------
  const sky = scene.textures.createCanvas('sky', 4, 720)!;
  const grad = sky.context.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#4fa8ea'); grad.addColorStop(0.65, '#a9dcf7'); grad.addColorStop(1, '#fff1d0');
  sky.context.fillStyle = grad; sky.context.fillRect(0, 0, 4, 720); sky.refresh();

  make(scene, 'sun', 180, 180, g => {
    g.fillStyle(0xfff3a0, 0.3).fillCircle(90, 90, 88);
    g.fillStyle(0xfff3a0, 0.55).fillCircle(90, 90, 66);
    circle(g, 0xffe066, 90, 90, 44);
  });
  make(scene, 'cloud', 224, 130, g =>
    union(g, 0xffffff, [{ c: [50, 80, 30] }, { c: [92, 58, 40] }, { c: [142, 68, 34] },
      { c: [178, 88, 24] }, { c: [110, 90, 30] }, { c: [64, 92, 22] }]));
  make(scene, 'bird', 28, 16, g => {
    g.lineStyle(3, OUT, 1).strokePoints(pts([[2, 4], [9, 10], [14, 14], [19, 10], [26, 4]]), false);
  });
  make(scene, 'hillsFar', 1280, 260, g => {
    g.fillStyle(0xb5dcf5, 1);
    for (let i = 0; i <= 4; i++) g.fillCircle(320 * i, 330, 170);
  });
  make(scene, 'town', 1280, 200, g => {
    g.fillStyle(0x93a7dc, 1);
    for (let i = 0; i < 16; i++) {
      const h = 50 + ((i * 37) % 5) * 14, x = i * 80 + 8;
      g.fillRect(x, 200 - h, 64, h);
      g.fillTriangle(x - 4, 200 - h, x + 68, 200 - h, x + 32, 200 - h - 34);
    }
    for (const x of [250, 890]) { g.fillRect(x, 60, 28, 140); g.fillTriangle(x - 4, 60, x + 32, 60, x + 14, 0); }
  });
  make(scene, 'hillsNear', 1280, 200, g => {
    for (const pass of [OUT, 0x6fc46c]) {
      g.fillStyle(pass, 1);
      for (let i = 0; i < 4; i++) g.fillCircle(320 * i + 160, 330, 180 + (pass === OUT ? 4 : 0));
    }
    g.fillStyle(0x6fc46c, 1).fillRect(0, 150, 1280, 50);
  });

  // ---------- Façade de la cathédrale (fond lointain) ----------
  make(scene, 'facade', 940, 700, g => {
    for (const tx of [60, 680]) {
      rect(g, STONE, tx, 230, 200, 470);
      poly(g, BLUE, [[tx - 14, 230], [tx + 214, 230], [tx + 100, 20]]);
      for (const ys of [380, 520]) poly(g, DARK, arch(tx + 70, 60, ys, ys + 70));
      rect(g, STONE_SHADE, tx, 660, 200, 40);
    }
    rect(g, STONE, 240, 340, 460, 360);
    poly(g, BLUE, [[226, 340], [714, 340], [470, 170]]);
    rect(g, GOLD, 466, 134, 8, 38, 3); rect(g, GOLD, 456, 144, 28, 8, 3);
    // rosace
    circle(g, STONE_SHADE, 470, 300, 64);
    const cols = [RED, 0x4a9be8, GOLD, GREEN];
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4, a1 = ((i + 1) * Math.PI) / 4;
      g.fillStyle(cols[i % 4], 1).fillTriangle(470, 300, 470 + 52 * Math.cos(a0), 300 + 52 * Math.sin(a0),
        470 + 52 * Math.cos(a1), 300 + 52 * Math.sin(a1));
    }
    g.lineStyle(3, OUT, 1).strokeCircle(470, 300, 52);
    for (let i = 0; i < 8; i++) g.lineBetween(470, 300, 470 + 52 * Math.cos((i * Math.PI) / 4), 300 + 52 * Math.sin((i * Math.PI) / 4));
    circle(g, GOLD, 470, 300, 12, 3);
    // galerie + portail
    for (let x = 262; x < 680; x += 42) poly(g, DARK, arch(x, 24, 398, 406), 3);
    poly(g, STONE_SHADE, arch(372, 196, 570, 700));
    poly(g, DARK, arch(392, 156, 570, 700));
    rect(g, STONE_SHADE, 330, 680, 280, 20);
  });

  // ---------- Décor ----------
  make(scene, 'column', 56, 260, g => {
    rect(g, STONE, 12, 26, 32, 210);
    g.fillStyle(STONE_LIGHT, 1).fillRect(15, 28, 5, 206);
    g.lineStyle(2, 0xb9a883, 1);
    for (const x of [27, 35]) g.lineBetween(x, 30, x, 232);
    rect(g, STONE, 4, 6, 48, 22); rect(g, STONE, 4, 236, 48, 20);
  });
  for (const open of [false, true]) make(scene, open ? 'gargoyleOpen' : 'gargoyle', 64, 68, g => {
    union(g, 0x9a97b0, [{ c: [32, 48, 20] }, { c: [32, 30, 14] },
      { p: [[20, 22], [16, 9], [27, 18]] }, { p: [[44, 22], [48, 9], [37, 18]] },
      { p: [[14, 42], [5, 30], [6, 58]] }, { p: [[50, 42], [59, 30], [58, 58]] }]);
    circle(g, open ? RED : GOLD, 26, 28, 3.5, 1); circle(g, open ? RED : GOLD, 38, 28, 3.5, 1);
    g.fillStyle(OUT, 1).fillCircle(27, 29, 1.5).fillCircle(39, 29, 1.5);
    if (open) g.fillStyle(OUT, 1).fillEllipse(32, 39, 14, 11);
    else g.lineStyle(2, OUT, 1).lineBetween(27, 37, 37, 37);
  });
  make(scene, 'stoneBall', 34, 34, g => {
    circle(g, 0xffb347, 17, 17, 13);     // boulet incandescent : bien visible de nuit
    g.fillStyle(0xfff2b0, 1).fillCircle(12, 12, 4);
    g.lineStyle(2, OUT, 1).lineBetween(18, 20, 24, 15).lineBetween(18, 20, 20, 26);
  });
  make(scene, 'looseStone', 54, 48, g => {
    poly(g, STONE_SHADE, [[4, 2], [50, 2], [47, 30], [36, 44], [18, 44], [7, 30]]);
    g.fillStyle(STONE_LIGHT, 1).fillRect(9, 6, 30, 5);
    g.lineStyle(3, OUT, 1).lineBetween(28, 4, 23, 17).lineBetween(23, 17, 32, 26).lineBetween(32, 26, 27, 38);
  });
  make(scene, 'imp', 50, 44, g => {          // petite gargouille à pattes, tournée vers la droite
    rect(g, 0x7d7a96, 13, 32, 8, 9, 3); rect(g, 0x7d7a96, 28, 32, 8, 9, 3);
    union(g, 0x9a97b0, [{ c: [25, 24, 12] }, { p: [[17, 16], [13, 5], [24, 13]] }, { p: [[33, 16], [37, 5], [27, 13]] }, { p: [[14, 22], [4, 15], [8, 30]] }]);
    circle(g, RED, 25, 21, 3, 1); circle(g, RED, 34, 21, 3, 1);
    g.fillStyle(0xffffff, 1).fillTriangle(25, 29, 29, 29, 27, 34).fillTriangle(30, 29, 34, 29, 32, 34);
  });
  make(scene, 'statue', 80, 190, g => {
    rect(g, STONE, 8, 146, 64, 40);
    g.lineStyle(4, GOLD, 1).strokeCircle(40, 50, 22);
    union(g, 0xece6d4, [{ p: [[24, 72], [56, 72], [66, 148], [14, 148]] }, { c: [40, 52, 15] },
      { p: [[22, 78], [8, 112], [17, 116], [30, 92]] }, { p: [[58, 78], [72, 112], [63, 116], [50, 92]] }]);
    g.fillStyle(OUT, 1).fillCircle(35, 53, 2).fillCircle(45, 53, 2);
  });
  make(scene, 'torch', 36, 90, g => {
    rect(g, WOOD, 14, 40, 8, 48);
    poly(g, GOLD, [[6, 28], [30, 28], [24, 44], [12, 44]]);
  });
  make(scene, 'flame', 30, 46, g => {
    union(g, 0xff8a2a, [{ c: [15, 32, 11] }, { p: [[15, 2], [5, 30], [25, 30]] }], 2);
    g.fillStyle(0xffd24a, 1).fillCircle(15, 34, 6).fillTriangle(15, 16, 9, 34, 21, 34);
  });
  make(scene, 'flameGlow', 80, 80, g => { g.fillStyle(0xffaa33, 1).fillCircle(40, 40, 40); });
  make(scene, 'banner', 48, 110, g => {
    rect(g, GOLD, 0, 2, 48, 8, 3);
    poly(g, RED, [[5, 10], [43, 10], [43, 100], [24, 84], [5, 100]]);
    rect(g, GOLD, 21, 26, 6, 34, 2); rect(g, GOLD, 12, 36, 24, 6, 2);
  });
  make(scene, 'tree', 160, 230, g => {
    rect(g, WOOD, 70, 140, 20, 86);
    union(g, GREEN, [{ c: [80, 72, 48] }, { c: [43, 110, 38] }, { c: [117, 110, 40] }, { c: [80, 122, 42] }]);
    g.fillStyle(0x8ad870, 1).fillCircle(63, 56, 16).fillCircle(101, 92, 12).fillCircle(39, 104, 10);
  });
  make(scene, 'bush', 104, 62, g => {
    union(g, GREEN, [{ c: [26, 42, 20] }, { c: [50, 34, 26] }, { c: [76, 44, 20] }, { c: [50, 48, 20] }]);
    g.fillStyle(0x8ad870, 1).fillCircle(44, 26, 8).fillCircle(20, 36, 5);
  });
  make(scene, 'tuft', 64, 34, g =>
    union(g, GREEN, [{ c: [16, 24, 9] }, { c: [32, 18, 12] }, { c: [48, 24, 9] }]));
  make(scene, 'fountain', 200, 150, g => {
    rect(g, STONE, 94, 52, 12, 52);
    poly(g, STONE, [[70, 50], [130, 50], [120, 66], [80, 66]]);
    poly(g, STONE, [[16, 148], [184, 148], [198, 100], [2, 100]]);
    g.fillStyle(0x6fd3f2, 1).fillEllipse(100, 100, 190, 20);
    g.lineStyle(LW, OUT, 1).strokeEllipse(100, 100, 190, 20);
    g.fillStyle(0xffffff, 0.6).fillEllipse(70, 99, 40, 5);
  });
  make(scene, 'drop', 10, 14, g => {
    poly(g, 0x9ae6ff, [[5, 1], [1, 9], [9, 9]], 2); circle(g, 0x9ae6ff, 5, 9, 4, 2);
  });
  make(scene, 'sign', 160, 120, g => {
    rect(g, WOOD, 72, 70, 16, 48);
    rect(g, 0xd9a866, 2, 2, 156, 72);
    g.lineStyle(2, 0xa87b45, 1); g.lineBetween(6, 26, 154, 26); g.lineBetween(6, 50, 154, 50);
  });
  // ---------- Portail d'arrivée ----------
  make(scene, 'portal', 200, 320, g => {
    poly(g, STONE_SHADE, arch(4, 192, 170, 318));
    poly(g, DARK, arch(26, 148, 170, 318));
    poly(g, 0x6a4fa8, arch(44, 112, 176, 318), 0);
  });
  make(scene, 'portalGlow', 200, 320, g => {
    g.fillStyle(0xffe08a, 1).fillPoints(pts(arch(52, 96, 182, 318)), true, true);
    g.fillStyle(0xffffff, 0.8).fillPoints(pts(arch(70, 60, 190, 318)), true, true);
  });

  // ---------- Pièges & checkpoints ----------
  make(scene, 'spikes', 32, 32, g => {
    poly(g, 0xc9c7de, [[3, 31], [16, 5], [29, 31]], 3);
    g.fillStyle(0xf2f1ff, 1).fillTriangle(10, 27, 16, 11, 16, 27);
  });
  make(scene, 'mace', 72, 72, g => {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5, w = 0.26;
      poly(g, 0xc9c7de, [[36 + 20 * Math.cos(a - w), 36 + 20 * Math.sin(a - w)],
        [36 + 33 * Math.cos(a), 36 + 33 * Math.sin(a)], [36 + 20 * Math.cos(a + w), 36 + 20 * Math.sin(a + w)]], 3);
    }
    circle(g, 0x8e8aa8, 36, 36, 22);
    g.fillStyle(0xd7d5ea, 1).fillCircle(29, 29, 6);
    circle(g, RED, 36, 36, 5, 2);
  });
  make(scene, 'bellStand', 56, 110, g => {
    rect(g, WOOD, 3, 10, 9, 98); rect(g, WOOD, 44, 10, 9, 98);
    rect(g, STONE_SHADE, 0, 102, 16, 8); rect(g, STONE_SHADE, 40, 102, 16, 8);
    rect(g, WOOD, 0, 2, 56, 12);
  });
  for (const [key, color] of [['bellOff', 0x9a97b0], ['bellOn', GOLD]] as [string, number][]) {
    make(scene, key, 34, 46, g => {
      rect(g, WOOD, 13, 0, 8, 8, 3);
      union(g, color, [{ c: [17, 20, 11] }, { p: [[3, 38], [31, 38], [26, 20], [8, 20]] }]);
      g.fillStyle(0xffffff, 0.45).fillRect(10, 18, 4, 12);
      circle(g, color === GOLD ? 0xff9f1c : 0x6d6a85, 17, 41, 3.5, 2);
    });
  }

  // ---------- Zone 2 : la nef ----------
  make(scene, 'flagstone', 64, 64, g => {
    g.fillStyle(0x2f2750, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(0x5d5188, 1);
    for (const [row, xs] of [[1, [2, 34]], [22, [18, 50, -14]], [43, [2, 34]]] as [number, number[]][])
      for (const x of xs) g.fillRoundedRect(x, row, 28, 19, 4);
    g.fillStyle(0x7a6eae, 1);
    for (const [row, xs] of [[1, [2, 34]], [22, [18, 50, -14]], [43, [2, 34]]] as [number, number[]][])
      for (const x of xs) g.fillRect(x + 2, row + 1, 24, 3);
  });
  make(scene, 'plank', 64, 32, g => {
    g.fillStyle(0xb8814f, 1).fillRect(0, 0, 64, 32);
    g.fillStyle(0xd9a866, 1).fillRect(0, 0, 64, 3);
    g.fillStyle(0x8a5a3c, 1).fillRect(0, 15, 64, 2);
    g.fillRect(20, 0, 2, 15); g.fillRect(44, 17, 2, 15);
  });
  make(scene, 'lift', 128, 32, g => {
    rect(g, 0xb8814f, 2, 2, 124, 28);
    g.fillStyle(0xd9a866, 1).fillRect(5, 5, 118, 3);
    rect(g, 0x8e8aa8, 16, 2, 12, 28, 3); rect(g, 0x8e8aa8, 100, 2, 12, 28, 3);
    circle(g, 0xd7d5ea, 22, 16, 2.5, 0); circle(g, 0xd7d5ea, 106, 16, 2.5, 0);
  });
  make(scene, 'vent', 56, 16, g => {
    rect(g, 0x8e8aa8, 2, 4, 52, 11, 3);
    g.fillStyle(OUT, 1).fillRect(10, 8, 36, 3);
  });
  make(scene, 'jet', 56, 130, g => {
    union(g, 0xff8a2a, [{ c: [28, 104, 22] }, { p: [[28, 4], [8, 98], [48, 98]] }, { c: [13, 86, 9] }, { c: [43, 80, 11] }], 3);
    g.fillStyle(0xffd24a, 1).fillCircle(28, 106, 13).fillTriangle(28, 44, 17, 104, 39, 104);
  });
  make(scene, 'pew', 140, 84, g => {
    rect(g, 0x9a6a3a, 8, 6, 124, 42);
    g.lineStyle(3, 0x7a4a2e, 1).lineBetween(14, 20, 126, 20).lineBetween(14, 34, 126, 34);
    rect(g, 0xb8814f, 2, 46, 136, 14);
    rect(g, 0x7a4a2e, 12, 60, 10, 22); rect(g, 0x7a4a2e, 118, 60, 10, 22);
    rect(g, 0x7a4a2e, 0, 2, 10, 58); rect(g, 0x7a4a2e, 130, 2, 10, 58);
  });
  make(scene, 'candelabra', 64, 112, g => {
    poly(g, GOLD, [[14, 110], [50, 110], [42, 94], [22, 94]]);
    rect(g, GOLD, 28, 42, 8, 54); rect(g, GOLD, 8, 38, 48, 7);
    for (const [x, top] of [[10, 22], [32, 12], [54, 22]] as [number, number][]) {
      rect(g, STONE_LIGHT, x - 4, top, 8, 38 - top + 2, 3);
      poly(g, GOLD, [[x - 7, 36], [x + 7, 36], [x + 4, 45], [x - 4, 45]], 3);
    }
  });
  make(scene, 'chandelier', 200, 140, g => {
    rect(g, GOLD, 97, 0, 6, 46, 3);
    g.fillStyle(GOLD, 1).fillEllipse(100, 80, 176, 28);
    g.lineStyle(LW, OUT, 1).strokeEllipse(100, 80, 176, 28);
    for (const x of [28, 64, 100, 136, 172]) rect(g, STONE_LIGHT, x - 4, 52, 8, 28, 3);
    poly(g, GOLD, [[100, 92], [88, 108], [112, 108]]); circle(g, GOLD, 100, 114, 8);
  });
  make(scene, 'ray', 200, 720, g => {
    g.fillStyle(0xfff2b0, 0.14).fillPoints(pts([[70, 0], [130, 0], [200, 720], [0, 720]]), true, true);
    g.fillStyle(0xfff2b0, 0.1).fillPoints(pts([[85, 0], [115, 0], [150, 720], [50, 720]]), true, true);
  });
  const nsky = scene.textures.createCanvas('naveSky', 4, 720)!;
  const ng = nsky.context.createLinearGradient(0, 0, 0, 720);
  ng.addColorStop(0, '#1d1540'); ng.addColorStop(0.6, '#4a2f6e'); ng.addColorStop(1, '#8a4f6e');
  nsky.context.fillStyle = ng; nsky.context.fillRect(0, 0, 4, 720); nsky.refresh();
  make(scene, 'naveWall', 1280, 720, g => {
    g.fillStyle(0x4b3a7a, 0.55).fillRect(0, 590, 1280, 130);          // soubassement
    const glass = [RED, 0x4a9be8, GOLD, GREEN];
    for (let i = 0; i < 4; i++) {
      const xl = 95 + 320 * i, W = 130;
      poly(g, STONE_SHADE, arch(xl - 14, W + 28, 340, 600));
      poly(g, 0x2c4a8a, arch(xl, W, 340, 600), 3);
      for (let k = 0; k < 4; k++) {
        g.fillStyle(glass[(k + i) % 4], 0.9).fillRect(xl + 4 + k * 30, 345, 28, 250);
      }
      g.fillStyle(glass[(i + 2) % 4], 0.95).fillCircle(xl + W / 2, 268, 24);
      g.lineStyle(3, OUT, 1).strokeCircle(xl + W / 2, 268, 24);
      g.lineBetween(xl + 4, 470, xl + W - 4, 470);
    }
  });
  make(scene, 'arcade', 1200, 720, g => {
    const dark = 0x5a4d8a;
    for (let i = 0; i < 3; i++) {
      const xl = 400 * i + 70, W = 330;
      const curve = arch(xl, W, 300, 300).slice(1, -1);
      poly(g, dark, [[xl, 0], [xl + W, 0], ...curve.reverse()]);
    }
    for (let i = 0; i < 3; i++) {
      const x = 400 * i;
      rect(g, 0x6a5c9c, x, 0, 70, 720);
      rect(g, 0x7a6eae, x - 6, 296, 82, 22); rect(g, 0x7a6eae, x - 6, 660, 82, 60);
      g.fillStyle(0x8a7ec0, 1).fillRect(x + 8, 20, 8, 270).fillRect(x + 8, 330, 8, 320);
    }
  });

  // ---------- Zone 3 : les vitraux ----------
  const GLASS: Record<string, number> = { red: 0xe0525f, blue: 0x4a9be8, gold: 0xffcc33, green: 0x5cbf5a, clear: 0xcfeeff };
  for (const [name, color] of Object.entries(GLASS)) {
    make(scene, `glass_${name}`, 32, 32, g => {
      g.fillStyle(color, name === 'clear' ? 0.75 : 0.95).fillRect(0, 0, 32, 32);
      g.fillStyle(0xffffff, 0.38).fillPoints(pts([[4, 2], [12, 2], [2, 14], [2, 8]]), true, true);
      g.fillStyle(0xffffff, 0.2).fillRect(18, 18, 10, 3);
      g.lineStyle(3, OUT, 1).strokeRect(1, 1, 30, 30);
    });
  }
  const vsky = scene.textures.createCanvas('vitrailSky', 4, 720)!;
  const vg = vsky.context.createLinearGradient(0, 0, 0, 720);
  vg.addColorStop(0, '#0f1a4a'); vg.addColorStop(0.55, '#3b2a8a'); vg.addColorStop(1, '#c0508a');
  vsky.context.fillStyle = vg; vsky.context.fillRect(0, 0, 4, 720); vsky.refresh();
  make(scene, 'vitrailWall', 1280, 720, g => {
    const pal = [RED, 0x4a9be8, GOLD, GREEN, 0x9a6ad8];
    for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) {
      g.fillStyle(pal[(i * 7 + j * 13 + ((i * j) % 3)) % 5], 0.32).fillRect(i * 80, j * 60, 80, 60);
    }
    g.lineStyle(4, OUT, 0.8);
    for (let i = 0; i <= 16; i++) g.lineBetween(i * 80, 0, i * 80, 720);
    for (let j = 0; j <= 12; j++) g.lineBetween(0, j * 60, 1280, j * 60);
  });
  make(scene, 'rose', 560, 560, g => {
    const c = 280, cols = [RED, 0x4a9be8, GOLD, GREEN];
    circle(g, STONE_SHADE, c, c, 272);
    const wedge = (r: number, a0: number, a1: number, color: number) => {
      const p: Pt[] = [[c, c]];
      for (let k = 0; k <= 6; k++) { const a = a0 + ((a1 - a0) * k) / 6; p.push([c + r * Math.cos(a), c + r * Math.sin(a)]); }
      poly(g, color, p, 3);
    };
    for (let i = 0; i < 12; i++) wedge(238, (i * Math.PI) / 6, ((i + 1) * Math.PI) / 6, cols[i % 4]);
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * Math.PI) / 6;
      circle(g, cols[(i + 2) % 4], c + 208 * Math.cos(a), c + 208 * Math.sin(a), 20, 3);
    }
    circle(g, STONE, c, c, 120);
    for (let i = 0; i < 8; i++) wedge(104, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4, cols[(i + 1) % 4]);
    circle(g, GOLD, c, c, 38);
    circle(g, RED, c, c, 16, 3);
  });

  // ---------- Zone 4 : les orgues ----------
  make(scene, 'pipeTile', 64, 64, g => {
    g.fillStyle(0xc9c7de, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(0xf2f1ff, 1).fillRect(8, 0, 10, 64);
    g.fillStyle(0x9a97b0, 1).fillRect(46, 0, 18, 64);
    g.fillStyle(0x7e7a9c, 1).fillRect(0, 30, 64, 4);
  });
  make(scene, 'note', 40, 48, g => {
    g.lineStyle(5, OUT, 1).lineBetween(28, 8, 28, 34);
    union(g, 0xff5fa8, [{ c: [18, 36, 10] }, { p: [[28, 6], [38, 14], [38, 24], [28, 16]] }], 3);
    rect(g, OUT, 26, 6, 5, 28, 0);
    g.fillStyle(0xffffff, 0.6).fillCircle(14, 33, 3);
  });
  make(scene, 'horn', 64, 52, g => {
    poly(g, GOLD, [[2, 6], [24, 18], [62, 18], [62, 34], [24, 34], [2, 46]]);
    rect(g, 0x7a4a2e, 50, 14, 12, 24, 3);
    g.fillStyle(OUT, 1).fillEllipse(4, 26, 8, 30);
    g.fillStyle(0xfff2b0, 0.7).fillRect(26, 20, 22, 4);
  });
  make(scene, 'organ', 380, 440, g => {
    const hs = [220, 280, 340, 390, 430, 390, 340, 280, 220];
    hs.forEach((h, i) => {
      const x = 6 + i * 40, top = 436 - h;
      rect(g, i % 2 ? 0xe9d28a : 0xc9c7de, x, top, 36, h - 20);
      g.fillStyle(0xffffff, 0.5).fillRect(x + 5, top + 4, 6, h - 28);
      poly(g, DARK, [[x + 6, top + 34], [x + 30, top + 34], [x + 28, top + 52], [x + 8, top + 52]], 3);
    });
    rect(g, WOOD, 0, 414, 380, 24);
  });
  const osky = scene.textures.createCanvas('organSky', 4, 720)!;
  const og = osky.context.createLinearGradient(0, 0, 0, 720);
  og.addColorStop(0, '#1a1030'); og.addColorStop(0.55, '#4a2850'); og.addColorStop(1, '#c0764a');
  osky.context.fillStyle = og; osky.context.fillRect(0, 0, 4, 720); osky.refresh();
  make(scene, 'organWall', 1280, 720, g => {
    for (let i = 0; i < 32; i++) {
      const h = 220 + ((i * 53) % 7) * 60 + (i % 2) * 30, x = i * 40;
      g.fillStyle(i % 3 === 0 ? 0xe9d28a : 0xc9c7de, 1).fillRect(x + 2, 720 - h, 36, h);
      g.fillStyle(0xffffff, 0.35).fillRect(x + 7, 720 - h, 6, h);
      g.fillStyle(DARK, 0.9).fillRect(x + 8, 720 - h + 34, 24, 16);
      g.lineStyle(3, OUT, 1).strokeRect(x + 2, 720 - h, 36, h);
    }
  });

  // ---------- Zone 5 : la charpente ----------
  const TIMBER = 0x8a5a3c, TIMBER_DARK = 0x5e3d28, TIMBER_LIGHT = 0xb8814f;
  // ---------- Médailles ----------
  const medals: [string, number, number, number][] = [
    ['bronze', 0xd98a4e, 0xf2b98a, BLUE], ['silver', 0xc3cbe0, 0xf2f5ff, BLUE], ['gold', GOLD, 0xfff0a8, RED], ['dev', 0x7ce0e8, 0xe2fdff, 0x9b5fd0],
  ];
  for (const [tier, color, light, ribbon] of medals) {
    make(scene, `medal-${tier}`, 40, 48, g => {
      poly(g, ribbon, [[7, 2], [18, 2], [25, 20], [14, 22]], 3);
      poly(g, ribbon, [[33, 2], [22, 2], [15, 20], [26, 22]], 3);
      circle(g, color, 20, 31, 14, 3.5);
      const star = Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3.8 : 9;
        return [20 + r * Math.cos(a), 31 + r * Math.sin(a)];
      });
      poly(g, light, star, 0);
    });
  }

  make(scene, 'ropeKnot', 34, 34, g => {
    circle(g, 0xd9a866, 17, 17, 12, 4);
    g.lineStyle(2, 0x8a5a3c, 1).strokeCircle(17, 17, 7).lineBetween(8, 12, 26, 22).lineBetween(8, 22, 26, 12);
  });
  const asky = scene.textures.createCanvas('atticSky', 4, 720)!;
  const ag = asky.context.createLinearGradient(0, 0, 0, 720);
  ag.addColorStop(0, '#150f26'); ag.addColorStop(0.6, '#3a2748'); ag.addColorStop(1, '#8a5a4a');
  asky.context.fillStyle = ag; asky.context.fillRect(0, 0, 4, 720); asky.refresh();
  make(scene, 'truss', 1280, 720, g => {
    for (let i = 0; i < 4; i++) {
      const x = i * 320;
      // contrefiche en diagonale, alternée une travée sur deux
      const q: Pt[] = i % 2 ? [[x + 28, 520], [x + 62, 520], [x + 292, 200], [x + 258, 200]] : [[x + 292, 520], [x + 258, 520], [x + 28, 200], [x + 62, 200]];
      poly(g, TIMBER, q, 4);
      rect(g, TIMBER_DARK, x, 0, 40, 720);
    }
    rect(g, TIMBER, 0, 180, 1280, 32); rect(g, TIMBER, 0, 520, 1280, 32);
    g.fillStyle(0xffffff, 0.12);
    for (let i = 0; i < 4; i++) g.fillRect(i * 320 + 6, 0, 6, 720);
  });
  make(scene, 'lantern', 52, 112, g => {
    rect(g, OUT, 25, 0, 3, 34, 0); g.lineStyle(3, OUT, 1).lineBetween(26, 0, 26, 34);
    rect(g, TIMBER_DARK, 10, 30, 32, 8, 3);
    poly(g, 0xffe9a0, [[12, 38], [40, 38], [44, 90], [8, 90]]);
    g.lineStyle(3, OUT, 1).lineBetween(26, 38, 26, 90).lineBetween(10, 64, 42, 64);
    rect(g, TIMBER_DARK, 6, 90, 40, 10, 3);
  });
  make(scene, 'post', 48, 300, g => {
    rect(g, TIMBER, 8, 0, 32, 300);
    g.fillStyle(TIMBER_LIGHT, 1).fillRect(12, 2, 6, 296);
    rect(g, TIMBER_DARK, 0, 0, 48, 16); rect(g, TIMBER_DARK, 0, 284, 48, 16);
  });
  make(scene, 'crate', 80, 80, g => {
    rect(g, TIMBER_LIGHT, 3, 3, 74, 74);
    g.lineStyle(4, TIMBER_DARK, 1).strokeRect(14, 14, 52, 52).lineBetween(14, 14, 66, 66).lineBetween(66, 14, 14, 66);
  });
  make(scene, 'bat', 44, 26, g => {
    union(g, 0x3a2a5e, [{ p: [[22, 10], [2, 2], [8, 14], [14, 14]] }, { p: [[22, 10], [42, 2], [36, 14], [30, 14]] }, { c: [22, 14, 7] }], 2);
    g.fillStyle(0xff6b6b, 1).fillCircle(19, 13, 1.5).fillCircle(25, 13, 1.5);
  });

  // ---------- Zone 6 : le clocher ----------
  make(scene, 'bellSwing', 128, 96, g => {
    rect(g, 0xb8814f, 2, 2, 124, 28);
    g.fillStyle(0xd9a866, 1).fillRect(5, 5, 118, 3);
    rect(g, 0x8e8aa8, 16, 2, 12, 28, 3); rect(g, 0x8e8aa8, 100, 2, 12, 28, 3);
    rect(g, 0x6a4a2e, 56, 30, 16, 8, 3);                                                // support
    union(g, 0xd9a43a, [{ c: [64, 58, 22] }, { p: [[40, 80], [88, 80], [82, 58], [46, 58]] }, { p: [[34, 82], [94, 82], [92, 88], [36, 88]] }], 3);
    g.fillStyle(0xfff2b0, 0.55).fillRect(50, 46, 6, 28);
    circle(g, 0x6a4a2e, 64, 88, 4, 2);
  });
  const tsky = scene.textures.createCanvas('towerSky', 4, 720)!;
  const tg = tsky.context.createLinearGradient(0, 0, 0, 720);
  tg.addColorStop(0, '#0b1030'); tg.addColorStop(0.7, '#25235a'); tg.addColorStop(1, '#4a3a7a');
  tsky.context.fillStyle = tg; tsky.context.fillRect(0, 0, 4, 720); tsky.refresh();
  make(scene, 'towerWall', 256, 256, g => {
    g.fillStyle(0x3a3566, 1).fillRect(0, 0, 256, 256);
    g.fillStyle(0x4a4480, 1);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 64 + (r % 2 ? -32 : 0), y = r * 64;
      g.fillRoundedRect(x + 3, y + 3, 58, 58, 6);
    }
    g.fillStyle(0xffffff, 0.06);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.fillRect(c * 64 + (r % 2 ? -32 : 0) + 6, r * 64 + 5, 50, 4);
  });
  make(scene, 'towerWindows', 1280, 720, g => {
    for (const xl of [140, 860]) {
      poly(g, STONE_SHADE, arch(xl - 14, 262, 440, 700));
      poly(g, 0x0f1a48, arch(xl, 234, 440, 700), 3);
      g.fillStyle(0xffffff, 0.9);
      for (const [x, y, r] of [[xl + 60, 360, 2], [xl + 170, 300, 2.5], [xl + 120, 470, 2], [xl + 40, 560, 2], [xl + 190, 600, 2.5], [xl + 110, 250, 2]] as number[][]) g.fillCircle(x, y, r);
      circle(g, 0xfff2b0, xl + 150, 380, 26, 3);
      g.lineStyle(4, OUT, 1).lineBetween(xl + 117, 440, xl + 117, 700);
    }
  });
}
