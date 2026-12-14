// dantherm-studio-fluid.js — Hardware-accelerated High-DPI 60 FPS Canvas fluid & thermal particle engine
// for the Dantherm HCH5 cutaway diagram (1240 x 520 logical coordinate space).
// Zero per-frame DOM mutations, zero CPU-heavy SVG feGaussianBlur, exact delta-time interpolation,
// authentic Dantherm HCH5 lower-channel extract bypass cross-fade, and auto-pause when hidden/idle.

import { clamp } from "./dantherm-studio-model.js";

export const STAGE_W = 1240;
export const STAGE_H = 520;

// Smooth cubic/polyline control points matching the exact 1240 x 520 SVG ducts.
// Supply: Outside T1 (right top) -> Filter -> Supply Fan -> P1 -> Core -> P2 -> T2 -> Afterheat Coil -> T2AH (left bottom)
const PTS_SUPPLY = [
  [994, 136],
  [922, 136],
  [858, 152],
  [788, 174],
  [734, 200],
  [676, 232],
  [618, 264],
  [564, 294],
  [520, 326],
  [486, 344],
  [426, 344],
  [354, 344],
  [276, 344],
];

// Extract (Normal recovery): House T3 (left top) -> Filter -> P3 -> Core -> P4 -> Extract Fan -> Exhaust T4 (right bottom)
const PTS_EXTRACT_CORE = [
  [276, 136],
  [454, 136],
  [506, 136],
  [564, 166],
  [618, 198],
  [676, 232],
  [734, 266],
  [794, 294],
  [858, 302],
  [922, 336],
  [994, 344],
];

// Extract (Authentic HCH5 Bypass): House T3 -> Extract Filter -> drops down BEFORE core ->
// glides through lower bypass channel underneath core -> through open damper under extract fan -> Exhaust T4!
const PTS_EXTRACT_BYPASS = [
  [276, 136],
  [454, 136],
  [506, 136],
  [528, 154],
  [532, 200],
  [532, 356],
  [546, 389],
  [676, 389],
  [834, 389],
  [858, 376],
  [858, 302],
  [922, 336],
  [994, 344],
];

// Water loop inside the external afterheat coil (left bottom)
const PTS_WATER = [
  [334, 464],
  [334, 382],
  [334, 314],
  [346, 314],
  [346, 376],
  [360, 376],
  [360, 314],
  [374, 314],
  [374, 382],
  [374, 464],
];

/** Catmull-Rom spline sampling into uniform arc-length lookup table for silky motion. */
function buildSplineTable(pts, stepsPerSeg = 20) {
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

  const dists = [0];
  let total = 0;
  for (let i = 1; i < raw.length; i += 1) {
    total += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    dists.push(total);
  }
  return { raw, dists, total };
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

const SPLINE_SUPPLY = buildSplineTable(PTS_SUPPLY, 18);
const SPLINE_EXT_CORE = buildSplineTable(PTS_EXTRACT_CORE, 18);
const SPLINE_EXT_BYP = buildSplineTable(PTS_EXTRACT_BYPASS, 16);
const SPLINE_WATER = buildSplineTable(PTS_WATER, 10);

/** Build deterministic particle seeds so streams feel organic yet never flicker. */
function makeSeeds(count, spread = 8) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      phase: i / count,
      offset: (((i * 37) % 100) / 100 - 0.5) * 2 * spread,
      freq: 2.2 + ((i * 19) % 10) * 0.25,
      size: 1.8 + ((i * 13) % 10) * 0.22,
      speedMul: 0.9 + ((i * 29) % 10) * 0.022,
    });
  }
  return out;
}

const SUPPLY_SEEDS = makeSeeds(34, 8);
const EXTRACT_SEEDS = makeSeeds(34, 8);
const WATER_SEEDS = makeSeeds(14, 2);

/** Check if point (x, y) is inside the opaque heat exchanger core when X-Ray is OFF,
 *  or inside the center glass medallion so readout text always stays razor sharp. */
function inCenterMedallion(x, y) {
  return Math.hypot(x - 676, y - 232) < 55;
}

