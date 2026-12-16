#!/usr/bin/env node
// Builds the GitHub Pages showcase into _site/ from the style metadata, the
// templates and the gallery previews. Nothing is fetched from the network.
//   node scripts/build-site.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const ENGINE = path.join(ROOT, 'skills', 'rudywizz-motion');
const REPO = 'https://github.com/Rudywizz/rudywizz-motion';
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// --- data -------------------------------------------------------------------
const styles = {};
for (const id of fs.readdirSync(path.join(ENGINE, 'styles')).sort()) {
  const f = path.join(ENGINE, 'styles', id, 'style.js');
  if (fs.existsSync(f)) styles[id] = (await import(pathToFileURL(f).href)).default;
}

const GROUPS = [
  ['kinetic', 'Kinetic type', ['word-stack', 'glitch-title', 'scramble', 'ticker-rows', 'typewriter', 'highlight-quote', 'beat-cut', 'lyric-video', 'murmuration', 'neon-sign', 'inflate', 'ink-bleed', 'halftone-press', 'led-marquee', 'split-flap', 'vhs-memory', 'pixel-quest', 'signal-tune']],
  ['3d', '3D', ['extrude-3d', 'cube-spin', 'particle-sphere', 'text-tunnel', 'retro-grid', 'card-carousel']],
  ['social', 'Social & broadcast', ['lower-third', 'chat-story', 'bar-chart', 'countdown', 'cta-follow', 'captions', 'odometer', 'receipt', 'orbit-ring']],
  ['stories', 'Stories & hosts', ['story-3d', 'doodle-story', 'presenter', 'room', 'rain-street', 'editorial']],
  ['maps', 'Maps & history', ['map-route', 'history-title', 'parchment-letter']],
];
// extra gallery tiles that are not a style id of their own
const EXTRA = {
  'map-route': [
    ['map-globe', 'map-route · globe', `--set 'route=["Istanbul","Rome","London"]' --set mode='"globe"' --lang en`],
    ['map-usa', 'map-route · any country', `--set 'route=["Seattle","Denver","Chicago","New York"]'`],
    ['map-japan', 'map-route · Japan', `--set 'route=["Tokyo","Kyoto","Hiroshima"]' --set theme='"light"'`],
    ['map-atlas', 'map-route · atlas', `--set theme='"atlas"'`],
    ['map-turkey', 'map-route · Türkiye', `--set 'route=["Istanbul","Cappadocia","Antalya"]' --lang en`],
  ],
  'story-3d': [
    ['story-3d', 'story-3d · vinyl', `--set set='"office"'`],
    ['story-3d-clay', 'story-3d · clay', `--set finish='"clay"' --set set='"office"'`],
    ['story-3d-bricks', 'story-3d · bricks', `--set finish='"brick"' --set set='"office"'`],
  ],
};
const IMAGE_TILES = [
  ['look-engrave', 'image · engrave', 'Turn any photo into a moving engraving', 'render image --image photo.jpg --look engrave'],
  ['look-sketch', 'image · sketch', 'Pencil-sketch look with a hand-held camera', 'render image --image photo.jpg --look sketch'],
  ['one-take', 'one-take template', 'One continuous shot: follow, travel, crane, rack focus', 'render one-take'],
  ['transitions', '22 transitions', 'whip, burn, ink, liquid, glitch, cube, iris…', 'list'],
];

const SITE = path.join(ROOT, 'site');
const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(SITE, f))).digest('hex').slice(0, 8);

const { SOUNDS } = await import(pathToFileURL(path.join(ENGINE, 'engine/sfx.mjs')).href);
const tiles = [];
for (const [key, , ids] of GROUPS) {
  for (const id of ids) {
    const s = styles[id];
    if (!s) throw new Error(`build-site: unknown style ${id}`);
    if (EXTRA[id]) {
      for (const [img, name, flag] of EXTRA[id]) tiles.push({ key, img, name, tagline: s.tagline, cmd: `render ${id}${flag ? ' ' + flag : ''}` });
    } else {
      tiles.push({ key, img: id, name: id, tagline: s.tagline, cmd: `render ${id}` });
    }
  }
  if (key === 'maps') for (const [img, name, tagline, cmd] of IMAGE_TILES) tiles.push({ key, img, name, tagline, cmd });
}
const listed = new Set(GROUPS.flatMap((g) => g[2]));
const missing = Object.keys(styles).filter((id) => !listed.has(id));
if (missing.length) throw new Error(`build-site: add these styles to GROUPS: ${missing.join(', ')}`);
// content hash in the URL: browsers and the CDN fetch a preview again as soon as it is re-rendered
const ver = (img) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'gallery', `${img}.webp`))).digest('hex').slice(0, 8);
for (const t of tiles) if (!fs.existsSync(path.join(ROOT, 'gallery', `${t.img}.webp`))) throw new Error(`build-site: missing gallery/${t.img}.webp`);

