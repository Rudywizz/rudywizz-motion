// Two robots and an umbrella, modelled in code and posed by plain numbers.
import { THREE } from '../../engine/cine3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, roughness = 0.45, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.3, ...o });

/** A box with round corners and soft edges. */
export function softBox(w, h, d, r = 0.08, bevel = 0.03) {
  const s = new THREE.Shape();
  const x = w / 2 - bevel, y = h / 2 - bevel, q = Math.max(0.001, r - bevel);
  s.moveTo(-x + q, -y);
  s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0);
  s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2);
  s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 10 });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return soften(g);
}
/** Smooth shading across soft edges: faces that meet at less than ~35 degrees share a normal. */
function soften(g) {
  const p = g.attributes.position, n = g.attributes.normal, at = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e4)).join();
    if (!at.has(k)) at.set(k, []);
    at.get(k).push(i);
  }
  const N = Array.from({ length: p.count }, (_, i) => V(n.getX(i), n.getY(i), n.getZ(i)));
  for (const list of at.values()) for (const i of list) {
    const s = V(0, 0, 0);
    for (const j of list) if (N[i].dot(N[j]) > 0.8) s.add(N[j]);
    s.normalize();
    n.setXYZ(i, s.x, s.y, s.z);
  }
  return g;
}
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
/** A bendy limb between two points. */
class Limb {
  constructor(r, mat, parent) {
    this.r = r;
    this.m = mesh(new THREE.BufferGeometry(), mat, parent);
    this.m.frustumCulled = false;
  }
  set(a, b, bend) {
    this.m.geometry.dispose();
    this.m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(bend), b), 14, this.r, 10);
  }
}

// ── LED face ────────────────────────────────────────────────────────────────
const GX = 30, GY = 19, PX = 14;
class Face {
  constructor(color) {
    this.cv = document.createElement('canvas');
    this.cv.width = GX * PX;
    this.cv.height = GY * PX;
    this.c = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mat = new THREE.MeshPhysicalMaterial({ color: '#020406', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.45, emissive: '#ffffff', emissiveMap: this.tex });
    this.css = color;
  }
  /** f: { open 0..1, x, y (cells), mood, mouth, power 0..1, noise 0..1, seed } */
  draw(f) {
    const { c } = this;
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    const on = (x, y, a = 1) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= GX || y >= GY) return;
      c.globalAlpha = a;
      c.fillStyle = this.css;
      c.fillRect(x * PX + 1, y * PX + 1, PX - 2, PX - 2);
    };
    const X = Math.round(f.x || 0), Y = Math.round(f.y || 0);
    for (const s of [-1, 1]) {
      const cx = (s < 0 ? 8 : 21) + X, cy = 8 + Y;
      if (f.mood === 'happy' && f.open > 0.5) {
        for (const [dx, dy] of [[-2, 1], [-2, 0], [-1, 0], [-1, -1], [0, -1], [0, -2], [1, -1], [1, 0], [2, 0], [2, 1]]) on(cx + dx, cy + dy);
      } else {
        const full = f.mood === 'wide' ? 7 : f.mood === 'sad' ? 5 : 6;
        const h = Math.max(1, Math.round(full * f.open));
        const y0 = cy - Math.floor(h / 2);
        for (let i = -2; i <= 2; i++) for (let j = 0; j < h; j++) {
          if (h > 3 && Math.abs(i) === 2 && (j === 0 || j === h - 1)) continue;
          if (f.mood === 'sad' && h > 2 && i * s > j * 2 - 1) continue; // the outer corners droop
          on(cx + i, y0 + j);
        }
      }
    }
    const M = { smile: [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 0]], flat: [[-1, 0], [0, 0], [1, 0]], o: [[0, 0], [1, 0], [0, 1], [1, 1]], frown: [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]], none: [] }[f.mouth || 'none'];
    for (const [dx, dy] of M) on(14.4 + X * 0.7 + dx, 14 + Y * 0.6 + dy);
    if (f.noise > 0) {
      let s = Math.floor(f.seed || 1) * 7919 + 13;
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      rnd();
      rnd();
      for (let y = 0; y < GY; y++) {
        if (rnd() < f.noise * 0.35) { c.globalAlpha = 1; c.drawImage(this.cv, 0, y * PX, this.cv.width, PX, (rnd() - 0.5) * 140 * f.noise, y * PX, this.cv.width, PX); }
        for (let x = 0; x < GX; x++) if (rnd() < f.noise * 0.12) on(x, y, 0.2 + rnd() * 0.5);
      }
    }
    c.globalAlpha = 1;
    this.mat.emissiveIntensity = 3.4 * f.power;
    this.tex.needsUpdate = true;
  }
}

