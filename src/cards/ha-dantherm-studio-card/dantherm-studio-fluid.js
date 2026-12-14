// dantherm-studio-fluid.js — Hardware-accelerated High-DPI 60 FPS Canvas fluid & thermal particle engine
// mapped 1:1 in world coordinates to the authentic Dantherm HCH5 2.5D diagram
// (viewBox "-195 50 1320 495"). Follows the exact HCH5 supply, core-extract, and lower-channel
// bypass routes + the 5 cubic-Bezier copper water tubes of the external HAC1 afterheat coil.

import { clamp } from "./dantherm-studio-model.js";

export const STAGE_X = -195;
export const STAGE_Y = 50;
export const STAGE_W = 1320;
export const STAGE_H = 495;

// Exact HCH5 world-space duct centerlines matching dantherm-studio-svg.js:
// Supply: Outside T1 (1095,175) -> RearDuct -> P1 -> Supply Fan (770,212) -> Core (520,262) -> P2 -> T2 (144,365) -> Coil (57,365) -> T2AH (-109,365)
const PTS_SUPPLY = [
  [1095, 175],
  [1025, 189],
  [950, 205],
  [884, 205],
  [828, 209],
  [770, 212],
  [660, 216],
  [590, 239],
  [520, 262],
  [450, 285],
  [380, 308],
  [342, 324],
  [316, 352],
  [278, 365],
  [164, 365],
  [105, 365],
  [57, 365],
  [-30, 365],
  [-109, 365],
  [-175, 365],
];

// Extract (Normal recovery): House T3 (-175,205) -> Filter -> P3 -> Core (520,262) -> P4 -> Extract Fan (800,330) -> RearDuct -> Exhaust T4 (1095,335)
const PTS_EXTRACT_CORE = [
  [-175, 205],
  [-60, 205],
  [30, 205],
  [164, 205],
  [262, 205],
  [322, 205],
  [380, 216],
  [450, 239],
  [520, 262],
  [590, 285],
  [660, 308],
  [726, 326],
  [800, 330],
  [848, 344],
  [884, 365],
  [950, 365],
  [1025, 349],
  [1095, 335],
];

// Extract (Authentic HCH5 Bypass): House T3 -> Filter -> drops down BEFORE core (x=294) ->
// lower bypass channel beneath core (y=388) -> open damper under extract fan (800,388->330) -> Exhaust T4
const PTS_EXTRACT_BYPASS = [
  [-175, 205],
  [-60, 205],
  [30, 205],
  [164, 205],
  [262, 205],
  [284, 211],
  [294, 236],
  [294, 360],
  [308, 384],
  [330, 388],
  [540, 388],
  [766, 388],
  [794, 380],
  [800, 356],
  [800, 330],
  [848, 344],
  [884, 365],
  [950, 365],
  [1025, 349],
  [1095, 335],
];

function toArcTable(raw) {
  const dists = [0];
  let total = 0;
  for (let i = 1; i < raw.length; i += 1) {
    total += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    dists.push(total);
  }
  return { raw, dists, total };
}

function buildSplineTable(pts, stepsPerSeg = 16) {
  const raw = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s += 1) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      raw.push([x, y]);
    }
  }
  raw.push(pts[n - 1]);
  return toArcTable(raw);
}

