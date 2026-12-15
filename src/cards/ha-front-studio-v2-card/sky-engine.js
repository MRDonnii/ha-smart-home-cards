// Cinematic atmospheric sky, volumetric WebGL clouds, and 2D particle physics
// for HA Front Studio V2 Hero Card. Self-contained, GPU-friendly, and pauses
// automatically when hidden or off-screen.

export const WEATHER_CATEGORY = {
  sunny: "sunny",
  "clear-night": "sunny",
  partlycloudy: "partly",
  cloudy: "cloudy",
  rainy: "rain",
  pouring: "rain",
  snowy: "snow",
  "snowy-rainy": "snow",
  hail: "snow",
  fog: "fog",
  windy: "windy",
  "windy-variant": "windy",
  lightning: "storm",
  "lightning-rainy": "storm",
  exceptional: "storm",
};

export function weatherCategory(condition) {
  return WEATHER_CATEGORY[String(condition || "").toLowerCase()] || "cloudy";
}

export function timeOfDayFromSun(sunState, condition, now = new Date()) {
  const cond = String(condition || "").toLowerCase();
  if (cond === "clear-night") return "night";
  const elev = Number(sunState?.attributes?.elevation);
  if (Number.isFinite(elev)) {
    if (elev < -5) return "night";
    if (elev < 6) {
      const rising = Boolean(sunState?.attributes?.rising);
      return rising ? "dawn" : "dusk";
    }
    if (elev < 14) return "golden";
    return "day";
  }
  if (sunState?.state === "below_horizon") return "night";
  const h = now.getHours();
  if (h < 6 || h >= 21) return "night";
  if (h < 8) return "dawn";
  if (h >= 18) return "dusk";
  return "day";
}

// Rich atmospheric palettes: [top, mid, bottom], plus accent glow for the studio shell
const SKY_PALETTES = {
  sunny: {
    day:      { stops: ["#0c4a9e", "#1d7ed6", "#58b6f2"], accent: "#38bdf8", light: false },
    golden:   { stops: ["#1f3c88", "#d97745", "#f6bd60"], accent: "#f59e0b", light: false },
    dawn:     { stops: ["#1e2761", "#8a4f7d", "#f2a679"], accent: "#fb923c", light: false },
    dusk:     { stops: ["#151d47", "#7c3f6e", "#e8845c"], accent: "#f97316", light: false },
    night:    { stops: ["#050914", "#0c1730", "#172b4f"], accent: "#60a5fa", light: false },
  },
  partly: {
    day:      { stops: ["#164e88", "#2d7fc1", "#68a8d8"], accent: "#38bdf8", light: false },
    golden:   { stops: ["#263c6e", "#875c6e", "#d6946b"], accent: "#f59e0b", light: false },
    dawn:     { stops: ["#202b54", "#6b557b", "#c88d7c"], accent: "#c084fc", light: false },
    dusk:     { stops: ["#1a2244", "#5b426b", "#b87467"], accent: "#f472b6", light: false },
    night:    { stops: ["#070d1c", "#111e38", "#1d2f50"], accent: "#818cf8", light: false },
  },
  cloudy: {
    day:      { stops: ["#283b4e", "#3d556b", "#567085"], accent: "#94a3b8", light: false },
    golden:   { stops: ["#2b3648", "#575261", "#8c726c"], accent: "#fbbf24", light: false },
    dawn:     { stops: ["#222c42", "#474b63", "#796a74"], accent: "#94a3b8", light: false },
    dusk:     { stops: ["#1b2436", "#423e54", "#6e5c66"], accent: "#a78bfa", light: false },
    night:    { stops: ["#090e18", "#141d2e", "#202c40"], accent: "#64748b", light: false },
  },
  rain: {
    day:      { stops: ["#162638", "#244057", "#365c72"], accent: "#38bdf8", light: false },
    golden:   { stops: ["#1a2638", "#344359", "#545d6d"], accent: "#60a5fa", light: false },
    dawn:     { stops: ["#162033", "#2b3d54", "#47586c"], accent: "#60a5fa", light: false },
    dusk:     { stops: ["#121a2b", "#24334a", "#3d4c63"], accent: "#818cf8", light: false },
    night:    { stops: ["#060b14", "#0f1929", "#19293f"], accent: "#38bdf8", light: false },
  },
  storm: {
    day:      { stops: ["#131b2b", "#222f47", "#313f59"], accent: "#a78bfa", light: false },
    golden:   { stops: ["#151b2b", "#292c44", "#443f56"], accent: "#c084fc", light: false },
    dawn:     { stops: ["#111726", "#232942", "#3a3954"], accent: "#a78bfa", light: false },
    dusk:     { stops: ["#0e1422", "#1f243b", "#33334c"], accent: "#a78bfa", light: false },
    night:    { stops: ["#05070f", "#0d1324", "#182138"], accent: "#818cf8", light: false },
  },
  snow: {
    day:      { stops: ["#304966", "#4f7091", "#7898b5"], accent: "#bae6fd", light: false },
    golden:   { stops: ["#2f4260", "#616a86", "#958ea3"], accent: "#e0f2fe", light: false },
    dawn:     { stops: ["#263554", "#505d82", "#8389a6"], accent: "#c7d2fe", light: false },
    dusk:     { stops: ["#202c47", "#475073", "#777996"], accent: "#c7d2fe", light: false },
    night:    { stops: ["#0a1222", "#16243d", "#243857"], accent: "#93c5fd", light: false },
  },
  fog: {
    day:      { stops: ["#324152", "#4c5f72", "#6b7e8f"], accent: "#cbd5e1", light: false },
    golden:   { stops: ["#333d4f", "#5e5f6e", "#878188"], accent: "#e2e8f0", light: false },
    dawn:     { stops: ["#293447", "#4d566b", "#757a8a"], accent: "#cbd5e1", light: false },
    dusk:     { stops: ["#212b3b", "#414a5e", "#656b7a"], accent: "#94a3b8", light: false },
    night:    { stops: ["#0c121e", "#192334", "#283548"], accent: "#94a3b8", light: false },
  },
  windy: {
    day:      { stops: ["#18486e", "#2b6f99", "#4f95ba"], accent: "#38bdf8", light: false },
    golden:   { stops: ["#233a5c", "#6c5d72", "#b38472"], accent: "#f59e0b", light: false },
    dawn:     { stops: ["#1c2d4d", "#4c5a78", "#888392"], accent: "#60a5fa", light: false },
    dusk:     { stops: ["#16223b", "#3e4866", "#746e82"], accent: "#818cf8", light: false },
    night:    { stops: ["#070e1c", "#122038", "#1e3452"], accent: "#60a5fa", light: false },
  },
};

