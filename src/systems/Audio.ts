/**
 * Son et musique 100 % synthétisés (Web Audio) : aucun fichier audio, comme pour les textures.
 * - `sfx(name)` : effets sonores courts
 * - `music.play(theme)` : boucle musicale procédurale (déterministe) par thème de zone
 * Le contexte audio démarre au premier appui clavier / clic (politique d'autoplay des navigateurs).
 * Touche N (modifiable) : coupe / rétablit le son (mémorisé).
 */
import { bindings } from './KeyBindings';

const MUTE_KEY = 'cloche-pied:muted';

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let noiseBuf: AudioBuffer;
let muted = localStorage.getItem(MUTE_KEY) === '1';
let ducked = false;

const VOL_KEY = 'cloche-pied:volumes';
const BASE_SFX = 0.5, BASE_MUSIC = 0.2;
const volumes: { music: number; sfx: number } = { music: 1, sfx: 1 };
try {
  const v = JSON.parse(localStorage.getItem(VOL_KEY) ?? 'null');
  if (v && typeof v.music === 'number' && typeof v.sfx === 'number') { volumes.music = v.music; volumes.sfx = v.sfx; }
} catch { /* réglages illisibles : valeurs par défaut */ }

const musicTarget = () => BASE_MUSIC * volumes.music * (ducked ? 0.3 : 1);

/** Volumes de la musique et des effets, entre 0 et 1 (mémorisés). */
export function getVolume(kind: 'music' | 'sfx') { return volumes[kind]; }
export function setVolume(kind: 'music' | 'sfx', v: number) {
  volumes[kind] = Math.max(0, Math.min(1, Math.round(v * 10) / 10));
  localStorage.setItem(VOL_KEY, JSON.stringify(volumes));
  if (!ctx) return;
  if (kind === 'music') musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, 0.03);
  else sfxBus.gain.setTargetAtTime(BASE_SFX * volumes.sfx, ctx.currentTime, 0.03);
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = BASE_SFX * volumes.sfx; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = musicTarget(); musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** À appeler depuis un geste utilisateur. */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') void c.resume();
  music.kick();
}

/** Vrai tant que le navigateur bloque le son : il peut exiger une touche ou un clic, la manette ne suffit pas partout. */
export function isAudioBlocked() { return ctx?.state !== 'running'; }

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03);
  return muted;
}

export function installAudio() {
  const gesture = () => unlockAudio();
  window.addEventListener('keydown', gesture);
  window.addEventListener('pointerdown', gesture);
  window.addEventListener('pointerup', gesture);   // au doigt, seul le relâchement autorise le son
  window.addEventListener('keydown', e => { if (bindings.matches('mute', e) && !e.repeat) toggleMute(); });
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// ───────────────────────── Effets sonores ─────────────────────────

interface ToneOpts { type?: OscillatorType; f: number; f2?: number; dur: number; vol?: number; at?: number; attack?: number }

function tone(o: ToneOpts) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
  const v = o.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(g).connect(sfxBus);
  osc.start(t); osc.stop(t + o.dur + 0.02);
}

function noise(dur: number, vol: number, freq: number, q = 0.8, at = 0, type: BiquadFilterType = 'bandpass', freq2?: number) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

function bell(f: number, vol = 0.25, at = 0) {
  tone({ type: 'sine', f, dur: 1.4, vol, at, attack: 0.002 });
  tone({ type: 'sine', f: f * 2.76, dur: 0.7, vol: vol * 0.45, at, attack: 0.002 });
  tone({ type: 'sine', f: f * 5.4, dur: 0.3, vol: vol * 0.2, at, attack: 0.002 });
}

