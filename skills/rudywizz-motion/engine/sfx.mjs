// Code-made sound effects: whooshes, hits, clicks and friends, synthesised from scratch (no samples) and
// placed on the cuts, camera moves and style events of a composition. Same composition + seed → same track.
import { SR, SVF, rngOf } from './music.mjs';
import { parseCamera } from './camera.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const exp = (t, d) => Math.exp(-t / d);
const hz = (note) => 440 * Math.pow(2, (note - 69) / 12);

/** Each sound: len(dur) seconds long, voice({ rnd, dur }) → (t) => sample. `peak` = where its accent sits (0..1 of the length). */
export const SOUNDS = {
  whoosh: {
    desc: 'air rushing past', dur: 0.7, peak: 0.5, pans: true,
    voice({ rnd, dur }) {
      const bp = new SVF(400, 1.1);
      const lp = new SVF(500, 0.7);
      return (t) => {
        const u = t / dur;
        const env = Math.pow(Math.sin(Math.PI * clamp(u)), 2.2);
        bp.set(300 + 2600 * env, 1.1);
        lp.set(160 + 500 * env, 0.7);
        const n = rnd() * 2 - 1;
        bp.run(n);
        return (bp.bp * 0.9 + lp.run(n) * 0.8) * env;
      };
    },
  },
  air: {
    desc: 'soft breath of air', dur: 0.9, peak: 0.5, pans: true,
    voice({ rnd, dur }) {
      const lp = new SVF(400, 0.6);
      return (t) => {
        const env = Math.pow(Math.sin(Math.PI * clamp(t / dur)), 2);
        lp.set(250 + 900 * env, 0.6);
        return lp.run(rnd() * 2 - 1) * env;
      };
    },
  },
  impact: {
    desc: 'deep cinematic hit', dur: 1.3, peak: 0,
    voice({ rnd }) {
      const lp = new SVF(1800, 0.7);
      let ph = 0;
      return (t) => {
        ph += (TAU * (42 + 90 * exp(t, 0.045))) / SR;
        lp.set(200 + 2600 * exp(t, 0.05), 0.7);
        return Math.tanh(Math.sin(ph) * exp(t, 0.32) * 1.7) * 0.9 + lp.run(rnd() * 2 - 1) * exp(t, 0.09) * 0.7;
      };
    },
  },
  thud: {
    desc: 'short, dry hit', dur: 0.35, peak: 0,
    voice({ rnd }) {
      const lp = new SVF(1500, 0.7);
      let ph = 0;
      return (t) => {
        ph += (TAU * (70 + 120 * exp(t, 0.02))) / SR;
        return Math.sin(ph) * exp(t, 0.07) + lp.run(rnd() * 2 - 1) * exp(t, 0.02) * 0.8;
      };
    },
  },
  riser: {
    desc: 'tension building up to the cut', dur: 1.4, peak: 1,
    voice({ rnd, dur }) {
      const bp = new SVF(400, 2);
      let ph = 0;
      return (t) => {
        const u = clamp(t / dur);
        bp.set(300 + 5200 * u * u, 2);
        ph += (TAU * (110 + 330 * u * u)) / SR;
        bp.run(rnd() * 2 - 1);
        return (bp.bp * 0.8 + Math.sin(ph) * 0.25 + Math.sin(ph * 1.503) * 0.15) * Math.pow(u, 1.8) * clamp((dur - t) / 0.02);
      };
    },
  },
  drop: {
    desc: 'sub bass falling away', dur: 1.2, peak: 0,
    voice() {
      let ph = 0;
      return (t) => {
        ph += (TAU * (38 + 110 * exp(t, 0.35))) / SR;
        return Math.tanh(Math.sin(ph) * 1.4) * exp(t, 0.5) * clamp(t / 0.01);
      };
    },
  },
  pop: {
    desc: 'message bubble', dur: 0.16, peak: 0,
    voice({ rnd }) {
      const f = 420 * (0.94 + rnd() * 0.12);
      let ph = 0;
      return (t) => {
        ph += (TAU * f * (1 + 1.3 * clamp(t / 0.05))) / SR;
        return Math.sin(ph) * exp(t, 0.035) * clamp(t / 0.002);
      };
    },
  },
  click: {
    desc: 'mouse button', dur: 0.12, peak: 0,
    voice({ rnd }) {
      const hp = new SVF(2400, 1.6);
      return (t) => {
        hp.run(rnd() * 2 - 1);
        return hp.bp * (exp(t, 0.004) + (t > 0.055 ? 0.6 * exp(t - 0.055, 0.004) : 0));
      };
    },
  },
  key: {
    desc: 'typewriter key', dur: 0.09, peak: 0,
    voice({ rnd }) {
      const f = 1700 * (0.85 + rnd() * 0.3);
      const bp = new SVF(f, 2.2);
      let ph = 0;
      return (t) => {
        ph += (TAU * 170) / SR;
        bp.run(rnd() * 2 - 1);
        return bp.bp * exp(t, 0.009) + Math.sin(ph) * exp(t, 0.014) * 0.45;
      };
    },
  },
  tick: {
    desc: 'clock tick', dur: 0.1, peak: 0,
    voice() {
      return (t) => (Math.sin(TAU * 1850 * t) * 0.7 + Math.sin(TAU * 2930 * t) * 0.4) * exp(t, 0.014) * clamp(t / 0.0006);
    },
  },
  ding: {
    desc: 'small bell', dur: 1.2, peak: 0,
    voice() {
      const P = [[1, 1, 0.42], [2.76, 0.45, 0.22], [5.4, 0.22, 0.1]];
      return (t) => P.reduce((n, [k, a, d]) => n + Math.sin(TAU * 1568 * k * t) * a * exp(t, d), 0) * clamp(t / 0.001);
    },
  },
  shimmer: {
    desc: 'glittering light', dur: 1.3, peak: 0.15,
    voice({ rnd }) {
      const notes = Array.from({ length: 16 }, (_, i) => ({ at: i * 0.045 + rnd() * 0.02, f: 1046.5 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.floor(rnd() * 8)] / 12) * (i > 8 ? 2 : 1) }));
      return (t) => notes.reduce((n, k) => (t < k.at ? n : n + Math.sin(TAU * k.f * (t - k.at)) * exp(t - k.at, 0.14)), 0) * 0.3;
    },
  },
  glitch: {
    desc: 'digital stutter', dur: 0.4, peak: 0,
    voice({ rnd, dur }) {
      let hold = 0;
      let f = 200;
      let on = 1;
      let next = 0;
      return (t) => {
        if (t >= next) {
          next = t + 0.012 + rnd() * 0.04;
          f = 90 * Math.pow(2, rnd() * 5);
          on = rnd() < 0.72 ? 1 : 0;
          hold = rnd() * 2 - 1;
        }
        return on * ((Math.sin(TAU * f * t) > 0 ? 0.5 : -0.5) + hold * 0.2 + (rnd() - 0.5) * 0.5) * clamp((dur - t) / 0.05);
      };
    },
  },
  shutter: {
    desc: 'camera shutter', dur: 0.22, peak: 0,
    voice({ rnd }) {
      const bp = new SVF(3000, 0.9);
      return (t) => {
        bp.run(rnd() * 2 - 1);
        return bp.bp * (exp(t, 0.012) + (t > 0.085 ? 0.8 * exp(t - 0.085, 0.02) : 0));
      };
    },
  },
  crackle: {
    desc: 'burning film', dur: 0.9, peak: 0.5,
    voice({ rnd, dur }) {
      const lp = new SVF(900, 0.7);
      const bp = new SVF(2600, 1.5);
      return (t) => {
        const env = Math.sin(Math.PI * clamp(t / dur));
        bp.run(rnd() < 0.004 ? (rnd() * 2 - 1) * 9 : 0);
        return (bp.bp + lp.run(rnd() * 2 - 1) * 0.5) * env;
      };
    },
  },
  // ── places: long beds; give them a `dur` and a `fade: [in, out]` ──
  rain: {
    desc: 'steady rain on stone', dur: 6, peak: 0, wide: true,
    voice({ rnd }) {
      const hiss = new SVF(5200, 0.6), body = new SVF(900, 0.6), drop = new SVF(2600, 3);
      let slow = 0;
      return () => {
        const n = rnd() * 2 - 1;
        slow += ((rnd() * 2 - 1) - slow) * 0.00012;
        hiss.run(n);
        drop.run(rnd() < 0.0022 ? (rnd() * 2 - 1) * 5 : 0);
        return (hiss.bp * 0.5 + body.run(n) * 0.35) * (1 + slow * 9) + drop.bp * 0.55;
      };
    },
  },
  'rain-far': {
    desc: 'rain heard from inside your own head', dur: 6, peak: 0, wide: true,
    voice({ rnd }) {
      const lp = new SVF(420, 0.6);
      return () => lp.run(rnd() * 2 - 1);
    },
  },
  patter: {
    desc: 'drops on an umbrella', dur: 6, peak: 0, wide: true,
    voice({ rnd }) {
      const a = new SVF(620, 5), b = new SVF(1150, 4), lp = new SVF(700, 0.6);
      return () => {
        a.run(rnd() < 0.0011 ? (0.3 + rnd()) * 9 : 0);
        b.run(rnd() < 0.0009 ? (0.2 + rnd()) * 7 : 0);
        return a.bp + b.bp * 0.7 + lp.run(rnd() * 2 - 1) * 0.07;
      };
    },
  },
  hum: {
    desc: 'neon transformer', dur: 4, peak: 0,
    voice({ rnd }) {
      return (t) => [1, 2, 3, 5, 7].reduce((n, k, i) => n + Math.sin(TAU * 100 * k * t + i) / (1 + i * 1.2), 0) * (0.9 + 0.1 * Math.sin(t * 31)) + (rnd() - 0.5) * 0.15;
    },
  },
  thunder: {
    desc: 'far thunder', dur: 5, peak: 0, wide: true,
    voice({ rnd, dur }) {
      const lp = new SVF(120, 0.7);
      let roll = 0, to = 1, next = 0;
      return (t) => {
        if (t >= next) { next = t + 0.12 + rnd() * 0.4; to = 0.25 + rnd(); }
        roll += (to - roll) * 0.0004;
        lp.set(70 + 170 * exp(t, 0.9), 0.7);
        return lp.run(rnd() * 2 - 1) * roll * clamp(t / 0.35) * exp(t, 1.5) * clamp((dur - t) / 0.5);
      };
    },
  },
  // ── small things ──
  step: {
    desc: 'small wet footstep', dur: 0.26, peak: 0,
    voice({ rnd }) {
      const lp = new SVF(900, 0.8), wet = new SVF(2600 + rnd() * 1400, 1.4);
      const f = 120 + rnd() * 30;
      let ph = 0;
      return (t) => {
        ph += (TAU * f * (1 + exp(t, 0.012))) / SR;
        const n = rnd() * 2 - 1;
        wet.run(n);
        return Math.sin(ph) * exp(t, 0.024) * 0.8 + lp.run(n) * exp(t, 0.018) * 0.9 + wet.bp * clamp(t / 0.02) * exp(t, 0.05) * 0.32;
      };
    },
  },
  splash: {
    desc: 'a foot in a puddle', dur: 0.9, peak: 0,
    voice({ rnd }) {
      const a = new SVF(1400, 0.9), drops = Array.from({ length: 9 }, () => ({ at: 0.08 + rnd() * 0.5, f: 700 + rnd() * 1500 }));
      return (t) => {
        a.set(700 + 2600 * exp(t, 0.08), 0.9);
        a.run(rnd() * 2 - 1);
        return a.bp * clamp(t / 0.008) * exp(t, 0.13) + drops.reduce((n, d) => (t < d.at ? n : n + Math.sin(TAU * d.f * (t - d.at) * (1 + (t - d.at) * 7)) * exp(t - d.at, 0.022)), 0) * 0.14;
      };
    },
  },
  drip: {
    desc: 'one drop of water', dur: 0.4, peak: 0,
    voice({ rnd }) {
      const f = 820 + rnd() * 420;
      let ph = 0;
      return (t) => {
        ph += (TAU * f * (1 + 1.1 * (1 - exp(t, 0.05)))) / SR;
        return Math.sin(ph) * exp(t, 0.045) * clamp(t / 0.001);
      };
    },
  },
  cloth: {
    desc: 'fabric moving', dur: 1.1, peak: 0.4,
    voice({ rnd, dur }) {
      const bp = new SVF(1100, 0.8);
      return (t) => {
        bp.run(rnd() * 2 - 1);
        return bp.bp * Math.sin(Math.PI * clamp(t / dur)) * (0.55 + 0.45 * Math.sin(t * 23) * Math.sin(t * 9.1));
      };
    },
  },
  lantern: {
    desc: 'a warm light coming on', dur: 2.6, peak: 0,
    voice() {
      return (t) => [[1, 1], [2.01, 0.4], [3.02, 0.22], [5.4, 0.1]].reduce((n, [k, a]) => n + Math.sin(TAU * 293.66 * k * t) * a * exp(t, 0.9 / k), 0) * clamp(t / 0.18);
    },
  },
  chirp: {
    desc: 'robot syllable: glides from `note` to `to`', dur: 0.25, peak: 0,
    voice({ dur, note = 76, to, tone }) {
      const small = tone === 'tiny';
      let ph = 0;
      return (t) => {
        const u = clamp(t / dur);
        ph += (TAU * hz(note + ((to ?? note) - note) * u * u * (3 - 2 * u)) * (1 + 0.006 * Math.sin(t * 46))) / SR;
        const v = small ? Math.sin(ph + 0.5 * Math.sin(ph * 2)) : Math.sin(ph + 1.3 * Math.sin(ph) * (1 - u * 0.6)) + 0.18 * Math.sin(ph * 3);
        return v * clamp(t / 0.012) * clamp((dur - t) / 0.05);
      };
    },
  },
  // ── instruments: play a `note` (MIDI number) ──
  felt: {
    desc: 'felt piano', dur: 3.4, peak: 0,
    voice({ rnd, note = 60 }) {
      const f = hz(note), lp = new SVF(500, 0.6), d = 1.5 * Math.pow(2, (60 - note) / 24);
      const P = [1, 2, 3, 4, 5, 6].map((k) => ({ f: f * k * Math.sqrt(1 + 0.0004 * k * k), a: Math.exp(-(k - 1) * 0.95), d: d / (1 + (k - 1) * 0.55), p: rnd() * 6 }));
      return (t) => (P.reduce((n, q) => n + (Math.sin(TAU * q.f * t + q.p) + Math.sin(TAU * q.f * 1.0011 * t)) * q.a * (0.35 * exp(t, q.d * 0.25) + 0.65 * exp(t, q.d)), 0) * 0.5) * clamp(t / 0.006) + lp.run(rnd() * 2 - 1) * exp(t, 0.025) * 0.32;
    },
  },
  celesta: {
    desc: 'celesta', dur: 2, peak: 0,
    voice({ note = 84 }) {
      const f = hz(note);
      return (t) => (Math.sin(TAU * f * t) * exp(t, 0.6) + 0.3 * Math.sin(TAU * f * 4 * t) * exp(t, 0.12) + 0.1 * Math.sin(TAU * f * 9.2 * t) * exp(t, 0.03)) * clamp(t / 0.002);
    },
  },
  strings: {
    desc: 'soft held strings', dur: 5, peak: 0, wide: true,
    voice({ rnd, note = 60 }) {
      const f = hz(note), lp = new SVF(Math.min(2600, f * 3 + 300), 0.6);
      const S = Array.from({ length: 5 }, () => ({ k: 1 + (rnd() - 0.5) * 0.007, ph: rnd(), v: 4.6 + rnd(), p: rnd() * 6 }));
      return (t) => {
        let n = 0;
        for (const s of S) {
          s.ph += (f * s.k * (1 + 0.0022 * clamp(t - 0.5) * Math.sin(TAU * s.v * t + s.p))) / SR;
          s.ph -= Math.floor(s.ph);
          n += s.ph * 2 - 1;
        }
        return lp.run(n * 0.2);
      };
    },
  },
};