const templates = fs.readdirSync(path.join(ENGINE, 'templates')).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const j = JSON.parse(fs.readFileSync(path.join(ENGINE, 'templates', f), 'utf8'));
  const flow = (j.scenes || []).map((sc) => sc.style || (sc.clip ? 'clip' : sc.image ? 'image' : 'scene'));
  return { id: f.replace(/\.json$/, ''), format: j.format || '9:16', flow: [...new Set(flow)] };
});

// --- page ---------------------------------------------------------------------
const tileHtml = tiles.map((t) => `
      <figure class="tile" data-k="${t.key}">
        <img src="gallery/${t.img}.webp?v=${ver(t.img)}" width="270" height="480" loading="lazy" alt="${esc(t.name)}: ${esc(t.tagline)}">
        <figcaption>
          <b>${esc(t.name)}</b>
          <span>${esc(t.tagline)}</span>
          <button class="copy" data-copy="npx rudywizz-motion ${esc(t.cmd)}" aria-label="Copy command for ${esc(t.name)}" title="npx rudywizz-motion ${esc(t.cmd)}">${esc(t.cmd)}</button>
        </figcaption>
      </figure>`).join('');

const tplHtml = templates.map((t) => `
        <li><code>${esc(t.id)}</code><span class="fmt">${esc(t.format)}</span><span class="flow">${t.flow.map(esc).join(' → ')}</span></li>`).join('');

const filters = [['all', `All ${tiles.length}`], ...GROUPS.map(([k, label]) => [k, label])]
  .map(([k, label], i) => `<button class="chip" data-f="${k}" aria-pressed="${i === 0}">${esc(label)}</button>`).join('');

// the shops on the street: sign, heading, text, three previews
const SHOPS = {
  kinetic: ['TYPE', 'Words that hit', 'Glitch, stamp, flap, inflate, bleed. Every line is fitted to the frame, so your text never falls off the edge.', ['word-stack', 'glitch-title', 'neon-sign']],
  '3d': ['3D', 'Titles with weight', 'Extruded letters, spinning cubes, particle globes and tunnels of text, lit and rendered frame by frame.', ['extrude-3d', 'particle-sphere', 'text-tunnel']],
  social: ['SOCIAL', 'Made for the feed', 'Lower thirds, chat stories, charts, countdowns and captions, with a transparent export for your editor.', ['chat-story', 'bar-chart', 'lower-third']],
  stories: ['STORIES', 'Somebody to tell it', 'Characters who act out your script, a studio with hosts, and the two robots you are walking with.', ['story-3d-clay', 'room', 'doodle-story']],
  maps: ['MAPS', 'Take them somewhere', 'Flights over a globe or any country, antique atlases, letters sealed with wax. The maps are built in.', ['map-usa', 'map-japan', 'look-engrave']],
};
const LAYERS = [['rain', 'Rain'], ['reflections', 'Reflections'], ['lantern', 'Lantern'], ['lights', 'Film lights'], ['glow', 'Glow'], ['focus', 'Lens blur']];
const shopHtml = GROUPS.map(([key]) => {
  const [sign, h, p, shots] = SHOPS[key], n = tiles.filter((t) => t.key === key).length;
  return `
  <section class="stop" data-sign="${sign}"><div class="panel">
    <h2>${h}</h2>
    <p>${p}</p>
    <div class="shots">${shots.map((i) => `<img src="gallery/${i}.webp?v=${ver(i)}" width="270" height="480" loading="lazy" alt="${esc(i)} preview">`).join('')}</div>
    <a class="btn" href="#gallery" data-go="${key}">See all ${n}</a>
  </div></section>`;
}).join('');

const DESC = `${Object.keys(styles).length} styles and ${templates.length} templates: kinetic type, 3D titles, maps, characters and short films, all drawn by code. Open-source CLI and Claude Code skills.`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>rudywizz motion · films and motion graphics from code</title>
<meta name="description" content="${DESC}">
<meta property="og:title" content="rudywizz motion">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="https://rudywizz.github.io/rudywizz-motion/street.jpg">
<meta property="og:url" content="https://rudywizz.github.io/rudywizz-motion/">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#070d17">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="site.css?v=${hash('site.css')}">
<script>
// the live street needs WebGL2 and a visitor who likes motion; everyone else gets the picture
try { if (!matchMedia('(prefers-reduced-motion:reduce)').matches && document.createElement('canvas').getContext('webgl2')) document.documentElement.classList.add('live'); } catch (e) {}
</script>
</head>
<body>
<header><div class="wrap">
  <a href="./" aria-label="rudywizz motion home"><img src="logo-dark.svg" alt="rudywizz motion" width="168" height="30"></a>
  <nav>
    <a href="#film">Film</a>
    <a href="#gallery">Gallery</a>
    <a class="hide-s" href="#install">Install</a>
    <a class="hide-s" href="#templates">Templates</a>
    <a href="${REPO}">GitHub</a>
  </nav>