const SFX = {
  jump: () => { tone({ type: 'square', f: 280, f2: 620, dur: 0.14, vol: 0.16 }); },
  land: (v = 1) => { noise(0.09, 0.22 * v, 260, 0.7, 0, 'lowpass', 90); },
  death: () => {
    tone({ type: 'sawtooth', f: 520, f2: 70, dur: 0.45, vol: 0.22 });
    noise(0.3, 0.3, 900, 0.6, 0, 'bandpass', 150);
  },
  checkpoint: () => { bell(784, 0.22); bell(1175, 0.16, 0.12); },
  crumble: () => { noise(0.35, 0.4, 500, 0.5, 0, 'lowpass', 120); noise(0.2, 0.25, 180, 1, 0.05, 'lowpass'); },
  shatter: () => { noise(0.3, 0.3, 5200, 1.5, 0, 'highpass', 2500); tone({ type: 'triangle', f: 2400, f2: 1200, dur: 0.18, vol: 0.1 }); },
  spit: () => { noise(0.16, 0.2, 420, 1.2, 0, 'bandpass', 1100); tone({ type: 'triangle', f: 190, f2: 90, dur: 0.14, vol: 0.14 }); },
  grab: () => { tone({ type: 'triangle', f: 330, f2: 500, dur: 0.1, vol: 0.2 }); noise(0.08, 0.12, 2000, 1); },
  release: () => { noise(0.22, 0.2, 600, 1, 0, 'bandpass', 2400); },
  zoneClear: () => { [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', f, dur: 0.22, vol: 0.14, at: i * 0.09 })); },
  finish: () => {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ type: 'square', f, dur: 0.3, vol: 0.14, at: i * 0.11 }));
    bell(1047, 0.2, 0.7);
  },
  record: () => { [659, 784, 988, 1319].forEach((f, i) => { tone({ type: 'triangle', f, dur: 0.5, vol: 0.2, at: i * 0.12 }); bell(f * 2, 0.07, i * 0.12); }); },
  select: () => { tone({ type: 'square', f: 523, dur: 0.08, vol: 0.14 }); tone({ type: 'square', f: 784, dur: 0.14, vol: 0.14, at: 0.07 }); },
  pause: () => { tone({ type: 'square', f: 440, dur: 0.07, vol: 0.12 }); },
  resume: () => { tone({ type: 'square', f: 660, dur: 0.07, vol: 0.12 }); },
  respawn: () => { tone({ type: 'sine', f: 300, f2: 700, dur: 0.18, vol: 0.12 }); },
};
export type SfxName = keyof typeof SFX;
export function sfx(name: SfxName, arg?: number) {
  if (!ensure()) return;
  (SFX[name] as (a?: number) => void)(arg);
}

// ───────────────────────── Musique procédurale ─────────────────────────

interface Theme {
  bpm: number;
  root: number;            // note MIDI de la tonique (grave)
  scale: number[];         // demi-tons de la gamme
  prog: number[];          // degré de la fondamentale de l'accord, une mesure chacun
  lead: OscillatorType;
  leadVol: number;
  pad?: OscillatorType;    // nappe tenue (orgue, cordes…)
  density: number;         // probabilité d'une note de mélodie par croche
  seed: number;
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10];

const THEMES: Record<string, Theme> = {
  menu:    { bpm: 104, root: 48, scale: MAJOR,  prog: [0, 4, 5, 3], lead: 'triangle', leadVol: 0.5, pad: 'sine',     density: 0.6,  seed: 11 },
  outdoor: { bpm: 138, root: 48, scale: MAJOR,  prog: [0, 3, 4, 0], lead: 'square',   leadVol: 0.3, density: 0.75, seed: 21 },
  nave:    { bpm: 118, root: 45, scale: MINOR,  prog: [0, 5, 3, 4], lead: 'triangle', leadVol: 0.55, pad: 'sawtooth', density: 0.65, seed: 31 },
  vitrail: { bpm: 112, root: 53, scale: LYDIAN, prog: [0, 1, 4, 0], lead: 'sine',     leadVol: 0.7, pad: 'triangle', density: 0.7,  seed: 41 },
  organ:   { bpm: 124, root: 50, scale: DORIAN, prog: [0, 3, 0, 4], lead: 'square',   leadVol: 0.28, pad: 'sawtooth', density: 0.7,  seed: 51 },
  attic:   { bpm: 144, root: 40, scale: MINOR,  prog: [0, 0, 5, 4], lead: 'square',   leadVol: 0.28, density: 0.8,  seed: 61 },
  tower:   { bpm: 152, root: 43, scale: MINOR,  prog: [0, 5, 2, 4], lead: 'sawtooth', leadVol: 0.2, pad: 'square',   density: 0.85, seed: 71 },
};

function rng(seed: number) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const degNote = (th: Theme, d: number) => th.root + th.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