/** Exact cubic-Bezier sampler matching the 5 copper tubes in Hch5UnitDiagram's external coil (translate 57, 365). */
function buildExternalCoilTables() {
  const cx = 57;
  const cy = 365;
  const offsets = [-27, -14, -1, 12, 25];
  const cubic = (p0, p1, p2, p3, t) => {
    const m = 1 - t;
    return [
      m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
      m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  return offsets.map((o) => {
    const raw = [];
    const a0 = [cx + o, cy - 42];
    const a1 = [cx + o - 12, cy - 24];
    const a2 = [cx + o + 12, cy - 8];
    const a3 = [cx + o, cy + 10];
    const b1 = [cx + o - 12, cy + 27];
    const b2 = [cx + o + 12, cy + 36];
    const b3 = [cx + o, cy + 43];
    for (let i = 0; i < 16; i += 1) raw.push(cubic(a0, a1, a2, a3, i / 16));
    for (let i = 0; i <= 14; i += 1) raw.push(cubic(a3, b1, b2, b3, i / 14));
    return toArcTable(raw);
  });
}

function sampleAt(table, u) {
  const target = clamp(u, 0, 1) * table.total;
  const d = table.dists;
  let lo = 0;
  let hi = d.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (d[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = d[hi] - d[lo] || 1;
  const f = (target - d[lo]) / span;
  const a = table.raw[lo];
  const b = table.raw[hi];
  const x = a[0] + (b[0] - a[0]) * f;
  const y = a[1] + (b[1] - a[1]) * f;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return { x, y, nx: -dy / len, ny: dx / len };
}

function parseRgb(str, fallback = [56, 189, 248]) {
  if (typeof str !== "string") return fallback;
  const hex = str.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const v = parseInt(hex[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  const m = str.match(/(\d+)\D+(\d+)\D+(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : fallback;
}

function lerpColor(stops, u) {
  const t = clamp(u, 0, 1);
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i += 1) {
    if (t <= stops[i][0]) {
      const [p0, c0] = stops[i - 1];
      const [p1, c1] = stops[i];
      const k = (t - p0) / (p1 - p0 || 1);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * k),
        Math.round(c0[1] + (c1[1] - c0[1]) * k),
        Math.round(c0[2] + (c1[2] - c0[2]) * k),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

const SPLINE_SUPPLY = buildSplineTable(PTS_SUPPLY, 16);
const SPLINE_EXT_CORE = buildSplineTable(PTS_EXTRACT_CORE, 16);
const SPLINE_EXT_BYP = buildSplineTable(PTS_EXTRACT_BYPASS, 14);
const COIL_TUBES = buildExternalCoilTables();

function makeSeeds(count, spread = 8) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      phase: i / count,
      offset: (((i * 37) % 100) / 100 - 0.5) * 2 * spread,
      freq: 2.1 + ((i * 19) % 10) * 0.24,
      size: 1.7 + ((i * 13) % 10) * 0.2,
      speedMul: 0.92 + ((i * 29) % 10) * 0.018,
    });
  }
  return out;
}

const SUPPLY_SEEDS = makeSeeds(42, 7.5);
const EXTRACT_SEEDS = makeSeeds(42, 7.5);

/** Center recovery medallion mask at (520, 262) so percentage readout stays razor sharp. */
function inCenterMedallion(x, y) {
  return Math.hypot(x - 520, y - 262) < 57;
}

/** Opaque hexagonal heat exchanger core mask when X-Ray is OFF (matches CORE_POINTS). */
function inSolidCore(x, y) {
  if (x < 340 || x > 700 || y < 178 || y > 346) return false;
  const dx = Math.abs(x - 520);
  const dy = Math.abs(y - 262);
  return dy <= 84 && dx <= 180 - dy * 0.95;
}

/** External afterheat coil housing mask so supply air glides cleanly behind the copper tubes. */
function inAfterheatCoil(x, y) {
  return x >= 9 && x <= 105 && y >= 297 && y <= 433;
}

export class DanthermFluidEngine {
  constructor(canvas, hostEl) {
    this.canvas = canvas;
    this.hostEl = hostEl;
    this.ctx = canvas.getContext("2d", { alpha: true });
    this._raf = 0;
    this._lastTs = 0;
    this._time = 0;
    this._visible = true;
    this._state = {
      running: true,
      speed: 1,
      bypassShare: 0,
      curBypass: 0,
      xray: false,
      heating: false,
      heatIntensity: 0,
      lightMode: false,
      supplyStops: [[0, [74, 191, 255]], [0.55, [107, 210, 188]], [1, [249, 115, 22]]],
      extractStops: [[0, [255, 113, 113]], [0.55, [255, 174, 90]], [1, [129, 140, 248]]],
      bypassStops: [[0, [255, 113, 113]], [1, [255, 159, 90]]],
      waterStops: [[0, [239, 68, 68]], [0.5, [251, 146, 60]], [1, [59, 130, 246]]],
    };

    this._onVis = () => this._syncRunning();
    document.addEventListener("visibilitychange", this._onVis);

    if (typeof IntersectionObserver !== "undefined") {
      this._io = new IntersectionObserver(
        (entries) => {
          this._visible = entries.some((e) => e.isIntersecting);
          this._syncRunning();
        },
        { threshold: 0.05 }
      );
      this._io.observe(canvas);
    }

    this._resize();
    this._syncRunning();
  }

  update(next) {
    const s = this._state;
    if (next.running !== undefined) s.running = Boolean(next.running);
    if (Number.isFinite(next.speed)) s.speed = clamp(next.speed, 0.35, 2.2);
    if (Number.isFinite(next.bypassShare)) s.bypassShare = clamp(next.bypassShare, 0, 1);
    if (next.xray !== undefined) s.xray = Boolean(next.xray);
    if (next.heating !== undefined) s.heating = Boolean(next.heating);
    if (Number.isFinite(next.heatIntensity)) s.heatIntensity = clamp(next.heatIntensity, 0, 1);
    if (next.lightMode !== undefined) s.lightMode = Boolean(next.lightMode);
    if (next.colors) {
      const c = next.colors;
      s.supplyStops = [
        [0, parseRgb(c.out)],
        [0.42, parseRgb(c.out)],
        [0.68, parseRgb(c.bef)],
        [0.86, parseRgb(c.sup)],
        [1, parseRgb(c.sup)],
      ];
      s.extractStops = [
        [0, parseRgb(c.ext)],
        [0.45, parseRgb(c.ext)],
        [0.75, parseRgb(c.exh)],
        [1, parseRgb(c.exh)],
      ];
      s.bypassStops = [
        [0, parseRgb(c.ext)],
        [1, parseRgb(c.ext)],
      ];
      s.waterStops = [
        [0, parseRgb(c.wFlow, [239, 68, 68])],
        [0.5, parseRgb(c.wMid, [251, 146, 60])],
        [1, parseRgb(c.wRet, [59, 130, 246])],
      ];
    }
    this._syncRunning();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(STAGE_W * dpr);
    const h = Math.round(STAGE_H * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    // Map world SVG coordinates (x in [-195..1125], y in [50..545]) 1:1 onto canvas pixels!
    this.ctx.setTransform(dpr, 0, 0, dpr, -STAGE_X * dpr, -STAGE_Y * dpr);
  }

  _shouldAnimate() {
    if (document.hidden || !this._visible) return false;
    if (this.hostEl?.hasAttribute?.("data-motion-rest")) return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return false;
    return true;
  }

  _syncRunning() {
    if (this._shouldAnimate()) {
      if (!this._raf) {
        this._lastTs = performance.now();
        this._raf = requestAnimationFrame((ts) => this._tick(ts));
      }
    } else {
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = 0;
      }
      this._renderFrame();
    }
  }

  _tick(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    const s = this._state;
    if (s.running) this._time += dt * s.speed;
    // Matches the classic HCH5 card's smooth 2.6s damper cross-fade feel
    s.curBypass += (s.bypassShare - s.curBypass) * Math.min(1, dt * 3.0);
    this._renderFrame();
    if (this._shouldAnimate()) {
      this._raf = requestAnimationFrame((t) => this._tick(t));
    } else {
      this._raf = 0;
    }
  }

  _drawRibbonStream(spline, stops, alpha, seeds, hideCore, maskCoil = false) {
    if (alpha <= 0.015) return;
    const ctx = this.ctx;
    const t = this._time;

    // 1. Soft continuous luminous thermal energy waves
    const waveCount = 5;
    for (let w = 0; w < waveCount; w += 1) {
      const head = ((t * 0.21 + w / waveCount) % 1 + 1) % 1;
      const segLen = 0.13;
      const samples = 14;
      for (let i = 0; i < samples; i += 1) {
        const u0 = head - (i / samples) * segLen;
        const u1 = head - ((i + 1) / samples) * segLen;
        if (u0 <= 0 || u1 >= 1 || u1 < 0) continue;
        const p0 = sampleAt(spline, u0);
        const p1 = sampleAt(spline, u1);
        if (inCenterMedallion(p0.x, p0.y) || inCenterMedallion(p1.x, p1.y)) continue;
        if (hideCore && inSolidCore(p0.x, p0.y) && inSolidCore(p1.x, p1.y)) continue;
        if (maskCoil && inAfterheatCoil(p0.x, p0.y) && inAfterheatCoil(p1.x, p1.y)) continue;
        const edgeFade = Math.min(1, u0 * 10, (1 - u0) * 10);
        const fade = Math.sin((1 - i / samples) * Math.PI) * edgeFade;
        const rgb = lerpColor(stops, u0);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(fade * 0.52 * alpha).toFixed(3)})`;
        ctx.lineWidth = 10.5 * (0.45 + 0.55 * fade);
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }

    // 2. Silky luminous micro-particles drifting along the exact HCH5 airstreams
    for (let i = 0; i < seeds.length; i += 1) {
      const sd = seeds[i];
      const u = ((t * 0.23 * sd.speedMul + sd.phase) % 1 + 1) % 1;
      const p = sampleAt(spline, u);
      if (inCenterMedallion(p.x, p.y)) continue;
      if (hideCore && inSolidCore(p.x, p.y)) continue;
      if (maskCoil && inAfterheatCoil(p.x, p.y)) continue;
      const sway = Math.sin(t * sd.freq + i * 1.7) * 2.2 + sd.offset;
      const px = p.x + p.nx * sway;
      const py = p.y + p.ny * sway;
      const edgeFade = Math.min(1, u * 11, (1 - u) * 11);
      const rgb = lerpColor(stops, u);

      ctx.beginPath();
      ctx.arc(px, py, sd.size * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.25 * alpha * edgeFade).toFixed(3)})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, sd.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.88 * alpha * edgeFade).toFixed(3)})`;
      ctx.fill();
    }
  }

  _drawExternalCoilWater() {
    const s = this._state;
    if (!s.heating) return;
    const ctx = this.ctx;
    const t = this._time;
    const intensity = 0.5 + 0.5 * s.heatIntensity;

    // 3 glowing beads per copper tube following the exact cubic Bezier paths of Hch5UnitDiagram's external coil!
    for (let c = 0; c < COIL_TUBES.length; c += 1) {
      const tube = COIL_TUBES[c];
      for (let k = 0; k < 3; k += 1) {
        const u = ((t * 0.42 + k / 3 + c * 0.17) % 1 + 1) % 1;
        const p = sampleAt(tube, u);
        const edgeFade = Math.min(1, u * 10, (1 - u) * 10);
        const rgb = lerpColor(s.waterStops, u);

        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.36 * intensity * edgeFade).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${(0.92 * intensity * edgeFade).toFixed(3)})`;
        ctx.fill();
      }
    }
  }

  _renderFrame() {
    const ctx = this.ctx;
    const s = this._state;
    ctx.clearRect(STAGE_X, STAGE_Y, STAGE_W, STAGE_H);

    ctx.save();
    ctx.globalCompositeOperation = s.lightMode ? "source-over" : "lighter";

    const hideCore = !s.xray;
    const baseAlpha = s.running ? 1 : 0.25;
    const coreAlpha = (1 - s.curBypass) * baseAlpha;
    const bypAlpha = s.curBypass * baseAlpha;

    // 1. Supply stream (ALWAYS crosses core, masked behind external coil box)
    this._drawRibbonStream(SPLINE_SUPPLY, s.supplyStops, baseAlpha, SUPPLY_SEEDS, hideCore, true);

    // 2. Extract stream through core (cross-fades out as bypass damper opens)
    this._drawRibbonStream(SPLINE_EXT_CORE, s.extractStops, coreAlpha, EXTRACT_SEEDS, hideCore, false);

    // 3. Extract stream through lower bypass channel (cross-fades in as bypass damper opens)
    this._drawRibbonStream(SPLINE_EXT_BYP, s.bypassStops, bypAlpha, EXTRACT_SEEDS, false, false);

    // 4. X-Ray thermal core glow
    if (s.running && coreAlpha > 0.25 && s.xray) {
      const pulse = 0.5 + 0.5 * Math.sin(this._time * 2.4);
      const grd = ctx.createRadialGradient(520, 262, 16, 520, 262, 92);
      grd.addColorStop(0, `rgba(251,191,36,${(0.28 * coreAlpha * (0.65 + 0.35 * pulse)).toFixed(3)})`);
      grd.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(520, 262, 92, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. External HAC1 water coil pearls
    this._drawExternalCoilWater();

    ctx.restore();
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    document.removeEventListener("visibilitychange", this._onVis);
    this._io?.disconnect();
  }
}
