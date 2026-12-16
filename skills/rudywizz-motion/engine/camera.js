// Camera moves. A camera state is { x, y, zoom, rot, tx, ty, lens }:
//   x, y   pan as a fraction of the frame (x>0 looks right, y>0 looks down)
//   zoom   1 = frame filled
//   rot    roll in radians
//   tx, ty pitch / yaw of the image plane in radians (2.5D perspective)
//   lens   extra barrel distortion (dolly-zoom feel)
//   blur   whole frame out of focus, 0..1
//   dof    depth of field, 0..1: sharp around the focus point (fx, fy), soft away from it
//   fx, fy focus point, as an offset from the centre of the frame (like x, y)
//
// A scene's `camera` is
//   - a preset name: "orbit"
//   - several, played one after the other without a cut: ["crane-up", "arc-left", "dive"]
//     ("crane-up, arc-left, dive" does the same)
//   - or { preset | moves, amount, shake, target, follow, dof, focus, keys }:
//       moves   like the array above; an entry can be { preset, amount, target, share }
//       target  [x, y], 0..1 from the top left: what the camera closes in on
//       follow  [{ at | t, x, y }], a path the camera tracks (some styles supply their own)
//       keys    keyframes { at: 0..1 (fraction of the scene) | t: seconds, x, y, zoom, rot, tx, ty, blur, dof, ease }

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const outExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const inOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const EASE = { linear: (t) => t, outExpo, inOutCubic, inOutSine, outCubic: (t) => 1 - Math.pow(1 - t, 3), inCubic: (t) => t * t * t };

function hash(n, s = 0) {
  const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function noise(x, s = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, s) * (1 - u) + hash(i + 1, s) * u - 0.5;
}

