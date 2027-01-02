import Phaser from 'phaser';
import { Player, type PlayerInput } from '../entities/Player';
import { Enemies } from '../entities/Enemies';
import { levels } from '../levels';
import type { LevelDef } from '../levels/types';
import { Scenery, buildDecor } from '../systems/Scenery';
import { OUT } from '../art/textures';
import { Hazards, CrumblingLedge, MovingPlatform } from '../systems/Hazards';
import { Ropes } from '../systems/Ropes';
import { Phases } from '../systems/Phases';
import { Checkpoints } from '../systems/Checkpoints';
import { RunTimer, formatDelta, formatTime, STEP_MS } from '../systems/RunTimer';
import { music, sfx, toggleMute } from '../systems/Audio';
import { getBestTime } from '../systems/BestTime';
import { InputPlayer, InputRecorder, SIM_VERSION, type Recording } from '../systems/Replay';
import { Ghost, GhostRecorder, isGhostEnabled, loadGhost, saveGhost, type Marks } from '../systems/Ghost';
import { Splits } from '../systems/Splits';
import { countStep, type Step } from '../systems/Stats';
import { screenMode } from '../systems/ScreenMode';
import { pad } from '../systems/Gamepad';
import { ESCAPE, bindings, type Action } from '../systems/KeyBindings';
import { touch } from '../systems/TouchControls';
import type { ResultsData } from './ResultsScene';

const FALL_LIMIT = 700;    // distance de chute max sous le dernier checkpoint avant retour à celui-ci
const FALL_MARGIN = 180;   // chute mortelle sous le bas du niveau
const RUN_ID = 'run'; // le record porte sur le parcours complet
const MAX_FRAME_MS = 250; // au-delà (onglet en arrière-plan, gros ralentissement), le retard n'est pas rattrapé

/** État transmis d'une zone à la suivante : le chrono ne s'arrête qu'à la toute fin. */
interface RunData {
  levelIndex?: number; elapsedMs?: number; deaths?: number; splits?: number[]; practice?: boolean; firstLevel?: number;
  inputLogs?: string[];     // entrées enregistrées dans les zones déjà franchies
  ghostTracks?: string[];   // trajectoires des zones déjà franchies
  splitMarks?: Marks[];     // passages aux cloches des zones déjà franchies
  replay?: Recording;       // rediffusion : les entrées viennent de l'enregistrement, pas du clavier
}

const FONT = 'Arial Black, Arial';

export class GameScene extends Phaser.Scene {
  private level!: LevelDef;
  private levelIndex = 0;
  private startMs = 0;
  private splits: number[] = [];
  private practice = false;       // zone lancée directement (?zone=N en dev) : pas de record
  private transitioning = false;
  private firstLevel = 0;   // zone de départ de cette course (R recommence là, pas forcément à la zone 1)
  private paused = false;
  private wasGrounded = false;
  private lastVy = 0;
  private pauseUi: Phaser.GameObjects.GameObject[] = [];
  private pauseSel = 0;                 // ligne choisie à la manette
  private pauseActions: (() => void)[] = [];
  private scenery!: Scenery;
  private player!: Player;
  private timer = new RunTimer();
  private keys!: Record<Action | 'menu' | 'again', Phaser.Input.Keyboard.Key[]>;
  private hud!: Phaser.GameObjects.Text;
  private deaths = 0;
  private simMs = 0;
  private hazards!: Hazards;
  private enemies!: Enemies;
  private checkpoints!: Checkpoints;
  private movers: MovingPlatform[] = [];
  private ledges: CrumblingLedge[] = [];
  private accMs = 0;            // temps réel pas encore simulé
  private jumpLatch = false;    // appui sur saut vu entre deux pas : jamais perdu, même à 144 Hz
  private recorder = new InputRecorder();
  private inputLogs: string[] = [];
  private replay: Recording | null = null;
  private replayInput: InputPlayer | null = null;
  private ghost: Ghost | null = null;
  private ghostRecorder = new GhostRecorder();
  private ghostTracks: string[] = [];
  private splitMarks: Marks[] = [];
  private liveSplits: Splits | null = null;   // écarts avec le meilleur parcours (pas en rediffusion)
  private zoneStartTicks = 0;   // chrono à l'entrée dans la zone
  private deathY = 900;
  private phases!: Phases;
  private ropes!: Ropes;