// ── placement ────────────────────────────────────────────────────────────────
// transition → [sound, gain, length relative to the transition]
const ON_TRANSITION = {
  whip: [['whoosh', 1, 1.5]], travel: [['whoosh', 0.9, 1.15]], zoom: [['whoosh', 0.9, 1.3], ['thud', 0.5]], spin: [['whoosh', 1, 1.3]],
  stretch: [['whoosh', 0.9, 1.3]], cube: [['whoosh', 0.7, 1.2]], doors: [['whoosh', 0.6, 1.2], ['thud', 0.5]], wipe: [['air', 0.8, 1.2]], blinds: [['air', 0.8, 1.2]],
  flash: [['shutter', 0.8]], glitch: [['glitch', 0.6, 0.9]], pixelate: [['glitch', 0.45, 0.9]], burn: [['crackle', 0.8, 1.3]], leak: [['shimmer', 0.4]],
  liquid: [['air', 0.8, 1.3]], ink: [['air', 0.7, 1.3]], ripple: [['air', 0.8, 1.3]], iris: [['air', 0.6, 1.2]], defocus: [['air', 0.6, 1.2]],
};
// camera move → events, given the move's own length
const ON_CAMERA = {
  'punch-in': () => [['thud', 0.06, 0.8]],
  'crash-zoom': () => [['whoosh', 0, 0.8, 0.5], ['impact', 0.3, 0.7]],
  'whip-from-left': () => [['whoosh', 0, 0.9, 0.5]],
  'whip-from-right': () => [['whoosh', 0, 0.9, 0.5]],
  'whip-from-top': () => [['whoosh', 0, 0.9, 0.5]],
  'spin-in': () => [['whoosh', 0, 0.9, 0.7]],
  'tilt-reveal': () => [['air', 0, 0.8, 1.4]],
  'snap-zoom': (d) => [['thud', d / 3, 0.9], ['impact', (d * 2) / 3, 0.7]],
  'bullet-time': (d) => [['drop', d * 0.28, 0.6]],
  dive: (d) => [['riser', Math.max(0, d - Math.min(1.6, d * 0.6)), 0.8, Math.min(1.6, d * 0.6)]],
};