export const CAMERA_PRESETS = {
  static: () => ({}),
  drift: (u) => ({ zoom: 1.02 + 0.08 * inOutSine(u), x: 0.015 * inOutSine(u), y: -0.01 * inOutSine(u) }),
  'push-in': (u) => ({ zoom: 1 + 0.2 * inOutCubic(u) }),
  'pull-out': (u) => ({ zoom: 1.22 - 0.2 * inOutCubic(u) }),
  'punch-in': (u, t) => ({ zoom: 1 + 0.2 * outExpo(prog(t, 0, 0.35)) + 0.05 * u }),
  'crash-zoom': (u, t) => ({ zoom: 1 + 1.4 * (1 - outExpo(prog(t, 0, 0.5))), rot: 0.06 * (1 - outExpo(prog(t, 0, 0.5))) }),
  'whip-from-left': (u, t) => ({ x: 0.9 * (1 - outExpo(prog(t, 0, 0.42))), zoom: 1.04 }),
  'whip-from-right': (u, t) => ({ x: -0.9 * (1 - outExpo(prog(t, 0, 0.42))), zoom: 1.04 }),
  'whip-from-top': (u, t) => ({ y: -0.6 * (1 - outExpo(prog(t, 0, 0.42))), zoom: 1.04 }),
  'spin-in': (u, t) => ({ rot: -0.5 * (1 - outExpo(prog(t, 0, 0.6))), zoom: 1.05 + 0.5 * (1 - outExpo(prog(t, 0, 0.6))) }),
  rise: (u, t) => ({ y: -0.18 * (1 - outExpo(prog(t, 0, 0.8))), zoom: 1.06 - 0.03 * u }),
  orbit: (u) => ({ ty: 0.22 * Math.sin(u * Math.PI * 1.2 - 0.6), tx: 0.12 * Math.cos(u * Math.PI), rot: 0.02 * Math.sin(u * 3), zoom: 1.18 }),
  'tilt-reveal': (u, t) => ({ tx: 0.85 * (1 - outExpo(prog(t, 0, 1.4))), zoom: 1.12 + 0.25 * (1 - outExpo(prog(t, 0, 1.4))), y: 0.08 * (1 - outExpo(prog(t, 0, 1.4))) }),
  'tilt-left': (u) => ({ ty: -0.32 + 0.12 * inOutSine(u), zoom: 1.2, x: 0.02 }),
  'tilt-right': (u) => ({ ty: 0.32 - 0.12 * inOutSine(u), zoom: 1.2, x: -0.02 }),
  vertigo: (u) => ({ zoom: 1 + 0.35 * inOutCubic(u), lens: 0.35 * inOutCubic(u) }),
  handheld: () => ({ zoom: 1.05 }),
  // crane, drone and dolly shots
  'crane-up': (u) => ({ y: 0.06 - 0.07 * inOutCubic(u), tx: -0.42 * (1 - inOutCubic(u)), zoom: 1.5 - 0.4 * inOutCubic(u) }),
  'crane-down': (u) => ({ y: -0.06 + 0.07 * inOutCubic(u), tx: 0.42 * (1 - inOutCubic(u)), zoom: 1.5 - 0.4 * inOutCubic(u) }),
  drone: (u) => ({ tx: 0.6 - 0.5 * inOutCubic(u), ty: 0.1 * Math.sin(u * Math.PI * 1.5), y: -0.03 + 0.04 * inOutCubic(u), rot: 0.03 * Math.sin(u * Math.PI * 1.5), zoom: 1.85 - 0.63 * inOutCubic(u) }),
  'arc-left': (u) => ({ ty: 0.5 - 1.0 * inOutSine(u), x: 0.03 - 0.06 * inOutSine(u), zoom: 1.36 + 0.12 * Math.abs(1 - 2 * inOutSine(u)) }),
  'arc-right': (u) => ({ ty: -0.5 + 1.0 * inOutSine(u), x: -0.03 + 0.06 * inOutSine(u), zoom: 1.36 + 0.12 * Math.abs(1 - 2 * inOutSine(u)) }),
  'truck-left': (u) => ({ x: 0.08 - 0.16 * inOutSine(u), ty: 0.07, zoom: 1.24 }),
  'truck-right': (u) => ({ x: -0.08 + 0.16 * inOutSine(u), ty: -0.07, zoom: 1.24 }),
  dutch: (u) => ({ rot: -0.1 + 0.03 * inOutSine(u), zoom: 1.24 + 0.08 * inOutSine(u) }),
  'snap-zoom': (u, t, ctx) => ({ zoom: 1 + 0.2 * outExpo(prog(t, ctx.dur / 3, ctx.dur / 3 + 0.22)) + 0.28 * outExpo(prog(t, (ctx.dur * 2) / 3, (ctx.dur * 2) / 3 + 0.22)) }),
  dive: (u) => ({ zoom: 1 + 0.08 * u + 3.4 * Math.pow(prog(u, 0.35, 1), 3) }),
  'bullet-time': (u) => {
    const v = 2 * u - 1; // fast, almost frozen, fast
    const w = 0.2 * v + 0.8 * v * v * v;
    return { ty: 0.55 * w, tx: 0.06, zoom: 1.5 - 0.1 * Math.abs(w) };
  },
  // lens
  'rack-focus': (u) => ({ blur: 1 - inOutCubic(prog(u, 0.08, 0.45)), zoom: 1.03 + 0.08 * inOutSine(u) }),
  macro: (u) => ({ dof: 0.9, fx: -0.2 + 0.4 * inOutSine(u), x: -0.05 + 0.1 * inOutSine(u), ty: -0.14 + 0.28 * inOutSine(u), zoom: 1.3 }),
  // stays on the subject: `follow` keyframes, or the point a style reports (typewriter: the cursor)
  follow: (u, t, ctx) => ({ zoom: 1 + 0.55 * inOutCubic(prog(t, 0, 0.9)) * (1 - inOutCubic(prog(t, ctx.dur - (ctx.out || 0) - 1.1, ctx.dur - (ctx.out || 0) - 0.2))) }),
  float: (u, t) => ({ zoom: 1.07, y: 0.012 * Math.sin(t * 1.1), x: 0.01 * Math.sin(t * 0.7), rot: 0.008 * Math.sin(t * 0.9) }),
  'beat-punch': (u, t, ctx) => {
    const beat = 60 / (ctx.bpm || 100);
    const k = Math.floor(t / beat);
    const bt = t - k * beat;
    const hit = Math.exp(-bt * 9);
    return { zoom: 1.04 + 0.09 * hit, rot: (k % 2 ? 1 : -1) * 0.012 * hit };
  },
};

const BASE = { x: 0, y: 0, zoom: 1, rot: 0, tx: 0, ty: 0, lens: 0, blur: 0, dof: 0, fx: 0, fy: 0 };

/** Any accepted `camera` value → { moves: [{ preset, … }], … }. */
export function parseCamera(spec) {
  const split = (v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : Array.isArray(v) ? v : v ? [v] : []);
  const o = typeof spec === 'string' || Array.isArray(spec) ? { moves: spec } : { ...spec };
  o.moves = split(o.moves ?? o.preset).flatMap((m) => (typeof m === 'string' ? split(m).map((preset) => ({ preset })) : [m || {}]));
  return o;
}