  constructor() { super('Game'); }

  init(data: RunData) {
    const q = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('zone')) : 0;
    const fromQuery = q >= 1 ? Math.min(q, levels.length) - 1 : 0;
    this.levelIndex = data.levelIndex ?? fromQuery;
    this.startMs = data.elapsedMs ?? 0;
    this.deaths = data.deaths ?? 0;
    this.splits = data.splits ?? [];
    this.practice = data.practice ?? this.levelIndex > 0;
    this.firstLevel = data.firstLevel ?? this.levelIndex;
    this.inputLogs = data.inputLogs ?? [];
    this.recorder = new InputRecorder();
    this.ghostTracks = data.ghostTracks ?? [];
    this.splitMarks = data.splitMarks ?? [];
    this.ghostRecorder = new GhostRecorder();
    this.replay = data.replay ?? null;
    this.replayInput = this.replay && new InputPlayer(this.replay.zones[this.levelIndex - this.firstLevel] ?? '');
  }

  create() {
    const L = this.level = levels[this.levelIndex];
    this.timer.reset();
    music.play(L.theme ?? 'outdoor');
    this.timer.elapsedMs = this.startMs;
    if (this.startMs > 0) this.timer.start();   // la course continue : le chrono tourne dès l'arrivée
    this.zoneStartTicks = this.timer.ticks;
    this.simMs = 0;
    this.transitioning = false;
    this.paused = false;
    this.pauseUi = [];
    this.movers = [];
    this.ledges = [];
    this.accMs = 0;
    this.jumpLatch = false;
    // La physique n'avance plus seule à chaque image : la scène la fait avancer pas à pas (simStep)
    this.physics.disableUpdate();
    const indoor = !!L.theme && L.theme !== 'outdoor';
    const capColor = L.theme === 'nave' ? 0xc8404f : L.theme === 'vitrail' ? 0x3b6fd0 : L.theme === 'organ' ? 0xc98b3a : L.theme === 'attic' ? 0x6a4a2e : L.theme === 'tower' ? 0xb9a883 : 0x6fc46c; // tapis rouge / bleu / laiton / herbe
    this.phases = new Phases(this, L);

    this.scenery = new Scenery(this, L);
    buildDecor(this, L.decor);

    const H = L.height ?? 720;
    this.deathY = H + FALL_MARGIN;
    this.physics.world.setBounds(0, -400, L.width, H + 1300);
    const ground = this.physics.add.staticGroup();
    const crumbling = this.physics.add.staticGroup();
    const edge = this.add.graphics().setDepth(2);
    for (const p of L.platforms) {
      if (p.phase) continue;                       // géré par Phases
      if (p.crumble) {
        const ledge = new CrumblingLedge(this, p, () => this.simMs);
        this.ledges.push(ledge);
        crumbling.add(ledge.tile);
        continue;
      }
      if (p.move || p.swing) { this.movers.push(new MovingPlatform(this, p)); continue; }
      const h = p.h ?? 32, wood = p.style === 'wood', pipe = p.style === 'pipe', isGround = h > 32 && !wood && !pipe;
      const tex = pipe ? 'pipeTile' : wood ? 'plank' : isGround ? (L.theme === 'attic' ? 'plank' : indoor ? 'flagstone' : 'cobble') : 'brick';
      const tile = this.add.tileSprite(p.x + p.w / 2, p.y + h / 2, p.w, h, tex).setDepth(1);
      this.physics.add.existing(tile, true);
      ground.add(tile);
      if (pipe) {                                    // bouche du tuyau
        edge.fillStyle(0xffcc33, 1).fillRect(p.x, p.y, p.w, 10);
        edge.fillStyle(OUT, 1).fillRect(p.x + 8, p.y + 16, p.w - 16, 6);
        edge.lineStyle(3, OUT, 1).lineBetween(p.x, p.y + 10, p.x + p.w, p.y + 10);
      } else if (isGround) {
        edge.fillStyle(capColor, 1).fillRect(p.x, p.y, p.w, 12);   // tapis rouge / herbe
        if (indoor) edge.fillStyle(GOLD_TRIM, 1).fillRect(p.x, p.y + 9, p.w, 3);
        edge.lineStyle(3, OUT, 1).lineBetween(p.x, p.y + 12, p.x + p.w, p.y + 12);
      } else {
        edge.fillStyle(0x000000, 0.14).fillRect(p.x, p.y + h - 7, p.w, 7);
      }
      edge.lineStyle(4, OUT, 1).strokeRect(p.x, p.y, p.w, h);
    }

    const f = L.finish;
    const goal = this.add.zone(f.x + f.w / 2, f.y + f.h / 2, f.w, f.h);
    this.physics.add.existing(goal, true);

    this.player = new Player(this, L.spawn.x, L.spawn.y).setDepth(5);
    // Fantôme : record du parcours en course ; meilleur passage de la zone en entraînement, ou tant qu'aucun parcours n'est fini.
    // Il repart avec le joueur à chaque zone, donc en phase avec les plateformes mobiles.
    const track = this.replay || !isGhostEnabled() ? undefined
      : (this.practice ? undefined : loadGhost(RUN_ID)?.tracks[this.levelIndex]) ?? loadGhost(L.id)?.tracks[0];
    this.ghost = track ? new Ghost(this, track) : null;
    this.liveSplits = this.replay ? null : new Splits(L, this.levelIndex, this.zoneStartTicks, this.practice ? null : RUN_ID);
    this.physics.add.collider(this.player, ground);
    this.physics.add.collider(this.player, crumbling, (_pl, tile) => {
      if (this.player.body!.touching.down) (tile as Phaser.GameObjects.TileSprite).getData('ledge').step();
    });
    // Arcade emporte déjà le joueur debout sur une plateforme mobile (friction) : pas de transport manuel
    this.physics.add.collider(this.player, this.phases.group);
    for (const m of this.movers) this.physics.add.collider(this.player, m.image);
    this.ropes = new Ropes(this, L);
    this.hazards = new Hazards(this, L);
    this.enemies = new Enemies(this, L);
    this.checkpoints = new Checkpoints(this, L, i => {
      sfx('checkpoint');
      this.count(`z${this.levelIndex + 1}-bell${i + 1}`);
      this.toast('Checkpoint !', this.liveSplits?.pass(i, this.timer.ticks - this.zoneStartTicks) ?? null);
    });
    this.physics.add.overlap(this.player, goal, () => this.finish());

    this.cameras.main.setBounds(0, 0, L.width, H).startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.fadeIn(500, 0, 0, 0);

    const kb = this.input.keyboard!;
    // Échap par événement (et non en sondant l'état) : un appui très bref n'est jamais perdu
    const onEsc = () => {
      if (this.transitioning || this.timer.state === 'finished') return;
      this.setPaused(!this.paused);
    };
    kb.on('keydown-ESC', onEsc);
    touch.show(this.replay ? 'pauseOnly' : 'play', onEsc);
    pad.release();                         // l'appui qui a lancé la course dans le menu ne fait pas sauter
    const inPause = (fn: () => void) => () => { if (this.paused) fn(); };
    const select = (d: number) => inPause(() => {
      this.pauseSel = (this.pauseSel + d + this.pauseActions.length) % this.pauseActions.length;
      sfx('pause');
      this.drawPause();
    });
    pad.bind(this, {
      pause: onEsc,
      restart: () => { if (this.paused) this.leavePause('restart'); else this.restartRun(); },
      up: select(-1), down: select(1),
      confirm: inPause(() => this.pauseActions[this.pauseSel]()),
      back: inPause(() => this.setPaused(false)),
      device: () => { setHelp(); if (this.paused) this.drawPause(); },
      lost: () => { if (!this.paused) onEsc(); },       // manette débranchée ou à plat : la course attend
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { kb.off('keydown-ESC', onEsc); touch.show('hidden'); });
    const { ENTER, SPACE, M } = Phaser.Input.Keyboard.KeyCodes;
    const keys = (codes: number[]) => codes.map(c => kb.addKey(c));
    const action = (a: Action) => keys(bindings.codes(a));
    this.keys = {
      left: action('left'), right: action('right'), jump: action('jump'), restart: action('restart'), pause: action('pause'),
      mute: action('mute'), fullscreen: action('fullscreen'), menu: keys([M]), again: keys([ENTER, SPACE]),
    };
    for (const k of this.keys.pause) if (k.keyCode !== ESCAPE) k.on('down', onEsc);   // Échap reste toujours branché ci-dessus

    const style = { fontFamily: FONT, fontSize: '40px', color: '#fff', stroke: '#2a1f4d', strokeThickness: 8 };
    const small = { ...style, fontSize: '22px', strokeThickness: 5 };
    this.hud = this.add.text(24, 16, '', style).setScrollFactor(0).setDepth(10);
    const best = getBestTime(RUN_ID);
    this.add.text(24, 68, this.replay ? 'Rediffusion' : this.practice ? 'Entraînement (pas de record)' : best ? `Record ${formatTime(best)}` : 'Pas encore de record', small)
      .setScrollFactor(0).setDepth(10);
    this.add.text(24, 98, `Zone ${this.levelIndex + 1}/${levels.length} · ${L.name}`, { ...small, fontSize: '18px', color: '#ffe9a0' })
      .setScrollFactor(0).setDepth(10);
    const help = this.add.text(1256, 16, '', { ...style, fontSize: '16px', strokeThickness: 4 }).setOrigin(1, 0).setScrollFactor(0).setDepth(10);
    const setHelp = () => help.setText(touch.active ? '' : pad.active
      ? `Stick ou croix : bouger · ${pad.names.confirm} : sauter · ${pad.names.restart} : recommencer · ${pad.names.pause} : pause`
      : `${bindings.moveText} : bouger · ${bindings.jumpText} : sauter · ${bindings.name('restart')} : recommencer · ${bindings.name('pause')} : pause · ${bindings.name('fullscreen')} : plein écran · ${bindings.name('mute')} : son`);
    setHelp();

    this.zoneTitle(`Zone ${this.levelIndex + 1}`, L.name);
    if (this.levelIndex > 0) this.count(`zone${this.levelIndex + 1}`);
  }

  /** Mesure d'audience : courses complètes seulement, ni entraînement ni rediffusion. */
  private count(step: Step) { if (!this.practice && !this.replay) countStep(step); }

  update(_t: number, dt: number) {
    const k = this.keys;
    // Toutes les touches sont lues : un appui laissé de côté compterait à l'image suivante
    const justDown = (list: Phaser.Input.Keyboard.Key[]) => list.filter(x => Phaser.Input.Keyboard.JustDown(x)).length > 0;
    const isDown = (list: Phaser.Input.Keyboard.Key[]) => list.some(x => x.isDown);
    if (this.paused) {
      if (justDown(k.restart)) this.leavePause('restart');
      else if (justDown(k.menu)) this.leavePause('menu');
      return;
    }
    if (justDown(k.restart)) { this.restartRun(); return; }
    if (this.transitioning) return;

    if (this.timer.state === 'finished') {
      if (justDown(k.again)) this.restartRun();
      return;
    }

    if (screenMode.rotatePrompt) { this.setPaused(true); return; }   // appareil en portrait : la course attend

    if (justDown(k.jump)) this.jumpLatch = true;
    if (touch.takeJumpPress()) this.jumpLatch = true;
    if (pad.takeJumpPress()) this.jumpLatch = true;
    const held = {
      left: isDown(k.left) || touch.left || pad.left,
      right: isDown(k.right) || touch.right || pad.right,
      jumpHeld: isDown(k.jump) || touch.jumpHeld || pad.jumpHeld,
    };

    // Pas fixes de 1/60 s : 0, 1 ou plusieurs pas selon le temps écoulé depuis l'image précédente
    this.accMs += Math.min(dt, MAX_FRAME_MS);
    while (this.accMs >= STEP_MS && !this.transitioning && !this.timer.finished) {
      this.accMs -= STEP_MS;
      const input = this.replayInput ? this.replayInput.next() : { ...held, jumpPressed: this.jumpLatch };
      if (!input) {      // entrées épuisées avant l'arrivée : l'enregistrement ne correspond pas à cette version du jeu
        console.warn('Rediffusion interrompue : entrées épuisées avant l\'arrivée');
        this.scene.start('Menu');
        return;
      }
      this.recorder.push(input);
      this.simStep(input);
      this.jumpLatch = false;
    }

    this.scenery.update(this.cameras.main);
    this.ghost?.update(this.timer.ticks - this.zoneStartTicks);
    this.hud.setText(formatTime(this.timer.elapsedMs) + (this.deaths ? `  ☠${this.deaths}` : ''));
  }

  /** Un pas de simulation : physique puis logique de jeu, toujours avec la même durée STEP_MS. */
  private simStep(input: PlayerInput) {
    this.physics.world.singleStep();
    if (this.transitioning) return;           // arrivée touchée pendant ce pas

    if (this.timer.state === 'idle' && (input.left || input.right || input.jumpPressed)) {
      this.timer.start();
      this.count('start');
    }
    this.timer.tick();
    this.simMs += STEP_MS;
    for (const m of this.movers) m.update(this.simMs, STEP_MS);
    for (const l of this.ledges) l.update();
    this.phases.update(this.simMs);
    this.hazards.update(this.simMs);
    this.enemies.update(this.simMs, this.player.x, this.player.y);
    // suspendu à une corde : le joueur suit le nœud, sinon contrôles normaux
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const wasGrounded = this.wasGrounded, fallV = this.lastVy, wasRoped = this.ropes.attached;
    if (!this.ropes.update(this.simMs, this.player, input.jumpPressed, input.jumpHeld)) {
      if (this.player.updateControls(STEP_MS, input)) sfx('jump');
    }
    if (this.ropes.attached !== wasRoped) sfx(this.ropes.attached ? 'grab' : 'release');
    const grounded = body.blocked.down;
    if (grounded && !wasGrounded && fallV > 260) sfx('land', Math.min(1, fallV / 800));
    this.wasGrounded = grounded; this.lastVy = body.velocity.y;
    this.hazards.apply(body, STEP_MS);
    this.checkpoints.update(this.player.x, this.player.y);

    // chute mortelle : sous le bas du niveau, ou trop loin sous le dernier checkpoint (tours hautes)
    if (this.player.y > Math.min(this.deathY, this.checkpoints.respawn.y + FALL_LIMIT) || this.hazards.kills(body) || this.enemies.kills(body)) this.die();
    if (this.timer.state === 'running') this.ghostRecorder.push(this.player.x, this.player.y);
  }

  private restartRun() {
    this.scene.restart({ levelIndex: this.firstLevel, practice: this.practice, firstLevel: this.firstLevel });
  }

  /** Mort : retour instantané au dernier checkpoint, le chrono continue de tourner. */
  private die() {
    this.deaths++;
    sfx('death');
    this.time.delayedCall(180, () => sfx('respawn'));
    const { x, y } = this.player;
    const cam = this.cameras.main;
    cam.shake(150, 0.008);
    cam.flash(140, 255, 70, 70);
    const burst = this.add.particles(x, y, 'drop', {
      speed: { min: 120, max: 340 }, gravityY: 700, lifespan: 550, scale: { start: 1.4, end: 0 },
      tint: 0xffcc33, emitting: false,
    }).setDepth(9);
    burst.explode(16);
    this.time.delayedCall(800, () => burst.destroy());
    this.ropes.release(this.player);
    const r = this.checkpoints.respawn;
    this.player.respawn(r.x, r.y);
    cam.centerOn(r.x, r.y);
  }

  /** Message bref en haut de l'écran, avec l'écart au meilleur parcours s'il est connu. */
  private toast(msg: string, delta: number | null) {
    const t = this.add.text(640, 150, `${msg}  ${formatTime(this.timer.elapsedMs)}`, {
      fontFamily: FONT, fontSize: '30px', color: '#ffcc33', stroke: '#2a1f4d', strokeThickness: 7,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(15);
    const texts = [t];
    if (delta !== null) texts.push(this.deltaText(194, delta));
    this.tweens.add({ targets: texts, alpha: 0, y: '-=30', delay: 1200, duration: 600, onComplete: () => texts.forEach(o => o.destroy()) });
  }

  /** Écart au meilleur parcours : vert en avance, rouge en retard. */
  private deltaText(y: number, delta: number) {
    return this.add.text(640, y, formatDelta(delta), {
      fontFamily: FONT, fontSize: '40px', color: delta < 0 ? '#7dff9a' : delta > 0 ? '#ff9a9a' : '#ffffff', stroke: '#2a1f4d', strokeThickness: 9,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(20);
  }

  /** Pause : fige physique, tweens et timers (le chrono ne tourne plus car update() est court-circuité). */
  private setPaused(on: boolean) {
    this.paused = on;
    touch.release();
    pad.release();
    touch.show(on ? 'hidden' : this.replay ? 'pauseOnly' : 'play');
    sfx(on ? 'pause' : 'resume');
    music.duck(on);
    if (on) this.physics.pause(); else this.physics.resume();
    this.tweens.timeScale = on ? 0 : 1;
    this.time.paused = on;
    this.pauseSel = 0;
    this.drawPause();
  }

  private drawPause() {
    for (const o of this.pauseUi) o.destroy();
    this.pauseUi = [];
    this.pauseActions = [];
    if (!this.paused) return;
    const st = (size: number, color = '#fff') => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#2a1f4d', strokeThickness: Math.round(size / 5) });
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.pauseUi.push(o); return o; };
    add(this.add.rectangle(0, 0, 1280, 720, 0x140f2b, 0.72).setOrigin(0).setScrollFactor(0).setDepth(50));
    const t = (y: number, txt: string, size: number, color?: string) =>
      add(this.add.text(640, y, txt, st(size, color)).setOrigin(0.5).setScrollFactor(0).setDepth(51));
    const big = touch.active;      // au doigt : lignes plus hautes et plus espacées
    t(big ? 130 : 220, 'Pause', 110, '#ffd23f');
    t(big ? 240 : 340, `Chrono : ${formatTime(this.timer.elapsedMs)}`, 40);
    // Chaque ligne se touche ou se clique ; les raccourcis ne sont rappelés qu'au clavier, la ligne choisie qu'à la manette
    const item = (row: number, key: string, label: string, size: number, action: () => void, color?: string) => {
      const y = big ? 340 + row * 88 : 432 + row * 58;
      if (big) add(this.add.rectangle(640, y, 560, 76, 0x2a1f4d).setStrokeStyle(5, 0xa99fd6).setScrollFactor(0).setDepth(51));
      const chosen = pad.active && row === this.pauseSel;
      this.pauseActions.push(action);
      t(y, chosen ? `▶ ${label} ◀` : big || pad.active ? label : `${key} : ${label.toLowerCase()}`, size, chosen ? '#ffd23f' : color);
      add(this.add.rectangle(640, y, 560, big ? 82 : 52, 0xffffff, 0.001).setScrollFactor(0).setDepth(52).setInteractive({ useHandCursor: true }))
        .on('pointerdown', action);
    };
    item(0, bindings.name('pause'), 'Reprendre', 34, () => this.setPaused(false));
    item(1, bindings.name('restart'), 'Recommencer la course', 34, () => this.leavePause('restart'));
    item(2, 'M', 'Menu principal', 34, () => this.leavePause('menu'));
    item(3, bindings.name('mute'), 'Couper / rétablir le son', 26, () => { toggleMute(); }, '#d9d2f0');
  }

  private leavePause(to: 'restart' | 'menu') {
    this.setPaused(false);
    if (to === 'restart') this.restartRun(); else this.scene.start('Menu');
  }

  /** Titre de zone au début du niveau. */
  private zoneTitle(top: string, name: string) {
    const style = { fontFamily: FONT, color: '#fff', stroke: '#2a1f4d', align: 'center' };
    const a = this.add.text(640, 300, top, { ...style, fontSize: '34px', color: '#ffe9a0', strokeThickness: 8 }).setOrigin(0.5);
    const b = this.add.text(640, 350, name, { ...style, fontSize: '64px', strokeThickness: 12 }).setOrigin(0.5);
    for (const t of [a, b]) {
      t.setScrollFactor(0).setDepth(15).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 400, hold: 1100, yoyo: true, onComplete: () => t.destroy() });
    }
  }

  private finish() {
    if (this.timer.state !== 'running' || this.transitioning) return;
    const total = this.timer.elapsedMs;
    const splits = [...this.splits, total];
    const inputLogs = [...this.inputLogs, this.recorder.encode()];
    const track = this.ghostRecorder.encode(), ghostTracks = [...this.ghostTracks, track];
    const zoneTicks = this.timer.ticks - this.zoneStartTicks;
    const marks = this.liveSplits?.marks ?? [], splitMarks = [...this.splitMarks, marks];
    const delta = this.liveSplits?.finish(zoneTicks) ?? null;
    if (delta !== null) this.deltaText(430, delta);
    if (!this.replay) {
      saveGhost(this.level.id, zoneTicks, [track], [marks]);
      if (!this.practice && this.levelIndex === levels.length - 1) saveGhost(RUN_ID, this.timer.ticks, ghostTracks, splitMarks);
    }
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0).setAcceleration(0, 0);

    if (this.levelIndex < levels.length - 1) {              // zone suivante : le chrono continue
      this.transitioning = true;
      sfx('zoneClear');
      (this.player.body as Phaser.Physics.Arcade.Body).enable = false;
      const t = this.add.text(640, 330, `${this.level.name} franchi !\n${formatTime(total)}`, {
        fontFamily: FONT, fontSize: '48px', color: '#ffcc33', stroke: '#2a1f4d', strokeThickness: 10, align: 'center',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(20);
      this.tweens.add({ targets: t, scale: { from: 0.6, to: 1 }, duration: 300, ease: 'Back.out' });
      this.time.delayedCall(1100, () => this.cameras.main.fadeOut(500, 0, 0, 0));
      this.cameras.main.once('camerafadeoutcomplete', () =>
        this.scene.restart({ levelIndex: this.levelIndex + 1, elapsedMs: total, deaths: this.deaths, splits, practice: this.practice, firstLevel: this.firstLevel,
          inputLogs, ghostTracks, splitMarks, replay: this.replay ?? undefined }));
      return;
    }

    this.timer.stop();
    this.transitioning = true;
    this.count('finish');
    sfx('finish');
    const recording: Recording = { v: SIM_VERSION, firstLevel: this.firstLevel, zones: inputLogs, ticks: this.timer.ticks, deaths: this.deaths };
    if (this.replay && this.replay.ticks !== recording.ticks) console.warn(`Rediffusion divergente : ${recording.ticks} pas au lieu de ${this.replay.ticks}`);
    const data: ResultsData = { splits, firstLevel: this.firstLevel, deaths: this.deaths, practice: this.practice, recording, isReplay: !!this.replay };
    const t = this.add.text(640, 330, 'Arrivée !', {
      fontFamily: FONT, fontSize: '64px', color: '#ffcc33', stroke: '#2a1f4d', strokeThickness: 12,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(20);
    this.tweens.add({ targets: t, scale: { from: 0.6, to: 1 }, duration: 300, ease: 'Back.out' });
    this.time.delayedCall(900, () => this.cameras.main.fadeOut(400, 0, 0, 0));
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Results', data));
  }
}

const GOLD_TRIM = 0xffcc33;