</div></header>

<main>
<div class="walk">
  <div class="stage" aria-hidden="true"></div>
  <section class="stop"><div class="panel">
    <h1>Films drawn by code.</h1>
    <p>Type a line and get a title, a reel or a short film. <span class="livenote">This street is not a recording: your browser is drawing it now, with the code that renders our film.</span></p>
    <form class="signform" id="signform">
      <label for="sign">Write on the neon sign</label>
      <input id="sign" maxlength="14" placeholder="HELLO" autocomplete="off" spellcheck="false">
    </form>
    <button class="cmd" id="signcmd" type="button" data-copy="" aria-label="Copy the command that renders this sign"><code>npx rudywizz-motion render neon-sign --text "HELLO"</code></button>
    <div class="cta"><a class="btn primary" href="${REPO}">Star on GitHub</a><a class="btn" href="#install">Install</a></div>
  </div></section>${shopHtml}
  <section class="stop" data-sign="STUDIO"><div class="panel">
    <h2>Take the picture apart</h2>
    <p>Reflections, rain, lens blur, light: each one is a layer you can use in your own styles.<span class="livenote"> Switch one off to see what it was doing.</span></p>
    <div class="layers" role="group" aria-label="Layers of the picture">${LAYERS.map(([k, l]) => `<button type="button" data-layer="${k}" aria-pressed="true">${l}</button>`).join('')}</div>
    <a class="btn" href="#film">Watch the film</a>
  </div></section>
</div>

<section class="s" id="film"><div class="wrap">
  <h2>One Umbrella</h2>
  <p class="sub">A 42-second film without a word. The street, the rain, the robots, the score and every sound are code. Turn the sound on.</p>
  <video controls playsinline preload="none" poster="one-umbrella.jpg" width="1280" height="720"><source src="one-umbrella.mp4" type="video/mp4"></video>
  <button class="cmd" type="button" data-copy="npx rudywizz-motion render one-umbrella"><code>npx rudywizz-motion render one-umbrella</code></button>
</div></section>

<section class="s" id="install"><div class="wrap">
  <h2>Make your own</h2>
  <p class="sub">Needs Node 18+ and ffmpeg. Works on Windows, macOS and Linux.</p>
  <div class="cols">
<pre><span class="c"># Claude Code</span>
/plugin marketplace add Rudywizz/rudywizz-motion
/plugin install rudywizz-motion@rudywizz

<span class="c"># any agent that reads skills</span>
npx skills add Rudywizz/rudywizz-motion

<span class="c"># then just ask</span>
"a 30-second film about a lighthouse
 that is afraid of the dark"</pre>
<pre><span class="c"># or use the CLI yourself</span>
git clone ${REPO}
cd rudywizz-motion
npm install
npx playwright install chromium
npx rudywizz-motion doctor

<span class="c"># first video</span>
npx rudywizz-motion render glitch-title --text "Hello / world"</pre>
  </div>
  <div class="facts"><span><b>${Object.keys(styles).length}</b> styles</span><span><b>${templates.length}</b> templates</span><span><b>33</b> camera moves</span><span><b>${Object.keys(SOUNDS).length}</b> code-made sounds</span><span><b>MIT</b> license</span><span><b>No</b> telemetry</span></div>
</div></section>

<section class="s" id="gallery"><div class="wrap">
  <h2>Every style</h2>
  <p class="sub">Each preview is a real render. Click a command to copy it.</p>
  <div class="chips" role="group" aria-label="Filter styles">${filters}</div>
  <div class="grid">${tileHtml}
  </div>
</div></section>

<section class="s" id="templates"><div class="wrap">
  <h2>Whole edits in one command</h2>
  <p class="sub">Render one by name with <code>npx rudywizz-motion render stats-recap</code>, or copy its JSON and make it yours.</p>
  <ul class="tpl">${tplHtml}
  </ul>
</div></section>

