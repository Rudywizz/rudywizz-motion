// rain-street — a short film in a wet neon street, told without a word: "One Umbrella".
// Colour rule: the street is always cold. The only warm light in the film is the lantern under the umbrella,
// so when Bit gives the umbrella away, the warmth leaves with it, and when it comes back, so does Bit.
import { THREE, CineRig, wetGround, rainfall, weatherUniforms, MAX_LIGHTS } from '../../engine/cine3d.js';
import { Bit, Tiny, Umbrella } from './bots.js';
import { buildStreet, cardboard, filmShops } from './street.js';

export const LENGTH = 42;
const BOX = [2.9, -2.35];
const PLANT = [BOX[0] - 0.17, 0.2, BOX[1] + 0.13]; // where the umbrella stands: in the near corner of the box
const MEET = 6.62; // where Bit runs out of power (x)

// ── small tools ─────────────────────────────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Keyframes [[t, value], ...] with eased segments; values are numbers or arrays. */
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, vb] = keys[i];
    if (t > b) continue;
    const [a, va] = keys[i - 1];
    const u = smooth((t - a) / (b - a));
    return Array.isArray(va) ? va.map((v, j) => v + (vb[j] - v) * u) : va + (vb - va) * u;
  }
  return keys[keys.length - 1][1];
}
/** The last value set at or before t (for moods). */
const hold = (t, keys) => keys.reduce((v, [a, b]) => (t >= a ? b : v), keys[0][1]);

// ── blocking ────────────────────────────────────────────────────────────────
const SPEED = 0.62; // metres per second: two steps a second
/** Where Bit is, which way it faces, how much it is walking. */
function bitPath(t) {
  if (t < 18.2) {
    const x = t < 9 ? -4 + SPEED * t : 1.58 + SPEED * 0.25 * (1 - Math.pow(1 - clamp((t - 9) / 0.5), 2));
    return { x, z: 0.2, yaw: kf(t, [[9.9, 1.2], [10.8, 2.35]]), walk: 1 - smooth(clamp((t - 8.95) / 0.5)) };
  }
  if (t < 24) {
    const u = clamp((t - 18.2) / 1.2);
    const a = t < 22.9 ? V(1.95, 0, -1.05).lerp(V(2.36, 0, -1.74), 1 - Math.pow(1 - u, 1.6)) : V(2.36, 0, -1.74).lerp(V(2.75, 0, -1.2), Math.pow(clamp((t - 22.9) / 1.1), 1.5));
    return { x: a.x, z: a.z, yaw: kf(t, [[22.5, 2.35], [23.3, 1.05]]), walk: Math.max(1 - smooth(clamp((t - 18.9) / 0.5)), smooth(clamp((t - 22.9) / 0.4))) };
  }
  if (t < 36) {
    // the walk gets slower as the battery goes
    const T = 3.5, u = clamp((t - 24) / T);
    const x = MEET - SPEED * T * 0.62 * (1 - u) * (1 + 0.6 * (1 - u) * 0.4);
    return { x, z: 0.1, yaw: 1.18, walk: 1 - smooth(clamp((t - 26.9) / 0.65)) };
  }
  return { x: 6.9 + SPEED * (t - 36), z: 0.1, yaw: Math.PI / 2, walk: 1 };
}

const bitPower = (t) => {
  if (t < 25.6) return 1;
  if (t < 27.9) { const f = Math.sin(t * 31) * Math.sin(t * 17.3 + 1); return f > 0.55 - (t - 25.6) * 0.18 ? 0.18 : 1 - (t - 25.6) * 0.18; }
  if (t < 31.7) return clamp(0.5 - (t - 27.9) * 1.9, 0, 1);
  if (t < 32.2) return Math.sin(t * 61) > 0.1 ? 0.7 : 0.1;
  return 1;
};

