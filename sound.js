// HOME SOUND — 홈 3D 엔진에 소리를 입힌다 (Web Audio, 라이브러리 없음)
// · 소리는 방문자가 오른쪽 아래 Sound 버튼을 눌렀을 때만 켜진다. 켜 둔 선택은 기억했다가,
//   다음에 홈에 오면 첫 클릭/키 입력 때 이어서 재생한다 (브라우저 자동재생 규칙 때문).
// · 01 대기음 루프 · 02 엔진 근접 루프 (SoundEngine.hover 만큼) · 03 마우스 이동 루프 (속도만큼, 마우스 쪽에서)
//   04 클릭 점화 · 05 재조립 (클릭 0.85초 뒤, engine.js 타임라인과 같음) · 06 Sound On · 07 Sound Off
// · 루프 파일은 앞뒤 0.5초가 루프의 끝/처음으로 채워져 있다. 0.5초 ~ 0.5초+길이 구간을 반복하므로
//   어느 브라우저에서 디코딩해도 이음새가 생기지 않는다.
(() => {
  const stage = document.querySelector("[data-engine]");
  const btn = document.querySelector("[data-sound-toggle]");
  const AC = window.AudioContext || window.webkitAudioContext;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!stage || !btn || !AC) return;

  const SRC = ""; // 소리 파일 7개는 저장소 맨 위 폴더에 있다 (index.html 옆)
  const FILES = {
    ambient: "01-ambient-loop.mp3",
    hover: "02-hover-loop.mp3",
    move: "03-move-loop.mp3",
    click: "04-click.mp3",
    reassemble: "05-reassemble.mp3",
    on: "06-sound-on.mp3",
    off: "07-sound-off.mp3",
  };
  const LOOP = { ambient: 48.968417, hover: 10, move: 8 }; // 초 (ambient: 직접 만든 우주 배경음을 다듬은 루프)
  const PAD = 0.5;
  const LEVEL = { master: 0.85, ambient: 1, hover: 1, move: 0.6 };
  const REASSEMBLE_AT = 0.8; // 닫히는 소리: 은하가 다시 모이기 시작(0.85초) 직전에 시작 → 1.5초 지점의 '쿵'이 다 모이는 순간(2.25초)에 맞음
  const VER = "3"; // 소리 파일을 바꾸면 숫자를 올린다 (브라우저가 예전 파일을 쓰지 않게)
  const KEY = "hj-sound";

  const store = {
    get() { try { return localStorage.getItem(KEY); } catch { return null; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch {} },
  };

  let ctx = null, master = null, buffers = null, loading = null, decoder = null;
  let mode = "off"; // off | pending (켜 둔 상태, 첫 입력을 기다리는 중) | on
  const loops = {};
  const voices = {};
  let panner = null, raf = 0, offTimer = 0;

  /* ---------------- button ---------------- */
  const stateEl = btn.querySelector(".sound-toggle__state");
  function render() {
    const on = mode !== "off";
    btn.dataset.mode = mode;
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "사운드 끄기" : "사운드 켜기 (헤드폰 권장)");
    if (stateEl) stateEl.textContent = on ? "On" : "Off";
  }

  /* ---------------- files ---------------- */
  // 디코딩은 OfflineAudioContext 로 한다: 클릭 전에도 미리 준비할 수 있고 자동재생 경고도 없다
  function decode(data) {
    const d = decoder || (OAC ? (decoder = new OAC(2, 1, 48000)) : context());
    return new Promise((res, rej) => {
      const p = d.decodeAudioData(data, res, rej);
      if (p && typeof p.then === "function") p.then(res, rej);
    });
  }
  function load() {
    if (!loading) {
      loading = Promise.all(Object.entries(FILES).map(([k, f]) =>
        fetch(SRC + f + "?v=" + VER)
          .then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.arrayBuffer(); })
          .then(decode)
          .then((b) => [k, b])))
        .then((list) => (buffers = Object.fromEntries(list)))
        .catch((e) => { loading = null; throw e; });
    }
    return loading;
  }

  /* ---------------- audio graph ---------------- */
  function context() {
    if (!ctx) {
      try { ctx = new AC({ latencyHint: "interactive", sampleRate: 48000 }); } catch { ctx = new AC(); }
      master = ctx.createGain();
      master.gain.value = LEVEL.master;
      master.connect(ctx.destination);
    }
    return ctx;
  }
  const now = () => ctx.currentTime;
  // 값을 부드럽게 옮긴다 (틱 없이)
  function glide(param, value, tc, at) {
    const t = at === undefined ? now() : at;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value, t, tc);
  }
  function setPan(az, el) {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = -Math.cos(a) * Math.cos(e);
    if (panner.positionX) {
      glide(panner.positionX, x, 0.06);
      glide(panner.positionY, y, 0.06);
      glide(panner.positionZ, z, 0.06);
    } else panner.setPosition(x, y, z);
  }
  function startLoops() {
    if (loops.ambient) return;
    const t = now() + 0.03;
    for (const k of ["ambient", "hover", "move"]) {
      const src = ctx.createBufferSource();
      src.buffer = buffers[k];
      src.loop = true;
      src.loopStart = PAD;
      src.loopEnd = PAD + LOOP[k];
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      if (k === "move") {
        // 마우스 소리는 한 점에서 나는 소리: 머리 주변 방향(HRTF)으로 마우스 위치를 따라간다
        panner = ctx.createPanner();
        panner.panningModel = "HRTF";
        panner.distanceModel = "linear";
        panner.rolloffFactor = 0;
        setPan(0, 0);
        gain.connect(panner);
        panner.connect(master);
      } else gain.connect(master);
      src.start(t, PAD);
      loops[k] = { src, gain };
    }
  }
  function play(name, at) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    const g = ctx.createGain();
    src.connect(g);
    g.connect(master);
    src.start(at);
    return { src, g, at };
  }
  // 같은 소리가 다시 나면 이전 것은 짧게 줄여서 넘긴다 (겹쳐서 커지거나 끊겨서 틱 나지 않게)
  function steal(name) {
    const v = voices[name];
    voices[name] = null;
    if (!v) return;
    const t = now();
    try {
      if (v.at > t) v.src.stop();
      else { glide(v.g.gain, 0, 0.025, t); v.src.stop(t + 0.2); }
    } catch {}
  }

  /* ---------------- on / off ---------------- */
  async function turnOn(quiet) {
    mode = "on";
    store.set("on");
    render();
    clearTimeout(offTimer);
    const c = context(); // 사용자 입력 안에서 만들어야 브라우저가 재생을 허락한다
    if (navigator.audioSession) { try { navigator.audioSession.type = "playback"; } catch {} } // iPhone 무음 스위치
    const resumed = c.resume().catch(() => {});
    btn.classList.add("is-loading");
    try {
      await load();
    } catch (e) {
      console.warn("[sound]", e);
      btn.classList.remove("is-loading");
      mode = "off";
      render();
      return;
    }
    btn.classList.remove("is-loading");
    await resumed;
    if (mode !== "on") return; // 그 사이에 다시 껐다면 멈춤
    startLoops();
    const t = now();
    glide(master.gain, LEVEL.master, 0.05, t);
    if (!quiet) voices.on = play("on", t + 0.02);
    glide(loops.ambient.gain.gain, LEVEL.ambient, quiet ? 0.6 : 0.45, t + 0.1);
    run();
  }
  function turnOff() {
    mode = "off";
    store.set("off");
    render();
    cancelAnimationFrame(raf);
    raf = 0;
    if (!ctx || !buffers || !loops.ambient) return;
    const t = now();
    steal("click");
    steal("reassemble");
    play("off", t + 0.01);
    for (const k in loops) glide(loops[k].gain.gain, 0, 0.18, t);
    clearTimeout(offTimer);
    offTimer = setTimeout(() => { if (mode === "off" && ctx.state === "running") ctx.suspend(); }, 1800);
  }

  /* ---------------- engine events ---------------- */
  stage.addEventListener("engine:ignite", () => {
    if (mode !== "on" || !buffers || !ctx) return;
    const t = now();
    steal("click");
    steal("reassemble");
    voices.click = play("click", t);
    voices.reassemble = play("reassemble", t + REASSEMBLE_AT);
  });

  /* ---------------- mouse → movement + hover ---------------- */
  let mx = 0.5, my = 0.5, lastX = -1, lastY = -1, lastT = 0, speed = 0;
  addEventListener("pointermove", (e) => {
    const t = performance.now();
    const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
    if (lastX >= 0) {
      const dt = Math.max(8, t - lastT) / 1000;
      speed = Math.min(4, Math.hypot(x - lastX, ((y - lastY) * innerHeight) / innerWidth) / dt); // 화면 너비/초
    }
    lastX = x; lastY = y; lastT = t; mx = x; my = y;
  }, { passive: true });

  function run() {
    cancelAnimationFrame(raf);
    let last = performance.now(), spd = 0, sentMove = -1, sentHover = -1, panAt = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const target = t - lastT < 70 ? speed : 0;
      spd += (target - spd) * (1 - Math.exp(-dt / (target > spd ? 0.06 : 0.25)));
      const mv = Math.pow(Math.min(1, spd / 1.2), 0.8) * LEVEL.move;
      if (Math.abs(mv - sentMove) > 0.004) { glide(loops.move.gain.gain, mv, 0.03); sentMove = mv; }
      if (t - panAt > 50) { setPan((mx * 2 - 1) * 60, -(my * 2 - 1) * 20); panAt = t; }
      const se = window.SoundEngine;
      const hv = se && typeof se.hover === "number" ? se.hover : 0;
      if (Math.abs(hv - sentHover) > 0.004) { glide(loops.hover.gain.gain, hv * LEVEL.hover, 0.25); sentHover = hv; }
    };
    tick();
  }

  /* ---------------- page life ---------------- */
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) {
      glide(master.gain, 0, 0.03);
      setTimeout(() => { if (document.hidden && ctx.state === "running") ctx.suspend(); }, 150);
    } else if (mode === "on") {
      ctx.resume().then(() => glide(master.gain, LEVEL.master, 0.15)).catch(() => {});
    }
  });
  // 다른 탭으로 넘어갈 때 (main.js 가 화면을 투명하게 만든다) 소리도 함께 줄인다
  new MutationObserver(() => {
    if (ctx && document.body.style.opacity === "0") glide(master.gain, 0, 0.04);
  }).observe(document.body, { attributes: true, attributeFilter: ["style"] });
  addEventListener("pagehide", () => { if (ctx) glide(master.gain, 0, 0.01); });
  addEventListener("pageshow", (e) => {
    if (e.persisted && ctx && mode === "on") ctx.resume().then(() => glide(master.gain, LEVEL.master, 0.2)).catch(() => {});
  });

  /* ---------------- start ---------------- */
  btn.hidden = false;
  btn.addEventListener("click", () => (mode === "on" ? turnOff() : turnOn(false)));
  ["pointerenter", "focus", "touchstart"].forEach((ev) =>
    btn.addEventListener(ev, () => load().catch(() => {}), { once: true, passive: true }));

  if (store.get() === "on") {
    // 지난번에 켜 두었다면: 미리 받아 두고, 첫 입력(클릭·터치·키)에 이어서 재생
    mode = "pending";
    load().catch(() => {});
    const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"];
    const go = (e) => {
      if (mode !== "pending") return disarm();
      if (e.target && e.target.closest && e.target.closest("[data-sound-toggle]")) return; // 버튼은 버튼이 처리
      if (e.type === "pointerdown" && e.pointerType !== "mouse") return; // 터치는 손을 뗄 때 허락된다
      if (e.type === "keydown" && ["Tab", "Shift", "Control", "Alt", "Meta", "Escape"].includes(e.key)) return;
      disarm();
      turnOn(true);
    };
    const disarm = () => GESTURES.forEach((g) => removeEventListener(g, go, true));
    GESTURES.forEach((g) => addEventListener(g, go, true));
  }
  render();

  window.HJSound = {
    get mode() { return mode; },
    get state() { return ctx ? ctx.state : "none"; },
  };
})();