// ── Bit: a monitor-headed robot, one metre tall ─────────────────────────────
export class Bit {
  constructor() {
    const g = (this.root = new THREE.Group());
    const shell = std('#c9d8d6', 0.38), dark = std('#1a2126', 0.5), joint = std('#39444a', 0.4, { metalness: 0.6 });
    this.hips = new THREE.Group();
    g.add(this.hips);
    mesh(softBox(0.34, 0.27, 0.25, 0.09, 0.04), shell, this.hips, 0, 0.14, 0);
    mesh(softBox(0.35, 0.06, 0.26, 0.03, 0.02), dark, this.hips, 0, 0.03, 0);
    this.heart = mesh(softBox(0.11, 0.055, 0.02, 0.02, 0.006), new THREE.MeshStandardMaterial({ color: '#03100e', emissive: '#14d8c0' }), this.hips, 0, 0.17, 0.125);
    mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 20), joint, this.hips, 0, 0.3, 0);
    this.head = new THREE.Group();
    this.head.position.set(0, 0.33, 0);
    this.hips.add(this.head);
    mesh(softBox(0.66, 0.47, 0.38, 0.11, 0.045), shell, this.head, 0, 0.25, 0);
    mesh(softBox(0.57, 0.375, 0.03, 0.07, 0.012), dark, this.head, 0, 0.25, 0.186);
    this.face = new Face('#25f0d4');
    mesh(new THREE.PlaneGeometry(0.505, 0.315), this.face.mat, this.head, 0, 0.25, 0.2025).castShadow = false;
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), joint, this.head, s * 0.345, 0.25, 0).rotation.z = Math.PI / 2;
    this.antenna = new THREE.Group();
    this.antenna.position.set(0.14, 0.48, -0.04);
    this.head.add(this.antenna);
    mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.14, 10), joint, this.antenna, 0, 0.07, 0);
    this.bulb = mesh(new THREE.SphereGeometry(0.034, 24, 16), new THREE.MeshStandardMaterial({ color: '#40120c', emissive: '#ff5a44', roughness: 0.3 }), this.antenna, 0, 0.16, 0);
    this.feet = [-1, 1].map((s) => mesh(softBox(0.135, 0.085, 0.21, 0.04, 0.025), dark, g, s * 0.09, 0.043, 0.02));
    this.legs = [-1, 1].map(() => new Limb(0.03, joint, g));
    this.arms = [-1, 1].map(() => new Limb(0.026, joint, g));
    this.hands = [-1, 1].map(() => mesh(new THREE.SphereGeometry(0.05, 20, 14), shell, g));
    this.handWorld = [V(0, 0, 0), V(0, 0, 0)];
  }
  /** s: { x, z, yaw, dist, walk 0..1, headYaw, headPitch, headRoll, lean, squat, hands: [[x, y, z, weight] | null ×2], face, t } */
  pose(s) {
    const { root } = this;
    root.position.set(s.x, 0, s.z);
    root.rotation.y = s.yaw;
    const ph = (s.dist / 0.62) * Math.PI * 2; // two steps per cycle
    const w = s.walk;
    const bob = Math.abs(Math.cos(ph)) * 0.028 * w;
    const breathe = Math.sin(s.t * 2.1) * 0.004 * s.face.power;
    this.hips.position.set(Math.sin(ph) * 0.016 * w, 0.17 + bob + breathe - (s.squat || 0), 0);
    this.hips.rotation.set((s.lean || 0) + 0.05 * w, -Math.sin(ph) * 0.09 * w, Math.sin(ph) * 0.045 * w);
    this.head.rotation.set((s.headPitch || 0) - 0.03 * w + Math.sin(ph * 2 + 0.7) * 0.018 * w, s.headYaw || 0, (s.headRoll || 0) - Math.sin(ph - 0.5) * 0.05 * w, 'YXZ');
    this.antenna.rotation.set(Math.sin(ph * 2 - 1) * 0.14 * w + (s.shake || 0), 0, Math.sin(ph - 1.1) * 0.16 * w);
    [-1, 1].forEach((side, i) => {
      const p = ph + (i ? Math.PI : 0);
      const c = (((p / (Math.PI * 2)) % 1) + 1) % 1; // 0..0.5 stance: the foot stays put while the body passes over it
      const z = c < 0.5 ? 0.155 - c * 0.62 : -0.155 + (1 - Math.cos((c - 0.5) * 2 * Math.PI)) * 0.155;
      const up = c < 0.5 ? 0 : Math.sin((c - 0.5) * 2 * Math.PI);
      const f = this.feet[i];
      f.position.set(side * 0.095, 0.043 + up * 0.075 * w, 0.02 + z * w);
      f.rotation.x = (c < 0.5 ? 0 : Math.sin((c - 0.5) * 4 * Math.PI) * 0.4) * w;
      this.legs[i].set(V(side * 0.08 + this.hips.position.x, this.hips.position.y + 0.03, 0), V(f.position.x, f.position.y + 0.03, f.position.z - 0.01), V(0, 0, 0.02 + up * 0.05 * w));
      const sh = V(side * 0.17, 0.2, 0).applyEuler(this.hips.rotation).add(this.hips.position);
      const hand = V(side * 0.235, 0.2 + bob, 0.03 + Math.sin(ph + (i ? 0 : Math.PI)) * 0.1 * w);
      const h = s.hands?.[i];
      if (h) hand.lerp(V(h[0], h[1] + bob, h[2]), h[3] ?? 1);
      this.hands[i].position.copy(hand);
      this.arms[i].set(sh, hand, V(side * 0.07, -0.05, -0.02));
    });
    this.face.draw(s.face);
    const pw = s.face.power;
    this.heart.material.emissiveIntensity = 2.6 * pw;
    this.bulb.material.emissiveIntensity = 2.4 * pw * (0.75 + 0.25 * Math.sin(s.t * 3));
    root.updateMatrixWorld(true);
    this.hands.forEach((h, i) => h.getWorldPosition(this.handWorld[i]));
  }
}