/** The whole performance at time t. */
export function act(t) {
  const b = bitPath(t);
  const blink = (seed) => { const k = (t * 0.31 + seed) % 1; return k < 0.035 ? 0.1 : 1; };
  // ── Bit ──
  const hold1 = [0.27, 0.36, 0.2, 1]; // the hand that carries the umbrella (its left, our right)
  const give = kf(t, [[19.3, 0], [20.6, 1], [21.3, 1], [22, 0]]);
  const hasU = t < 20.7 || t >= 36;
  const bit = {
    ...b, t,
    headYaw: kf(t, [[0, -0.25], [9.9, -0.25], [10.6, 0.25], [15.9, 0.2], [16.3, 0.05], [17.1, 0.2], [24, 0.1], [24.2, -0.12], [32.2, -0.1], [33, 0.55], [35.9, 0.5], [36, 0.22]]),
    headPitch: kf(t, [[0, 0], [10.4, 0], [11.1, 0.16], [15.6, 0.14], [16.1, -0.42], [16.8, -0.42], [17.4, 0.16], [19.2, 0.22], [22.3, 0.22], [23, 0], [24, 0.06], [26, 0.12], [27.9, 0.16], [28.7, 0.4], [31.75, 0.4], [32.4, -0.3], [33, -0.16], [35.9, -0.2], [36, 0]]),
    headRoll: kf(t, [[10.4, 0], [11, 0.16], [15.4, 0.1], [17, 0], [21.3, 0], [21.8, 0.14], [22.5, 0], [33, 0], [33.6, -0.14], [35.8, -0.1], [36, 0]]),
    lean: kf(t, [[19.2, 0], [20.4, 0.24], [21.4, 0.2], [22.3, 0], [26.5, 0], [28.6, 0.14], [31.75, 0.14], [32.4, 0]]),
    squat: kf(t, [[19.2, 0], [20.4, 0.05], [21.6, 0.05], [22.4, 0], [27.6, 0], [28.5, 0.045], [31.75, 0.045], [32.2, -0.01], [32.6, 0]]),
    hands: [
      t > 19 && t < 22.3 ? [-0.1, 0.4, 0.3, kf(t, [[19, 0], [19.8, 1], [21.2, 1], [22.2, 0]])] : null,
      t < 22.3 ? [hold1[0] - 0.12 * give, hold1[1] - 0.04 * give, hold1[2] + 0.2 * give, kf(t, [[21.1, 1], [22.2, 0]])] : t >= 36 ? hold1 : t > 33.4 ? [0.36, 0.5 + 0.03 * Math.sin(t * 9), 0.2, kf(t, [[33.4, 0], [34.1, 1]])] : null,
    ],
    face: {
      power: bitPower(t), seed: Math.floor(t * 12),
      noise: t > 25.6 && t < 28.5 ? 0.25 + (t - 25.6) * 0.22 : t > 31.6 && t < 32.25 ? 0.6 : 0,
      open: t > 26.4 && t < 28.4 ? 0.45 : blink(0.4),
      mood: hold(t, [[0, 'neutral'], [5.2, 'happy'], [9.6, 'neutral'], [10.5, 'wide'], [12, 'neutral'], [15.9, 'neutral'], [17, 'sad'], [17.7, 'neutral'], [21.5, 'happy'], [24, 'neutral'], [25.7, 'sad'], [32.2, 'wide'], [33.5, 'happy'], [36, 'happy']]),
      mouth: hold(t, [[0, 'none'], [5.2, 'smile'], [9.6, 'flat'], [10.5, 'o'], [12, 'flat'], [16.9, 'frown'], [17.6, 'flat'], [21.5, 'smile'], [24.2, 'flat'], [25.7, 'frown'], [32.2, 'o'], [33.5, 'smile']]),
      x: kf(t, [[9.8, 0], [10.2, 2], [15.8, 1], [16.1, 0], [17.1, 1], [23, 0], [32.5, 0], [32.9, 2], [35.9, 2], [36, 0]]),
      y: kf(t, [[10.2, 0], [10.8, 1], [15.8, 1], [16.1, -2], [16.8, -2], [17.3, 1], [19, 2], [22.4, 1], [23, 0], [27, 1], [32, 1], [32.4, -2], [33.2, 0]]),
    },
  };
  // ── Tiny ──
  const boxed = t < 24, saved = t >= 24;
  const riding = t >= 36;
  const tiny = {
    t,
    x: BOX[0], z: BOX[1], y: 0.0, yaw: -0.42,
    legs: kf(t, [[11, 0.05], [13.2, 0.05], [13.9, 0.1], [21.2, 0.1], [22.2, 0.16]]),
    shiver: boxed ? 1 - smooth(clamp((t - 20.6) / 0.8)) : 0,
    pitch: kf(t, [[13.2, 0.1], [13.9, -0.26], [19.6, -0.3], [20.6, -0.55], [21.4, -0.4], [22.6, -0.25]]),
    turn: kf(t, [[22.8, 0], [23.8, 0.6]]),
    roll: 0, grip: 0,
    face: {
      power: kf(t, [[0, 0.26], [13.2, 0.26], [13.9, 0.5], [20.4, 0.5], [21.4, 1]]) * (t < 20 ? 0.82 + 0.18 * Math.sin(t * 9) : 1),
      open: kf(t, [[12.6, 0.4], [13.3, 0.4], [13.6, 1]]) * blink(0.1),
      mood: hold(t, [[0, 'sad'], [20.9, 'wide'], [22, 'happy'], [23.2, 'neutral'], [30, 'neutral'], [33.2, 'happy']]),
      mouth: hold(t, [[0, 'none'], [13.8, 'frown'], [20.9, 'o'], [22, 'smile'], [23.2, 'flat'], [24, 'smile']]),
      x: 0, y: 0, noise: 0, seed: 1,
    },
  };
  if (saved && !riding) {
    const away = 1 - smooth(clamp((t - 30.2) / 1.7));
    // on its very long legs, holding the umbrella over Bit
    Object.assign(tiny, {
      x: MEET + 0.62 + away * 0.85, z: -0.58 - away * 0.95, yaw: 0.45, turn: kf(t, [[33.6, -0.55], [34.4, -0.25]]), shiver: 0, grip: 1,
      legs: 0.6 + 0.02 * Math.sin(t * 2.3), roll: 0.05 * Math.sin(t * 1.7), pitch: 0.06 * Math.sin(t * 1.3 + 1) + 0.1,
      step: 0,
    });
    tiny.face.power = 1;
    tiny.face.open = blink(0.7);
  }
  return { bit, tiny, hasU, riding, saved };
}