// These never show the edge of the frame: the zoom is raised as far as their tilt needs in this format.
// (The others keep their exact framing; whips, rise and tilt-reveal come in from outside on purpose.)
const COVERED = new Set(['crane-up', 'crane-down', 'drone', 'arc-left', 'arc-right', 'truck-left', 'truck-right', 'dutch', 'dive', 'bullet-time', 'rack-focus', 'macro', 'snap-zoom', 'follow']);

/** Raise the zoom until the tilted picture fills the frame (the inverse of camUV in shaders.js). */
function cover(c, aspect) {
  const f = 1.4; // everything in frame heights
  const [cx, sx, cy, sy] = [Math.cos(c.tx), Math.sin(c.tx), Math.cos(c.ty), Math.sin(c.ty)];
  const [cr, sr] = [Math.cos(-c.rot), Math.sin(-c.rot)];
  const pan = [c.x * aspect, -c.y];
  const half = [aspect / 2, 0.5];
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      const [qx, qy] = [u * half[0], v * half[1]];
      const s = (cy * cx * f) / (sy * cx * qx - sx * qy + cy * cx * f);
      const P = [s * qx, s * qy, s * f - f];
      const a = P[0] * cy - P[2] * sy;
      const b = P[0] * sy * sx + P[1] * cx + P[2] * cy * sx;
      const l = [cr * a - sr * b, sr * a + cr * b];
      for (const k of [0, 1]) c.zoom = Math.max(c.zoom, Math.abs(l[k]) / Math.max(0.05, half[k] - Math.sign(l[k]) * pan[k]));
    }
  }
}

/** Slide towards a point without ever showing the edge of the frame. */
function lookAt(c, px, py) {
  const room = Math.max(0, (1 - 1 / c.zoom) / 2);
  c.x += clamp(px - 0.5, -room, room);
  c.y += clamp(py - 0.5, -room, room);
}

function pathAt(path, t, dur) {
  const ks = path.map((k) => ({ ...k, t: k.t ?? (k.at ?? 0) * dur })).sort((a, b) => a.t - b.t);
  if (!ks.length) return null;
  if (t <= ks[0].t) return [ks[0].x ?? 0.5, ks[0].y ?? 0.5];
  for (let i = 0; i < ks.length - 1; i++) {
    const [a, b] = [ks[i], ks[i + 1]];
    if (t > b.t) continue;
    const e = inOutSine(clamp((t - a.t) / Math.max(1e-6, b.t - a.t)));
    return [(a.x ?? 0.5) + ((b.x ?? 0.5) - (a.x ?? 0.5)) * e, (a.y ?? 0.5) + ((b.y ?? 0.5) - (a.y ?? 0.5)) * e];
  }
  const z = ks[ks.length - 1];
  return [z.x ?? 0.5, z.y ?? 0.5];
}

const tracks = new WeakMap();
/**
 * The subject's position, smoothed over a second like an operator's hand, so a jump (the cursor going to
 * the next line) becomes a glide. `source` is a follow path or a focusAt function; the track is built once.
 */
function trackedPoint(source, t, dur) {
  const rate = 60;
  let track = tracks.get(source);
  if (!track || track.dur !== dur) {
    const n = Math.ceil(dur * rate) + 2;
    const at = Array.isArray(source) ? (q) => pathAt(source, q, dur) : source;
    const raw = Array.from({ length: n }, (_, i) => at(i / rate) || [0.5, 0.5]);
    const span = rate; // 1 s bell, a little more of the past than of the future
    const bell = Array.from({ length: span }, (_, i) => 1 - Math.cos((2 * Math.PI * (i + 0.5)) / span));
    const sum = bell.reduce((x, y) => x + y, 0);
    const pts = raw.map((_, i) => {
      let x = 0;
      let y = 0;
      bell.forEach((w, k) => {
        const q = raw[clamp(i + k - Math.round(span * 0.65), 0, n - 1)];
        x += q[0] * w;
        y += q[1] * w;
      });
      return [x / sum, y / sum];
    });
    track = { dur, pts };
    tracks.set(source, track);
  }
  const f = clamp(t * rate, 0, track.pts.length - 1.001);
  const i = Math.floor(f);
  const [p, q] = [track.pts[i], track.pts[i + 1]];
  return [p[0] + (q[0] - p[0]) * (f - i), p[1] + (q[1] - p[1]) * (f - i)];
}

// a Map, so a name like "constructor" finds nothing
const PRESET_MAP = new Map(Object.entries(CAMERA_PRESETS));

