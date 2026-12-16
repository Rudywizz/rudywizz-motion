// The street: wet stone, closed shops, neon, cables and a far end that disappears into the rain. All procedural.
import { THREE, glow, lightCone } from '../../engine/cine3d.js';

function canvas(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// rain has been running down these walls for years
function stain(c, w, h, rnd) {
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h * 0.6, l = 100 + rnd() * 500;
    const g = c.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, `rgba(0,0,0,${0.12 + rnd() * 0.25})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x, y, 3 + rnd() * 22, l);
  }
}
const brick = (rnd, tone) => canvas(1024, 1024, (c, w, h) => {
  c.fillStyle = '#16181c';
  c.fillRect(0, 0, w, h);
  const rows = 32, bh = h / rows, bw = w / 12;
  for (let y = 0; y < rows; y++) for (let x = -1; x < 12; x++) {
    const l = 0.65 + rnd() * 0.6;
    c.fillStyle = `rgb(${tone.map((v) => Math.round(v * l)).join(',')})`;
    c.fillRect((x + (y % 2) * 0.5) * bw + 2, y * bh + 2, bw - 4, bh - 4);
  }
  stain(c, w, h, rnd);
});
const plaster = (rnd, tone) => canvas(1024, 1024, (c, w, h) => {
  c.fillStyle = `rgb(${tone.join(',')})`;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.03)';
    c.beginPath();
    c.arc(rnd() * w, rnd() * h, 2 + rnd() * 26, 0, 7);
    c.fill();
  }
  stain(c, w, h, rnd);
});

/** What you see through a shop window at night: shelves and shapes against a lit back wall. */
const shopWindow = (rnd, hue, kind) => canvas(768, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `hsl(${hue} 70% 62%)`);
  g.addColorStop(0.55, `hsl(${hue} 72% 34%)`);
  g.addColorStop(1, `hsl(${hue} 80% 10%)`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const ink = 'rgba(2,6,10,0.86)';
  c.fillStyle = ink;
  if (kind === 'cafe') {
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 190;
      c.fillRect(x - 2, 0, 4, 110);
      c.beginPath();
      c.arc(x, 130, 44, Math.PI, 0);
      c.fill();
    }
    c.fillRect(0, 372, w, 16);
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 125;
      c.fillRect(x, 330 - rnd() * 24, 34, 60);
      c.fillRect(x - 18, 388, 8, 124);
      c.fillRect(x + 40, 388, 8, 124);
    }
  } else {
    for (let r = 0; r < 3; r++) {
      const y = 170 + r * 130;
      c.fillStyle = ink;
      c.fillRect(0, y, w, 9);
      for (let x = 12; x < w - 40;) {
        const bw = 24 + rnd() * 66, bh = 30 + rnd() * 72;
        c.fillStyle = `hsla(${hue + rnd() * 30} 40% ${4 + rnd() * 9}% / 0.93)`;
        if (kind === 'repair' && rnd() < 0.4) {
          c.beginPath();
          c.arc(x + bw / 2, y - bw / 2, bw / 2, 0, 7);
          c.fill();
        } else c.fillRect(x, y - bh, bw, bh);
        if (rnd() < 0.3) {
          c.fillStyle = `hsl(${hue + 150 * rnd()} 90% 70%)`;
          c.fillRect(x + bw / 2, y - bh * 0.6, 5, 5);
        }
        x += bw + 5 + rnd() * 18;
      }
    }
  }
  // condensation and drops on the glass
  for (let i = 0; i < 420; i++) {
    c.fillStyle = `rgba(255,255,255,${rnd() * 0.1})`;
    c.beginPath();
    c.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, 7);
    c.fill();
  }
});

const shutterTex = (rnd) => canvas(512, 512, (c, w, h) => {
  for (let y = 0; y < h; y += 16) {
    const g = c.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#59646c');
    g.addColorStop(0.5, '#39434a');
    g.addColorStop(1, '#12171b');
    c.fillStyle = g;
    c.fillRect(0, y, w, 16);
  }
  stain(c, w, h, rnd);
});

const cityTex = (rnd, lit) => canvas(1024, 1024, (c, w, h) => {
  c.fillStyle = '#05080d';
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    if (rnd() > lit) continue;
    const l = rnd();
    c.fillStyle = `hsl(${l < 0.7 ? 190 + rnd() * 30 : 320 + rnd() * 20} ${40 + rnd() * 40}% ${18 + rnd() * 42}%)`;
    c.fillRect(x * 85 + 20, y * 113 + 24, 44, 66);
    c.fillStyle = '#05080d';
    c.fillRect(x * 85 + 40, y * 113 + 24, 4, 66);
  }
});

/** Neon lettering: a white-hot core inside a coloured tube. */
export function neonText(text, color, height, { vertical = false, family = 'Tilt Neon' } = {}) {
  const S = 200, chars = vertical ? [...text] : [text];
  const font = `400 ${S}px "${family}"`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const tw = Math.max(...chars.map((ch) => probe.measureText(ch).width));
  const W = Math.ceil(tw + 120), H = Math.ceil(chars.length * S * (vertical ? 1.02 : 1.25) + 60);
  const paint = (hot) => canvas(W, H, (c) => {
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.fillStyle = c.strokeStyle = '#fff';
    c.lineWidth = 9;
    chars.forEach((ch, i) => {
      const y = H / 2 + (i - (chars.length - 1) / 2) * S * 1.02;
      if (!hot) c.strokeText(ch, W / 2, y);
      c.fillText(ch, W / 2, y);
    });
  });
  const g = new THREE.Group();
  const w = (height * W) / H;
  const layer = (col, tex, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, height), new THREE.MeshBasicMaterial({ color: col, map: tex, transparent: true, depthWrite: false }));
    m.position.z = z;
    g.add(m);
    return m.material.color;
  };
  const a = layer(new THREE.Color(color), paint(false), 0);
  const b = layer(new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.65), paint(true), 0.004);
  const ca = a.clone(), cb = b.clone();
  g.userData.level = (k) => {
    a.copy(ca).multiplyScalar(0.05 + 3.2 * k);
    b.copy(cb).multiplyScalar(0.05 + 3.8 * k);
  };
  g.userData.level(1);
  g.userData.width = w;
  return g;
}

/** The film's street. Another street = another list: { x, w, wall 0-3, kind shutter|door|radio|cafe|repair, hue, sign, vertical, color }. */
export const filmShops = (signs) => [
  { x: -15, w: 4.6, wall: 1, kind: 'shutter' },
  { x: -10.4, w: 4.2, wall: 0, kind: 'radio', hue: 188 },
  { x: -6.2, w: 4.6, wall: 3, kind: 'cafe', hue: 318, sign: signs[0], color: '#ff2f8e' },
  { x: -1.6, w: 2.4, wall: 2, kind: 'door' },
  { x: 0.8, w: 4.2, wall: 0, kind: 'shutter' },
  { x: 5, w: 4.8, wall: 1, kind: 'repair', hue: 192, sign: signs[1], color: '#19d9ff' },
  { x: 9.8, w: 3.6, wall: 2, kind: 'door', vertical: signs[2], color: '#ff2f8e' },
  { x: 13.4, w: 5, wall: 3, kind: 'radio', hue: 205 },
  { x: 18.4, w: 5, wall: 0, kind: 'shutter' },
];

/**
 * Build a street from a list of shops. `lamps`: [x, on]; `far`: how much further away the end of the street is.
 * Returns { group, hide (not mirrored), lights, update(t), setSign(i, text) }.
 */
export function buildStreet(shops, rnd, { lamps = [[-5.7, 1], [2.2, 0], [7.2, 1], [14.5, 1]], far: farOff = 0, props = true } = {}) {
  const G = new THREE.Group();
  const lights = []; // { pos, color, k } fed to the ground and the rain
  const ticks = [];
  const hide = [];
  const setters = new Map();
  const mat = (color, roughness = 0.7, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const steel = mat('#1b2227', 0.4, { metalness: 0.6 });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (geo, m, x, y, z, shadow = true) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    G.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, s) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, s);
  const tiled = (tex, w, h) => {
    const t = tex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 3.2, h / 3.2);
    t.needsUpdate = true;
    return t;
  };
  const halo = (color, size, k, p) => {
    const h = glow(color, size, k);
    h.position.copy(p);
    G.add(h);
  };
  const Z = -3;

  const walls = [brick(rnd, [74, 58, 60]), plaster(rnd, [58, 74, 84]), brick(rnd, [52, 62, 74]), plaster(rnd, [80, 66, 78])];
  const roll = shutterTex(rnd);
  for (const s of shops) {
    const cx = s.x + s.w / 2, H = 6.6 + rnd() * 2.4;
    const wm = mat('#8b9096', 0.62, { map: tiled(walls[s.wall], s.w, H) });
    box(s.w, H - 2.7, 0.5, wm, cx, 2.7 + (H - 2.7) / 2, Z - 0.25); // the storeys above
    box(0.32, 2.7, 0.5, wm, s.x + 0.16, 1.35, Z - 0.25);
    box(0.32, 2.7, 0.5, wm, s.x + s.w - 0.16, 1.35, Z - 0.25);
    box(s.w, 0.3, 0.06, mat('#12171c', 0.45), cx, 2.62, Z + 0.03);
    box(s.w + 0.04, 0.09, 0.34, mat('#20272d', 0.5), cx, 2.82, Z + 0.12);
    const iw = s.w - 0.64;
    if (s.kind === 'shutter') {
      box(iw, 2.5, 0.08, mat('#9aa4aa', 0.45, { map: tiled(roll, iw * 1.6, 4), metalness: 0.4 }), cx, 1.25, Z - 0.16);
      box(iw, 0.1, 0.12, steel, cx, 0.05, Z - 0.12);
    } else if (s.kind === 'door') {
      box(iw, 2.5, 0.1, wm, cx, 1.25, Z - 0.3);
      box(0.95, 2.1, 0.08, mat('#1b3a40', 0.4), cx, 1.05, Z - 0.22);
      box(1.1, 0.1, 0.5, steel, cx, 2.3, Z - 0.05);
      box(1.3, 0.12, 0.5, mat('#3a4247'), cx, 0.06, Z + 0.1);
    } else {
      const gm = new THREE.MeshPhysicalMaterial({ color: '#05080b', roughness: 0.15, clearcoat: 1, emissive: '#fff', emissiveMap: shopWindow(rnd, s.hue, s.kind), emissiveIntensity: 1.05 });
      const ww = iw - 1.1, frame = mat('#17323a', 0.45);
      add(new THREE.PlaneGeometry(ww, 1.65), gm, cx - 0.5, 1.5, Z - 0.1, false);
      box(ww + 0.1, 0.66, 0.2, frame, cx - 0.5, 0.33, Z - 0.1);
      for (let i = 0; i <= 3; i++) box(0.05, 1.75, 0.1, steel, cx - 0.5 - ww / 2 + (ww * i) / 3, 1.5, Z - 0.06);
      box(ww + 0.1, 0.06, 0.12, steel, cx - 0.5, 2.34, Z - 0.05);
      add(new THREE.PlaneGeometry(0.72, 1.5), gm, cx + iw / 2 - 0.5, 1.42, Z - 0.1, false);
      box(0.86, 0.62, 0.09, frame, cx + iw / 2 - 0.5, 0.31, Z - 0.08);
      lights.push({ pos: V(cx - 0.4, 1.4, Z + 0.45), color: new THREE.Color(`hsl(${s.hue}, 80%, 55%)`), k: 1.6 });
      box(s.w - 0.3, 0.03, 0.95, mat(s.kind === 'cafe' ? '#4d1836' : '#12323c', 0.5), cx, 2.42, Z + 0.46).rotation.x = 0.28; // awning
    }
    if (s.sign) {
      let n;
      const board = box(1, 0.72, 0.05, mat('#0a0d11', 0.4), cx, 3.35, Z + 0.06);
      const put = (text) => {
        if (n) {
          G.remove(n);
          n.children.forEach((m) => (m.material.map.dispose(), m.material.dispose(), m.geometry.dispose()));
        }
        n = neonText(text, s.color, 0.78);
        const k = Math.min(1, (s.w - 0.7) / n.userData.width);
        n.scale.setScalar(k);
        n.position.set(cx, 3.35, Z + 0.16);
        board.scale.x = n.userData.width * k + 0.1;
        G.add(n);
      };
      put(s.sign);
      setters.set(s, put);
      lights.push({ pos: V(cx, 3.2, Z + 0.9), color: new THREE.Color(s.color), k: 4.2, real: 6 });
      halo(s.color, 4.4, 0.1, V(cx, 3.3, Z + 0.5));
      ticks.push((t) => n.userData.level(0.94 + 0.06 * Math.sin(t * 47)));
    }
    if (s.vertical) {
      // a blade sign, readable from both ends of the street
      const a = neonText(s.vertical, s.color, 2.7, { vertical: true }), b = neonText(s.vertical, s.color, 2.7, { vertical: true });
      box(0.06, 2.9, a.userData.width + 0.06, mat('#0b0e12', 0.4), s.x + 0.2, 4.3, Z + 0.72);
      a.position.set(s.x + 0.15, 4.3, Z + 0.72);
      a.rotation.y = -Math.PI / 2;
      b.position.set(s.x + 0.25, 4.3, Z + 0.72);
      b.rotation.y = Math.PI / 2;
      G.add(a, b);
      lights.push({ pos: V(s.x - 0.2, 3.9, Z + 1.1), color: new THREE.Color(s.color), k: 4, real: 5 });
      halo(s.color, 4.8, 0.1, V(s.x, 4.3, Z + 0.8));
    }
    // the floor above: windows, air conditioners, pipes
    const n = Math.floor(s.w / 1.5);
    for (let i = 0; i < n; i++) {
      const x = s.x + (s.w * (i + 0.5)) / n, lit = rnd() < 0.3, hue = rnd() < 0.7 ? 195 : 325;
      box(0.86, 1.25, 0.1, steel, x, 4.7, Z + 0.02);
      add(new THREE.PlaneGeometry(0.74, 1.12), new THREE.MeshPhysicalMaterial({ color: '#070b10', roughness: 0.25, envMapIntensity: 0.25, emissive: new THREE.Color(`hsl(${hue}, 50%, 45%)`), emissiveIntensity: lit ? 0.2 : 0.012 }), x, 4.7, Z + 0.08, false);
      box(0.95, 0.06, 0.18, steel, x, 4.06, Z + 0.07);
      if (rnd() < 0.45) {
        box(0.62, 0.4, 0.34, mat('#59646a', 0.5), x, 3.82, Z + 0.2);
        add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24), steel, x - 0.1, 3.82, Z + 0.38).rotation.x = Math.PI / 2;
      }
    }
    add(new THREE.CylinderGeometry(0.05, 0.05, H, 12), steel, s.x + 0.06, H / 2, Z + 0.07);
  }

  // street lamps: cold light on tall posts
  const lamp = (x, on) => {
    const z = 2.3, hz = z - 0.75;
    add(new THREE.CylinderGeometry(0.035, 0.055, 3.6, 14), steel, x, 1.8, z);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 10), steel, x, 3.58, z - 0.36).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.07, 0.19, 0.14, 24, 1, true), mat('#151b20', 0.4, { side: THREE.DoubleSide }), x, 3.5, hz);
    add(new THREE.SphereGeometry(0.07, 18, 12), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#bfe6ff', emissiveIntensity: 10 * on }), x, 3.45, hz, false);
    if (!on) return;
    const c = lightCone('#8fc4ea', 1.7, 3.45, 0.05);
    c.position.set(x, 3.42, hz);
    G.add(c);
    halo('#a8d8ff', 2.4, 0.3, V(x, 3.45, hz));
    hide.push(c);
    ticks.push((t) => (c.material.uniforms.time.value = t));
    const s = new THREE.SpotLight('#a9d6ff', 34, 9, 0.72, 0.7, 1.8);
    s.position.set(x, 3.4, hz);
    s.target.position.set(x, 0, hz);
    G.add(s, s.target);
    lights.push({ pos: V(x, 3.15, hz), color: new THREE.Color('#a9d6ff'), k: 5 });
  };
  for (const [x, on] of lamps) lamp(x, on);

  // across the street, and the blocks beyond
  const far = [cityTex(rnd, 0.3), cityTex(rnd, 0.22), cityTex(rnd, 0.36)];
  const block = (x, z, w, h, d, i) => box(w, h, d, mat('#2a333d', 0.8, { emissive: '#fff', emissiveMap: far[i % 3], emissiveIntensity: 0.75 }), x, h / 2, z, false);
  [[-13, 6, 9], [-6.5, 6.5, 7.5], [0, 6, 10], [6.4, 6.5, 8], [13, 6.3, 11], [20, 7, 9]].forEach(([x, w, h], i) => block(x, 9.3, w, h, 4, i));
  [[27, -5, 8, 12], [36, -4, 9, 16], [28, 9, 9, 11], [38, 9, 9, 18], [48, 2, 22, 24], [-22, -5, 9, 12], [-32, -4, 9, 15], [-23, 9, 9, 10], [-44, 2, 22, 20]].forEach(([x, z, w, h], i) => block(x + (x > 0 ? farOff : 0), z, w, h, 5, i));
  // lit fronts across the street: only ever seen out of focus
  [[-9, '#ff3d9a'], [-4.5, '#28d3ff'], [-0.6, '#5c7dff'], [2.4, '#ff3d9a'], [5.6, '#25e6d0'], [9.5, '#5c7dff'], [13, '#ff3d9a'], [17, '#28d3ff']].forEach(([x, c], i) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5) });
    box(0.5 + rnd() * 1.1, 0.22 + rnd() * 0.3, 0.05, m, x, 2.3 + rnd() * 1.3, 7.26, false);
    box(1.6 + rnd(), 1.3, 0.04, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.035) }), x, 1.2, 7.27, false);
    if (i % 2) box(0.16, 1.5, 0.3, m, x + 1.4, 3.5, 7.05, false);
  });
  // lights far down the street
  for (let i = 0; i < 26; i++) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(['#9fd4ff', '#ff4f9e', '#37e0e8', '#8d8bff'][i % 4]).multiplyScalar(4) });
    add(new THREE.SphereGeometry(0.09 + rnd() * 0.07, 10, 8), m, (i % 2 ? 1 : -1) * (19 + rnd() * 24) + (i % 2 ? farOff : 0), 1 + rnd() * 4.5, -2.4 + rnd() * 8.6, false);
  }
  // cables overhead
  for (let i = 0; i < 7; i++) {
    const x = -10 + i * 4 + rnd() * 2, y = 4.8 + rnd() * 1.2;
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(x, y, Z), V(x + 1, y - 1, 2), V(x + rnd() * 3, y + 0.4, 7.3)), 24, 0.012, 5), steel, 0, 0, 0, false);
  }
  // a bin and some crates
  if (props) {
  box(0.55, 0.8, 0.5, mat('#14343a', 0.45), 4.55, 0.4, Z + 0.4);
  box(0.6, 0.06, 0.55, mat('#1d464d', 0.4), 4.55, 0.83, Z + 0.4);
  for (const [x, y, r] of [[-0.95, 0.16, 0.1], [-0.9, 0.48, -0.15], [-1.35, 0.16, 0.3]]) box(0.46, 0.3, 0.36, mat('#27506a', 0.6), x, y, Z + 0.4).rotation.y = r;
  }

  return { group: G, hide, lights, update: (t) => ticks.forEach((f) => f(t)), setSign: (i, text) => setters.get(shops[i])?.(text) };
}

/** An open cardboard box, soaked from the ground up. */
export function cardboard(rnd) {
  const g = new THREE.Group();
  const tex = canvas(512, 512, (c, w, h) => {
    c.fillStyle = '#8a6a48';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      c.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`;
      c.fillRect(x, 0, 3, h);
    }
    const wet = c.createLinearGradient(0, h, 0, h * 0.35);
    wet.addColorStop(0, 'rgba(20,12,8,0.75)');
    wet.addColorStop(1, 'rgba(20,12,8,0)');
    c.fillStyle = wet;
    c.fillRect(0, 0, w, h);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  const W = 0.56, H = 0.27, D = 0.46, T = 0.014;
  const panel = (parent, w, h, d, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
  };
  panel(g, W, T, D, 0, T / 2, 0);
  for (const s of [-1, 1]) {
    panel(g, W, H, T, 0, H / 2, (s * D) / 2);
    panel(g, T, H, D, (s * W) / 2, H / 2, 0);
  }
  const flap = (x, z, rx, rz) => {
    const p = new THREE.Group();
    p.position.set(x, H, z);
    p.rotation.set(rx, 0, rz);
    if (z) panel(p, W, T, 0.17, 0, 0, Math.sign(z) * 0.085);
    else panel(p, 0.17, T, D, Math.sign(x) * 0.085, 0, 0);
    g.add(p);
  };
  flap(0, D / 2, 0.75, 0);
  flap(0, -D / 2, 0.5, 0);
  flap(W / 2, 0, 0, -0.6);
  flap(-W / 2, 0, 0, 0.95);
  return g;
}