// ── shots ───────────────────────────────────────────────────────────────────
// `tall` reframes a shot for 9:16: k widens the lens, l moves the point the camera looks at.
// each: from, cam(u 0..1, t, people) → { p, l, fov, f: focus point, ap: aperture }, rim / key: the film lights that follow the subject
export const SHOTS = [
  { name: 'puddle', from: 0, ap: 0.005, cam: (u, t, w) => { const e = smooth(clamp((t - 2.3) / 1.9)); return { p: [w.x * 0.8 - 0.35 + 0.25 * u, 0.8 - 0.2 * e, 3.5 - 0.1 * u], l: [w.x * 0.85 - 0.35, -0.88 + 1.66 * e, 0], fov: 37, f: 'bit' }; } },
  { name: 'street', from: 4.2, ap: 0.018, cam: (u) => ({ p: [4.1 - 0.5 * u, 0.82 + 0.1 * u, 2.2 - 0.1 * u], l: [-2.5, 1.5 - 0.15 * u, -0.75], fov: 38, f: 'bit' }) },
  { name: 'notice', from: 8.7, ap: 0.03, cam: (u) => ({ p: [3.75 - 0.25 * u, 0.58, -1.95 + 0.12 * u], l: [1.62, 0.92, 0.2], fov: 33, f: 'bitFace' }) },
  { name: 'box', from: 12, ap: 0.03, tall: { k: 1.6 }, cam: (u) => ({ p: [2.28 + 0.16 * u, 0.86 - 0.2 * u, -0.35 - 0.62 * u], l: [2.9, 0.27, -2.35], fov: 31, f: 'tiny' }) },
  { name: 'decide', from: 15.2, ap: 0.032, tall: { k: 1.75, l: () => [0, 0.08, 0] }, cam: (u) => ({ p: [2.62 - 0.08 * u, 0.74, -0.82 + 0.06 * u], l: [1.66, 0.93, 0.18], fov: 36, f: 'bitFace' }) },
  { name: 'give', from: 18.2, ap: 0.02, tall: { k: 1.75, l: () => [0.16, 0.12, -0.15] }, cam: (u) => ({ p: [4.65 - 0.35 * u, 0.62 + 0.08 * u, 0.05 + 0.1 * u], l: [2.55, 0.68, -2.0], fov: 35, f: 'between' }) },
  { name: 'alone', from: 24, ap: 0.026, cam: (u, t, w) => ({ p: [w.x + 2.5 - 0.35 * u, 0.5, 1.15], l: [w.x - 0.1, 0.72, 0.02], fov: 33, f: 'bitFace' }) },
  { name: 'dark', from: 28.5, ap: 0.032, tall: { k: 1.6, l: () => [0.19, 0.08, -0.25] }, cam: (u) => ({ p: [MEET + 1.78 - 0.12 * u, 0.6, 0.98], l: [MEET - 0.2, 0.83, 0.34], fov: 33, f: 'bitFace' }) },
  { name: 'reveal', from: 32.4, ap: 0.016, tall: { k: 1.6, l: (u) => { const e = 1 - smooth(clamp(u * 1.7)); return [0.19 * e, 0.08, -0.25 * e]; } }, cam: (u) => { const e = smooth(clamp(u * 1.7)); return { p: [MEET + 1.68 + 1.0 * e, 0.6 - 0.16 * e, 1.0 + 1.2 * e], l: [MEET - 0.2 + 0.35 * e, 0.84 + 0.14 * e, 0.34 - 0.5 * e], fov: 33 + 3 * e, f: 'bitFace' }; } },
  { name: 'home', from: 36, ap: 0.014, tall: { k: 1.4, l: (u) => [0, 0, -0.9 * (1 - smooth(u))] }, cam: (u) => { const e = smooth(u); return { p: [5.2 + 0.5 * e, 0.32 + 1.75 * e, 1.05 - 0.15 * e], l: [12, 0.95 + 0.17 * e, -0.55], fov: 40, f: 'bit' }; } },
];

