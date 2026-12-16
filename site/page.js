// Page behaviour. The street itself (and three.js) is loaded after the page has been shown.
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;

// ── copy buttons ──
for (const b of $$('[data-copy]')) b.addEventListener('click', () => navigator.clipboard?.writeText(b.dataset.copy).then(() => {
  b.classList.add('ok');
  setTimeout(() => b.classList.remove('ok'), 1300);
}, () => {}));

// ── gallery filter, also used by the shops ──
const chips = $$('.chip'), tiles = $$('.tile');
const filter = (f) => {
  chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.f === f)));
  tiles.forEach((t) => (t.hidden = f !== 'all' && t.dataset.k !== f));
};
chips.forEach((c) => c.addEventListener('click', () => filter(c.dataset.f)));
$$('[data-go]').forEach((a) => a.addEventListener('click', () => filter(a.dataset.go)));

// ── the neon sign and its command ──
const input = $('#sign'), cmd = $('#signcmd');
const clean = (v) => v.replace(/["'$`\\!%/<>|&^]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, 14);
const text = () => clean(input.value).trim() || 'HELLO';
const showCmd = () => {
  cmd.dataset.copy = `npx rudywizz-motion render neon-sign --text "${text()}"`;
  $('code', cmd).textContent = cmd.dataset.copy;
};
let street = null, signTimer = 0;
input.addEventListener('input', () => {
  const v = clean(input.value);
  if (v !== input.value) input.value = v;
  showCmd();
  clearTimeout(signTimer);
  signTimer = setTimeout(() => street?.setSign(0, text()), 60);
});
$('#signform').addEventListener('submit', (e) => e.preventDefault());
showCmd();

// ── the walk ──
const stops = $$('.stop'), panels = stops.map((s) => $('.panel', s));
let centers = [];
const measure = () => (centers = stops.map((s) => s.offsetTop + s.offsetHeight / 2 - innerHeight / 2));
const scrollAt = () => {
  const y = scrollY;
  if (y <= centers[0]) return 0;
  for (let i = 1; i < centers.length; i++) if (y < centers[i]) return i - 1 + (y - centers[i - 1]) / (centers[i] - centers[i - 1]);
  return centers.length - 1;
};
const fade = () => {
  if (!root.classList.contains('live')) return;
  const f = scrollAt();
  panels.forEach((p, i) => {
    const d = Math.abs(f - i), k = Math.min(1, Math.max(0, 1 - (d - 0.24) / 0.16));
    p.style.opacity = k;
    p.style.visibility = k < 0.02 ? 'hidden' : '';
  });
};
const still = () => {
  root.classList.remove('live', 'ready');
  panels.forEach((p) => p.removeAttribute('style'));
};

const layers = {};
$$('[data-layer]').forEach((b) => b.addEventListener('click', () => {
  const on = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(on));
  layers[b.dataset.layer] = on;
}));

if (root.classList.contains('live')) {
  measure();
  fade();
  addEventListener('resize', () => (measure(), fade()));
  addEventListener('scroll', fade, { passive: true });
  // keyboard users: bring the stop of a focused control into view
  panels.forEach((p, i) => p.addEventListener('focusin', () => { if (Math.abs(scrollAt() - i) > 0.2) scrollTo({ top: centers[i] }); }));
  const go = async () => {
    try {
      await Promise.all(['400 100px "Tilt Neon"'].map((f) => document.fonts.load(f, 'HELLO Ğğİış')));
      const { startStreet } = await import('./street.js');
      street = startStreet({
        box: $('.stage'), signs: [text(), ...stops.slice(1).map((s) => s.dataset.sign)], scrollAt, layers,
        onReady: () => root.classList.add('ready'),
        onGiveUp: () => root.classList.remove('ready'), // the picture stays
      });
      window.__street = street;
    } catch (e) {
      console.warn('live street off:', e);
      still();
    }
  };
  if (document.readyState === 'complete') go();
  else addEventListener('load', go);
}
