// Music and sound effects for the digital gifts, made live with the Web Audio API.
// No audio files: "Happy Birthday" and "Jingle Bells" are public-domain tunes, the rest are
// simple original pieces. Browsers only allow sound after a tap, so unlock() runs on the
// first tap of every gift.

let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let echo = null;
let noise = null;
let muted = false;
let musicOn = true;
let current = null; // { id, gain, timer }
let ducked = false;
let song = null; // the sender's own song: an <audio> element, played instead of a synth track
let songUrl = '';

/** The sender's own song. playMusic('custom') plays it. */
export function setSong(url) {
  if (url === songUrl) return;
  if (song) { song.pause(); song = null; }
  songUrl = url || '';
}
const songVolume = () => (muted ? 0 : ducked ? 0.12 : 0.7);

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** 'A4' -> 440 Hz */
export function hz(name) {
  const m = /^([A-G][b#]?)(\d)$/.exec(name);
  if (!m) return 0;
  const midi = NOTE[m[1]] + (Number(m[2]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

function setup() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.32;
  musicBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.5;
  sfxBus.connect(master);
  // A soft echo makes the synth sound warmer.
  echo = ctx.createDelay(1);
  echo.delayTime.value = 0.27;
  const fb = ctx.createGain();
  fb.gain.value = 0.22;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  echo.connect(lp).connect(fb).connect(echo);
  lp.connect(master);
  const len = ctx.sampleRate;
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  return true;
}

/** Call from a tap. Safe to call many times. */
export function unlockAudio() {
  if (!setup()) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (song) song.volume = songVolume();
  if (master) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

/** Turn the background music down while a voice note or video plays. */
export function duck(on) {
  ducked = on;
  if (song) song.volume = songVolume();
  if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.05 : 0.32, ctx.currentTime, 0.2);
}

// ---------- instruments ----------
function voice(freq, at, dur, { type = 'sine', gain = 0.2, attack = 0.005, decay = 1, dest, detune = 0 } = {}) {
  if (!freq) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.02, dur * decay));
  o.connect(g).connect(dest);
  o.start(at);
  o.stop(at + dur * decay + 0.05);
}

const INSTRUMENTS = {
  piano(f, at, d, v, out) {
    voice(f, at, d + 0.9, { type: 'triangle', gain: 0.16 * v, decay: 1, dest: out });
    voice(f * 2, at, d + 0.4, { type: 'sine', gain: 0.05 * v, decay: 1, dest: out });
  },
  box(f, at, d, v, out) {
    voice(f, at, 1.3, { type: 'sine', gain: 0.18 * v, dest: out });
    voice(f * 4, at, 0.4, { type: 'sine', gain: 0.03 * v, dest: out });
  },
  bell(f, at, d, v, out) {
    voice(f, at, 1.6, { type: 'sine', gain: 0.14 * v, dest: out });
    voice(f * 2.76, at, 0.8, { type: 'sine', gain: 0.04 * v, dest: out });
    voice(f * 5.4, at, 0.4, { type: 'sine', gain: 0.02 * v, dest: out });
  },
  pluck(f, at, d, v, out) {
    voice(f, at, 0.35, { type: 'triangle', gain: 0.16 * v, dest: out });
  },
  pad(f, at, d, v, out) {
    voice(f, at, d + 0.6, { type: 'sine', gain: 0.05 * v, attack: 0.25, dest: out, detune: -6 });
    voice(f, at, d + 0.6, { type: 'sine', gain: 0.05 * v, attack: 0.25, dest: out, detune: 6 });
  },
  bass(f, at, d, v, out) {
    voice(f, at, d + 0.3, { type: 'sine', gain: 0.2 * v, dest: out });
  },
};

// ---------- tracks: { bpm, beats (loop length), events: [[beat, note, beats, instrument, volume]] } ----------
const seq = (list, start = 0, inst = 'piano', v = 1) => {
  let t = start;
  return list.map(([n, d]) => { const e = [t, n, d, inst, v]; t += d; return e; });
};
const arp = (chords, pattern, step, inst, v = 0.8, beatsPerChord = 4) => {
  const out = [];
  chords.forEach((notes, ci) => {
    for (let b = 0; b < beatsPerChord / step; b += 1) out.push([ci * beatsPerChord + b * step, notes[pattern[b % pattern.length]], step, inst, v]);
  });
  return out;
};
const bassLine = (roots, inst = 'bass', every = 4, v = 0.9) => roots.map((n, i) => [i * every, n, every, inst, v]);

const TRACKS = {
  birthday: () => {
    const melody = [
      ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
      ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
      ['G4', 0.75], ['G4', 0.25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2],
      ['F5', 0.75], ['F5', 0.25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 3],
    ];
    const events = seq(melody, 1, 'box', 1);
    [[0, 'C3'], [3, 'G2'], [6, 'G2'], [9, 'C3'], [12, 'C3'], [15, 'F2'], [18, 'C3'], [21, 'G2'], [23, 'C3']].forEach(([t, n]) => events.push([t + 1, n, 3, 'bass', 0.5]));
    return { bpm: 108, beats: 27, events };
  },
  romantic: () => {
    const chords = [['C3', 'G3', 'C4', 'E4'], ['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3'], ['G2', 'D3', 'G3', 'B3']];
    const events = arp(chords, [0, 1, 2, 3, 2, 1, 2, 3], 0.5, 'piano', 0.7);
    events.push(...seq([['E5', 3], ['D5', 1], ['C5', 4], ['C5', 2], ['B4', 1], ['A4', 1], ['G4', 3], ['D5', 1]], 0, 'piano', 0.9));
    events.push(...seq([['E5', 2], ['G5', 2], ['A5', 3], ['G5', 1], ['F5', 2], ['E5', 2], ['D5', 4]], 16, 'piano', 0.9));
    events.push(...arp(chords, [0, 1, 2, 3, 2, 1, 2, 3], 0.5, 'piano', 0.7).map((e) => [e[0] + 16, ...e.slice(1)]));
    return { bpm: 72, beats: 32, events };
  },
  emotional: () => {
    const chords = [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3'], ['C3', 'G3', 'C4', 'E4'], ['G2', 'D3', 'G3', 'B3']];
    const events = arp(chords, [0, 2, 1, 3, 2, 1], 2 / 3, 'piano', 0.65);
    events.push(...seq([['E5', 2], ['C5', 2], ['A4', 4], ['G4', 2], ['A4', 2], ['C5', 4]], 0, 'piano', 0.8));
    return { bpm: 62, beats: 16, events };
  },
  playful: () => {
    const chords = [['F3', 'A3', 'C4'], ['D3', 'F3', 'A3'], ['Bb2', 'D3', 'F3'], ['C3', 'E3', 'G3']];
    const events = arp(chords, [0, 2, 1, 2], 0.5, 'pluck', 0.8, 2);
    events.push(...bassLine(['F2', 'D2', 'Bb1', 'C2'], 'bass', 2, 0.6));
    events.push(...seq([['C5', 0.5], ['A4', 0.5], ['C5', 0.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 2]], 0, 'pluck', 1));
    return { bpm: 118, beats: 8, events };
  },
  celebration: () => {
    const chords = [['C4', 'E4', 'G4', 'C5'], ['G3', 'B3', 'D4', 'G4'], ['A3', 'C4', 'E4', 'A4'], ['F3', 'A3', 'C4', 'F4']];
    const events = arp(chords, [0, 1, 2, 3, 2, 1, 3, 2], 0.5, 'bell', 0.7);
    events.push(...bassLine(['C3', 'G2', 'A2', 'F2'], 'bass', 4, 0.7));
    events.push(...seq([['G5', 1], ['E5', 1], ['C6', 2], ['B5', 1], ['G5', 1], ['D5', 2], ['C5', 1], ['E5', 1], ['A5', 2], ['A5', 1], ['G5', 1], ['F5', 2]], 0, 'bell', 0.9));
    return { bpm: 120, beats: 16, events };
  },
  golden: () => {
    const roots = ['D3', 'B2', 'G2', 'A2'];
    const chords = [['F#4', 'A4', 'D5'], ['D4', 'F#4', 'B4'], ['B3', 'D4', 'G4'], ['C#4', 'E4', 'A4']];
    const events = [];
    roots.forEach((r, i) => {
      events.push([i * 3, r, 3, 'bass', 0.8]);
      for (const b of [1, 2]) for (const n of chords[i]) events.push([i * 3 + b, n, 1, 'pad', 0.8]);
    });
    events.push(...seq([['A5', 2], ['F#5', 1], ['G5', 2], ['B4', 1], ['E5', 2], ['D5', 1], ['C#5', 3]], 0, 'piano', 0.9));
    return { bpm: 96, beats: 12, events };
  },
  christmas: () => {
    const melody = [
      ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4],
    ];
    const events = seq(melody, 0, 'bell', 1);
    events.push(...bassLine(['C3', 'C3', 'C3', 'C3', 'F2', 'C3', 'G2', 'C3'], 'pluck', 4, 0.7));
    return { bpm: 140, beats: 32, events };
  },
  wedding: () => {
    // A slow 3/4 with soft strings under a simple piano line (original).
    const roots = ['F2', 'D2', 'Bb1', 'C2', 'F2', 'A1', 'Bb1', 'C2'];
    const chords = [['A3', 'C4', 'F4'], ['A3', 'D4', 'F4'], ['Bb3', 'D4', 'F4'], ['G3', 'C4', 'E4'], ['A3', 'C4', 'F4'], ['A3', 'C#4', 'E4'], ['Bb3', 'D4', 'G4'], ['G3', 'C4', 'E4']];
    const events = [];
    roots.forEach((r, i) => {
      events.push([i * 3, r, 3, 'bass', 0.6]);
      for (const n of chords[i]) events.push([i * 3, n, 3, 'pad', 1]);
    });
    events.push(...seq([['C5', 2], ['A4', 1], ['D5', 2], ['F5', 1], ['F5', 1.5], ['E5', 0.5], ['D5', 1], ['C5', 3],
      ['C5', 2], ['A4', 1], ['E5', 2], ['C#5', 1], ['D5', 1.5], ['F5', 0.5], ['E5', 1], ['F5', 3]], 0, 'piano', 0.85));
    return { bpm: 84, beats: 24, events };
  },
  lullaby: () => {
    const chords = [['G3', 'B3', 'D4'], ['E3', 'G3', 'B3'], ['C3', 'E3', 'G3'], ['D3', 'F#3', 'A3']];
    const events = arp(chords, [0, 1, 2, 1, 2, 1], 0.5, 'box', 0.6, 3);
    events.push(...seq([['D5', 2], ['B4', 1], ['C5', 2], ['A4', 1], ['B4', 2], ['G4', 1], ['A4', 3]], 0, 'box', 0.8));
    return { bpm: 84, beats: 12, events };
  },
};

/** Start (or switch to) a background track. 'none' stops the music. */
export function playMusic(id) {
  if (id === 'custom') {
    if (!musicOn || !songUrl) return;
    if (current?.id === 'custom' && song && !song.paused) return;
    stopMusic();
    song = song || Object.assign(new Audio(songUrl), { loop: true, preload: 'auto' });
    song.volume = songVolume();
    song.play().catch(() => {});
    current = { id: 'custom' };
    return;
  }
  if (!ctx || !TRACKS[id] || !musicOn) { if (id === 'none') stopMusic(); return; }
  if (current?.id === id) return;
  stopMusic();
  const track = TRACKS[id]();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
  gain.connect(musicBus);
  gain.connect(echo);
  const spb = 60 / track.bpm;
  const loop = track.beats * spb;
  let next = ctx.currentTime + 0.15;
  const schedule = () => {
    while (next < ctx.currentTime + 2) {
      for (const [t, n, d, inst, v] of track.events) INSTRUMENTS[inst](hz(n), next + t * spb, d * spb, v, gain);
      next += loop;
    }
  };
  schedule();
  current = { id, gain, timer: setInterval(schedule, 500) };
}

export function stopMusic() {
  if (!current) return;
  if (current.id === 'custom') { song?.pause(); current = null; return; }
  const { gain, timer } = current;
  clearInterval(timer);
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  setTimeout(() => gain.disconnect(), 1500);
  current = null;
}

export function setMusicOn(on, id) {
  musicOn = on;
  if (!on) stopMusic();
  else if (id) playMusic(id);
}
export const isMusicOn = () => musicOn;
export const isDucked = () => ducked;

// ---------- sound effects ----------
function noiseHit(at, dur, { type = 'bandpass', from = 1000, to = from, q = 1, gain = 0.4 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.05);
}
function sweep(at, from, to, dur, gain = 0.3, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(sfxBus);
  o.start(at);
  o.stop(at + dur + 0.05);
}
const bells = (at, notes, gap = 0.08, v = 1) => notes.forEach((n, i) => INSTRUMENTS.bell(hz(n), at + i * gap, 0.3, v, sfxBus));

const SFX = {
  tap: (t) => sweep(t, 900, 600, 0.06, 0.12),
  pop: (t) => { noiseHit(t, 0.09, { from: 1800, to: 400, gain: 0.5 }); sweep(t, 700, 120, 0.12, 0.25); },
  chime: (t) => bells(t, ['E6', 'G6', 'C7'], 0.07, 0.8),
  tada: (t) => bells(t, ['C5', 'E5', 'G5', 'C6', 'E6'], 0.09, 1),
  sparkle: (t) => bells(t, ['A6', 'E7', 'C7', 'G7'], 0.05, 0.5),
  whoosh: (t) => noiseHit(t, 0.5, { from: 300, to: 3500, q: 0.8, gain: 0.25 }),
  paper: (t) => { noiseHit(t, 0.12, { type: 'highpass', from: 2500, gain: 0.25 }); noiseHit(t + 0.14, 0.1, { type: 'highpass', from: 3200, gain: 0.18 }); },
  boom: (t) => { noiseHit(t, 0.7, { type: 'lowpass', from: 900, to: 80, gain: 0.6 }); sweep(t, 90, 30, 0.5, 0.4); },
  heartbeat: (t) => { sweep(t, 70, 40, 0.14, 0.7); sweep(t + 0.22, 65, 38, 0.16, 0.5); },
  blow: (t) => noiseHit(t, 0.6, { type: 'lowpass', from: 1200, to: 200, gain: 0.35 }),
  tick: (t) => sweep(t, 2200, 1800, 0.03, 0.15, 'square'),
  correct: (t) => bells(t, ['C6', 'G6'], 0.1, 0.9),
  wrong: (t) => { sweep(t, 300, 200, 0.18, 0.2, 'triangle'); sweep(t + 0.18, 220, 150, 0.25, 0.2, 'triangle'); },
  reveal: (t) => { noiseHit(t, 0.8, { from: 600, to: 5000, q: 0.6, gain: 0.15 }); bells(t + 0.3, ['G5', 'D6', 'G6'], 0.1, 0.7); },
  scratch: (t) => noiseHit(t, 0.06, { type: 'highpass', from: 4000, gain: 0.12 }),
  snap: (t) => sweep(t, 1400, 500, 0.05, 0.2, 'triangle'),
};

/** Play a sound effect by name. Silently does nothing before the first tap. */
export function sfx(name, delay = 0) {
  if (!ctx || muted || !SFX[name]) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  SFX[name](ctx.currentTime + 0.01 + delay);
}