// ── sound map ───────────────────────────────────────────────────────────────
function soundMap() {
  const e = [];
  const add = (type, at, gain, o = {}) => e.push({ type, at, gain, ...o });
  // the weather: the street, then the same rain heard through cloth
  add('rain', 0, 0.34, { dur: 28.2, fade: [1.2, 1.6] });
  add('rain', 30.7, 0.13, { dur: LENGTH - 30.7, fade: [1.5, 3] });
  add('rain-far', 27, 0.045, { dur: 6, fade: [1.4, 2] });
  add('patter', 0.2, 0.2, { dur: 18.2, fade: [1, 0.15] });
  add('patter', 18.2, 0.12, { dur: 5.8, fade: [0.1, 0.1] });
  add('patter', 30.5, 0.3, { dur: LENGTH - 30.5, fade: [0.7, 3] });
  add('hum', 4.2, 0.05, { dur: 4.6, fade: [0.1, 0.1] });
  add('thunder', 24.6, 0.4, { room: 0.5 });
  // steps, on the frames where a foot lands
  let d = 0, prev = bitPath(0), n = Math.floor(0.25 / 0.31 + 0.5);
  for (let t = 1 / 240; t < LENGTH - 2; t += 1 / 240) {
    const p = bitPath(t), m = Math.hypot(p.x - prev.x, p.z - prev.z);
    if (m < 0.1) d += m;
    prev = p;
    const k = Math.floor(d / 0.31);
    if (k !== n) {
      n = k;
      if (p.walk > 0.25) add('step', t, t < 4.2 ? 0.42 : t > 36 ? 0.2 : 0.3, { pan: ((k % 2) - 0.5) * 0.3 });
    }
  }
  add('splash', 1.82, 0.6, { room: 0.2 });
  add('splash', 2.32, 0.42, { room: 0.2 });
  // voices: both robots speak in tones
  const say = (who, at, notes, gain = 0.3) => notes.forEach(([dt, a, b, dur]) => add('chirp', at + dt, gain, { note: a, to: b, dur, tone: who, room: 0.35 }));
  say('tiny', 9.75, [[0, 88, 85, 0.22], [0.34, 85, 80, 0.34]], 0.16);
  say('bit', 10.75, [[0, 69, 76, 0.28]], 0.24);
  say('tiny', 13.5, [[0, 84, 88, 0.2], [0.3, 87, 81, 0.4]], 0.22);
  say('bit', 17.05, [[0, 71, 66, 0.4]], 0.22);
  say('tiny', 20.95, [[0, 81, 93, 0.3]], 0.26);
  say('bit', 21.7, [[0, 72, 76, 0.14], [0.2, 76, 81, 0.24]], 0.26);
  say('tiny', 22.4, [[0, 88, 88, 0.1], [0.16, 93, 91, 0.2]], 0.2);
  say('bit', 25.75, [[0, 68, 61, 0.5]], 0.2);
  say('bit', 27.85, [[0, 64, 38, 1.1]], 0.32);
  say('bit', 32.2, [[0, 64, 79, 0.35]], 0.28);
  say('tiny', 33.35, [[0, 88, 93, 0.12], [0.18, 93, 96, 0.22]], 0.24);
  say('bit', 34, [[0, 76, 81, 0.16], [0.22, 81, 84, 0.3]], 0.28);
  add('glitch', 26.1, 0.1, { dur: 0.3 });
  add('glitch', 27.2, 0.14, { dur: 0.4 });
  add('cloth', 19.4, 0.3);
  add('thud', 20.7, 0.22);
  add('lantern', 20.75, 0.16, { room: 0.5 });
  // near silence: one drop at a time
  for (const [t, g] of [[28.95, 0.3], [29.75, 0.22], [30.3, 0.26]]) add('drip', t, g, { room: 0.8 });
  add('lantern', 30.75, 0.3, { room: 0.7 });

  // the score: felt piano, a held string under it, a celesta for the umbrella. D major, one bar = 4 s
  const N = (at, note, gain, o) => add('felt', at, gain, { note, room: 0.55, ...o });
  const S = (at, dur, notes, gain) => notes.forEach((note, i) => add('strings', at, gain, { note, dur, fade: [Math.min(1.8, dur * 0.35), Math.min(2, dur * 0.4)], pan: (i / Math.max(1, notes.length - 1) - 0.5) * 1.1, room: 0.6 }));
  const motif = [[0, 78], [0.5, 81], [1, 76], [1.5, 74], [2.5, 69]]; // F# A E D . A
  const tune = (at, gain, shift = 0, type = 'felt') => motif.forEach(([dt, n]) => add(type, at + dt, gain, { note: n + shift, room: 0.55 }));
  tune(0.5, 0.2);
  [[0.5, 50], [0.5, 57], [2.5, 54], [4.5, 47], [4.5, 54], [6.5, 59], [8.5, 43], [8.5, 50]].forEach(([t, n]) => N(t, n, 0.2));
  tune(4.5, 0.22);
  tune(4.5, 0.06, 12, 'celesta');
  S(4.2, 6, [50, 57, 62, 66], 0.07);
  // the box: two notes that don't resolve
  N(12.2, 59, 0.2); N(12.2, 66, 0.15); N(14.2, 73, 0.14); N(14.8, 71, 0.14);
  S(12, 6.4, [47, 54, 61], 0.07);
  N(16.1, 67, 0.16); N(17.1, 66, 0.16);
  // the gift
  S(18.6, 5.6, [43, 50, 59, 62, 69], 0.08);
  [[18.7, 55], [19.7, 62], [20.75, 74], [20.75, 43], [21.25, 78], [21.75, 81], [22.75, 76]].forEach(([t, n]) => N(t, n, 0.22));
  tune(20.75, 0.09, 12, 'celesta');
  // alone: the tune comes apart
  N(24.5, 78, 0.17); N(25.25, 81, 0.13); N(26.25, 76, 0.1); N(24.5, 47, 0.16);
  S(24, 4.2, [47, 59], 0.06);
  // the light returns
  S(30.8, 5.6, [50, 57, 62, 66, 69], 0.11);
  S(31.4, 5, [38], 0.12);
  [[30.75, 74], [31.25, 78], [31.75, 81], [32.4, 86], [32.4, 50], [32.4, 57]].forEach(([t, n]) => N(t, n, 0.22));
  tune(33, 0.2);
  S(35.8, 5.8, [43, 50, 59, 62, 66, 71], 0.11);
  tune(36, 0.26); tune(36, 0.12, 12, 'celesta');
  [[36, 43], [36, 50], [38, 45], [38, 52], [38.9, 78], [39.4, 76], [39.9, 74], [39.9, 38], [39.9, 50], [39.9, 57], [39.9, 66]].forEach(([t, n]) => N(t, n, 0.24));
  return e;
}