/** Events for the cuts and camera moves of a normalised composition: [{ type, at, gain, dur, pan }]. */
export function autoEvents(comp) {
  const out = [];
  comp.scenes.forEach((s, i) => {
    const prev = comp.scenes[i - 1];
    const arrivesWithSound = prev && ON_TRANSITION[prev.transition.type];
    if (s.camera) {
      const { moves } = parseCamera(s.camera);
      const total = moves.reduce((n, m) => n + (m.share ?? 1), 0) || 1;
      let a = 0;
      for (const m of moves) {
        const len = ((m.share ?? 1) / total) * s.duration;
        for (const [type, at, gain, dur] of ON_CAMERA[m.preset]?.(len) || []) if (!(arrivesWithSound && a + at < 0.35)) out.push({ type, at: s.start + a + at, gain, dur });
        a += len;
      }
    }
    const tr = s.transition;
    if (!tr.duration) return;
    const mid = s.start + s.duration - tr.duration / 2;
    for (const [type, gain, rel] of ON_TRANSITION[tr.type] || []) {
      const snd = SOUNDS[type];
      const dur = rel ? Math.max(0.25, tr.duration * rel) : snd.dur;
      // the accent of the sound lands on the middle of the transition; a hit closes it
      const at = type === 'thud' ? mid + tr.duration * 0.35 : mid - dur * snd.peak;
      out.push({ type, at, gain, dur, pan: snd.pans ? -(tr.dir[0] || 0) * 0.7 : 0 });
    }
  });
  return out;
}