// ── Tiny: the one in the box. Telescopic legs. ──────────────────────────────
export class Tiny {
  constructor() {
    const g = (this.root = new THREE.Group());
    const shell = std('#d8a79a', 0.42), dark = std('#231a1c', 0.5), steel = std('#8d979c', 0.3, { metalness: 0.8 });
    this.body = new THREE.Group();
    g.add(this.body);
    mesh(softBox(0.3, 0.25, 0.22, 0.085, 0.035), shell, this.body, 0, 0.13, 0);
    mesh(softBox(0.25, 0.17, 0.02, 0.05, 0.008), dark, this.body, 0, 0.14, 0.107);
    this.face = new Face('#ffb27a');
    mesh(new THREE.PlaneGeometry(0.215, 0.137), this.face.mat, this.body, 0, 0.14, 0.1185).castShadow = false;
    for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.034, 0.07, 20), shell, this.body, s * 0.095, 0.275, 0).rotation.z = -s * 0.35;
    this.seg = [-1, 1].map(() => [0, 1, 2].map((k) => mesh(new THREE.CylinderGeometry(0.018 - k * 0.0045, 0.018 - k * 0.0045, 1, 14), steel, g)));
    this.feet = [-1, 1].map(() => mesh(softBox(0.08, 0.045, 0.12, 0.02, 0.015), dark, g));
    this.arms = [-1, 1].map(() => new Limb(0.013, steel, g));
    this.hands = [-1, 1].map(() => mesh(new THREE.SphereGeometry(0.026, 16, 12), shell, g));
    this.handWorld = [V(0, 0, 0), V(0, 0, 0)];
  }
  /** s: { x, y, z, yaw, legs (m), roll, pitch, turn, grip 0..1, shiver, face, step, t } */
  pose(s) {
    const g = this.root;
    g.position.set(s.x, s.y || 0, s.z);
    g.rotation.set(0, s.yaw, 0);
    const L = s.legs || 0;
    const j = Math.sin(s.t * 71) * 0.004 * (s.shiver || 0);
    this.body.position.set(Math.sin(s.roll || 0) * L + j, 0.045 + L, Math.sin(s.pitch || 0) * L * 0.5);
    this.body.rotation.set(s.pitch || 0, s.turn || 0, -(s.roll || 0) * 0.7 + j * 4);
    [-1, 1].forEach((side, i) => {
      const step = s.step ? Math.max(0, Math.sin(s.step + (i ? Math.PI : 0))) * 0.05 : 0;
      const foot = V(side * 0.07, 0.022 + step, 0.01);
      this.feet[i].position.copy(foot);
      const hip = V(side * 0.06, 0.03, 0).applyEuler(this.body.rotation).add(this.body.position);
      const dir = hip.clone().sub(foot), len = Math.max(0.01, dir.length());
      this.seg[i].forEach((c, k) => {
        c.position.copy(foot).addScaledVector(dir, 1 - (k + 0.5) / 3);
        c.scale.set(1, len / 3 + 0.004, 1);
        c.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
      });
      const at = (x, y, z) => V(x, y, z).applyEuler(this.body.rotation).add(this.body.position);
      const hand = at(side * 0.18, 0.02, 0.05).lerp(at(-0.2, 0.07 + i * 0.07, 0.1), s.grip || 0);
      this.hands[i].position.copy(hand);
      this.arms[i].set(at(side * 0.15, 0.1, 0), hand, V(side * 0.05, -0.01, 0.02));
    });
    this.face.draw(s.face);
    g.updateMatrixWorld(true);
    this.hands.forEach((h, i) => h.getWorldPosition(this.handWorld[i]));
  }
}