const span = (p) => (Array.isArray(p.part) && p.part[1] > p.part[0] ? [clamp(p.part[0], 0, LENGTH), clamp(p.part[1], 0, LENGTH)] : [0, LENGTH]);

export default {
  id: 'rain-street',
  title: 'Rain Street',
  tagline: 'A wordless short film in a wet neon street: two small robots, one umbrella. Real reflections, depth of field, rain and its own score',
  fonts: [['Tilt Neon', 400], ['Fraunces', 400, 'italic']],
  defaults: {
    text: 'One Umbrella',
    duration: LENGTH,
    signs: ['CAFE', 'REPAIR', 'HOTEL'],
    credit: '',
    umbrella: '#ffb21a',
    part: null,
  },
  options: {
    text: 'Title shown over the last shot',
    signs: 'Neon signs on the shops: [cafe, repair shop, tall hotel sign]',
    credit: 'Small line under the title',
    umbrella: 'Umbrella colour. Keep it warm: it is the only warm thing in the street',
    part: 'Play only a part of the film: [from, to] in seconds (0-42). Set `duration` to the same length for normal speed',
  },

  setup: (api) => createWorld({ W: api.W, H: api.H, p: api.p, rnd: api.rng(api.p.seed || 7) }),

  sounds: ({ p }) => {
    const [a, b] = span(p), k = p.duration / (b - a);
    return soundMap().filter((e) => e.at + (e.dur || 0) > a && e.at < b).map((e) => {
      const cut = Math.max(0, a - e.at); // a bed that was already running
      return { ...e, at: (e.at + cut - a) * k, ...(e.dur ? { dur: Math.max(0.05, Math.min(e.dur - cut, b - Math.max(a, e.at))) } : {}) };
    });
  },

  frame(api, tIn, s) {
    const { ctx, W, H, p } = api;
    // a shorter scene plays the same film faster; by default one second is one second
    const [from, to] = span(p);
    const t = clamp(from + (tIn / p.duration) * (to - from), 0, LENGTH);
    const fade = Math.min(smooth(clamp((t + 0.12) / 0.8)), 1 - smooth(clamp((t - 40.6) / 1.2)));
    ctx.drawImage(renderFilm(s, t, { fade }), 0, 0, W, H);

    // ── title ──
    const k = smooth(clamp((t - 38.1) / 1.2)) * (1 - smooth(clamp((t - 40.6) / 1)));
    if (k > 0 && p.text) {
      const S = Math.min(W, H);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff1dc';
      ctx.shadowColor = 'rgba(255,170,70,0.55)';
      ctx.shadowBlur = S * 0.03;
      ctx.font = `italic 400 ${S * 0.098}px Fraunces`;
      ctx.fillText(p.text, W / 2, H * 0.225 + (1 - k) * S * 0.012);
      if (p.credit) {
        ctx.shadowBlur = 0;
        ctx.globalAlpha = k * 0.75;
        ctx.font = `italic 400 ${S * 0.027}px Fraunces`;
        ctx.fillText(p.credit, W / 2, H * 0.225 + S * 0.056);
      }
      ctx.restore();
    }
  },
};
const FACE = new THREE.Color('#25f0d4');
const PUDDLE_STEPS = [[-3.5, 0.3, 0.8], [-3.18, 0.1, 1.3], [-2.87, 0.3, 1.82], [-2.56, 0.1, 2.32], [-2.25, 0.3, 2.82], [-1.94, 0.1, 3.32]];

