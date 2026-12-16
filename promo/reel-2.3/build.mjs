#!/usr/bin/env node
// Builds the 2.3 reel. `--draft` renders small and fast, `--no-clips` keeps the demo clips of the last run.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keys } from './styles/promo-street/walk.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'out'), CLIPS = path.join(OUT, 'reel-clips'), ENGINE = path.join(OUT, 'reel-engine');
const SRC = path.join(ROOT, 'skills/rudywizz-motion'), DEMO = path.join(ROOT, 'scripts');
const draft = process.argv.includes('--draft'), noClips = process.argv.includes('--no-clips');
const run = (cli, args) => { const r = spawnSync(process.execPath, [cli, ...args], { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
fs.mkdirSync(CLIPS, { recursive: true });

// ── the demos: real renders of the styles ──
const EN = ['--lang', 'en'];
const STORY = 'Ada [wave, wide]: Hi! I am made of code. / Rudy [present, medium]: So am I. / Ada [happy, wide]: High five!';
const CLIP = {
  name: ['neon-sign', '--text', 'YOUR NAME', '--duration', '4'],
  stack: ['word-stack', '--duration', '4'], glitch: ['glitch-title', '--duration', '4'], inflate: ['inflate', '--duration', '4'],
  cube: ['cube-spin', '--duration', '6'], sphere: ['particle-sphere', '--duration', '6'], extrude: ['extrude-3d', '--duration', '5'],
  odometer: ['odometer', ...EN, '--text', '10000 followers', '--duration', '4'], chat: ['chat-story', '--duration', '8'], follow: ['cta-follow', '--duration', '4.5'],
  doodle: ['doodle-story', '--duration', '7'], room: [path.join(DEMO, 'room-demo.json')], toys: ['story-3d', '--duration', '7', '--set', 'set="office"', '--text', STORY],
  atlas: ['map-route', '--duration', '6', ...EN, '--set', 'theme="atlas"', '--set', 'route=["Söğüt","Bursa","Edirne","Istanbul"]', '--text', 'From Village to Empire'],
  usa: ['map-route', '--duration', '6', ...EN, '--set', 'route=["Seattle","Denver","Chicago","New York"]', '--text', 'Road Trip'],
  globe: ['map-route', '--duration', '6', ...EN, '--set', 'mode="globe"', '--set', 'route=["Istanbul","Rome","London"]', '--text', 'Europe Tour'],
};
for (const [id, a] of Object.entries(CLIP)) {
  const f = path.join(CLIPS, `${id}.mp4`);
  if (!(noClips && fs.existsSync(f))) run(path.join(SRC, 'engine/cli.mjs'), ['render', ...a, '--fps', '30', '--quiet', '--jobs', '2', '--out', f]);
}

// ── the engine, plus the two styles of this reel ──
fs.rmSync(ENGINE, { recursive: true, force: true });
fs.cpSync(SRC, ENGINE, { recursive: true, filter: (f) => !f.includes('node_modules') });
fs.cpSync(path.join(HERE, 'styles'), path.join(ENGINE, 'styles'), { recursive: true });

// ── the edit ──
const SIGNS = ['HELLO', 'TYPE', '3D', 'SOCIAL', 'STORIES', 'MAPS', 'FREE'];
const scenes = [], text = [];
let T = 0;
const say = (o) => text.push({ ...o, at: T + o.at, to: T + o.to });
const add = (duration, s, sfx = []) => { scenes.push({ duration, transition: { type: 'cut' }, ...s, sfx }); T += duration; };
const street = (duration, o, sfx = []) => {
  const walk = o.walk || [[0, 0]], steps = [];
  for (let t = 0, n = Math.floor(keys(0, walk) / 0.31); t < duration; t += 1 / 60) { const k = Math.floor(keys(t, walk) / 0.31); if (k !== n) { n = k; steps.push({ type: k % 3 ? 'step' : 'splash', at: t, gain: 0.45 }); } }
  const wet = (o.off?.rain || [[0, true]]);
  const beds = wet.map(([a, on], i) => on && { type: 'rain', at: a, dur: (wet[i + 1]?.[0] ?? duration) - a, gain: 0.24, fade: [0.05, 0.05] }).filter(Boolean);
  add(duration, { style: 'promo-street', signs: SIGNS, ...o }, [...beds, ...steps, ...sfx]);
};
const typed = (at, str, cps) => [...str].map((ch, i) => ch !== ' ' && { type: 'key', at: at + i / cps, gain: 0.5 }).filter(Boolean);
const clip = (id, from, duration, sfx, o = {}) => add(duration, { clip: path.relative(HERE, path.join(CLIPS, `${id}.mp4`)).replace(/\\/g, '/'), in: from, ...o }, sfx);

// 1 · the claim, and the proof
const OFF = [['rain', 2], ['reflections', 2.5], ['lantern', 3], ['lights', 3.5]];
say({ at: 0, to: 1.85, text: 'Nobody *filmed* this.', y: 1290, ready: true });
say({ at: 1.9, to: 5, text: "It's all *code.*", y: 1240 });
say({ kind: 'chips', at: 1.9, to: 5, y: 1290, list: OFF.map(([n, t]) => [n, t - 1.9]), back: 2.1 });
street(5, {
  cam: [[0, [0.15, 0.62, 2.75, 0.02, 0.72, -0.3, 62]], [5, [0.25, 0.7, 3.5, 0.02, 0.62, -0.5, 62]]], gaze: [[0, 0], [2, 0], [2.4, 0.8], [3.2, -0.8], [4, 0]], happy: [[4.05, 0.95]],
  scrim: 0.35, off: { ...Object.fromEntries(OFF.map(([n, t]) => [n, [[0, true], [t, false], [4, true]]])), glow: [[0, true], [3.5, false], [4, true]] },
}, [...OFF.map(([, t]) => ({ type: 'click', at: t, gain: 0.9 })), { type: 'lantern', at: 4, gain: 1 }, { type: 'impact', at: 4, gain: 0.5 }, { type: 'chirp', at: 4.15, note: 76, to: 84, gain: 0.5 }]);

// 2 · how: one line
const CMD = 'npx rudywizz-motion render neon-sign --text "YOUR NAME"', CPS = 24, q = CMD.indexOf('YOUR');
say({ at: 0, to: 4, text: 'Type *one line.*', y: 1150 });
say({ kind: 'card', at: 0.15, to: 4, y: 1200, head: 'Terminal', text: CMD, type: 0.35, cps: CPS });
const letters = [[0, ' ']];
for (let i = 1; i <= 9; i++) letters.push([0.5 + (q + i) / CPS, 'YOUR NAME'.slice(0, i)]);
street(4, { write: [[0, letters]], cam: [[0, [0.2, 0.75, 4.1, 0.02, 0.4, -0.6, 66]], [4, [0.05, 0.8, 3.9, 0, 0.5, -0.8, 66]]], gaze: [[0, 0], [1, 0.3], [4, 0]], happy: [[2.9, 1.1]] }, [...typed(0.5, CMD, CPS), { type: 'hum', at: 2.2, dur: 1.8, gain: 0.4 }, { type: 'chirp', at: 2.95, note: 79, to: 86, gain: 0.45 }]);
say({ kind: 'plate', at: 0, to: 1.5, text: 'Get a *video.*', y: 1440 });
clip('name', 1.7, 1.5, [{ type: 'impact', at: 0, gain: 0.8 }, { type: 'hum', at: 0, dur: 1.5, gain: 0.5 }], { camera: 'push-in' });

// 3 · or ask
const ASK = 'Make a launch video for my coffee shop';
say({ at: 0, to: 3, text: 'Or just *ask* Claude Code.', y: 1120, size: 112 });
say({ kind: 'card', at: 0.15, to: 3, y: 1270, head: 'Claude Code', prompt: '>', text: ASK, type: 0.35, cps: 26 });
street(3, { write: [[0, [[0, 'YOUR NAME'], [2, 'COFFEE']]]], cam: [[0, [-0.25, 0.75, 4.1, 0, 0.42, -0.6, 66]], [3, [0.3, 0.75, 3.9, 0, 0.42, -0.7, 66]]], happy: [[2, 1]] }, [...typed(0.5, ASK, 26), { type: 'lantern', at: 2, gain: 0.7 }, { type: 'chirp', at: 2.1, note: 74, to: 81, gain: 0.5 }]);

// 4 · what it makes: five shops, three renders each
[
  ['*18* styles for type', [['stack', 1.6], ['glitch', 1.7], ['inflate', 1.4]]],
  ['*6* styles in 3D', [['cube', 2.2], ['sphere', 1.6], ['extrude', 1.6]]],
  ['*9* styles for social', [['odometer', 2.5], ['chat', 5], ['follow', 1.7]]],
  ['*6* ways to tell a story', [['doodle', 4.4], ['room', 2.4], ['toys', 0.9]]],
  ['*3* for maps and history', [['atlas', 4], ['globe', 4.7], ['usa', 2.6]]],
].forEach(([label, demos], i) => {
  const x = (i + 1) * 6;
  say({ kind: 'plate', at: 0, to: 3, text: label, y: 1440 });
  street(1, { scrim: 0.35, walk: [[-0.6, x - 1.5], [1.6, x + 0.9]], cam: [[0, [x - 0.1, 0.8, 4.2, x, 1.15, -0.8, 62]], [0.6, [x, 0.85, 3.9, x, 1.3, -0.9, 60]], [1, [x, 1.6, 2.2, x, 2.6, -2.8, 50]]] }, [{ type: 'whoosh', at: 0.62, dur: 0.45, gain: 0.5 }]);
  demos.forEach(([id, from], j) => clip(id, from, j === 2 ? 1 : 0.5, [{ type: j === 2 ? 'impact' : 'thud', at: 0, gain: j === 2 ? 0.55 : 0.7 }], { camera: 'static' }));
});

// 5 · how far it goes
say({ at: 0.1, to: 2.5, text: 'Even a *short film.*', y: 1440, size: 104 });
add(2.5, { style: 'rain-street', part: [18.9, 21.4] }, [{ type: 'rain', at: 0, dur: 2.5, gain: 0.25 }, { type: 'cloth', at: 0.7, gain: 0.5 }, { type: 'strings', at: 0, note: 62, dur: 3, gain: 0.5, room: 0.5 }]);
say({ at: 0, to: 3.5, text: 'Rain, steps and music are *code* too.', y: 1400, size: 92 });
add(3.5, { style: 'rain-street', part: [31.3, 34.8] }, [{ type: 'rain', at: 0, dur: 3.5, gain: 0.25 }, { type: 'lantern', at: 0.6, gain: 0.9 }, { type: 'chirp', at: 1.2, note: 72, to: 84, gain: 0.5 }]);

// 6 · where to get it
say({ at: 0.6, to: 6.5, text: 'Free and *open source.*', y: 1160, size: 116, keep: true });
say({ kind: 'card', at: 1.4, to: 6.5, y: 1300, head: 'GitHub: Rudywizz/rudywizz-motion', text: 'npx rudywizz-motion', keep: true });
street(6.5, { walk: [[-0.4, 34.6], [1.5, 36]], cam: [[0, [36.1, 0.8, 4.2, 36, 0.9, -0.8, 62]], [2, [36.2, 0.72, 3.8, 36.02, 0.42, -0.5, 66]], [6.5, [36.15, 0.66, 3.5, 36.02, 0.36, -0.4, 65]]], happy: [[1.7, 1.6], [4.6, 1.3]] }, [{ type: 'shimmer', at: 0.6, gain: 0.5 }, { type: 'chirp', at: 1.8, note: 76, to: 83, gain: 0.5 }, { type: 'chirp', at: 4.7, note: 79, to: 86, gain: 0.45 }]);

const comp = {
  format: '9:16', fps: 30, seed: 7, bpm: 120, lang: 'en', music: { mood: 'upbeat', bpm: 120, volume: 0.5 },
  look: { vignette: 0, grain: 0.01 }, scenes, overlays: [{ style: 'promo-text', from: 0, to: T, items: text }],
};
const json = path.join(HERE, 'reel.json');
fs.writeFileSync(json, JSON.stringify(comp, null, 1) + '\n');
console.log(`reel.json: ${scenes.length} scenes, ${T} s`);
run(path.join(ENGINE, 'engine/cli.mjs'), ['render', json, '--jobs', '1', '--strict', ...(draft ? ['--size', '360', '--fps', '10'] : []), '--out', path.join(OUT, draft ? 'reel-draft.mp4' : 'reel-2.3.mp4')]);
