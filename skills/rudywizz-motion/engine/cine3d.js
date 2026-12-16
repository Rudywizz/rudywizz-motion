// Cinema kit for the 3D styles: a three.js scene goes in, a graded film frame comes out.
//   planar reflection → HDR scene (MSAA + depth) → contact shadows → depth of field → bloom → tone map + grade
// plus two things a night exterior needs: a wet ground that reflects the scene, and rain that catches the light.
// Everything is a function of time; nothing is simulated step by step.
import * as THREE from './vendor/three.bundle.min.js';

export const MAX_LIGHTS = 14;
const QUAD = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const NOISE = /* glsl */ `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

export class CineRig {
  /** taps: samples of the lens blur. A video render can afford 160; a live page wants 40-60. */
  constructor(W, H, { taps = 160 } = {}) {
    this.W = W;
    this.H = H;
    this.canvas = document.createElement('canvas');
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, preserveDrawingBuffer: true }));
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(W, H, { ...hdr, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
    this.mirror = new THREE.WebGLRenderTarget(W, H, { ...hdr, samples: 2 });
    this.soft = new THREE.WebGLRenderTarget(W, H, hdr);
    this.lens = new THREE.WebGLRenderTarget(W, H, hdr);
    this.mips = [];
    for (let i = 1, w = W, h = H; i <= 6; i++) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      this.mips.push([new THREE.WebGLRenderTarget(w, h, hdr), new THREE.WebGLRenderTarget(w, h, hdr)]);
    }
    this.mirrorCam = new THREE.PerspectiveCamera();
    this.mirrorMatrix = new THREE.Matrix4();
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene();
    this.stage.add(this.quad);
    const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false });
    const res = new THREE.Vector2(W, H);
    // contact shadows (from depth) + circle of confusion in alpha
    this.pAo = pass({ tCol: null, tDepth: null, res, near: 0.1, far: 100, tanY: 1, focus: 5, aper: 0, ao: 1, maxC: H * 0.022 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tCol, tDepth; uniform vec2 res; uniform float near, far, tanY, focus, aper, ao, maxC;
      ${NOISE}
      float Z(vec2 uv) { float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
      vec3 P(vec2 uv) { float z = Z(uv); return vec3((uv * 2.0 - 1.0) * vec2(tanY * res.x / res.y, tanY) * z, z); }
      void main() {
        vec3 p = P(vUv);
        float occ = 0.0;
        if (ao > 0.0 && p.z < 30.0) {
          vec2 e = 1.5 / res;
          vec3 dx1 = P(vUv + vec2(e.x, 0)) - p, dx2 = p - P(vUv - vec2(e.x, 0)), dy1 = P(vUv + vec2(0, e.y)) - p, dy2 = p - P(vUv - vec2(0, e.y));
          vec3 n = normalize(cross(abs(dy1.z) < abs(dy2.z) ? dy1 : dy2, abs(dx1.z) < abs(dx2.z) ? dx1 : dx2));
          if (n.z > 0.0) n = -n;
          float R = 0.32, spin = h21(gl_FragCoord.xy) * 6.283, px = R / (p.z * tanY * 2.0);
          for (int i = 0; i < 20; i++) {
            float k = (float(i) + 0.5) / 20.0, a = float(i) * 2.39996 + spin;
            vec3 v = P(vUv + vec2(cos(a) * res.y / res.x, sin(a)) * px * k) - p;
            float d = length(v);
            occ += max(dot(n, v / max(d, 1e-4)) - 0.12, 0.0) * smoothstep(R * 1.6, R * 0.3, d);
          }
          occ = clamp(occ / 20.0 * 2.2, 0.0, 0.85) * ao;
        }
        vec3 c = texture2D(tCol, vUv).rgb;
        // light sources don't get darker
        c *= 1.0 - occ * smoothstep(1.4, 0.3, max(c.r, max(c.g, c.b)));
        gl_FragColor = vec4(min(c, vec3(60.0)), clamp(aper * (1.0 / focus - 1.0 / p.z) * res.y, -maxC, maxC));
      }`);
    this.pDof = pass({ tIn: null, res, maxC: H * 0.022 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tIn; uniform vec2 res; uniform float maxC;
      ${NOISE}
      void main() {
        vec4 c0 = texture2D(tIn, vUv);
        float a0 = abs(c0.a);
        vec3 acc = c0.rgb; float w = 1.0;
        float spin = h21(gl_FragCoord.xy) * 0.6;
        for (int i = 0; i < ${taps}; i++) {
          float r = maxC * sqrt((float(i) + 0.5) / ${taps}.0), a = float(i) * 2.39996 + spin;
          vec4 s = texture2D(tIn, vUv + vec2(cos(a), sin(a)) * r / res);
          float sa = abs(s.a);
          if (s.a > c0.a) sa = min(sa, a0 * 1.5); // the background never bleeds over something sharp in front of it
          float k = smoothstep(r - 1.0, r + 1.0, sa);
          acc += mix(acc / w, s.rgb, k); w += 1.0;
        }
        gl_FragColor = vec4(acc / w, 1.0);
      }`);
    this.pDown = pass({ tIn: null, px: new THREE.Vector2(), first: 0 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tIn; uniform vec2 px; uniform float first;
      vec3 s(float x, float y) { vec3 c = texture2D(tIn, vUv + vec2(x, y) * px).rgb; return first > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12) : c; }
      void main() {
        vec3 c = s(0., 0.) * 0.125 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * 0.125;
        c += (s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.)) * 0.0625 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * 0.03125;
        gl_FragColor = vec4(c, 1.0);
      }`);
    this.pUp = pass({ tIn: null, tAdd: null, px: new THREE.Vector2(), k: 1 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tIn, tAdd; uniform vec2 px; uniform float k;
      void main() {
        vec3 c = vec3(0.0);
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(tIn, vUv + vec2(x, y) * px).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
        gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + c / 16.0 * k, 1.0);
      }`);
    this.pOut = pass({ tIn: null, tBloom: null, res, bloom: 0.1, exposure: 1, fade: 1, sat: 1.08, time: 0 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tIn, tBloom; uniform vec2 res; uniform float bloom, exposure, fade, sat, time;
      ${NOISE}
      vec3 aces(vec3 v) { // Stephen Hill's fit
        v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v;
        v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
        return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0);
      }
      void main() {
        vec2 d = vUv - 0.5; vec2 ca = d * dot(d, d) * 0.006;
        vec3 c = vec3(texture2D(tIn, vUv + ca).r, texture2D(tIn, vUv).g, texture2D(tIn, vUv - ca).b);
        c = mix(c, texture2D(tBloom, vUv).rgb / 4.0, bloom);
        c = aces(c * exposure * 1.5);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, sat);
        c += vec3(-0.006, 0.004, 0.016) * (1.0 - smoothstep(0.0, 0.35, l)) + vec3(0.02, 0.006, -0.014) * smoothstep(0.35, 0.95, l);
        c *= 1.0 - 0.42 * smoothstep(0.35, 0.95, length(d * vec2(1.0, 0.82)) * 1.35);
        c = mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (h21(gl_FragCoord.xy + fract(time * 7.3) * 91.0) - 0.5) / 160.0; // no banding in the dark
        gl_FragColor = vec4(c * fade, 1.0);
      }`);
  }

  resize(W, H) {
    if (W === this.W && H === this.H) return;
    this.W = W;
    this.H = H;
    this.renderer.setSize(W, H, false);
    for (const t of [this.main, this.mirror, this.soft, this.lens]) t.setSize(W, H);
    let w = W, h = H;
    for (const pair of this.mips) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      pair.forEach((t) => t.setSize(w, h));
    }
    for (const m of [this.pAo, this.pDof, this.pOut]) m.uniforms.res.value.set(W, H);
    this.pAo.uniforms.maxC.value = this.pDof.uniforms.maxC.value = H * 0.022;
  }

  #run(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.flat);
  }

  /** o: { ground, hideInMirror: [], focus (m), aperture, ao, bloom, exposure, fade, sat, time } */
  render(scene, camera, o = {}) {
    const r = this.renderer;
    camera.updateMatrixWorld();
    if (o.ground) {
      const m = this.mirrorCam;
      const pos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const dir = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
      m.position.set(pos.x, -pos.y, pos.z);
      m.up.set(up.x, -up.y, up.z).negate();
      m.lookAt(pos.x + dir.x, -pos.y - dir.y, pos.z + dir.z);
      m.projectionMatrix.copy(camera.projectionMatrix);
      m.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      m.updateMatrixWorld();
      this.mirrorMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
      const hide = [o.ground, ...(o.hideInMirror || [])].filter((x) => x.visible);
      hide.forEach((x) => (x.visible = false));
      r.setRenderTarget(this.mirror);
      r.render(scene, m);
      hide.forEach((x) => (x.visible = true));
      const u = o.ground.material.uniforms;
      u.tMirror.value = this.mirror.texture;
      u.mirrorM.value = this.mirrorMatrix;
    }
    r.setRenderTarget(this.main);
    r.render(scene, camera);

    const A = this.pAo.uniforms;
    Object.assign(A.tCol, { value: this.main.texture });
    A.tDepth.value = this.main.depthTexture;
    A.near.value = camera.near;
    A.far.value = camera.far;
    A.tanY.value = Math.tan((camera.fov * Math.PI) / 360);
    A.focus.value = o.focus ?? 5;
    A.aper.value = o.aperture ?? 0;
    A.ao.value = o.ao ?? 1;
    this.#run(this.pAo, this.soft);
    this.pDof.uniforms.tIn.value = this.soft.texture;
    this.#run(this.pDof, this.lens);

    let src = this.lens;
    this.mips.forEach(([a], i) => {
      this.pDown.uniforms.tIn.value = src.texture;
      this.pDown.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.pDown.uniforms.first.value = i === 0 ? 1 : 0;
      this.#run(this.pDown, a);
      src = a;
    });
    for (let i = this.mips.length - 2; i >= 0; i--) {
      this.pUp.uniforms.tIn.value = src.texture;
      this.pUp.uniforms.tAdd.value = this.mips[i][0].texture;
      this.pUp.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.#run(this.pUp, this.mips[i][1]);
      src = this.mips[i][1];
    }
    const U = this.pOut.uniforms;
    U.tIn.value = this.lens.texture;
    U.tBloom.value = src.texture;
    U.bloom.value = o.bloom ?? 0.1;
    U.exposure.value = o.exposure ?? 1;
    U.fade.value = o.fade ?? 1;
    U.sat.value = o.sat ?? 1.08;
    U.time.value = o.time ?? 0;
    this.#run(this.pOut, null);
    return this.canvas;
  }
}