/** Build the street, the robots and the lights. `shops` makes another street than the film's (see street.js). */
export function createWorld({ W, H, p, rnd, shops = null, streetOptions, taps = 160, drops = 11000 }) {
  const rig = new CineRig(W, H, { taps });
  const scene = new THREE.Scene();
  const fog = new THREE.Color('#0b1524');
  scene.background = fog;
  scene.fog = new THREE.FogExp2(fog, 0.034);
  // what glossy things reflect: a dark sky with coloured strips of light
  const env = new THREE.Scene();
  env.background = new THREE.Color('#070c15');
  for (const [c, k, x, y, z, w, h] of [['#ff3d9a', 5, -6, 1.5, -5, 4, 1.2], ['#2fd5ff', 6, 6, 1.5, -5, 4, 1.2], ['#bfe4ff', 9, 0, 7, 3, 3, 2], ['#5c7dff', 3, 0, 2, 8, 9, 1.4], ['#9fd4ff', 4, -8, 4, 4, 1.4, 4]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  }
  scene.environment = new THREE.PMREMGenerator(rig.renderer).fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight('#5f86b8', '#141a24', 0.75));

  const street = buildStreet(shops || filmShops(p.signs), rnd, streetOptions);
  scene.add(street.group);
  for (const l of street.lights) if (l.real) {
    const q = new THREE.PointLight(l.color, l.real, 9, 1.8);
    q.position.copy(l.pos);
    scene.add(q);
  }
  if (!shops) {
    const box = cardboard(rnd);
    box.position.set(BOX[0], 0, BOX[1]);
    box.rotation.y = -0.42;
    scene.add(box);
  }

  const shared = weatherUniforms();
  shared.fogColor.value = fog;
  const ground = wetGround(shared);
  scene.add(ground);
  ground.material.uniforms.pools.value[0].set(-2.75, 1.25, 2.5);
  ground.material.uniforms.pools.value[1].set(2.1, -0.55, 0.8);
  ground.material.uniforms.pools.value[2].set(MEET + 0.5, 0.75, 1.1);
  ground.material.uniforms.pools.value[3].set(10.2, 0.2, 1.5);
  const rain = rainfall(shared, drops, p.seed || 7);
  scene.add(rain);

  const bit = new Bit(), tiny = new Tiny(), umbrella = new Umbrella(p.umbrella);
  scene.add(bit.root, tiny.root, umbrella.root);

  // film lights: a cold rim from behind and a soft key from the camera side; both follow the subject
  const spot = (c, i, angle, shadow) => {
    const s = new THREE.SpotLight(c, i, 14, angle, 0.8, 1.6);
    if (shadow) {
      s.castShadow = true;
      s.shadow.mapSize.set(2048, 2048);
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.02;
      s.shadow.radius = 5;
      s.shadow.camera.near = 0.5;
    }
    scene.add(s, s.target);
    return s;
  };
  const rim = spot('#8fd0ff', 60, 0.5, true), key = spot('#a8c4ea', 9, 0.6, false);

  // distance walked, for feet that don't slide
  const FPS = 240, dist = new Float32Array(Math.ceil(LENGTH * FPS) + 2);
  let prev = bitPath(0);
  for (let i = 1; i < dist.length; i++) {
    const b = bitPath(i / FPS), d = Math.hypot(b.x - prev.x, b.z - prev.z);
    dist[i] = dist[i - 1] + (d < 0.1 ? d : 0);
    prev = b;
  }
  const camera = new THREE.PerspectiveCamera(35, W / H, 0.08, 90);
  return { rig, scene, street, shared, ground, rain, bit, tiny, umbrella, rim, key, camera, dist, FPS, portrait: H > W };
}