// ── the umbrella, with a small lantern under the canopy ─────────────────────
export class Umbrella {
  constructor(color = '#ffb21a') {
    this.R = 0.78;
    this.H = 1.22; // from the grip to the top of the canopy
    const g = (this.root = new THREE.Group());
    const RIBS = 8, N = 96, M = 22;
    const pos = [], idx = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const u = j / M, a = (i / N) * Math.PI * 2;
      const k = Math.abs(Math.sin((a * RIBS) / 2)); // 0 on a rib, 1 between two
      const r = ((this.R * Math.sin(u * 1.35)) / Math.sin(1.35)) * (1 - 0.075 * k * u * u);
      pos.push(Math.cos(a) * r, (-0.36 * (1 - Math.cos(u * 1.35))) / (1 - Math.cos(1.35)) + 0.03 * k * u * u - 0.012 * k * Math.sin(u * Math.PI), Math.sin(a) * r);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + N + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.cloth = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: color });
    // lit from inside: brighter around the lantern, darker at the rim and along the ribs
    this.cloth.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace(
        '#include <emissivemap_fragment>',
        `float rr = length(vL.xz) / ${this.R.toFixed(3)}; float rib = abs(sin(atan(vL.z, vL.x) * ${(RIBS / 2).toFixed(1)}));
         totalEmissiveRadiance *= mix(1.0, 0.16, smoothstep(0.05, 1.0, rr)) * mix(0.45, 1.0, smoothstep(0.0, 0.12, rib));`,
      );
    };
    mesh(geo, this.cloth, g, 0, this.H, 0).castShadow = false;
    const steel = std('#55504a', 0.35, { metalness: 0.8 });
    mesh(new THREE.CylinderGeometry(0.0095, 0.0095, this.H + 0.12, 12), steel, g, 0, this.H / 2, 0);
    mesh(new THREE.ConeGeometry(0.014, 0.07, 12), steel, g, 0, this.H + 0.03, 0);
    const hook = new THREE.CatmullRomCurve3([V(0, 0.08, 0), V(0, -0.06, 0), V(0.012, -0.1, 0), V(0.045, -0.118, 0), V(0.076, -0.1, 0), V(0.08, -0.075, 0)]);
    mesh(new THREE.TubeGeometry(hook, 30, 0.018, 12), std('#5a2d16', 0.4), g);
    for (let i = 0; i < RIBS; i++) {
      const a = (i / RIBS) * Math.PI * 2, r = this.R;
      const rib = new THREE.QuadraticBezierCurve3(V(0, this.H - 0.02, 0), V(Math.cos(a) * r * 0.62, this.H - 0.03, Math.sin(a) * r * 0.62), V(Math.cos(a) * r, this.H - 0.37, Math.sin(a) * r));
      mesh(new THREE.TubeGeometry(rib, 12, 0.004, 5), steel, g).castShadow = false;
    }
    this.lamp = mesh(new THREE.SphereGeometry(0.036, 20, 14), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffbe6a', emissiveIntensity: 9 }), g, 0, this.H - 0.2, 0);
    this.lamp.castShadow = false;
    this.light = new THREE.PointLight('#ffa340', 5, 7, 1.7);
    this.light.position.set(0, this.H - 0.2, 0);
    g.add(this.light);
    this.lampWorld = V(0, 0, 0);
    this.topWorld = V(0, 0, 0);
  }
  /** pos: grip point; tiltX / tiltZ in radians; k: lantern level */
  pose(pos, tiltX, tiltZ, spin, k) {
    this.root.position.copy(pos);
    this.root.rotation.set(tiltX, spin, tiltZ, 'ZXY');
    this.cloth.emissiveIntensity = 0.95 * k;
    this.lamp.material.emissiveIntensity = 9 * k;
    this.light.intensity = 4.2 * k;
    this.root.updateMatrixWorld(true);
    this.lamp.getWorldPosition(this.lampWorld);
    this.topWorld.set(0, this.H - 0.36, 0).applyMatrix4(this.root.matrixWorld);
  }
}