/** Uniforms shared by the ground and the rain: up to MAX_LIGHTS point lights and the umbrellas that stop the rain. */
export function weatherUniforms() {
  return {
    time: { value: 0 },
    lp: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3(0, -99, 0)) },
    lc: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
    shelter: { value: Array.from({ length: 2 }, () => new THREE.Vector4(0, -99, 0, 0)) }, // xyz of the canopy, radius
    fogColor: { value: new THREE.Color('#0a1220') },
    fogK: { value: 0.03 },
  };
}

/** Wet paving: slabs, puddles, rain rings, and a blurred (slabs) or sharp (puddles) mirror of the scene. */
export function wetGround(shared, size = 90) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      tMirror: { value: null },
      mirrorM: { value: new THREE.Matrix4() },
      rain: { value: 1 },
      wet: { value: 1 },
      steps: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, // x, z, time, strength
      pools: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) }, // extra puddles: x, z, radius
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; uniform sampler2D tMirror; uniform mat4 mirrorM; uniform float time, rain, wet, fogK; uniform vec3 fogColor;
      uniform vec3 lp[${MAX_LIGHTS}], lc[${MAX_LIGHTS}]; uniform vec4 shelter[2], steps[6]; uniform vec3 pools[4];
      ${NOISE}
      vec2 rings(vec2 p, float s, float rate) {
        vec2 g = vec2(0.0), c0 = floor(p * s);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 c = c0 + vec2(i, j);
          float k = time * rate + h21(c + 3.7), n = floor(k), u = fract(k);
          vec2 o = (c + 0.15 + 0.7 * h22(c + n * 7.13)) / s - p;
          float d = length(o), front = d * s - u * 1.1;
          g += o / max(d, 1e-4) * sin(front * 34.0) * exp(-front * front * 60.0) * (1.0 - u) * (1.0 - u);
        }
        return g;
      }
      void main() {
        vec2 p = vW.xz;
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        float pud = smoothstep(0.50, 0.60, fbm(p * vec2(0.42, 0.75) + 4.0));
        for (int i = 0; i < 4; i++) if (pools[i].z > 0.0) pud = max(pud, smoothstep(1.0, 0.82, length((p - pools[i].xy) * vec2(1.0, 1.5)) / pools[i].z + (vn(p * 5.0) - 0.5) * 0.35));
        // slabs, running along the street
        vec2 q = p * vec2(1.15, 2.1); q.x += 0.5 * mod(floor(q.y), 2.0);
        vec2 f = abs(fract(q) - 0.5);
        float fade = smoothstep(16.0, 5.0, dist);
        float joint = max(smoothstep(0.475, 0.495, f.x), smoothstep(0.46, 0.49, f.y)) * (1.0 - pud) * fade;
        float tone = 0.75 + 0.5 * h21(floor(q));
        float grit = fbm(p * 14.0);

        float dry = 1.0;
        for (int i = 0; i < 2; i++) if (shelter[i].w > 0.0) dry *= smoothstep(0.75, 1.0, length(p - shelter[i].xz) / shelter[i].w);
        vec2 n = (rings(p, 3.2, 1.5) + rings(p + 9.3, 5.5, 1.9) * 0.7) * rain * dry * smoothstep(14.0, 3.0, dist);
        for (int i = 0; i < 6; i++) {
          float u = time - steps[i].z;
          if (u < 0.0 || u > 2.2) continue;
          vec2 o = steps[i].xy - p; float d = length(o), fr = d - u * 0.75;
          n += o / max(d, 1e-3) * sin(fr * 42.0) * exp(-fr * fr * 26.0) * exp(-u * 1.7) * steps[i].w;
        }
        vec2 micro = vec2(vn(p * 60.0) - 0.5, vn(p * 60.0 + 40.0) - 0.5);
        vec2 bend = n * mix(0.012, 0.03, pud) + micro * mix(0.05, 0.0015, pud) * smoothstep(0.5, 4.0, dist);

        vec4 m = mirrorM * vec4(vW, 1.0); vec2 uv = m.xy / m.w;
        vec2 dir = bend * vec2(0.9, 1.6);
        float spread = mix(0.085, 0.0035, pud) * (0.7 + 0.6 * grit);
        float jit = h21(gl_FragCoord.xy);
        vec3 refl = vec3(0.0); float w = 0.0;
        for (int i = 0; i < 20; i++) {
          float k = (float(i) + jit) / 20.0 * 2.0 - 1.0;
          float g = exp(-k * k * 2.2);
          vec2 s = uv + dir + vec2((h21(gl_FragCoord.yx + float(i) * 3.1) - 0.5) * spread * 0.35, k * spread);
          refl += min(texture2D(tMirror, clamp(s, 0.002, 0.998)).rgb, vec3(9.0)) * g; w += g;
        }
        refl *= wet / w;
        float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
        float k = mix(mix(0.34, 0.95, fr), mix(0.6, 1.0, fr), pud) * (1.0 - joint * 0.75);

        vec3 base = mix(vec3(0.050, 0.053, 0.060) * tone * (0.6 + 0.8 * grit), vec3(0.010, 0.012, 0.015), pud) * (1.0 - joint * 0.8);
        vec3 lit = vec3(0.10, 0.14, 0.22);
        for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec3 L = lp[i] - vW; float d2 = dot(L, L); lit += lc[i] * max(L.y, 0.0) / sqrt(d2) / (d2 + 0.6); }
        vec3 c = base * lit * 1.6 + refl * k;
        // rain jumping off the stone
        vec2 sc = floor(p * 24.0), so = fract(p * 24.0) - 0.5; float sp = step(0.988, h21(sc + floor(time * 17.0) * 3.3)) * smoothstep(0.26, 0.05, length(so)) * rain * dry * smoothstep(9.0, 2.0, dist);
        c += sp * (lit * 0.05 + refl * 0.25);
        c = mix(fogColor, c, exp(-pow(dist * fogK, 1.4)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  g.rotation.x = -Math.PI / 2;
  return g;
}

/** Falling rain in a box that travels with the camera: streaks as long as the shutter is open, coloured by nearby lights. */
export function rainfall(shared, count = 9000, seed = 1) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const a = new Float32Array(count * 4);
  let s = seed * 9301 + 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < a.length; i++) a[i] = rnd();
  geo.setAttribute('r', new THREE.InstancedBufferAttribute(a, 4));
  geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { ...shared, amount: { value: 1 }, box: { value: new THREE.Vector3(16, 8, 16) }, center: { value: new THREE.Vector3() }, shutter: { value: 1 / 44 } },
    vertexShader: /* glsl */ `
      attribute vec4 r; uniform float time, amount, shutter; uniform vec3 box, center; uniform vec3 lp[${MAX_LIGHTS}], lc[${MAX_LIGHTS}]; uniform vec4 shelter[2];
      varying float vA, vX; varying vec3 vC;
      void main() {
        float sp = 7.5 + r.w * 2.5;
        vec3 vel = vec3(-0.7, -sp, 0.25);
        vec3 w = r.xyz * box + vel * time;
        vec3 lo = center - box * 0.5; lo.y = 0.0;
        w = mod(w - lo, box) + lo;
        vec3 w2 = w - vel * shutter;
        vec4 a = viewMatrix * vec4(w, 1.0), b = viewMatrix * vec4(w2, 1.0);
        vec3 side = normalize(cross(b.xyz - a.xyz, a.xyz));
        float width = 0.0011 + 0.00045 * -a.z;
        vec3 v = mix(a.xyz, b.xyz, position.y) + side * position.x * width;
        gl_Position = projectionMatrix * vec4(v, 1.0);
        vec3 c = vec3(0.10, 0.13, 0.19) * 0.6;
        for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec3 L = lp[i] - w; c += lc[i] / (dot(L, L) * 1.1 + 0.7); }
        vC = c; vX = position.x;
        float on = step(fract(r.y * 57.3), amount);
        for (int i = 0; i < 2; i++) if (shelter[i].w > 0.0 && w.y < shelter[i].y && length(w.xz - shelter[i].xz) < shelter[i].w) on = 0.0;
        float d = -a.z;
        vA = on * smoothstep(0.35, 1.2, d) * smoothstep(box.x * 0.5, box.x * 0.3, d) * (0.07 + 0.11 * r.w);
      }`,
    fragmentShader: /* glsl */ `varying float vA, vX; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vA * (1.0 - vX * vX), 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

/** Soft additive glow card (haze around a light). */
export function glow(color, size, strength = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0.0, 0.0)); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 c; uniform float k; void main() { float d = length(vUv); float a = pow(max(1.0 - d, 0.0), 2.6); gl_FragColor = vec4(c * k * a, 1.0); }`,
  }));
  m.scale.set(size, size, 1);
  return m;
}

/** A visible cone of light hanging in wet air, under a lamp at the origin, pointing down. */
export function lightCone(color, radius, height, strength = 0.1) {
  const g = new THREE.CylinderGeometry(radius * 0.06, radius, height, 48, 1, true);
  g.translate(0, -height / 2, 0);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength }, time: { value: 0 }, h: { value: height } },
    vertexShader: `varying vec3 vN, vV, vP; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vN, vV, vP; uniform vec3 c; uniform float k, time, h; ${NOISE}
      void main() { float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float y = -vP.y / h;
        float n = 0.65 + 0.7 * fbm(vec2(atan(vP.x, vP.z) * 2.0 + time * 0.05, vP.y * 0.9 + time * 0.22));
        gl_FragColor = vec4(c * k * f * n * pow(1.0 - y, 1.5) * smoothstep(0.0, 0.05, y), 1.0); }`,
  }));
}

export { THREE };