/** Pose and photograph the film at second t. Returns the canvas. */
export function renderFilm(s, t, o = {}) {
  const a = act(t);
  const i = SHOTS.findLastIndex((q) => t >= q.from);
  const shot = SHOTS[i], end = SHOTS[i + 1]?.from ?? LENGTH;

  a.bit.dist = s.dist[Math.min(s.dist.length - 1, Math.round(t * s.FPS))];
  s.bit.pose(a.bit);
  // ── who holds the umbrella ──
  const U = s.umbrella, hand = s.bit.handWorld[1];
  const sway = Math.sin(t * 1.9) * 0.02;
  let shelter = 1;
  if (a.riding) {
    // on Bit's head, all the way home
    const top = V(-0.06, 0.475, 0.0).applyMatrix4(s.bit.head.matrixWorld);
    s.tiny.pose({ ...a.tiny, x: top.x, y: top.y - 0.03, z: top.z, yaw: a.bit.yaw + 0.25 + a.bit.headYaw * 0.5, legs: 0, pitch: 0, roll: Math.sin(t * 6.2) * 0.04, grip: 0, shiver: 0, turn: kf(t, [[37, 0], [38, 0.5]]), step: 0 });
    U.pose(hand, sway, 0.1 + sway, 0.4, 1);
  } else {
    s.tiny.pose(a.tiny);
    if (a.saved) {
      const on = smooth(clamp((t - 30.2) / 1.7)); // it comes in from the side, light first
      if (t < 28.5) U.pose(V(...PLANT), 0.08, 0.16, 0.2, 1); // left behind, a warm blur far back in the street
      else U.pose(s.tiny.handWorld[0].clone().lerp(s.tiny.handWorld[1], 0.5).add(V(0.02, -0.08, 0)), 0.34 + sway, 0.36 + sway, 0.4, on);
      shelter = t < 28.5 ? 1 : on;
    } else {
      const g = kf(t, [[19.3, 0], [20.7, 1]]);
      const held = hand.clone();
      U.pose(held.lerp(V(...PLANT), g).add(V(0, Math.sin(g * Math.PI) * 0.2, 0)), sway * (1 - g) - 0.2 * g, (0.1 + sway) * (1 - g) - 0.26 * g, 0.4 - 0.2 * g, 1);
      if (g > 0 && t < 22.2) {
        // both hands stay on the pole until it stands by itself, sliding up as it goes down
        const grip = (k, w) => [...s.bit.root.worldToLocal(U.root.localToWorld(V(0, k, 0))).toArray(), w];
        const w = kf(t, [[21.3, 1], [22.2, 0]]);
        s.bit.pose({ ...a.bit, hands: [grip(0.12 + 0.28 * g, kf(t, [[19.3, 0], [19.9, 1], [21.2, 1], [22, 0]])), grip(0.2 * g, w)] });
      }
    }
  }
  s.tiny.root.visible = a.riding || !a.saved || t >= 30.2;

  // ── camera ──
  const face = V(0, 0.25, 0.2).applyMatrix4(s.bit.head.matrixWorld);
  const tinyAt = s.tiny.body.getWorldPosition(V(0, 0, 0)).add(V(0, 0.12, 0.08));
  const c = shot.cam(clamp((t - shot.from) / (end - shot.from)), t, a.bit);
  const tall = s.portrait ? shot.tall || {} : null;
  if (tall?.l) c.l = c.l.map((v, j) => v + tall.l(clamp((t - shot.from) / (end - shot.from)))[j]);
  const n = (k, f) => Math.sin(t * f + k) * 0.6 + Math.sin(t * f * 2.3 + k * 3.1) * 0.4;
  const cam = s.camera;
  cam.position.set(c.p[0] + n(1, 0.8) * 0.008, c.p[1] + n(2, 0.9) * 0.007, c.p[2] + n(3, 0.7) * 0.008);
  cam.up.set(n(4, 0.6) * 0.003, 1, 0);
  cam.lookAt(c.l[0] + n(5, 0.7) * 0.006, c.l[1] + n(6, 0.8) * 0.006, c.l[2]);
  cam.fov = tall ? c.fov * (tall.k || 1.35) : c.fov;
  cam.aspect = s.rig.W / s.rig.H;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  const aim = c.f === 'bit' || c.f === 'bitFace' ? face : c.f === 'tiny' ? tinyAt : c.f === 'between' ? face.clone().lerp(tinyAt, 0.5) : V(...c.f);
  return expose(s, { t, aim, shot, shelter, subject: shot.name === 'box' ? V(BOX[0], 0.3, BOX[1]) : V(a.bit.x, 0.6, a.bit.z), power: a.bit.face.power, steps: t < 4.2 ? PUDDLE_STEPS : [], ...o });
}

