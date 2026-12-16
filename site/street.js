// The live street on the landing page: the set, robots and camera of the film "One Umbrella", drawn in the browser.
// Scrolling walks Bit from shop to shop; each shop is a group of styles.
import { THREE } from './live/engine/cine3d.js';
import { createWorld, expose } from './live/styles/rain-street/style.js';

const PITCH = 6; // metres between two stops
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (u) => u * u * (3 - 2 * u);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

function seeded(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOOKS = [
  { kind: 'cafe', hue: 318, color: '#ff2f8e', wall: 3 },
  { kind: 'radio', hue: 192, color: '#19d9ff', wall: 0 },
  { kind: 'repair', hue: 262, color: '#8f7bff', wall: 2 },
  { kind: 'cafe', hue: 330, color: '#ff2f8e', wall: 1 },
  { kind: 'radio', hue: 176, color: '#25e6d0', wall: 3 },
  { kind: 'repair', hue: 205, color: '#19a9ff', wall: 0 },
  { kind: 'cafe', hue: 300, color: '#ff4fd0', wall: 2 },
];

/** o: { canvas box, signs, scrollAt() → 0..stops-1, layers, onReady, onGiveUp } */
export function startStreet({ box, signs, scrollAt, layers, onReady, onGiveUp }) {
  const shops = [{ x: -15, w: 4.6, wall: 1, kind: 'shutter' }, { x: -10.4, w: 4.4, wall: 0, kind: 'radio', hue: 188 }, { x: -6, w: 3.6, wall: 2, kind: 'shutter' }];
  const signed = [];
  signs.forEach((sign, i) => {
    signed.push(shops.length + 1);
    shops.push({ x: i * PITCH - 3.9 + (i ? 0 : 1.5), w: i ? 1.8 : 0.3, wall: i % 4, kind: i ? 'door' : 'shutter' });
    shops.push({ x: i * PITCH - 2.1, w: 4.2, sign, ...LOOKS[i % LOOKS.length] });
  });
  const end = (signs.length - 1) * PITCH;
  for (let i = 0; i < 4; i++) shops.push({ x: end + 2.1 + i * 4.4, w: 4.4, wall: i % 4, kind: i % 2 ? 'radio' : 'shutter', hue: 200 });
  const lamps = signs.map((_, i) => [i * PITCH + 3, i % 2 ? 0 : 1]);

  const s = createWorld({ W: 640, H: 360, p: { umbrella: '#ffb21a', signs: [], seed: 7 }, rnd: seeded(7), shops, streetOptions: { lamps, far: end - 6, props: false }, taps: 44, drops: 6500 });
  const pools = s.ground.material.uniforms.pools.value;
  const canvas = s.rig.canvas;
  box.append(canvas);

  // The film gives every sign its own light. Here three lights move to the nearest signs, however long the street is.
  s.scene.children.filter((o) => o.isPointLight).forEach((o) => s.scene.remove(o));
  const neon = s.street.lights.filter((l) => l.real);
  const pool = [0, 1, 2].map(() => {
    const l = new THREE.PointLight('#fff', 0, 9, 1.8);
    s.scene.add(l);
    return l;
  });

  // ── size and quality ──
  let scale = Math.min(devicePixelRatio || 1, 1.5), portrait = false;
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const k = Math.min(scale, Math.sqrt(2.1e6 / (w * h)));
    s.rig.resize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    portrait = w / h < 0.95;
  };
  new ResizeObserver(fit).observe(box);
  fit();

  // ── state ──
  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  const st = { x: null, v: 0, dist: 0, yaw: 0.2, walk: 0, camX: 0, camZ: 0, ex: 0, ey: 0, cheer: -9, foot: 0 };
  const prints = [];
  let time = 4;

  function step(dt) {
    time += dt;
    const f = scrollAt(), i = Math.floor(f);
    const goal = PITCH * (i + ease(clamp((f - i - 0.22) / 0.56)));
    if (st.x === null) st.x = st.camX = goal;
    const before = st.x;
    st.x = damp(st.x, goal, 5, dt);
    const dx = st.x - before;
    st.v = damp(st.v, dx / dt, 10, dt);
    const speed = Math.abs(st.v);
    st.walk = damp(st.walk, clamp(speed / 0.35), 9, dt);
    st.dist += Math.min(Math.abs(dx), 2.4 * dt); // never faster than a run
    const heading = speed > 0.12 ? Math.sign(st.v) * 1.45 : portrait ? 0.1 : -0.12;
    st.yaw = damp(st.yaw, heading, speed > 0.12 ? 9 : 5, dt);
    st.camX = damp(st.camX, st.x, 6, dt);
    st.ex = damp(st.ex, mouse.x, 6, dt);
    st.ey = damp(st.ey, mouse.y, 6, dt);

    const foot = Math.floor(st.dist / 0.31);
    if (foot !== st.foot && st.walk > 0.4) {
      prints.unshift([st.x + Math.sign(st.v) * 0.1, (foot % 2 ? 0.1 : -0.1), time]);
      prints.length = Math.min(prints.length, 6);
    }
    st.foot = foot;

    // ── Bit, with Tiny on its head ──
    const lit = layers.lantern !== false, cheer = clamp(1 - (time - st.cheer) / 1.1);
    const look = 1 - st.walk;
    const blink = (time * 0.31) % 1 < 0.035 ? 0.1 : 1;
    s.bit.pose({
      t: time, x: st.x, z: 0, yaw: st.yaw, dist: st.dist, walk: st.walk,
      headYaw: look * st.ex * 0.5, headPitch: look * (st.ey * 0.28 - 0.06), headRoll: Math.sin(cheer * 14) * 0.12 * cheer, lean: 0.05 * st.walk, squat: -0.03 * Math.abs(Math.sin(cheer * 9)) * cheer,
      hands: [cheer > 0 ? [-0.34, 0.5 + 0.05 * Math.sin(time * 18), 0.14, Math.min(1, cheer * 3)] : null, [0.27, 0.36, 0.2, 1]],
      face: { power: 1, noise: 0, seed: 1, open: blink, mood: lit ? (cheer > 0 || st.walk > 0.5 ? 'happy' : 'neutral') : 'sad', mouth: lit ? 'smile' : 'frown', x: look * st.ex * 3, y: look * st.ey * 1.6 },
    });
    const top = V(-0.06, 0.445, 0).applyMatrix4(s.bit.head.matrixWorld);
    s.tiny.pose({
      t: time, x: top.x, y: top.y, z: top.z, yaw: st.yaw + 0.15 + look * st.ex * 0.5, legs: 0, pitch: 0, roll: Math.sin(time * 6.2) * 0.04 * st.walk, grip: 0, shiver: lit ? 0 : 0.6, turn: 0, step: 0,
      face: { power: 1, noise: 0, seed: 1, open: (time * 0.27 + 0.5) % 1 < 0.035 ? 0.1 : 1, mood: lit ? 'happy' : 'wide', mouth: lit ? 'smile' : 'o', x: look * st.ex * 2, y: 0 },
    });
    const sway = Math.sin(time * 1.9) * 0.02;
    s.umbrella.pose(s.bit.handWorld[1], sway, 0.08 + sway - st.v * 0.02, 0.4, 1);

    // ── camera: beside Bit, on the street side ──
    const open = 1 - ease(clamp(f * 1.4)); // the first frame sits lower and closer
    const n = (k, w) => Math.sin(time * w + k) * 0.6 + Math.sin(time * w * 2.3 + k * 3.1) * 0.4;
    const cam = s.camera;
    const lag = clamp(st.x - st.camX, -0.5, 0.5);
    const at = st.x - lag;
    if (portrait) {
      cam.position.set(at + 0.22 + st.ex * 0.05, 0.6, 4.1);
      cam.lookAt(at + 0.08, 0.14, -0.6);
      cam.fov = 68; // the text needs the lower half of a phone
    } else {
      cam.position.set(at - 1.7 + st.ex * 0.12 + n(1, 0.5) * 0.012, 1.02 - 0.28 * open - st.ey * 0.05 + n(2, 0.6) * 0.01, 4.5 - 0.35 * open);
      cam.lookAt(at - 0.98, 1.24 + 0.06 * open, -0.9);
      cam.fov = 39;
    }
    cam.aspect = s.rig.W / s.rig.H;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    // ── what is near gets the light ──
    const near = (l) => Math.abs(l.pos.x - at);
    s.street.lights.sort((a, b) => near(a) - near(b));
    neon.sort((a, b) => near(a) - near(b));
    pool.forEach((l, j) => {
      const q = neon[j];
      l.position.copy(q.pos);
      l.color.copy(q.color);
      l.intensity = q.real * clamp((PITCH * 1.5 - near(q)) / 3);
    });
    s.ground.position.x = at;
    const home = Math.round(at / PITCH) * PITCH; // a puddle in front of every shop
    pools[0].set(home - 0.75, 1.0, 1.7);
    pools[1].set(home + 1.9, -0.6, 1.0);
    pools[2].set(home + PITCH - 0.75, 1.0, 1.7);
    pools[3].set(home - PITCH + 1.9, -0.6, 1.0);

    expose(s, { t: time, aim: V(0, 0.25, 0.2).applyMatrix4(s.bit.head.matrixWorld), subject: V(st.x, 0.6, 0), shot: { name: 'site', ap: portrait ? 0.012 : 0.02 }, steps: prints, layers });
  }

  // ── loop: only while the street is on screen ──
  let on = false, last = 0, slow = 0, sum = 0, count = 0, ready = false, stopped = false, shown = 0;
  function tick(now) {
    if (!on || stopped) return;
    requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    step(clamp(ms / 1000, 0.001, 0.05));
    if (!ready && ++shown > 1) {
      ready = true;
      onReady?.();
    }
    // too slow for this device: fewer pixels, and in the end the still picture
    if (shown > 1 && ++count > 8) {
      sum += Math.min(ms, 1000);
      if (count < 28 && sum < 4000) return;
      slow = sum / (count - 8);
      if (slow > 160 || (slow > 70 && scale <= 0.5)) {
        stopped = true;
        onGiveUp?.();
      } else if (slow > 27 && scale > 0.5) {
        const now = Math.min(scale, Math.sqrt(2.1e6 / (box.clientWidth * box.clientHeight)));
        scale = slow > 55 ? 0.5 : Math.max(0.5, now * 0.8);
        fit();
      }
      count = sum = 0;
    }
  }
  let inView = false;
  const wake = () => {
    const want = inView && !document.hidden && !stopped;
    if (want && !on) {
      on = true;
      last = performance.now();
      count = sum = 0;
      requestAnimationFrame(tick);
    } else if (!want) on = false;
  };
  new IntersectionObserver(([e]) => ((inView = e.isIntersecting), wake())).observe(box);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stopped = true;
    onGiveUp?.();
  });

  return {
    setSign(i, text) {
      s.street.setSign(signed[i], text);
      st.cheer = time;
    },
    info: () => ({ scale, W: s.rig.W, H: s.rig.H, ms: slow, x: st.x }),
  };
}