export function skyTheme(condition, sunState, now = new Date()) {
  const cat = weatherCategory(condition);
  const tod = timeOfDayFromSun(sunState, condition, now);
  const group = SKY_PALETTES[cat] || SKY_PALETTES.cloudy;
  const pal = group[tod] || group.day;
  return {
    cat,
    tod,
    gradient: `linear-gradient(155deg, ${pal.stops[0]} 0%, ${pal.stops[1]} 52%, ${pal.stops[2]} 100%)`,
    accent: pal.accent,
    stops: pal.stops,
  };
}

export function moonPhaseFraction(date = new Date()) {
  const cycle = 29.53058867;
  const epoch = Date.UTC(2000, 0, 6, 18, 14);
  return ((((date.getTime() - epoch) / 86400000) % cycle) + cycle) % cycle / cycle;
}

// Volumetric WebGL cloud shader (low-power, 1/3 resolution, ~24fps)
export class SkyCloudCanvas {
  static isSupported() {
    if (SkyCloudCanvas._ok === undefined) {
      try {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl");
        SkyCloudCanvas._ok = Boolean(gl);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        SkyCloudCanvas._ok = false;
      }
    }
    return SkyCloudCanvas._ok;
  }

  constructor(canvas) {
    this.canvas = canvas;
    this.t0 = performance.now();
    this.raf = 0;
    this.last = 0;
    this.visible = true;
    this.params = {
      cover: 0.45,
      drift: [0.012, 0.002],
      lit: [1, 1, 1],
      dark: [0.42, 0.48, 0.56],
      sun: [0.85, 0.82],
      sunK: 0.9,
      mist: 0,
      still: false,
    };

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      this.failed = true;
      return;
    }
    this.gl = gl;

