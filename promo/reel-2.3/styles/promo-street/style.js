// The street of "One Umbrella" with other shops: Bit (Tiny on its head) walks past signs. Only for this reel.
import { THREE } from '../../engine/cine3d.js';
import { createWorld, expose } from '../rain-street/style.js';
import { clamp, keys, hold } from './walk.js';

const PITCH = 6;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LOOKS = [
  { kind: 'cafe', hue: 318, color: '#ff2f8e', wall: 3 }, { kind: 'radio', hue: 192, color: '#19d9ff', wall: 0 }, { kind: 'repair', hue: 262, color: '#8f7bff', wall: 2 },
  { kind: 'cafe', hue: 330, color: '#ff2f8e', wall: 1 }, { kind: 'radio', hue: 176, color: '#25e6d0', wall: 3 }, { kind: 'repair', hue: 205, color: '#19a9ff', wall: 0 }, { kind: 'cafe', hue: 300, color: '#ff4fd0', wall: 2 },
];
let world = null; // one street for every scene of the reel
function build(W, H, signs, rnd) {
  const shops = [{ x: -15, w: 4.6, wall: 1, kind: 'shutter' }, { x: -10.4, w: 4.4, wall: 0, kind: 'radio', hue: 188 }, { x: -6, w: 3.6, wall: 2, kind: 'shutter' }], at = [];
  signs.forEach((sign, i) => {
    shops.push({ x: i * PITCH - 3.9 + (i ? 0 : 1.5), w: i ? 1.8 : 0.3, wall: i % 4, kind: i ? 'door' : 'shutter' });
    at.push(shops.length);
    shops.push({ x: i * PITCH - 2.1, w: 4.2, sign, ...LOOKS[i % LOOKS.length] });
  });
  const end = (signs.length - 1) * PITCH;
  for (let i = 0; i < 4; i++) shops.push({ x: end + 2.1 + i * 4.4, w: 4.4, wall: i % 4, kind: i % 2 ? 'radio' : 'shutter', hue: 200 });
  const s = createWorld({ W, H, p: { umbrella: '#ffb21a', signs: [], seed: 7 }, rnd, shops, streetOptions: { lamps: signs.map((_, i) => [i * PITCH + 3, i % 2 ? 0 : 1]), far: end - 6, props: false } });
  s.scene.children.filter((o) => o.isPointLight).forEach((o) => s.scene.remove(o));
  s.neon = s.street.lights.filter((l) => l.real);
  s.pool = [0, 1, 2].map(() => { const l = new THREE.PointLight('#fff', 0, 9, 1.8); s.scene.add(l); return l; });
  s.at = at;
  s.now = [...signs];
  return s;
}