/**
 * Synthesise events into one stereo track, `duration` seconds long.
 * Event: { type, at, gain, dur, pan -1..1, fade: [in, out] s, room 0..1 (reverb), note (instruments) }.
 */
export function synthSfx(events, duration, seed = 1) {
  const N = Math.ceil(duration * SR);
  const left = new Float32Array(N);
  const right = new Float32Array(N);
  const send = events.some((e) => e.room) ? new Float32Array(N) : null;
  events.forEach((e, i) => {
    const snd = SOUNDS[e.type];
    if (!snd) throw new Error(`Unknown sound "${e.type}". Sounds: ${Object.keys(SOUNDS).join(', ')}`);
    const dur = e.dur || snd.dur;
    const n = Math.ceil(dur * SR);
    // a wide sound is two takes of the same thing, one per ear
    const takes = (snd.wide ? [0, 1] : [0]).map((w) => {
      const run = snd.voice({ ...e, rnd: rngOf(seed * 7919 + i * 104729 + 11 + w * 50021), dur });
      const buf = new Float32Array(n);
      let top = 1e-6;
      for (let k = 0; k < n; k++) {
        buf[k] = run(k / SR);
        top = Math.max(top, Math.abs(buf[k]));
      }
      return { buf, g: ((e.gain ?? 1) * 0.8) / top };
    });
    const tail = Math.min(n, Math.round(0.008 * SR)); // no click at the end
    const [fi, fo] = (e.fade || [0, 0]).map((x) => Math.max(1, x * SR));
    const off = Math.round(e.at * SR);
    for (let k = 0; k < n; k++) {
      const j = off + k;
      if (j < 0 || j >= N) continue;
      const env = Math.min(1, (n - k) / tail) * (e.fade ? Math.sin((Math.PI / 2) * Math.min(1, k / fi)) * Math.sin((Math.PI / 2) * Math.min(1, (n - k) / fo)) : 1);
      const a = takes[0].buf[k] * takes[0].g * env;
      const b = takes[1] ? takes[1].buf[k] * takes[1].g * env : a;
      // a panning sound crosses from one side to the other
      const pan = clamp((e.pan || 0) * (snd.pans ? 1 - (2 * k) / n : 1), -1, 1);
      left[j] += a * Math.cos(((pan + 1) * Math.PI) / 4) * 1.2;
      right[j] += b * Math.sin(((pan + 1) * Math.PI) / 4) * 1.2;
      if (send && e.room) send[j] += (a + b) * 0.5 * e.room;
    }
  });
  if (send) reverb(send, left, right);
  for (let k = 0; k < N; k++) {
    left[k] = Math.tanh(left[k]);
    right[k] = Math.tanh(right[k]);
  }
  return { left, right, sampleRate: SR, duration };
}

/** A small feedback delay network: eight lines, mixed with a Householder matrix, darker as it decays. */
function reverb(input, left, right, seconds = 2.2) {
  const L = [1117, 1361, 1613, 1871, 2129, 2423, 2687, 3041].map((n) => ({ buf: new Float32Array(n), i: 0, g: Math.pow(10, (-3 * n) / SR / seconds), lp: 0 }));
  for (let k = 0; k < input.length; k++) {
    let sum = 0, l = 0, r = 0;
    L.forEach((d, j) => {
      d.lp += (d.buf[d.i] - d.lp) * 0.42;
      sum += d.lp;
      if (j % 2) r += j % 4 === 1 ? d.lp : -d.lp;
      else l += j % 4 === 0 ? d.lp : -d.lp;
    });
    for (const d of L) {
      d.buf[d.i] = input[k] + (d.lp - sum / 4) * d.g;
      d.i = (d.i + 1) % d.buf.length;
    }
    left[k] += l * 0.42;
    right[k] += r * 0.42;
  }
}