    const vs = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
    const fs = `precision mediump float;
      uniform vec2 uRes; uniform float uTime; uniform vec2 uDrift;
      uniform float uCover; uniform vec3 uLit; uniform vec3 uDark;
      uniform vec2 uSun; uniform float uSunK; uniform float uMist;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0; float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * vn(p);
          p = p * 2.04 + vec2(1.9, 8.7);
          a *= 0.49;
        }
        return v;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes;
        float asp = uRes.x / max(1.0, uRes.y);
        vec2 q = vec2(uv.x * asp, uv.y * mix(1.75, 4.6, uMist)) * mix(0.92, 0.55, uMist)
               + uDrift * uTime * mix(13.0, 7.5, uMist);
        float n = fbm(q) * 0.82 + fbm(q * 2.5 - uDrift * uTime * 5.0) * 0.18;
        float edge = 1.0 - uCover;
        float dens = smoothstep(edge - 0.14, edge + 0.30, n);
        float shade = smoothstep(edge, edge + 0.55, n);
        vec3 col = mix(uLit, uDark, clamp(shade * (0.38 + 0.62 * uCover), 0.0, 1.0));
        float sunGlow = exp(-length((uv - uSun) * vec2(asp, 1.0)) * 2.1) * uSunK;
        col += vec3(1.0, 0.92, 0.78) * sunGlow * (1.0 - shade * 0.7) * 0.42;
        float a = clamp(dens * (0.42 + 0.46 * uCover), 0.0, 0.88);
        float mistA = clamp((0.20 + 0.80 * smoothstep(0.28, 0.76, n)) * (0.28 + 0.72 * (1.0 - uv.y)), 0.0, 1.0) * 0.72;
        col = mix(col, mix(uLit, uDark, 0.25), uMist);
        a = mix(a, mistA, uMist);
        gl_FragColor = vec4(col * a, a);
      }`;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.failed = true;
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(
      ["uRes", "uTime", "uDrift", "uCover", "uLit", "uDark", "uSun", "uSunK", "uMist"].map((k) => [
        k,
        gl.getUniformLocation(prog, k),
      ]),
    );
    gl.clearColor(0, 0, 0, 0);
    this.io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            this.visible = entries.some((e) => e.isIntersecting);
            if (this.visible) this.start();
            else this.stop();
          })
        : null;
    this.io?.observe(canvas);
  }

  set(next) {
    Object.assign(this.params, next);
    if (this.params.still) this.draw();
  }

  start() {
    if (this.failed || this.raf || !this.visible) return;
    if (this.params.still) {
      this.draw();
      return;
    }
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick);
      if (document.hidden || (this.last && now - this.last < 42)) return;
      this.last = now;
      this.draw(now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = 0;
  }

  draw(now = performance.now()) {
    const gl = this.gl;
    if (!gl || this.failed) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(4, Math.round(rect.width / 3));
    const h = Math.max(4, Math.round(rect.height / 3));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const p = this.params;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.u.uRes, w, h);
    gl.uniform1f(this.u.uTime, ((now - this.t0) / 1000) % 3600);
    gl.uniform2f(this.u.uDrift, p.drift[0], p.drift[1]);
    gl.uniform1f(this.u.uCover, p.cover);
    gl.uniform3f(this.u.uLit, p.lit[0], p.lit[1], p.lit[2]);
    gl.uniform3f(this.u.uDark, p.dark[0], p.dark[1], p.dark[2]);
    gl.uniform2f(this.u.uSun, p.sun[0], p.sun[1]);
    gl.uniform1f(this.u.uSunK, p.sunK);
    gl.uniform1f(this.u.uMist, p.mist);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    this.stop();
    this.io?.disconnect();
    this.io = null;
  }
}