/** Mélodie de 4 mesures (8 croches chacune) : notes de l'accord en temps forts, notes de passage ailleurs. */
function composeMelody(th: Theme): (number | null)[] {
  const r = rng(th.seed), out: (number | null)[] = [];
  let last = 7;
  for (let bar = 0; bar < 4; bar++) {
    const chord = [th.prog[bar], th.prog[bar] + 2, th.prog[bar] + 4];
    for (let s = 0; s < 8; s++) {
      const strong = s % 2 === 0;
      if (r() > th.density && !(s === 0)) { out.push(null); continue; }
      let d: number;
      if (strong) {
        const cands = [...chord, ...chord.map(c => c + 7)].filter(c => Math.abs(c - last) <= 4);
        d = cands[Math.floor(r() * cands.length)] ?? chord[0] + 7;
      } else {
        d = last + (r() < 0.5 ? -1 : 1) * (r() < 0.7 ? 1 : 2);
      }
      d = Math.max(4, Math.min(13, d));
      last = d; out.push(d);
    }
  }
  return out;
}

class Music {
  private current: string | null = null;
  private wanted: string | null = null;
  private timer: number | null = null;
  private nextT = 0;
  private step = 0;
  private melody: (number | null)[] = [];
  private th: Theme | null = null;
  private bus: GainNode | null = null;

  /** Lance (ou conserve) la musique d'un thème. */
  play(name: string) {
    this.wanted = name;
    if (!ctx) return;                       // pas encore débloqué : kick() reprendra
    if (this.current === name) return;
    this.stop(0.35);
    const th = THEMES[name] ?? THEMES.outdoor;
    this.current = name; this.th = th; this.melody = composeMelody(th); this.step = 0;
    this.bus = ctx.createGain(); this.bus.gain.value = 1; this.bus.connect(musicBus);
    this.nextT = ctx.currentTime + 0.12;
    this.timer = window.setInterval(() => this.schedule(), 60);
    this.schedule();
  }

  /** Après déblocage du contexte : démarre le thème demandé plus tôt. */
  kick() { if (this.wanted && this.current !== this.wanted) this.play(this.wanted); }

  stop(fade = 0.5) {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    if (this.bus && ctx) {
      const b = this.bus;
      b.gain.cancelScheduledValues(ctx.currentTime);
      b.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
      window.setTimeout(() => b.disconnect(), fade * 1000 + 300);
    }
    this.bus = null; this.current = null;
  }

  /** Atténue la musique (pause). */
  duck(on: boolean) {
    ducked = on;
    if (ctx) musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, 0.08);
  }

  private schedule() {
    if (!ctx || !this.th || !this.bus) return;
    const th = this.th, eighth = 60 / th.bpm / 2;
    while (this.nextT < ctx.currentTime + 0.3) {
      this.note(th, this.step, this.nextT, eighth);
      this.nextT += eighth;
      this.step = (this.step + 1) % 32;
    }
  }

  private osc(type: OscillatorType, midi: number, t: number, dur: number, vol: number, attack = 0.01) {
    const c = ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  private note(th: Theme, step: number, t: number, e: number) {
    const bar = Math.floor(step / 8), s = step % 8, root = th.prog[bar];
    // basse : fondamentale sur les temps, quinte en contretemps
    if (s % 2 === 0) this.osc('triangle', degNote(th, root) - 12 + (s === 4 ? 0 : 0), t, e * 1.8, 0.55);
    else if (s === 3 || s === 7) this.osc('triangle', degNote(th, root + 4) - 12, t, e * 0.9, 0.3);
    // nappe tenue : accord complet au début de chaque mesure
    if (th.pad && s === 0) {
      for (const k of [0, 2, 4]) this.osc(th.pad, degNote(th, root + k), t, e * 7.5, 0.1, 0.18);
    }
    // percussion légère : charleston sur les croches, caisse sur 2 et 4
    if (th.lead !== 'sine' || th.bpm > 110) this.hat(t, s % 2 === 1 ? 0.05 : 0.025);
    if (s === 2 || s === 6) this.snare(t);
    if (s === 0 && th.bpm > 100) this.bassDrum(t);
    // mélodie
    const m = this.melody[step];
    if (m !== null && m !== undefined) this.osc(th.lead, degNote(th, m) + 12, t, e * 1.4, 0.16 * th.leadVol * 2);
  }

  private hat(t: number, v: number) {
    const c = ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    src.connect(f).connect(g).connect(this.bus!); src.start(t, Math.random() * 0.5); src.stop(t + 0.06);
  }
  private snare(t: number) {
    const c = ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.6;
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(f).connect(g).connect(this.bus!); src.start(t, Math.random() * 0.5); src.stop(t + 0.14);
  }
  private bassDrum(t: number) {
    const c = ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.bus!); o.start(t); o.stop(t + 0.2);
  }
}

export const music = new Music();
export function isDucked() { return ducked; }