/** One preset at local time t of its own `dur` seconds. */
function moveAt(m, t, dur, ctx, amount) {
  const found = PRESET_MAP.get(m.preset);
  const fn = typeof found === 'function' ? found : CAMERA_PRESETS.static;
  const pr = fn(clamp(t / Math.max(0.001, dur)), t, { ...ctx, dur });
  const c = { ...BASE };
  const k = amount * (m.amount ?? 1);
  for (const key of Object.keys(pr)) c[key] = BASE[key] + (pr[key] - BASE[key]) * k;
  if (Array.isArray(m.target)) lookAt(c, m.target[0], m.target[1]);
  if (COVERED.has(m.preset)) cover(c, ctx.aspect || 9 / 16);
  return c;
}

/** Several presets back to back: neighbours overlap, so the camera glides from one into the next. */
function chainAt(moves, t, dur, ctx, amount) {
  if (moves.length <= 1) return moveAt(moves[0] || {}, t, dur, ctx, amount);
  const total = moves.reduce((n, m) => n + (m.share ?? 1), 0);
  const len = moves.map((m) => ((m.share ?? 1) / total) * dur);
  const over = Math.min(...len) * 0.6;
  const c = Object.fromEntries(Object.keys(BASE).map((k) => [k, 0]));
  let a = 0;
  moves.forEach((m, i) => {
    const start = i ? a - over / 2 : 0;
    const end = i < moves.length - 1 ? a + len[i] + over / 2 : dur;
    a += len[i];
    const w = (i ? inOutSine(prog(t, start, start + over)) : 1) * (i < moves.length - 1 ? 1 - inOutSine(prog(t, end - over, end)) : 1);
    if (w <= 0) return;
    const s = moveAt(m, clamp(t - start, 0, end - start), end - start, ctx, amount);
    for (const k of Object.keys(BASE)) c[k] += s[k] * w;
  });
  return c;
}

/**
 * Camera state for a scene at local time t (seconds).
 * ctx: { bpm, seed, aspect, out, focusAt } — focusAt(t) → [x, y] (0..1) when the scene knows where its subject is,
 * out = length of the transition at its end.
 */
export function cameraAt(spec, t, dur, ctx = {}) {
  if (!spec) return { ...BASE };
  spec = parseCamera(spec);
  const u = clamp(t / Math.max(0.001, dur));
  const c = chainAt(spec.moves, t, dur, ctx, spec.amount ?? 1);
  if (spec.dof != null) c.dof = Number(spec.dof);
  if (Array.isArray(spec.focus)) [c.fx, c.fy] = [spec.focus[0] - 0.5, spec.focus[1] - 0.5];

  if (Array.isArray(spec.keys) && spec.keys.length) {
    const ks = spec.keys.map((k) => ({ ...k, at: k.at ?? (k.t != null ? k.t / dur : 0) })).sort((a, b) => a.at - b.at);
    let A = ks[0];
    let B = ks[ks.length - 1];
    for (let i = 0; i < ks.length - 1; i++) if (u >= ks[i].at && u <= ks[i + 1].at) { A = ks[i]; B = ks[i + 1]; break; }
    const e = (EASE[B.ease] || inOutCubic)(B.at === A.at ? 1 : clamp((u - A.at) / (B.at - A.at)));
    for (const k of Object.keys(BASE)) {
      const a = A[k] ?? c[k];
      const b = B[k] ?? a;
      if (A[k] != null || B[k] != null) c[k] = a + (b - a) * e;
    }
  }
  if (Array.isArray(spec.target)) lookAt(c, spec.target[0], spec.target[1]);
  const follows = spec.follow || spec.moves.some((m) => m.preset === 'follow');
  const source = Array.isArray(spec.follow) && spec.follow.length ? spec.follow : ctx.focusAt;
  const subject = follows && source ? trackedPoint(source, t, dur) : null;
  if (subject) {
    lookAt(c, subject[0], subject[1]);
    if (!spec.focus) [c.fx, c.fy] = [subject[0] - 0.5, subject[1] - 0.5];
  }
  const shake = spec.shake ?? (spec.moves.some((m) => m.preset === 'handheld') ? 1 : 0);
  if (shake) {
    const s = ctx.seed || 1;
    c.x += noise(t * 1.7, s) * 0.012 * shake + noise(t * 7, s + 3) * 0.002 * shake;
    c.y += noise(t * 1.5, s + 1) * 0.012 * shake + noise(t * 6, s + 4) * 0.002 * shake;
    c.rot += noise(t * 1.2, s + 2) * 0.01 * shake;
    c.zoom = Math.max(c.zoom, 1.04);
  }
  if (spec.moves.length && !spec.keys && spec.moves.every((m) => COVERED.has(m.preset))) cover(c, ctx.aspect || 9 / 16);
  return c;
}
