#!/usr/bin/env node
// Smoke tests: renders a still of every style and template, checks determinism,
// output formats and that bad input fails with a helpful message.
// Usage: node scripts/smoke.mjs [--jobs 4] [--quick]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'skills/rudywizz-motion/engine/cli.mjs');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-smoke-'));
const argv = process.argv.slice(2);
const jobs = argv.includes('--jobs') ? Number(argv[argv.indexOf('--jobs') + 1]) : Math.max(1, Math.min(4, os.cpus().length - 1));
const quick = argv.includes('--quick');

const run = (args) =>
  new Promise((resolve) => {
    const p = spawn(process.execPath, [CLI, ...args], { cwd: ROOT });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const list = JSON.parse((await run(['list', '--json'])).out);
const styles = list.styles.map((s) => s.id);
const templates = fs.readdirSync(path.join(ROOT, 'skills/rudywizz-motion/templates')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));

const tests = [];
const LONG = 'Çekoslovakyalılaştıramadıklarımızdan';
for (const id of styles) {
  tests.push([`style ${id}`, async () => {
    const f = path.join(OUT, `${id}.png`);
    const r = await run(['still', id, '--at', '2', '--size', '270', '--out', f, '--quiet', '--strict']);
    if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
  }]);
  if (!quick)
    tests.push([`style ${id} long text 16:9`, async () => {
      const f = path.join(OUT, `${id}-long.png`);
      const r = await run(['still', id, '--text', `${LONG} / İğdır ışık`, '--format', '16:9', '--at', '3', '--size', '270', '--out', f, '--quiet']);
      if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
    }]);
}
for (const id of templates) {
  tests.push([`template ${id}`, async () => {
    const f = path.join(OUT, `tpl-${id}.png`);
    const r = await run(['still', id, '--at', '3', '--size', '270', '--out', f, '--quiet', '--strict']);
    if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
  }]);
}
tests.push(['site builds, with every file the live street imports', async () => {
  const out = path.join(OUT, 'site');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build-site.mjs'), out], { encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(path.join(out, 'live/engine/cine3d.js'))) throw new Error(r.stderr || r.stdout);
}]);
tests.push(['skills: front matter is valid YAML', async () => {
  for (const d of fs.readdirSync(path.join(ROOT, 'skills'))) {
    const head = fs.readFileSync(path.join(ROOT, 'skills', d, 'SKILL.md'), 'utf8').split(/^---\r?$/m)[1] || '';
    for (const line of head.split(/\r?\n/)) {
      const v = line.replace(/^[\w-]+:\s*/, '');
      if (!/^["'[{]/.test(v) && /: | #/.test(v)) throw new Error(`skills/${d}: quote this value: ${line.slice(0, 80)}`);
    }
  }
}]);
tests.push(['--version matches package.json (root, skill, plugin)', async () => {
  const want = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const got = (await run(['--version'])).out.trim();
  const skill = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills/rudywizz-motion/package.json'), 'utf8')).version;
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8')).version;
  if (got !== want || skill !== want || plugin !== want) throw new Error(`package ${want}, cli ${got}, skill ${skill}, plugin ${plugin}`);
}]);
tests.push(['deterministic (same input → same pixels)', async () => {
  const a = path.join(OUT, 'det-a.png');
  const b = path.join(OUT, 'det-b.png');
  await run(['still', 'murmuration', '--at', '2.5', '--size', '270', '--seed', '7', '--out', a, '--quiet']);
  await run(['still', 'murmuration', '--at', '2.5', '--size', '270', '--seed', '7', '--out', b, '--quiet']);
  if (sha(a) !== sha(b)) throw new Error('two renders with the same seed differ');
}]);
tests.push(['deterministic video (two renders → same file)', async () => {
  const f = [0, 1].map((k) => path.join(OUT, `det-${k}.mp4`));
  for (const o of f) {
    const r = await run(['render', 'neon-sign', '--duration', '1', '--size', '360', '--out', o, '--quiet']);
    if (r.code !== 0) throw new Error(r.out);
  }
  if (sha(f[0]) !== sha(f[1])) throw new Error('two renders with the same seed differ');
}]);
tests.push(['--jobs 3 keeps every frame, in order', async () => {
  const counts = [];
  const files = [1, 3].map((j) => path.join(OUT, `jobs-${j}.mp4`));
  for (const [k, j] of [1, 3].entries()) {
    const r = await run(['render', 'countdown', '--duration', '2', '--size', '180', '--jobs', String(j), '--out', files[k], '--quiet']);
    if (r.code !== 0) throw new Error(r.out);
    counts.push(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', files[k]]).stdout.toString().trim());
  }
  if (counts[0] !== '60' || counts[1] !== '60') throw new Error(`frame counts: ${counts}`);
  const p = spawnSync('ffmpeg', ['-hide_banner', '-i', files[0], '-i', files[1], '-lavfi', 'psnr', '-f', 'null', '-']);
  const db = /min:([\d.]+|inf)/.exec(String(p.stderr))?.[1];
  if (!db || (db !== 'inf' && Number(db) < 38)) throw new Error(`frames differ between 1 and 3 pages (worst PSNR ${db} dB)`);
}]);
for (const ext of quick ? ['mp4'] : ['mp4', 'webm', 'mov', 'gif']) {
  tests.push([`render .${ext}`, async () => {
    const f = path.join(OUT, `out.${ext}`);
    const extra = ext === 'mov' || ext === 'webm' ? ['--alpha'] : [];
    const r = await run(['render', 'captions', '--duration', '1', '--size', '180', '--out', f, '--quiet', ...extra]);
    if (r.code !== 0 || !fs.existsSync(f) || fs.statSync(f).size < 1000) throw new Error(r.out);
  }]);
}
tests.push(['music: every mood, same seed → same track', async () => {
  for (const mood of ['upbeat', 'chill', 'retro', 'cinematic']) {
    const a = path.join(OUT, `${mood}-a.wav`);
    const b = path.join(OUT, `${mood}-b.wav`);
    for (const f of [a, b]) {
      const r = await run(['music', mood, '--duration', '3', '--seed', '2', '--out', f, '--quiet']);
      if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
    }
    if (sha(a) !== sha(b)) throw new Error(`${mood}: two tracks with the same seed differ`);
    if (fs.statSync(a).size !== 44 + 3 * 44100 * 4) throw new Error(`${mood}: wrong length`);
  }
}]);
tests.push(['render with --music', async () => {
  const f = path.join(OUT, 'music.mp4');
  const r = await run(['render', 'captions', '--duration', '1', '--size', '180', '--music', 'retro', '--out', f, '--quiet']);
  if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
  const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', f]);
  if (!String(p.stdout).includes('aac')) throw new Error('no audio stream');
}]);
tests.push(['cameras: every move and chain renders', async () => {
  const { cameras } = list;
  for (const cam of [cameras.slice(-16).join(','), 'crane-up, arc-left, dive']) {
    const f = path.join(OUT, 'cam.png');
    const r = await run(['still', 'typewriter', '--camera', cam, '--at', '1', '--size', '180', '--out', f, '--quiet', '--strict']);
    if (r.code !== 0 || !fs.existsSync(f)) throw new Error(r.out);
  }
}]);
tests.push(['cameras: the covered moves never show the frame edge', async () => {
  const { cameraAt } = await import(pathToFileURL(path.join(ROOT, 'skills/rudywizz-motion/engine/camera.js')).href);
  // a corner of the screen must land inside the picture (same maths as camUV in shaders.js)
  const outside = (c, a) => {
    const f = 1.4;
    const [cx, sx, cy, sy] = [Math.cos(c.tx), Math.sin(c.tx), Math.cos(c.ty), Math.sin(c.ty)];
    let worst = -1;
    for (const x of [-a / 2, a / 2]) for (const y of [-0.5, 0.5]) {
      const s = (cy * cx * f) / (sy * cx * x - sx * y + cy * cx * f);
      const [px, py, pz] = [s * x, s * y, s * f - f];
      const [u, v] = [px * cy - pz * sy, px * sy * sx + py * cx + pz * cy * sx];
      const [cr, sr] = [Math.cos(-c.rot), Math.sin(-c.rot)];
      worst = Math.max(worst, Math.abs((cr * u - sr * v) / c.zoom / a + c.x) - 0.5, Math.abs((sr * u + cr * v) / c.zoom - c.y) - 0.5);
    }
    return worst;
  };
  for (const spec of ['crane-up', 'crane-down', 'drone', 'arc-left', 'arc-right', 'truck-left', 'dutch', 'bullet-time', 'dive', ['drone', 'bullet-time', 'dive'], { preset: 'arc-right', target: [1, 0], shake: 1 }])
    for (const aspect of [9 / 16, 1, 16 / 9])
      for (let i = 0; i <= 60; i++) {
        const o = outside(cameraAt(spec, i / 20, 3, { aspect, seed: 1 }), aspect);
        if (o > 1e-6) throw new Error(`${JSON.stringify(spec)} at ${aspect.toFixed(2)}:1 shows ${(o * 100).toFixed(1)}% past the edge at ${i / 20}s`);
      }
}]);
tests.push(['sfx: every sound, same seed → same file', async () => {
  const f = [0, 1].map((k) => path.join(OUT, `sfx-${k}.wav`));
  for (const o of f) {
    const r = await run(['sfx', 'all', '--out', o, '--quiet']);
    if (r.code !== 0) throw new Error(r.out);
  }
  if (sha(f[0]) !== sha(f[1])) throw new Error('two runs differ');
}]);
tests.push(['render with --sfx (alone, and with music)', async () => {
  for (const extra of [[], ['--music', 'chill']]) {
    const f = path.join(OUT, 'sfx.mp4');
    const r = await run(['render', 'countdown', '--duration', '3', '--size', '180', '--sfx', '--out', f, ...extra]);
    if (r.code !== 0 || !/sound effects/.test(r.out)) throw new Error(r.out);
    const v = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-']);
    const peak = Number(/max_volume: (-?[\d.]+)/.exec(String(v.stderr))?.[1]);
    if (!(peak > -30)) throw new Error(`audio is silent (peak ${peak} dB)`);
  }
}]);
const mustFail = [
  [['still', 'neon-sign', '--camera', 'crane-up, obit'], /Did you mean "orbit"/],
  [['sfx', 'woosh'], /Did you mean "whoosh"/],
  [['render', 'neon-sign', '--music', 'polka'], /Unknown music mood "polka"/],
  [['render', 'neon-sing'], /Did you mean "neon-sign"/],
  [['still', 'neon-sign', '--camera', 'orbt'], /Did you mean "orbit"/],
  [['still', 'neon-sign', '--size', 'abc'], /--size expects a number/],
  [['still', 'neon-sign', '--colour', 'red'], /Unknown option --colour/],
  [['render', 'neon-sign', '--out', 'x.avi'], /Unsupported output/],
  [['render', 'neon-sign', '--alpha', '--out', 'x.mp4'], /MP4 cannot hold transparency/],
];
for (const [args, re] of mustFail) {
  tests.push([`rejects: ${args.slice(1).join(' ')}`, async () => {
    const r = await run(args);
    if (r.code === 0 || !re.test(r.out)) throw new Error(`expected failure matching ${re}, got (${r.code}):\n${r.out}`);
  }]);
}

let i = 0;
let failed = 0;
const t0 = Date.now();
const worker = async () => {
  while (i < tests.length) {
    const [name, fn] = tests[i++];
    try {
      await fn();
      process.stdout.write(`  \x1b[32m✓\x1b[0m ${name}\n`);
    } catch (e) {
      failed++;
      process.stdout.write(`  \x1b[31m✗\x1b[0m ${name}\n${String(e.message).replace(/^/gm, '      ')}\n`);
    }
  }
};
await Promise.all(Array.from({ length: jobs }, worker));
process.stdout.write(`\n${tests.length - failed}/${tests.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s · outputs in ${OUT}\n`);
process.exitCode = failed ? 1 : 0;
