// GREEN COSMOS — 홈 히어로의 3D 장면. 녹색빛 우주:
// 01 Core(녹색 별빛 코어) · 02 Galaxy(나선팔 입자 + 가스) · 03 Nebula(성운) · 04 Stars(먼 별 + 십자 반짝임)
// 마우스: 은하가 기울고, 가까이 가면 코어가 밝아지고 빨라진다. 클릭: 코어 점화 → 입자가 퍼졌다가(0~0.32초)
// 0.85초부터 다시 모인다(~2.25초). 이 타이밍은 sound.js 의 클릭/재조립 소리와 맞춰져 있다.
// 소리 연결: "engine:ignite" 이벤트(클릭) · window.SoundEngine.hover(근접 0~1) · window.SoundEngine.state
// (window.SoundEngine.setLevels({ low, mid, high, volume }) 는 소리에 반응하는 연출용으로 남겨 둠)
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const stage = document.querySelector("[data-engine]");
const canvas = stage && stage.querySelector(".engine-canvas");
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

function supportsGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

if (stage && canvas) {
  if (supportsGL()) {
    try { init(); } catch (e) { console.error(e); stage.classList.add("no-webgl"); }
  } else {
    stage.classList.add("no-webgl");
  }
}

function init() {
  const LITE = matchMedia("(max-width: 760px)").matches || (navigator.hardwareConcurrency || 8) <= 4;

  /* ---------------- renderer / scene ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x080b09, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  // 톤매핑 후 CSS 배경(#080B09)과 맞도록 보정한 배경색
  scene.background = new THREE.Color(0x080b09).multiplyScalar(3.8);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);

  const root = new THREE.Group(); // 스크롤
  const tiltG = new THREE.Group(); // 마우스 기울기
  const disc = new THREE.Group(); // 은하 원반 (비스듬히 눕혀 둠)
  disc.rotation.set(1.02, 0, -0.34);
  tiltG.add(disc);
  root.add(tiltG);
  scene.add(root);

  const rand = Math.random;
  const gauss = () => {
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const add = (THREE.AdditiveBlending);

  /* ===== 03. NEBULA — 화면 뒤에 깔리는 녹색 성운 ===== */
  const nebulaMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    blending: add,
    transparent: true,
    uniforms: { uTime: { value: 0 }, uGlow: { value: 1 }, uAspect: { value: 1 }, uOff: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uGlow, uAspect;
      uniform vec2 uOff;
      varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0 + uOff;
        float t = uTime * 0.012;
        vec2 q = vec2(fbm(p * 1.1 + t), fbm(p * 1.1 - t + 3.7));
        float n = fbm(p * 1.5 + q * 1.9 + vec2(t * 0.7, -t));
        float wisp = smoothstep(0.5, 0.98, n);
        float rad = length(p * vec2(0.62, 1.0));
        float fall = exp(-rad * rad * 0.85);
        vec3 deep = vec3(0.0, 0.045, 0.032);
        vec3 green = vec3(0.0, 0.30, 0.16);
        vec3 teal = vec3(0.0, 0.17, 0.2);
        vec3 col = deep * n + mix(green, teal, smoothstep(0.3, 0.7, q.x)) * wisp;
        float dust = smoothstep(0.55, 0.82, fbm(p * 2.3 - q * 1.4 + 7.1));
        col *= (1.0 - dust * 0.65) * fall * uGlow;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const nebula = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nebulaMat);
  nebula.frustumCulled = false;
  nebula.renderOrder = -10;
  scene.add(nebula);

  /* ===== 04. STARS — 아주 먼 별 (화면 전체) ===== */
  const NS = LITE ? 2000 : 4200;
  const sPos = new Float32Array(NS * 3), sSize = new Float32Array(NS), sRand = new Float32Array(NS), sCol = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) {
    const r = 40 + rand() * 30, th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
    sPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th) - 20], i * 3);
    sSize[i] = 0.8 + Math.pow(rand(), 3) * 2.2;
    sRand[i] = rand();
    const g = rand();
    const c = g < 0.55 ? [0.75, 0.85, 0.8] : g < 0.85 ? [0.45, 1.0, 0.7] : [0.6, 0.9, 1.0];
    const k = 0.4 + rand() * 0.75;
    sCol.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
  sGeo.setAttribute("aRand", new THREE.BufferAttribute(sRand, 1));
  sGeo.setAttribute("aColor", new THREE.BufferAttribute(sCol, 3));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: add,
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uHigh: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPR, uHigh;
      attribute float aSize, aRand;
      attribute vec3 aColor;
      varying vec3 vC; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPR * (1.0 + uHigh * 0.6);
        float tw = 0.55 + 0.45 * sin(uTime * (0.6 + aRand * 2.4) + aRand * 60.0);
        vA = mix(1.0, tw, step(0.45, aRand));
        vC = aColor;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float a = exp(-dot(q, q) * 22.0);
        gl_FragColor = vec4(vC * a * vA, 1.0);
      }`,
  });
  const farStars = new THREE.Points(sGeo, starMat);
  farStars.frustumCulled = false;
  scene.add(farStars);

  /* ===== 02. GALAXY — 나선팔 입자 + 가스 ===== */
  const R = 3.3, ARMS = 2, R0 = 0.3;
  const armAngle = (r) => Math.log(Math.max(r, R0) / R0) * 2.35;
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const COL = {
    hot: [0.95, 1.0, 0.95],
    mint: [0.55, 1.0, 0.75],
    green: [0.1, 1.0, 0.5],
    teal: [0.0, 0.8, 0.62],
    deep: [0.0, 0.42, 0.26],
  };
  const galaxyColor = (r) => {
    const t = Math.min(1, r / R);
    return t < 0.18 ? mix3(COL.hot, COL.mint, t / 0.18) : t < 0.45 ? mix3(COL.mint, COL.green, (t - 0.18) / 0.27)
      : t < 0.75 ? mix3(COL.green, COL.teal, (t - 0.45) / 0.3) : mix3(COL.teal, COL.deep, (t - 0.75) / 0.25);
  };

  function makeGalaxy(n, kind) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), rnd = new Float32Array(n * 4), bul = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let x, y, z, c, s, b = 0, bright = 1;
      const u = rand();
      if (kind === "gas" && u < 0.3) {
        // 원반 전체에 아주 옅게 깔리는 빛
        const r = R0 + Math.pow(rand(), 0.8) * (R * 0.95 - R0);
        const th = rand() * Math.PI * 2;
        x = Math.cos(th) * r; z = Math.sin(th) * r; y = gauss() * 0.06;
        c = mix3(galaxyColor(r), COL.deep, 0.35);
        s = 30 + rand() * 30;
        bright = 0.006 + rand() * 0.008;
      } else if (kind === "stars" && u < 0.09) {
        // bulge: 중심의 둥근 별무리
        b = 1;
        x = gauss() * 0.3; y = gauss() * 0.16; z = gauss() * 0.3;
        const r = Math.hypot(x, z);
        c = galaxyColor(r * 0.6);
        s = 0.6 + rand() * 0.9;
        bright = 0.3 + rand() * 0.4;
      } else if (kind === "stars" && u < 0.21) {
        // 팔 사이에 흩어진 희미한 별
        const r = R0 + Math.pow(rand(), 0.7) * (R - R0);
        const th = rand() * Math.PI * 2;
        x = Math.cos(th) * r; z = Math.sin(th) * r; y = gauss() * 0.05;
        c = galaxyColor(r);
        s = 0.5 + rand() * 0.7;
        bright = 0.18 + rand() * 0.3;
      } else {
        // 나선팔
        const t = Math.pow(rand(), kind === "gas" ? 0.9 : 0.75);
        let r = R0 + t * (R - R0);
        const arm = Math.floor(rand() * ARMS);
        const spread = (kind === "gas" ? 0.22 : 0.15) + (kind === "gas" ? 0.16 : 0.13) * t;
        const th = (arm / ARMS) * Math.PI * 2 + armAngle(r) + gauss() * spread;
        r += gauss() * 0.07 * (0.5 + t);
        x = Math.cos(th) * r; z = Math.sin(th) * r; y = gauss() * 0.07 * (1.2 - t);
        c = galaxyColor(Math.abs(r));
        if (kind === "stars") {
          const v = rand();
          const hot = v < 0.06, cyan = v >= 0.06 && v < 0.1, gold = v >= 0.1 && v < 0.115;
          s = hot ? 1.5 + rand() * 1.3 : cyan || gold ? 1.1 + rand() * 0.9 : 0.5 + rand() * 0.9;
          bright = hot ? 1.5 + rand() * 0.9 : cyan || gold ? 1.0 + rand() * 0.6 : 0.4 + rand() * 0.6;
          if (hot) c = mix3(c, COL.hot, 0.6);
          if (cyan) c = [0.35, 0.95, 1.0];
          if (gold) c = [1.0, 0.92, 0.6];
        } else {
          s = 20 + rand() * 26;
          bright = 0.012 + rand() * 0.018;
          c = mix3(c, rand() < 0.5 ? COL.teal : COL.deep, 0.4);
        }
      }
      pos.set([x, y, z], i * 3);
      col.set([c[0] * bright, c[1] * bright, c[2] * bright], i * 3);
      size[i] = s;
      rnd.set([rand(), rand(), rand(), rand()], i * 4);
      bul[i] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 4));
    geo.setAttribute("aBulge", new THREE.BufferAttribute(bul, 1));
    return geo;
  }

  const galaxyVS = /* glsl */ `
    uniform float uTime, uRot, uCoreRot, uBurst, uHigh, uPR, uScale, uMaxPx;
    attribute vec3 aColor;
    attribute float aSize, aBulge;
    attribute vec4 aRand;
    varying vec3 vC; varying float vA;
    void main() {
      vec3 p = position;
      float lt = uTime * (0.15 + aRand.y * 0.35) + aRand.x * 6.2831;
      p.xz += vec2(cos(lt), sin(lt)) * 0.03 * aRand.w;
      float r = length(p.xz);
      float ang = mix(uRot, uCoreRot, aBulge) + uBurst * (0.35 + 0.5 * aRand.w) / (0.5 + r);
      float c = cos(ang), s = sin(ang);
      p.xz = mat2(c, -s, s, c) * p.xz;
      p.xz *= 1.0 + uBurst * (0.3 + aRand.z * 0.85);
      p.y += uBurst * ((aRand.z - 0.5) * 1.1 + p.y * 2.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uPR * uScale / -mv.z * (1.0 + uHigh * 0.7), 1.2 * uPR, uMaxPx * uPR);
      float tw = 0.7 + 0.3 * sin(uTime * (1.0 + aRand.y * 3.0) + aRand.x * 40.0);
      vA = mix(1.0, tw, step(0.4, aRand.y)) * (1.0 - 0.3 * clamp(uBurst, 0.0, 1.0));
      vC = aColor;
    }`;
  const galaxyUniforms = () => ({
    uTime: { value: 0 }, uRot: { value: 0 }, uCoreRot: { value: 0 }, uBurst: { value: 0 },
    uHigh: { value: 0 }, uPR: { value: 1 }, uScale: { value: 30 }, uMaxPx: { value: 40 },
  });
  const starPartMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add,
    uniforms: galaxyUniforms(),
    vertexShader: galaxyVS,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d2 = dot(q, q) * 4.0;
        float a = (exp(-d2 * 14.0) + 0.1 * exp(-d2 * 3.0)) * smoothstep(1.0, 0.75, d2);
        gl_FragColor = vec4(vC * a * vA, 1.0);
      }`,
  });
  const gasMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add,
    uniforms: galaxyUniforms(),
    vertexShader: galaxyVS,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d2 = dot(q, q) * 4.0;
        float a = exp(-d2 * 3.2) * smoothstep(1.0, 0.55, d2);
        gl_FragColor = vec4(vC * a, 1.0);
      }`,
  });
  gasMat.uniforms.uMaxPx.value = 140;
  const galaxyStars = new THREE.Points(makeGalaxy(LITE ? 12000 : 26000, "stars"), starPartMat);
  const galaxyGas = new THREE.Points(makeGalaxy(LITE ? 1100 : 2300, "gas"), gasMat);
  galaxyGas.frustumCulled = galaxyStars.frustumCulled = false;
  disc.add(galaxyGas, galaxyStars);

  /* ===== 반짝이는 별 (십자 빛) ===== */
  const NF = LITE ? 12 : 22;
  const fPos = new Float32Array(NF * 3), fSize = new Float32Array(NF), fRand = new Float32Array(NF), fCol = new Float32Array(NF * 3);
  for (let i = 0; i < NF; i++) {
    const inDisc = i < NF * 0.6;
    let x, y, z;
    if (inDisc) {
      const r = R0 + 0.3 + rand() * (R - R0 - 0.4);
      const th = Math.floor(rand() * ARMS) / ARMS * Math.PI * 2 + armAngle(r) + gauss() * 0.15;
      x = Math.cos(th) * r; y = gauss() * 0.05; z = Math.sin(th) * r;
    } else {
      const a = rand() * Math.PI * 2, r = 3.6 + rand() * 3.2;
      x = Math.cos(a) * r; y = (rand() - 0.5) * 3.5; z = Math.sin(a) * r * 0.5;
    }
    fPos.set([x, y, z], i * 3);
    fSize[i] = 18 + rand() * 26;
    fRand[i] = rand();
    const c = rand() < 0.6 ? [0.75, 1.0, 0.85] : [0.4, 1.0, 0.7];
    fCol.set(c, i * 3);
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute("aSize", new THREE.BufferAttribute(fSize, 1));
  fGeo.setAttribute("aRand", new THREE.BufferAttribute(fRand, 1));
  fGeo.setAttribute("aColor", new THREE.BufferAttribute(fCol, 3));
  const flareMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add,
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uRot: { value: 0 }, uBurst: { value: 0 }, uHigh: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPR, uRot, uBurst, uHigh;
      attribute float aSize, aRand;
      attribute vec3 aColor;
      varying vec3 vC; varying float vA, vS;
      void main() {
        vec3 p = position;
        float c = cos(uRot), s = sin(uRot);
        p.xz = mat2(c, -s, s, c) * p.xz;
        p *= 1.0 + uBurst * (0.4 + aRand * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.5 + 0.5 * sin(uTime * (0.5 + aRand * 1.3) + aRand * 30.0);
        gl_PointSize = aSize * uPR * (0.55 + 0.45 * tw) * (1.0 + uHigh * 0.8);
        vA = 0.6 + 0.4 * tw;
        vS = tw;
        vC = aColor;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA, vS;
      void main() {
        vec2 q = (gl_PointCoord - 0.5) * 2.0;
        float r2 = dot(q, q);
        float core = exp(-r2 * 55.0) * 1.6;
        float halo = exp(-r2 * 7.0) * 0.22;
        float sx = exp(-abs(q.y) * 70.0) * exp(-abs(q.x) * 3.4);
        float sy = exp(-abs(q.x) * 70.0) * exp(-abs(q.y) * 3.4);
        float a = (core + halo + (sx + sy) * (0.35 + 0.45 * vS)) * smoothstep(1.0, 0.8, max(abs(q.x), abs(q.y)));
        gl_FragColor = vec4(vC * a * vA, 1.0);
      }`,
  });
  const flares = new THREE.Points(fGeo, flareMat);
  flares.frustumCulled = false;
  disc.add(flares);

  /* ===== 01. CORE — 녹색 별빛 코어 (항상 카메라를 향하는 빛) ===== */
  const coreMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: add,
    uniforms: { uTime: { value: 0 }, uI: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uI;
      varying vec2 vUv;
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float r = length(q), a = atan(q.y, q.x);
        float hot = exp(-r * r * 220.0) * 1.7;
        float glow = exp(-r * r * 22.0) * 0.42;
        float halo = exp(-r * 4.0) * 0.14;
        float swirl = 0.82 + 0.18 * sin(a * 3.0 + r * 9.0 - uTime * 0.6);
        vec3 col = vec3(0.85, 1.0, 0.92) * hot + vec3(0.12, 1.0, 0.55) * glow * swirl + vec3(0.0, 0.6, 0.36) * halo;
        col *= uI * smoothstep(1.0, 0.55, r);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const core = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), coreMat);
  core.renderOrder = 5;
  root.add(core);

  // 클릭 시 은하 면을 따라 퍼지는 빛의 고리
  const waveMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uA: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uR, uA;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float w = 0.025 + uR * 0.05;
        float ring = exp(-pow((r - uR) / w, 2.0));
        float fill = smoothstep(uR, 0.0, r) * 0.08;
        gl_FragColor = vec4(vec3(0.2, 1.0, 0.6) * (ring + fill) * uA, 1.0);
      }`,
  });
  const waves = [0, 1].map(() => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), waveMat());
    w.rotation.x = -Math.PI / 2;
    w.visible = false;
    disc.add(w);
    return w;
  });

  /* ---------------- post ---------------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------------- sizing ---------------- */
  let W = 1, H = 1, PR = 1;
  const pointMats = [starPartMat, gasMat];
  function resize() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    PR = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(PR);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(PR);
    composer.setSize(W, H);
    const aspect = W / H;
    camera.aspect = aspect;
    const fit = (aspect < 0.8 ? 3.3 : 4.15) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, aspect * 0.95));
    camera.position.set(0, 0, fit);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    root.position.set(0, 0, root.position.z);
    // 입자 크기는 은하가 화면에 그려지는 크기에 맞춘다 (휴대폰에서 뭉개지지 않게)
    const scale = 0.0245 * H / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 2;
    pointMats.forEach((m) => { m.uniforms.uPR.value = PR; m.uniforms.uScale.value = scale; });
    starMat.uniforms.uPR.value = PR;
    flareMat.uniforms.uPR.value = PR;
    nebulaMat.uniforms.uAspect.value = aspect;
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ---------------- input ---------------- */
  const pointer = new THREE.Vector2(0, 0);
  const pointerS = new THREE.Vector2(0, 0);
  let pointerIn = false;
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    pointerIn = true;
  });
  stage.addEventListener("pointerleave", () => {
    pointerIn = false;
    pointer.set(0, 0);
  });

  const levels = { low: 0, mid: 0, high: 0, volume: 0 };
  const lv = { low: 0, mid: 0, high: 0, volume: 0 };

  let igniteAt = -1e9;
  function ignite() {
    igniteAt = clock();
    waves.forEach((w) => (w.visible = true));
    stage.classList.add("is-ignited");
    clearTimeout(ignite._t);
    ignite._t = setTimeout(() => stage.classList.remove("is-ignited"), 900);
    stage.dispatchEvent(new CustomEvent("engine:ignite", { bubbles: true }));
  }
  stage.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    ignite();
  });

  // 소리 연결 (sound.js)
  window.SoundEngine = {
    setLevels(o) { Object.assign(levels, o); },
    ignite,
    get state() { return state; },
    get hover() { return hoverNow; },
  };

  /* ---------------- visibility ---------------- */
  let visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0 }).observe(stage);

  let state = "BOOT";
  let hoverNow = 0;

  /* ---------------- easing ---------------- */
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
  const easeInOut = (x) => {
    x = clamp01(x);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  const t0 = performance.now();
  const clock = () => (performance.now() - t0) / 1000;

  let last = clock();
  const tilt = { x: 0, y: 0 };
  let spinM = 1, rot = 0, coreRot = 0, coreI = 0;

  function frame() {
    requestAnimationFrame(frame);
    const now = clock();
    const dt = Math.min(0.05, now - last);
    last = now;
    if (!visible || document.hidden) return;

    const T = REDUCED ? now * 0.15 : now;
    for (const k in lv) lv[k] = damp(lv[k], levels[k] || 0, 12, dt);

    // 인트로: 흩어진 별들이 모여 은하가 된다
    const intro = REDUCED ? 0 : 1 - easeInOut((now - 0.15) / 2.4);

    // 클릭 타임라인 (소리와 맞춤: 0~0.32 퍼짐 · 0.85까지 유지 · 2.25까지 다시 모임)
    const ti = now - igniteAt;
    let sep = 0;
    if (ti >= 0 && ti < 3) {
      sep = ti < 0.32 ? easeOut(ti / 0.32) : ti < 0.85 ? 1 : 1 - easeInOut((ti - 0.85) / 1.4);
    }
    const boost = ti >= 0 ? 7 * Math.exp(-ti * 1.5) : 0;
    const flash = ti >= 0 ? Math.exp(-ti * 2.6) : 0;
    const S = Math.max(sep, intro);

    // 마우스
    pointerS.x = damp(pointerS.x, pointer.x, 3, dt);
    pointerS.y = damp(pointerS.y, pointer.y, 3, dt);
    const cxN = root.position.x / (camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const hover = pointerIn ? 1 - clamp01(Math.hypot(pointer.x - cxN, pointer.y * 0.8) / 0.5) : 0;
    hoverNow = hover;

    tilt.x = damp(tilt.x, -pointerS.y * 0.22 + S * 0.1, 2.5, dt);
    tilt.y = damp(tilt.y, pointerS.x * 0.3, 2.5, dt);
    tiltG.rotation.x = tilt.x + Math.sin(T * 0.21) * 0.025;
    tiltG.rotation.y = tilt.y + Math.cos(T * 0.17) * 0.03;

    // 스크롤
    const sp = clamp01(window.scrollY / Math.max(1, stage.offsetHeight));
    root.rotation.z = sp * 0.5;
    root.scale.setScalar(1 - sp * 0.18);

    // 회전: 가까이 가거나 클릭하면 빨라진다
    const tm = REDUCED ? 0.15 : 1;
    spinM = damp(spinM, 1 + boost + hover * 0.9 + lv.low * 2.5, 2.5, dt);
    rot += 0.045 * spinM * dt * tm;
    coreRot += 0.11 * spinM * dt * tm;

    const burst = Math.max(sep * 0.9, intro * 1.6);
    const high = lv.high + flash * 0.5;
    for (const m of pointMats) {
      const u = m.uniforms;
      u.uTime.value = T; u.uRot.value = rot; u.uCoreRot.value = coreRot; u.uBurst.value = burst; u.uHigh.value = high;
    }
    flareMat.uniforms.uTime.value = T;
    flareMat.uniforms.uRot.value = rot;
    flareMat.uniforms.uBurst.value = burst;
    flareMat.uniforms.uHigh.value = high;
    starMat.uniforms.uTime.value = T;
    starMat.uniforms.uHigh.value = high;
    farStars.rotation.y = T * 0.004 + pointerS.x * 0.04;
    farStars.rotation.x = -pointerS.y * 0.03;

    // 성운
    nebulaMat.uniforms.uTime.value = T;
    nebulaMat.uniforms.uGlow.value = (0.74 + hover * 0.18 + flash * 0.7 + lv.mid) * (1 - intro * 0.6);
    nebulaMat.uniforms.uOff.value.set(pointerS.x * 0.06, pointerS.y * 0.05);

    // 코어
    const coreTarget = (1 + hover * 0.6 + flash * 2.6 + lv.volume * 1.6) * (1 - intro * 0.85);
    coreI = damp(coreI, coreTarget, 8, dt);
    coreMat.uniforms.uTime.value = T;
    coreMat.uniforms.uI.value = coreI * (1 + Math.sin(T * 2.4) * 0.04);
    core.quaternion.copy(camera.quaternion);
    core.scale.setScalar(1 + flash * 0.35 + S * 0.15);

    // 빛의 고리
    waves.forEach((w, i) => {
      const tt = ti - i * 0.18;
      if (tt < 0 || tt > 1.6) { w.visible = false; return; }
      w.visible = true;
      const p = easeOut(tt / 1.6);
      w.material.uniforms.uR.value = 0.06 + p * 0.9;
      w.material.uniforms.uA.value = (1 - p) * (i ? 0.7 : 1.1);
    });

    bloom.strength = 0.6 + flash * 0.8 + hover * 0.12 + lv.volume * 0.5;
    composer.render(dt);

    // 상태 값 (SoundEngine.state 로 노출)
    state = intro > 0.02 ? "BOOT" : ti >= 0 && ti < 0.85 ? "IGNITION" : ti >= 0 && ti < 2.3 ? "STABILIZING" : hover > 0.15 ? "ENGAGED" : "IDLE";
  }

  stage.classList.add("is-ready");
  requestAnimationFrame(frame);
}