// High-craft 2D Canvas atmospheric physics layer:
// stars + moon + shooting stars, sun rays + dust motes, multi-layer angled rain + splashes,
// bokeh snow + ground accumulation, volumetric fog drift, wind streaks, and branched lightning.
export class WeatherFxCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.raf = 0;
    this.last = 0;
    this.visible = true;
    this.parts = [];
    this.splashes = [];
    this.stars = [];
    this.shootingStar = null;
    this.lightning = null;
    this.nextLightningAt = 0;
    this.nextShootAt = 0;
    this.p = {
      condition: "partlycloudy",
      cat: "partly",
      tod: "day",
      windMs: 3,
      windDir: 1,
      cloudCover: 40,
      snowGround: 0,
      still: false,
      seasonal: false,
    };

    this.ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => this._resize())
        : null;
    this.ro?.observe(canvas);
    this.io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            this.visible = entries.some((e) => e.isIntersecting);
            if (this.visible) this.start();
            else this.stop();
          })
        : null;
    this.io?.observe(canvas);
    this._resize();
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.round(rect.width);
    this.h = Math.round(rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._seedStars();
    this._seedParticles();
    if (this.p.still) this._frame(performance.now(), true);
  }

  set(next) {
    const prevKey = `${this.p.condition}|${this.p.tod}|${this.p.seasonal}`;
    Object.assign(this.p, next);
    const nextKey = `${this.p.condition}|${this.p.tod}|${this.p.seasonal}`;
    if (prevKey !== nextKey || !this.parts.length) {
      this._seedParticles();
    }
    if (this.p.still) {
      this.stop();
      this._frame(performance.now(), true);
    } else if (this.visible) {
      this.start();
    }
  }

  _seedStars() {
    this.stars = [];
    const count = Math.min(72, Math.max(24, Math.round((this.w * this.h) / 4200)));
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * (this.w || 600),
        y: Math.random() * (this.h || 200) * 0.72,
        r: 0.55 + Math.random() * 1.25,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.6,
      });
    }
  }

  _seedParticles() {
    this.parts = [];
    this.splashes = [];
    const w = this.w || 800;
    const h = this.h || 220;
    const cond = String(this.p.condition || "").toLowerCase();
    const cat = this.p.cat;
    const areaFactor = Math.max(0.55, Math.min(1.6, (w * h) / 180000));

    if (cat === "rain" || cat === "storm") {
      const heavy = cond === "pouring" || cond === "lightning-rainy";
      const count = Math.round((heavy ? 135 : 88) * areaFactor);
      for (let i = 0; i < count; i++) {
        const layer = Math.random(); // 0=far, 1=near
        this.parts.push({
          kind: "rain",
          x: Math.random() * w,
          y: Math.random() * h,
          len: 12 + layer * (heavy ? 22 : 16),
          speed: 7 + layer * (heavy ? 9 : 6),
          op: 0.24 + layer * 0.44,
          lw: 0.85 + layer * 0.9,
        });
      }
    } else if (cat === "snow") {
      const isHail = cond === "hail";
      const isSleet = cond === "snowy-rainy";
      const count = Math.round((isHail ? 60 : 105) * areaFactor);
      for (let i = 0; i < count; i++) {
        const layer = Math.random();
        if (isSleet && i % 3 === 0) {
          this.parts.push({
            kind: "rain",
            x: Math.random() * w,
            y: Math.random() * h,
            len: 10 + layer * 12,
            speed: 6 + layer * 5,
            op: 0.22 + layer * 0.3,
            lw: 0.9,
          });
        } else {
          this.parts.push({
            kind: isHail ? "hail" : "snow",
            x: Math.random() * w,
            y: Math.random() * h,
            r: isHail ? 1.5 + layer * 1.6 : 1.3 + layer * 3.4,
            speed: isHail ? 8 + layer * 6 : 0.5 + layer * 1.4,
            sway: Math.random() * Math.PI * 2,
            swayAmp: 0.3 + layer * 0.7,
            op: 0.34 + layer * 0.62,
          });
        }
      }
    } else if (cat === "fog") {
      const count = Math.round(28 * areaFactor);
      for (let i = 0; i < count; i++) {
        this.parts.push({
          kind: "mote",
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 2.4,
          vx: 0.12 + Math.random() * 0.24,
          vy: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2,
          op: 0.12 + Math.random() * 0.18,
        });
      }
    } else if (cat === "windy" || this.p.windMs >= 9) {
      const count = Math.round(20 * areaFactor);
      for (let i = 0; i < count; i++) {
        this.parts.push({
          kind: "wind",
          x: Math.random() * w,
          y: 14 + Math.random() * (h - 28),
          len: 50 + Math.random() * 110,
          speed: 3.5 + Math.random() * 5,
          curve: (Math.random() - 0.5) * 14,
          op: 0.1 + Math.random() * 0.18,
        });
      }
    } else if (cat === "sunny" || cat === "partly") {
      const count = Math.round(24 * areaFactor);
      for (let i = 0; i < count; i++) {
        this.parts.push({
          kind: "mote",
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.9 + Math.random() * 1.8,
          vx: 0.08 + Math.random() * 0.16,
          vy: -0.05 - Math.random() * 0.1,
          phase: Math.random() * Math.PI * 2,
          op: 0.12 + Math.random() * 0.22,
        });
      }
    }
  }

  start() {
    if (this.raf || !this.visible) return;
    if (this.p.still) {
      this._frame(performance.now(), true);
      return;
    }
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden || (this.last && now - this.last < 28)) return;
      this._frame(now, false);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = 0;
  }

  _spawnLightning(now) {
    const startX = this.w * (0.18 + Math.random() * 0.64);
    const segs = [];
    let x = startX;
    let y = 0;
    const steps = 7 + Math.floor(Math.random() * 4);
    const dy = (this.h * 0.85) / steps;
    for (let i = 0; i < steps; i++) {
      const nx = x + (Math.random() - 0.5) * 44;
      const ny = y + dy;
      segs.push([x, y, nx, ny, 2.2 - i * 0.14]);
      if (i >= 2 && i <= steps - 2 && Math.random() < 0.45) {
        const bx = nx + (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 34);
        const by = ny + dy * 0.9;
        segs.push([nx, ny, bx, by, 1.0]);
      }
      x = nx;
      y = ny;
    }
    this.lightning = { segs, start: now, dur: 290 };
    this.nextLightningAt = now + 3800 + Math.random() * 6500;
  }

  _frame(now, still) {
    const ctx = this.ctx;
    if (!ctx || !this.w || !this.h) return;
    const dt = still
      ? 0
      : this.last
        ? Math.min(3, Math.max(0.3, (now - this.last) / 16.67))
        : 1;
    this.last = now;
    const { w, h } = this;
    const { cat, tod, windMs, windDir, cloudCover, snowGround } = this.p;
    const t = now / 1000;

    ctx.clearRect(0, 0, w, h);

    // 1. Night stars + moon + occasional shooting star
    if (tod === "night") {
      const starVis = Math.max(0.08, 1 - (Number(cloudCover) || 0) / 115);
      if (starVis > 0.1) {
        for (const s of this.stars) {
          const tw = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
          ctx.globalAlpha = starVis * tw * 0.85;
          ctx.fillStyle = "#f1f5ff";
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Realistic moon disc + soft halo
      if (cat === "sunny" || cat === "partly" || cat === "fog") {
        const mx = w - Math.min(92, w * 0.14);
        const my = Math.min(54, h * 0.28);
        const mr = Math.min(24, Math.max(15, h * 0.1));
        const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
        halo.addColorStop(0, "rgba(219,234,254,0.30)");
        halo.addColorStop(0.5, "rgba(147,197,253,0.10)");
        halo.addColorStop(1, "rgba(147,197,253,0)");
        ctx.globalAlpha = starVis;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 4.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.clip();
        const disc = ctx.createRadialGradient(mx - mr * 0.25, my - mr * 0.25, mr * 0.1, mx, my, mr);
        disc.addColorStop(0, "#ffffff");
        disc.addColorStop(0.7, "#e2e8f0");
        disc.addColorStop(1, "#94a3b8");
        ctx.globalAlpha = 0.88 * starVis;
        ctx.fillStyle = disc;
        ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
        // Subtle shadow crescent based on lunar phase
        const frac = moonPhaseFraction();
        const offset = Math.cos(frac * Math.PI * 2) * mr * 1.45;
        if (Math.abs(frac - 0.5) > 0.07) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = "#0b1426";
          ctx.beginPath();
          ctx.arc(mx + offset, my - mr * 0.1, mr * 0.96, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // Occasional shooting star on clear nights
      if (!still && starVis > 0.45) {
        if (!this.shootingStar && now > this.nextShootAt) {
          if (this.nextShootAt > 0) {
            this.shootingStar = {
              x: w * (0.2 + Math.random() * 0.65),
              y: h * (0.06 + Math.random() * 0.25),
              vx: -7 - Math.random() * 4,
              vy: 2.2 + Math.random() * 1.8,
              age: 0,
              life: 26,
            };
          }
          this.nextShootAt = now + 7000 + Math.random() * 12000;
        }
        if (this.shootingStar) {
          const st = this.shootingStar;
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          st.age += dt;
          const a = Math.sin((st.age / st.life) * Math.PI);
          if (st.age >= st.life) {
            this.shootingStar = null;
          } else {
            const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 7, st.y - st.vy * 7);
            grad.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.globalAlpha = 1;
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(st.x, st.y);
            ctx.lineTo(st.x - st.vx * 7, st.y - st.vy * 7);
            ctx.stroke();
          }
        }
      }
    }

    // 2. Daytime / golden hour sun glow & volumetric god-rays
    if (tod !== "night" && (cat === "sunny" || cat === "partly")) {
      const sx = w * 0.86;
      const sy = tod === "day" ? h * 0.14 : h * 0.42;
      const strength = cat === "sunny" ? 1 : 0.55;
      const sunCol = tod === "day" ? "255,244,196" : "255,196,120";
      const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, Math.max(w, h) * 0.48);
      glow.addColorStop(0, `rgba(${sunCol},${0.45 * strength})`);
      glow.addColorStop(0.28, `rgba(${sunCol},${0.16 * strength})`);
      glow.addColorStop(1, `rgba(${sunCol},0)`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Gentle breathing diagonal light shafts
      ctx.save();
      ctx.translate(sx, sy);
      for (let i = 0; i < 4; i++) {
        const ang = 2.05 + i * 0.22 + Math.sin(t * 0.35 + i) * 0.04;
        const rayLen = Math.max(w, h) * 0.72;
        const rayW = 28 + i * 14;
        ctx.save();
        ctx.rotate(ang);
        const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
        rg.addColorStop(0, `rgba(${sunCol},${(0.11 + 0.04 * Math.sin(t * 0.8 + i)) * strength})`);
        rg.addColorStop(1, `rgba(${sunCol},0)`);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(0, -rayW * 0.25);
        ctx.lineTo(rayLen, -rayW);
        ctx.lineTo(rayLen, rayW);
        ctx.lineTo(0, rayW * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Rolling fog ribbons
    if (cat === "fog") {
      for (let i = 0; i < 3; i++) {
        const bandY = h * (0.28 + i * 0.26);
        const shift = ((t * (12 + i * 6)) % (w + 340)) - 170;
        const fg = ctx.createRadialGradient(shift, bandY, 20, shift, bandY, w * 0.55);
        fg.addColorStop(0, "rgba(226,232,240,0.16)");
        fg.addColorStop(0.6, "rgba(203,213,225,0.06)");
        fg.addColorStop(1, "rgba(203,213,225,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 4. Particles (rain, snow, hail, wind, light motes)
    const drift = windDir * Math.max(0.4, Math.min(4.2, windMs * 0.26));
    for (const q of this.parts) {
      if (q.kind === "rain") {
        ctx.globalAlpha = q.op;
        ctx.strokeStyle = "rgba(196,226,255,0.95)";
        ctx.lineWidth = q.lw;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x + drift * 2.1, q.y + q.len);
        ctx.stroke();
        q.y += q.speed * dt;
        q.x += drift * 1.15 * dt;
        if (q.y > h) {
          if (this.splashes.length < 48) {
            this.splashes.push({ x: q.x, y: h - 2, age: 0, life: 13 + Math.random() * 8 });
          }
          q.y = -q.len;
          q.x = Math.random() * w;
        }
        if (q.x < -20) q.x = w + 15;
        if (q.x > w + 20) q.x = -15;
      } else if (q.kind === "snow") {
        ctx.globalAlpha = q.op;
        const sg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * 1.35);
        sg.addColorStop(0, "rgba(255,255,255,1)");
        sg.addColorStop(0.6, "rgba(240,248,255,0.75)");
        sg.addColorStop(1, "rgba(240,248,255,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r * 1.35, 0, Math.PI * 2);
        ctx.fill();
        q.sway += 0.025 * dt;
        q.y += q.speed * dt;
        q.x += (drift * 0.28 + Math.sin(q.sway) * q.swayAmp) * dt;
        if (q.y > h + 4) {
          q.y = -6;
          q.x = Math.random() * w;
        }
        if (q.x < -12) q.x = w + 10;
        if (q.x > w + 12) q.x = -10;
      } else if (q.kind === "hail") {
        ctx.globalAlpha = q.op;
        ctx.strokeStyle = "rgba(226,240,255,0.95)";
        ctx.lineWidth = q.r;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x + drift * 0.7, q.y + 6);
        ctx.stroke();
        q.y += q.speed * dt;
        q.x += drift * 0.5 * dt;
        if (q.y > h) {
          q.y = -8;
          q.x = Math.random() * w;
        }
      } else if (q.kind === "wind") {
        ctx.globalAlpha = q.op;
        const wg = ctx.createLinearGradient(q.x, q.y, q.x + q.len * windDir, q.y);
        wg.addColorStop(0, "rgba(255,255,255,0)");
        wg.addColorStop(0.5, "rgba(226,242,255,0.75)");
        wg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = wg;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.quadraticCurveTo(q.x + (q.len * 0.5) * windDir, q.y + q.curve, q.x + q.len * windDir, q.y);
        ctx.stroke();
        q.x += q.speed * windDir * dt;
        if (windDir > 0 && q.x > w + 30) {
          q.x = -q.len - 20;
          q.y = 14 + Math.random() * (h - 28);
        } else if (windDir < 0 && q.x < -q.len - 30) {
          q.x = w + 20;
          q.y = 14 + Math.random() * (h - 28);
        }
      } else if (q.kind === "mote") {
        const pulse = 0.55 + 0.45 * Math.sin(t * 1.4 + q.phase);
        ctx.globalAlpha = q.op * pulse;
        ctx.fillStyle = tod === "golden" || tod === "dawn" ? "#fde68a" : "#e0f2fe";
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.fill();
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        if (q.x > w + 8) q.x = -8;
        if (q.y < -8) q.y = h + 8;
        if (q.y > h + 8) q.y = -8;
      }
    }

    // 5. Rain splashes & wet sheen
    if (cat === "rain" || cat === "storm") {
      const sheen = ctx.createLinearGradient(0, h - 22, 0, h);
      sheen.addColorStop(0, "rgba(125,180,240,0)");
      sheen.addColorStop(1, "rgba(125,180,240,0.18)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = sheen;
      ctx.fillRect(0, h - 22, w, 22);

      this.splashes = this.splashes.filter((s) => {
        s.age += dt;
        const left = 1 - s.age / s.life;
        if (left <= 0) return false;
        const rad = 1.5 + (1 - left) * 6.5;
        ctx.globalAlpha = left * 0.45;
        ctx.strokeStyle = "rgba(215,235,255,0.9)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, rad, rad * 0.35, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        return true;
      });
    }

    // 6. Snow ground accumulation rim
    if (cat === "snow" || snowGround > 0) {
      const depth = Math.min(18, Math.max(cat === "snow" ? 6 : 0, snowGround * 1.6));
      if (depth > 0) {
        ctx.globalAlpha = 0.55;
        const sg = ctx.createLinearGradient(0, h - depth - 4, 0, h);
        sg.addColorStop(0, "rgba(241,247,255,0)");
        sg.addColorStop(0.55, "rgba(241,247,255,0.42)");
        sg.addColorStop(1, "rgba(255,255,255,0.78)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) {
          const wave = Math.sin(x * 0.015) * 2.5 + Math.cos(x * 0.032) * 1.5;
          ctx.lineTo(x, h - depth + wave);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 7. Storm lightning
    if (cat === "storm" && !still) {
      if (!this.lightning && now > this.nextLightningAt) {
        if (this.nextLightningAt > 0) this._spawnLightning(now);
        else this.nextLightningAt = now + 2200 + Math.random() * 3500;
      }
      if (this.lightning) {
        const age = now - this.lightning.start;
        const frac = age / this.lightning.dur;
        if (frac >= 1) {
          this.lightning = null;
        } else {
          const flash = frac < 0.25 ? 1 : frac < 0.45 ? 0.25 : frac < 0.65 ? 0.85 : (1 - frac) * 1.6;
          ctx.globalAlpha = Math.max(0, flash * 0.28);
          ctx.fillStyle = "#e0e7ff";
          ctx.fillRect(0, 0, w, h);

          ctx.save();
          ctx.shadowColor = "rgba(196,181,253,0.95)";
          ctx.shadowBlur = 14;
          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = Math.max(0, flash);
          for (const [x1, y1, x2, y2, lw] of this.lightning.segs) {
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    ctx.globalAlpha = 1;
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.io?.disconnect();
    this.ro = null;
    this.io = null;
  }
}