/** Light what has been posed, set the weather and take the picture with s.camera. `aim`: the point in focus. */
export function expose(s, { t, aim, subject, shot, shelter = 1, power = 1, steps = [], fade = 1, layers = {} }) {
  // ── light ──
  const cam = s.camera, sub = subject, U = s.umbrella;
  const focus = -aim.clone().applyMatrix4(cam.matrixWorldInverse).z;
  const fwd = sub.clone().sub(cam.position).setY(0).normalize(), side = V(-fwd.z, 0, fwd.x);
  s.rim.position.copy(sub).addScaledVector(fwd, 2.4).addScaledVector(side, -1.5).setY(3.3);
  if (s.rim.position.z < -2.75) s.rim.position.z = -2.7; // never inside a wall
  s.rim.target.position.copy(sub);
  s.rim.intensity = shot.name === 'dark' ? 34 : 60;
  s.key.position.copy(sub).addScaledVector(fwd, -2.6).addScaledVector(side, 1.8).setY(2.2);
  s.key.target.position.copy(sub);
  s.key.intensity = { dark: 2.2, box: 7, puddle: 5 }[shot.name] ?? 9;

  // ── weather ──
  const u = s.shared;
  u.time.value = t;
  const L = [{ pos: U.lampWorld, color: U.light.color, k: 2.6 * (U.light.intensity / 4.2) }, { pos: V(0, 0.25, 0.2).applyMatrix4(s.bit.head.matrixWorld), color: FACE, k: 0.5 * power }, { pos: s.rim.position, color: s.rim.color, k: 5 }, ...s.street.lights].slice(0, MAX_LIGHTS);
  L.forEach((l, j) => {
    u.lp.value[j].copy(l.pos);
    u.lc.value[j].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.k);
  });
  u.shelter.value[0].set(U.topWorld.x, U.topWorld.y, U.topWorld.z, 0.76 * shelter);
  s.ground.material.uniforms.steps.value.forEach((v) => v.set(0, 0, -99, 0));
  s.street.update(t);
  steps.forEach(([x, z, at], j) => s.ground.material.uniforms.steps.value[j].set(x, z, at, 1));
  const fwd3 = V(0, 0, -1).transformDirection(cam.matrixWorld);
  s.rain.material.uniforms.center.value.copy(cam.position).addScaledVector(fwd3.setY(0), 5.5).setY(3.4);

  // ── layers: everything on, unless a page wants to take the picture apart ──
  if (layers.lights === false) s.rim.intensity = s.key.intensity = 0;
  s.rain.visible = layers.rain !== false;
  s.ground.material.uniforms.rain.value = layers.rain === false ? 0 : 1;
  s.ground.material.uniforms.wet.value = layers.reflections === false ? 0 : 1;
  if (layers.lantern === false) {
    U.light.intensity = U.cloth.emissiveIntensity = U.lamp.material.emissiveIntensity = 0;
    u.lc.value[0].set(0, 0, 0);
  }
  return s.rig.render(s.scene, cam, { ground: s.ground, hideInMirror: [...s.street.hide], focus, aperture: layers.focus === false ? 0 : shot.ap, ao: 1, bloom: layers.glow === false ? 0 : 0.11, exposure: 1.15, fade, time: t });
}