function inSolidCore(x, y) {
  if (x < 546 || x > 806 || y < 146 || y > 318) return false;
  const dx = Math.abs(x - 676);
  const dy = Math.abs(y - 232);
  return dy <= 88 && dx <= 136 - dy * 0.58;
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
      supplyStops: [[0, [56, 189, 248]], [0.55, [20, 184, 166]], [1, [249, 115, 22]]],
      extractStops: [[0, [244, 63, 94]], [0.55, [139, 92, 246]], [1, [56, 189, 248]]],
      bypassStops: [[0, [244, 63, 94]], [1, [249, 115, 22]]],
      waterStops: [[0, [239, 68, 68]], [0.5, [249, 115, 22]], [1, [59, 130, 246]]],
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
        [0.88, parseRgb(c.sup)],
        [1, parseRgb(c.sup)],
      ];
      s.extractStops = [
        [0, parseRgb(c.ext)],
        [0.4, parseRgb(c.ext)],
        [0.72, parseRgb(c.exh)],
        [1, parseRgb(c.exh)],
      ];
      s.bypassStops = [
        [0, parseRgb(c.ext)],
        [1, parseRgb(c.ext)],
      ];
      s.waterStops = [
        [0, parseRgb(c.wFlow, [239, 68, 68])],
        [0.5, parseRgb(c.wMid, [249, 115, 22])],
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
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    // Silky exponential smoothing for bypass cross-fade
    s.curBypass += (s.bypassShare - s.curBypass) * Math.min(1, dt * 4.5);
    this._renderFrame();
    if (this._shouldAnimate()) {
      this._raf = requestAnimationFrame((t) => this._tick(t));
    } else {
      this._raf = 0;
    }
  }

  _drawRibbonStream(spline, stops, alpha, seeds, hideCore) {
    if (alpha <= 0.015) return;
    const ctx = this.ctx;
    const t = this._time;

    // 1. Soft continuous glowing thermal energy waves (4 smooth traveling ribbons)
    const waveCount = 5;
    for (let w = 0; w < waveCount; w += 1) {
      const head = ((t * 0.24 + w / waveCount) % 1 + 1) % 1;
      const segLen = 0.14;
      const samples = 14;
      for (let i = 0; i < samples; i += 1) {
        const u0 = head - (i / samples) * segLen;
        const u1 = head - ((i + 1) / samples) * segLen;
        if (u0 <= 0 || u1 >= 1 || u1 < 0) continue;
        const p0 = sampleAt(spline, u0);
        const p1 = sampleAt(spline, u1);
        if (inCenterMedallion(p0.x, p0.y) || inCenterMedallion(p1.x, p1.y)) continue;
        if (hideCore && inSolidCore(p0.x, p0.y) && inSolidCore(p1.x, p1.y)) continue;
        const fade = Math.sin((1 - i / samples) * Math.PI);
        const rgb = lerpColor(stops, u0);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(fade * 0.55 * alpha).toFixed(3)})`;
        ctx.lineWidth = 10 * (0.45 + 0.55 * fade);
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }

    // 2. Silky luminous micro-particles drifting smoothly along the airflow
    for (let i = 0; i < seeds.length; i += 1) {
      const sd = seeds[i];
      const u = ((t * 0.26 * sd.speedMul + sd.phase) % 1 + 1) % 1;
      const p = sampleAt(spline, u);
      if (inCenterMedallion(p.x, p.y)) continue;
      if (hideCore && inSolidCore(p.x, p.y)) continue;
      const sway = Math.sin(t * sd.freq + i * 1.7) * 2.4 + sd.offset;
      const px = p.x + p.nx * sway;
      const py = p.y + p.ny * sway;
      const edgeFade = Math.min(1, u * 12, (1 - u) * 12);
      const rgb = lerpColor(stops, u);

      // Soft outer halo
      ctx.beginPath();
      ctx.arc(px, py, sd.size * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.24 * alpha * edgeFade).toFixed(3)})`;
      ctx.fill();

      // Bright crisp core pearl
      ctx.beginPath();
      ctx.arc(px, py, sd.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.86 * alpha * edgeFade).toFixed(3)})`;
      ctx.fill();
    }
  }

  _drawWaterFlow() {
    const s = this._state;
    if (!s.heating) return;
    const ctx = this.ctx;
    const t = this._time;
    const intensity = 0.45 + 0.55 * s.heatIntensity;
    for (let i = 0; i < WATER_SEEDS.length; i += 1) {
      const sd = WATER_SEEDS[i];
      const u = ((t * 0.34 + sd.phase) % 1 + 1) % 1;
      const p = sampleAt(SPLINE_WATER, u);
      const rgb = lerpColor(s.waterStops, u);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.32 * intensity).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.9, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.9 * intensity).toFixed(3)})`;
      ctx.fill();
    }
  }

  _renderFrame() {
    const ctx = this.ctx;
    const s = this._state;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    ctx.save();
    ctx.globalCompositeOperation = s.lightMode ? "source-over" : "lighter";

    const hideCore = !s.xray;
    const baseAlpha = s.running ? 1 : 0.25;
    const coreAlpha = (1 - s.curBypass) * baseAlpha;
    const bypAlpha = s.curBypass * baseAlpha;

    // 1. Supply stream (ALWAYS crosses core!)
    this._drawRibbonStream(SPLINE_SUPPLY, s.supplyStops, baseAlpha, SUPPLY_SEEDS, hideCore);

    // 2. Extract stream through core (fades out as bypass opens)
    this._drawRibbonStream(SPLINE_EXT_CORE, s.extractStops, coreAlpha, EXTRACT_SEEDS, hideCore);

    // 3. Extract stream through authentic lower bypass channel (fades in as bypass opens!)
    this._drawRibbonStream(SPLINE_EXT_BYP, s.bypassStops, bypAlpha, EXTRACT_SEEDS, false);

    // 4. Active thermal exchange shimmer inside core (when recovering heat)
    if (s.running && coreAlpha > 0.25 && s.xray) {
      const pulse = 0.5 + 0.5 * Math.sin(this._time * 2.4);
      const grd = ctx.createRadialGradient(676, 232, 8, 676, 232, 74);
      grd.addColorStop(0, `rgba(251,191,36,${(0.28 * coreAlpha * (0.65 + 0.35 * pulse)).toFixed(3)})`);
      grd.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(676, 232, 74, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Water coil fluid flow
    this._drawWaterFlow();

    ctx.restore();
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    document.removeEventListener("visibilitychange", this._onVis);
    this._io?.disconnect();
  }
}
