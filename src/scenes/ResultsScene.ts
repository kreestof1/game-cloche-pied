import Phaser from 'phaser';
import { music, sfx } from '../systems/Audio';
import { levels } from '../levels';
import { getBestTime, getBestZoneTime, saveBestTime, saveBestZoneTime } from '../systems/BestTime';
import { medalFor, medalTexture } from '../systems/Medals';
import { formatTime } from '../systems/RunTimer';
import { pad } from '../systems/Gamepad';
import { bindings } from '../systems/KeyBindings';
import { touch } from '../systems/TouchControls';
import type { Recording } from '../systems/Replay';

const FONT = 'system-ui, "Segoe UI", sans-serif';

export interface ResultsData {
  /** Temps cumulés à l'arrivée de chaque zone, à partir de `firstLevel`. */
  splits: number[];
  firstLevel: number;
  deaths: number;
  practice: boolean;
  recording: Recording;
  isReplay: boolean;      // fin d'une rediffusion : aucun temps n'est enregistré
}

/** Écran de résultats : temps de chaque zone, comparaison au meilleur temps, total et record. */
export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results'); }

  create(data: ResultsData) {
    const W = 1280;
    const noRecord = data.practice || data.isReplay;
    const total = data.splits[data.splits.length - 1];
    const zoneTimes = data.splits.map((s, i) => Math.round(s - (data.splits[i - 1] ?? 0)));   // à la ms, comme les records

    // Comparaison avec les meilleurs temps AVANT d'enregistrer ceux-ci
    const rows = zoneTimes.map((t, i) => {
      const lvl = levels[data.firstLevel + i];
      const prev = getBestZoneTime(lvl.id);
      const isBest = !noRecord && saveBestZoneTime(lvl.id, t);
      return { name: lvl.name, time: t, prev, isBest, medal: medalFor(lvl, t) };
    });
    const isRecord = !noRecord && saveBestTime('run', total);
    const best = getBestTime('run');

    music.play('menu');
    if (isRecord) this.time.delayedCall(1100, () => sfx('record'));
    this.cameras.main.fadeIn(400, 0, 0, 0);
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, 720);
    this.add.image(0, 470, 'hillsNear').setOrigin(0).setDisplaySize(W, 200);
    this.add.image(0, 400, 'town').setOrigin(0).setDisplaySize(W, 200).setAlpha(0.8);
    this.add.rectangle(0, 0, W, 720, 0x140f2b, 0.55).setOrigin(0);

    const st = (size: number, color = '#ffffff', thick = Math.round(size / 5)) =>
      ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: thick });

    this.add.text(W / 2, 46, 'Arrivée !', st(64, '#ffd23f')).setOrigin(0.5);

    const rowH = 47;
    const panelH = rows.length * rowH + 150;
    const top = 96;
    this.add.rectangle(W / 2, top + panelH / 2, 860, panelH, 0x2a1f4d, 0.92).setStrokeStyle(6, 0xffd23f);

    const left = W / 2 - 390, right = W / 2 + 390;
    this.add.text(left, top + 26, 'Zone', st(20, '#a99fd6', 3)).setOrigin(0, 0.5);
    this.add.text(right - 190, top + 26, 'Temps', st(20, '#a99fd6', 3)).setOrigin(1, 0.5);
    this.add.text(right, top + 26, 'Meilleur', st(20, '#a99fd6', 3)).setOrigin(1, 0.5);

    const lines: (Phaser.GameObjects.Text | Phaser.GameObjects.Image)[][] = [];
    rows.forEach((r, i) => {
      const y = top + 72 + i * rowH;
      const bestVal = r.prev === null ? r.time : Math.min(r.prev, r.time);
      const delta = r.prev === null ? null : r.time - r.prev;
      const cmp = noRecord ? '' : r.isBest
        ? (r.prev === null ? '★ nouveau' : `★ ${(delta! / 1000).toFixed(2)} s`)
        : delta === 0 ? '= égalé' : `+${(delta! / 1000).toFixed(2)} s`;
      const line: (Phaser.GameObjects.Text | Phaser.GameObjects.Image)[] = [
        this.add.text(left, y, `${data.firstLevel + i + 1}. ${r.name}`, st(28)).setOrigin(0, 0.5),
        this.add.text(right - 190, y, formatTime(r.time), st(28, r.isBest ? '#7dff9a' : '#ffffff')).setOrigin(1, 0.5),
        this.add.text(right, y, data.practice ? '—' : formatTime(bestVal), st(24, '#d9d2f0', 4)).setOrigin(1, 0.5),
      ];
      if (r.medal) line.push(this.add.image(right - 390, y, medalTexture(r.medal)).setScale(0.95));
      if (cmp) line.push(this.add.text(right - 190, y + 22, cmp, st(15, r.isBest ? '#7dff9a' : '#ff9a9a', 3)).setOrigin(1, 0.5));
      lines.push(line);
    });
    // apparition ligne par ligne
    lines.forEach((line, i) => {
      line.forEach(o => o.setAlpha(0));
      this.tweens.add({ targets: line, alpha: 1, delay: 350 + i * 140, duration: 220 });
    });

    const ty = top + 72 + rows.length * rowH + 14;
    this.add.rectangle(W / 2, ty - 24, 780, 3, 0xffd23f, 0.6);
    this.add.text(left, ty + 20, 'Total', st(34, '#ffd23f')).setOrigin(0, 0.5);
    const tt = this.add.text(right, ty + 20, formatTime(total), st(52)).setOrigin(1, 0.5).setAlpha(0);
    this.tweens.add({ targets: tt, alpha: 1, scale: { from: 1.3, to: 1 }, delay: 350 + rows.length * 140 + 150, duration: 300, ease: 'Back.out' });

    const status = data.isReplay ? 'Rediffusion' : data.practice ? 'Entraînement : pas de record'
      : isRecord ? '★ Nouveau record ! ★' : `Record : ${formatTime(best!)}`;
    this.add.text(W / 2, top + panelH + 36, status, st(32, isRecord ? '#7dff9a' : '#ffd23f')).setOrigin(0.5);
    this.add.text(W / 2, top + panelH + 80, `Chutes : ${data.deaths}`, st(26)).setOrigin(0.5);

    // Actions : cliquables ou touchables, avec leur raccourci au clavier
    const setLabels: (() => void)[] = [];
    const button = (x: number, key: string, padKey: 'confirm' | 'watch' | 'back', label: string) => {
      const t = this.add.text(x, 686, '', st(24)).setOrigin(0.5).setPadding(20, 14, 20, 14);
      const setLabel = () => t.setText(touch.active ? label : `${pad.active ? pad.names[padKey] : key} : ${label.toLowerCase()}`);
      setLabel();
      setLabels.push(setLabel);
      return t.setInteractive({ useHandCursor: true });
    };
    const again = button(W / 2 - 340, 'Entrée / Espace', 'confirm', 'Rejouer');
    const watch = button(W / 2 + 20, 'V', 'watch', 'Revoir la course');
    const menu = button(W / 2 + 340, 'M', 'back', 'Menu principal');
    pad.bind(this, { device: () => setLabels.forEach(f => f()) });

    let leaving = false;
    const go = (key: string, replay?: Recording) => {
      if (leaving) return;
      leaving = true;
      sfx('select');
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key, key === 'Game' ? { levelIndex: data.firstLevel, practice: data.practice, replay } : {}));
    };
    const kb = this.input.keyboard!;
    this.time.delayedCall(600, () => {   // évite de sauter l'écran avec un appui encore en cours
      kb.once('keydown-ENTER', () => go('Game'));
      kb.once('keydown-SPACE', () => go('Game'));
      for (const code of bindings.codes('restart')) kb.addKey(code).once('down', () => go('Game'));
      kb.once('keydown-V', () => go('Game', data.recording));
      kb.once('keydown-M', () => go('Menu'));
      pad.bind(this, { confirm: () => go('Game'), restart: () => go('Game'), watch: () => go('Game', data.recording), back: () => go('Menu') });
      again.on('pointerdown', () => go('Game'));
      watch.on('pointerdown', () => go('Game', data.recording));
      menu.on('pointerdown', () => go('Menu'));
    });
  }
}