<section class="s"><div class="wrap">
  <h2>A compositor, not a screen recorder</h2>
  <div class="why">
    <div><h3>Frame by frame</h3><p>Each frame is computed at its own time and piped to ffmpeg. No dropped frames. Same seed, same video.</p></div>
    <div><h3>Camera and light</h3><p>Camera moves with motion blur, depth of field, shader transitions, film damage and colour grades on every scene.</p></div>
    <div><h3>Sound included</h3><p>Music, rain, steps and whooshes are synthesised and placed on the cuts. No sample packs, no licences to check.</p></div>
    <div><h3>Every format</h3><p>9:16, 1:1, 4:5 and 16:9 at any size, as MP4, GIF or WebP, or transparent MOV and WebM for Premiere, Resolve and CapCut.</p></div>
    <div><h3>Your footage</h3><p>Clips and photos get speed ramps, a hand-held camera, captions, parallax, sketch and engraving looks.</p></div>
    <div><h3>Safe to run</h3><p>No network, no telemetry, one dependency. The render server listens on your own machine only.</p></div>
  </div>
</div></section>
</main>

<footer><div class="wrap">
  <span>rudywizz motion v${esc(pkg.version)} · MIT · made by <a href="https://github.com/Rudywizz">Rudywizz</a></span>
  <span><a href="${REPO}/blob/main/skills/rudywizz-motion/SKILL.md">Docs</a> · <a href="${REPO}/releases">Releases</a> · <a href="${REPO}/discussions">Discussions</a> · <a href="${REPO}/blob/main/README.tr.md">Türkçe</a></span>
</div></footer>
<script type="module" src="page.js?v=${hash('page.js')}"></script>
</body>
</html>
`;

// --- write --------------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
for (const f of fs.readdirSync(path.join(ROOT, 'gallery'))) if (f.endsWith('.webp')) fs.copyFileSync(path.join(ROOT, 'gallery', f), path.join(OUT, 'gallery', f));
for (const f of ['site.css', 'page.js', 'street.js']) fs.copyFileSync(path.join(SITE, f), path.join(OUT, f));
// the live street runs the engine's own files, with the same folders so their imports work
for (const f of ['engine/cine3d.js', 'engine/vendor/three.bundle.min.js', 'engine/vendor/THREE-LICENSE', 'styles/rain-street/style.js', 'styles/rain-street/bots.js', 'styles/rain-street/street.js']) {
  fs.mkdirSync(path.dirname(path.join(OUT, 'live', f)), { recursive: true });
  fs.copyFileSync(path.join(ENGINE, f), path.join(OUT, 'live', f));
}
for (const f of ['street.js', 'live/engine/cine3d.js', 'live/styles/rain-street/style.js', 'live/styles/rain-street/bots.js', 'live/styles/rain-street/street.js']) {
  for (const [, to] of fs.readFileSync(path.join(OUT, f), 'utf8').matchAll(/^(?:import|export)[^'"\n]*from\s+['"](\.[^'"]+)['"]/gm)) {
    if (!fs.existsSync(path.join(OUT, path.dirname(f), to))) throw new Error(`build-site: ${f} imports ${to}, which is not on the site`);
  }
}
for (const f of ['one-umbrella.mp4', 'one-umbrella.jpg', 'street.jpg', 'street-tall.jpg']) fs.copyFileSync(path.join(ROOT, 'gallery', f), path.join(OUT, f));
fs.copyFileSync(path.join(ROOT, '.github', 'logo', 'logo-dark.svg'), path.join(OUT, 'logo-dark.svg'));
fs.copyFileSync(path.join(ROOT, '.github', 'social-preview.jpg'), path.join(OUT, 'social-preview.jpg'));
fs.copyFileSync(path.join(ROOT, '.github', 'logo', 'favicon.svg'), path.join(OUT, 'favicon.svg'));
const FONTS = path.join(ENGINE, 'engine', 'fonts');
for (const [src, dst] of [
  ['bricolage-grotesque-latin-800-normal.woff2', 'bricolage-800.woff2'],
  ['space-grotesk-latin-400-normal.woff2', 'space-grotesk-400.woff2'],
  ['space-grotesk-latin-700-normal.woff2', 'space-grotesk-700.woff2'],
  ['jetbrains-mono-latin-400-normal.woff2', 'jetbrains-mono-400.woff2'],
  ['tilt-neon-latin-400-normal.woff2', 'tilt-neon.woff2'],
  ['tilt-neon-latin-ext-400-normal.woff2', 'tilt-neon-ext.woff2'],
]) fs.copyFileSync(path.join(FONTS, src), path.join(OUT, 'fonts', dst));
console.log(`site → ${path.relative(ROOT, OUT) || OUT}  (${tiles.length} tiles, ${templates.length} templates)`);