export default {
  id: 'promo-street', title: 'Promo street', tagline: 'The street of the film, for the 2.3 reel',
  fonts: [['Tilt Neon', 400]],
  defaults: { text: '', duration: 5, signs: ['HELLO'], walk: [[0, 0]], cam: [[0, [0.2, 0.7, 3.9, 0, 0.5, -0.6, 62]]], off: {}, write: [], happy: [], gaze: [[0, 0]], scrim: 0.75 },
  options: {},
  setup(api) {
    world ||= build(api.W, api.H, api.p.signs, api.rng(7));
    return world;
  },
  frame(api, t, s) {
    const { ctx, W, H, p } = api, T = t + (p.sceneStart || 0) + 4;
    const want = [...p.signs];
    for (const [i, k] of p.write) want[i] = hold(t, k);
    want.forEach((w, i) => { if (s.now[i] !== w) s.street.setSign(s.at[i], (s.now[i] = w)); });

    const x = keys(t, p.walk), v = (keys(t + 0.02, p.walk) - keys(t - 0.02, p.walk)) / 0.04;
    const walk = clamp(Math.abs(v) / 0.35), still = 1 - walk;
    const cheer = Math.max(0, ...p.happy.map(([a, d]) => (t >= a ? clamp(1 - (t - a) / d) : 0)));
    const layers = Object.fromEntries(Object.entries(p.off).map(([k, q]) => [k, hold(t, q)]));
    const lit = layers.lantern !== false, gaze = keys(t, p.gaze);
    const yaw = 0.08 + walk * walk * (3 - 2 * walk) * 1.3;
    s.bit.pose({
      t: T, x, z: 0, yaw, dist: x, walk, headYaw: still * gaze * 0.5 - walk * 0.35, headPitch: -0.04, headRoll: Math.sin(cheer * 14) * 0.1 * cheer, lean: 0.05 * walk, squat: -0.03 * Math.abs(Math.sin(cheer * 9)) * Math.min(1, cheer * 3),
      hands: [cheer > 0 ? [-0.36, 0.52 + 0.06 * Math.sin(T * 16), 0.14, Math.min(1, cheer * 4)] : null, [0.27, 0.36, 0.2, 1]],
      face: { power: 1, noise: 0, seed: 1, open: (T * 0.31) % 1 < 0.035 ? 0.1 : 1, mood: !lit ? 'sad' : cheer > 0 || walk > 0.5 ? 'happy' : 'neutral', mouth: lit ? 'smile' : 'frown', x: gaze * 3 * still, y: 0 },
    });
    const top = V(-0.06, 0.445, 0).applyMatrix4(s.bit.head.matrixWorld);
    s.tiny.pose({ t: T, x: top.x, y: top.y, z: top.z, yaw: yaw + 0.15, legs: 0, pitch: 0, roll: Math.sin(T * 6.2) * 0.04 * walk, grip: 0, shiver: lit ? 0 : 0.6, turn: 0, step: 0, face: { power: 1, noise: 0, seed: 1, open: (T * 0.27 + 0.5) % 1 < 0.035 ? 0.1 : 1, mood: lit ? 'happy' : 'wide', mouth: lit ? 'smile' : 'o', x: gaze * 2, y: 0 } });
    const sway = Math.sin(T * 1.9) * 0.02;
    s.umbrella.pose(s.bit.handWorld[1], sway, 0.08 + sway, 0.4, 1);

    const c = keys(t, p.cam), n = (k, w) => Math.sin(T * w + k) * 0.6 + Math.sin(T * w * 2.3 + k * 3.1) * 0.4, cam = s.camera;
    cam.position.set(c[0] + n(1, 0.5) * 0.015, c[1] + n(2, 0.6) * 0.012, c[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(c[3], c[4], c[5]);
    cam.fov = c[6];
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const near = (l) => Math.abs(l.pos.x - c[0]), home = Math.round(c[0] / PITCH) * PITCH, pools = s.ground.material.uniforms.pools.value;
    s.street.lights.sort((a, b) => near(a) - near(b));
    s.neon.sort((a, b) => near(a) - near(b));
    s.pool.forEach((l, j) => { const q = s.neon[j]; l.position.copy(q.pos); l.color.copy(q.color); l.intensity = q.real * clamp((PITCH * 1.5 - near(q)) / 3); });
    s.ground.position.x = home;
    pools[0].set(home - 0.2, 0.95, 1.9); pools[1].set(home + 1.9, -0.6, 1); pools[2].set(home + PITCH, 0.95, 1.9); pools[3].set(home - PITCH, 0.95, 1.9);
    ctx.drawImage(expose(s, { t: T, aim: V(0, 0.25, 0.2).applyMatrix4(s.bit.head.matrixWorld), subject: V(x, 0.6, 0), shot: { name: 'promo', ap: 0.012 }, layers }), 0, 0, W, H);
    // darker towards the captions
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, 'rgba(5,10,18,0)');
    g.addColorStop(0.4, `rgba(5,10,18,${p.scrim})`);
    g.addColorStop(1, `rgba(5,10,18,${Math.min(1, p.scrim + 0.1)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  },
};
