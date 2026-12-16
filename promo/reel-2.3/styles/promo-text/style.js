// Captions, switches and the command card of the 2.3 reel. `items`: what is on screen from `at` to `to`.
const AMBER = '#ffb21a', INK = '#f3f7fa';
const clamp = (v) => Math.min(1, Math.max(0, v)), out = (u) => 1 - (1 - clamp(u)) ** 3;
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

function wrap(c, words, max) {
  const lines = [[]];
  let x = 0;
  const gap = c.measureText(' ').width;
  for (const w of words) {
    const len = c.measureText(w.t).width;
    if (x && x + len > max) { lines.push([]); x = 0; }
    lines[lines.length - 1].push({ ...w, x });
    x += len + gap;
  }
  return lines;
}
function title(c, it, t, a) {
  const size = it.size || 124;
  c.font = `800 ${size}px "Bricolage Grotesque"`;
  c.textBaseline = 'alphabetic';
  const words = it.text.split(' ').map((w) => ({ t: w.replace(/\*/g, ''), hot: w.includes('*') }));
  let i = 0;
  wrap(c, words, 900).forEach((line, l) => line.forEach((w) => {
    const u = it.ready ? 1 : out((t - i++ * 0.06) / 0.28);
    c.globalAlpha = u * a;
    c.shadowColor = 'rgba(4,8,15,0.75)';
    c.shadowBlur = 34;
    c.fillStyle = w.hot ? AMBER : INK;
    c.fillText(w.t, 90 + w.x, it.y + l * size * 0.98 + (1 - u) * 46);
  }));
  c.shadowBlur = 0;
}
/** A caption that has to work on any picture: a dark plate. */
function plate(c, it, t, a) {
  const u = it.ready ? 1 : out(t / 0.22);
  c.font = '800 66px "Bricolage Grotesque"';
  const parts = it.text.split(' ').map((w) => ({ t: w.replace(/\*/g, ''), hot: w.includes('*') })), gap = c.measureText(' ').width;
  const w = parts.reduce((n, q) => n + c.measureText(q.t).width, gap * (parts.length - 1));
  c.globalAlpha = u * a;
  c.fillStyle = 'rgba(7,13,23,0.92)';
  rr(c, 90, it.y - 84, w + 72, 124, 18);
  c.fill();
  let x = 126;
  for (const q of parts) { c.fillStyle = q.hot ? AMBER : INK; c.fillText(q.t, x, it.y); x += c.measureText(q.t).width + gap; }
}
function chips(c, it, t, a) {
  c.font = '700 46px "Space Grotesk"';
  let x = 90, y = it.y;
  it.list.forEach(([name, off]) => {
    const dead = t >= off && t < it.back, w = c.measureText(name).width + 60;
    if (x + w > 990) { x = 90; y += 106; }
    c.globalAlpha = a * out(t / 0.25);
    c.fillStyle = 'rgba(7,13,23,0.8)';
    rr(c, x, y, w, 86, 14);
    c.fill();
    c.strokeStyle = dead ? '#41546b' : AMBER;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = dead ? '#8ea0b3' : INK;
    c.fillText(name, x + 30, y + 59);
    if (dead) { c.fillStyle = '#8ea0b3'; c.fillRect(x + 22, y + 42, (w - 44) * out((t - off) / 0.15), 5); }
    x += w + 18;
  });
}
/** A terminal card: one line typed from `type` on at `cps` characters a second. */
function card(c, it, t, a) {
  const u = out(t / 0.3), W = 900, pad = 40, lh = 62;
  c.font = '400 43px "JetBrains Mono"';
  const cw = c.measureText('M').width, max = Math.floor((W - pad * 2) / cw) - 2;
  const lines = [''];
  for (const w of it.text.split(' ')) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length > max) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w; }
  const H = 150 + lines.length * lh, y = it.y + (1 - u) * 50;
  c.globalAlpha = u * a;
  c.fillStyle = 'rgba(7,13,23,0.94)';
  rr(c, 90, y, W, H, 22);
  c.fill();
  c.strokeStyle = '#2b405a';
  c.lineWidth = 2;
  c.stroke();
  c.font = '700 38px "Space Grotesk"';
  c.fillStyle = '#b9c8d8';
  c.fillText(it.head, 90 + pad, y + 60);
  c.font = '400 43px "JetBrains Mono"';
  let left = it.type == null ? 1e9 : Math.max(0, Math.floor((t - it.type) * (it.cps || 30)));
  let cx = 0, cy = 0;
  lines.forEach((l, i) => {
    const s = l.slice(0, left), ly = y + 134 + i * lh;
    if (i === 0) { c.fillStyle = AMBER; c.fillText(it.prompt || '$', 90 + pad, ly); }
    c.fillStyle = INK;
    c.fillText(s, 90 + pad + 2 * cw, ly);
    if (left > 0 || i === 0) { cx = 90 + pad + (2 + s.length) * cw; cy = ly; }
    left = Math.max(0, left - l.length - 1);
  });
  if (it.type != null && t % 0.6 < 0.36) { c.fillStyle = AMBER; c.fillRect(cx + 3, cy - 37, 22, 46); }
}
const KIND = { title, plate, chips, card };
export default {
  id: 'promo-text', title: 'Promo text', tagline: 'Captions of the 2.3 reel',
  fonts: [['Bricolage Grotesque', 800], ['Space Grotesk', 700], ['JetBrains Mono', 400]],
  defaults: { text: '', duration: 5, items: [] }, options: {},
  setup: () => ({}),
  frame(api, t) {
    const { ctx, S, p } = api;
    ctx.scale(S, S);
    for (const it of p.items) if (t >= it.at && t < it.to) {
      ctx.save();
      KIND[it.kind || 'title'](ctx, it, t - it.at, it.keep ? 1 : clamp((it.to - t) / 0.12));
      ctx.restore();
    }
  },
};
