import assert from 'node:assert/strict';
import {
  ANIMATION_PRESETS,
  CHEAP_OPTIONS,
  EXPENSIVE_OPTIONS,
  POWER_SAVE_OPTIONS,
  LINE_OPTIONS,
  resolveAnimations,
  animationFormSchema,
  renderCheapFx,
  renderExpensiveFx,
  renderLineFx,
  buildPreviewPowerSave,
} from '../src/cards/th-electricity-price-card/chart-animations.js';
import { overlay } from '../src/cards/shared/price-plan.js';

// 1. Backward-compatible defaults when nothing is configured
{
  const a = resolveAnimations({});
  assert.equal(a.preset, 'classic');
  assert.equal(a.cheap, 'bubbles');
  assert.equal(a.expensive, 'sparks');
  assert.equal(a.powerSave, 'classic');
  assert.equal(a.line, 'comet');
  assert.equal(a.preview, false);
}

// 2. Presets resolve coherently and explicit per-category values override preset
{
  for (const [k, p] of Object.entries(ANIMATION_PRESETS)) {
    const a = resolveAnimations({ animation_preset: k });
    assert.equal(a.cheap, p.cheap);
    assert.equal(a.expensive, p.expensive);
    assert.equal(a.powerSave, p.powerSave);
    assert.equal(a.line, p.line);
  }
  const mixed = resolveAnimations({
    animation_preset: 'nordic',
    cheap_animation: 'shimmer',
    expensive_animation: 'auto',
    power_save_animation: 'zone',
    line_animation: 'off',
    animation_preview: true,
  });
  assert.equal(mixed.cheap, 'shimmer');
  assert.equal(mixed.expensive, 'ember'); // from nordic
  assert.equal(mixed.powerSave, 'zone');
  assert.equal(mixed.line, 'off');
  assert.equal(mixed.preview, true);
}

// 3. Visual editor schema exposes all dropdowns + preview toggle under top-level keys
{
  const sec = animationFormSchema();
  assert.equal(sec.type, 'expandable');
  assert.equal(sec.name, '');
  const names = sec.schema.map((f) => f.name);
  assert.deepEqual(names, [
    'animation_preset',
    'cheap_animation',
    'expensive_animation',
    'power_save_animation',
    'line_animation',
    'animation_preview',
  ]);
}

// 4. Every cheap style renders valid distinct SVG (bar and line)
{
  const base = 100, W = 1000, H = 100;
  const groups = [{
    id: 'bs',
    col: '#2ee6d6',
    bars: [
      { x: 100, w: 30, y: 62 },
      { x: 132, w: 30, y: 58 },
      { x: 164, w: 30, y: 65 },
    ],
  }];
  const runsOf = (ps) => (ps.length ? [ps] : []);
  const areaRun = () => 'M100 100L100 60L194 60L194 100Z';
  const outputs = new Set();
  for (const opt of CHEAP_OPTIONS.filter((o) => o.value !== 'auto')) {
    const res = renderCheapFx({ style: opt.value, groups, W, H, base, sx: 0.5, sy: 1.4, isBar: true, runsOf, areaRun, calm: false });
    assert.ok(res.svg.includes('clipPath id="bsc"'), `cheap ${opt.value} missing clipPath`);
    assert.ok(res.bsTop !== null, `cheap ${opt.value} missing bsTop`);
    if (opt.value === 'off') assert.ok(!res.svg.includes('<animate'), 'cheap off must not animate');
    else assert.ok(res.svg.includes('<animate'), `cheap ${opt.value} should animate`);
    outputs.add(res.svg);
  }
  assert.equal(outputs.size, CHEAP_OPTIONS.length - 1, 'every cheap style must produce distinct markup');
}

// 5. Every expensive style renders valid distinct SVG (bar and line)
{
  const now = Date.UTC(2026, 11, 14, 15, 0);
  const pts = Array.from({ length: 12 }, (_, i) => ({
    t: now + i * 36e5,
    e: now + (i + 1) * 36e5,
    p: i >= 4 && i <= 7 ? (i === 6 ? 5.4 : 4.1) : 1.8,
  }));
  const hotP = pts.filter((p) => p.p >= 3.75);
  const X = (t) => ((t - pts[0].t) / (12 * 36e5)) * 1000;
  const Y = (v) => 100 - (v / 6) * 85;
  const line = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${X((p.t + p.e) / 2).toFixed(1)} ${Y(p.p).toFixed(1)}`).join('');
  const lineBar = (p) => ({ x: X(p.t), w: X(p.e) - X(p.t), y: Y(p.p), p });
  const runsOf = (ps) => (ps.length ? [ps] : []);
  const areaRun = (ps) => `M${X(ps[0].t)} 100L${X(ps[0].t)} ${Y(ps[0].p)}L${X(ps.at(-1).e)} ${Y(ps.at(-1).p)}L${X(ps.at(-1).e)} 100Z`;
  const outputs = new Set();
  for (const opt of EXPENSIVE_OPTIONS.filter((o) => o.value !== 'auto')) {
    const svg = renderExpensiveFx({
      style: opt.value, hotP, pts, veryDear: (p) => p.p >= 3.75, extreme: (p) => p.p >= 5,
      isBar: true, mode: '24', W: 1000, H: 100, base: 100, sx: 0.5, sy: 1.4,
      X, Y, bgap: () => 0.7, line, lineBar, runsOf, areaRun, cB: '#ff7a8a', cX: '#ff4d8d', calm: false,
    });
    if (opt.value === 'off') assert.equal(svg, '');
    else assert.ok(svg.includes('<animate'), `expensive ${opt.value} should animate`);
    outputs.add(svg);
  }
  assert.equal(outputs.size, EXPENSIVE_OPTIONS.length - 1, 'every expensive style must produce distinct markup');
}

// 6. Line animation styles
{
  const now = Date.UTC(2026, 11, 14, 15, 0);
  const fut = Array.from({ length: 8 }, (_, i) => ({ t: now + i * 36e5, e: now + (i + 1) * 36e5, p: 1.2 + (i % 4) * 0.7 }));
  const X = (t) => ((t - fut[0].t) / (8 * 36e5)) * 1000;
  const Y = (v) => 95 - v * 20;
  const line = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${X((p.t + p.e) / 2).toFixed(1)} ${Y(p.p).toFixed(1)}`).join('');
  for (const opt of LINE_OPTIONS.filter((o) => o.value !== 'auto')) {
    const svg = renderLineFx({ style: opt.value, fut, W: 1000, H: 100, base: 100, sx: 0.5, sy: 1.4, X, Y, line, cG: '#50d6a0', cW: '#f0b45a', cB: '#ff7a8a', calm: false });
    if (opt.value === 'off') assert.equal(svg, '');
    else assert.ok(svg.includes('<animate'), `line ${opt.value} should animate`);
  }
}

// 7. Power-save overlay modes & synthetic preview builder
{
  const now = Date.UTC(2026, 11, 14, 15, 0);
  const pts = Array.from({ length: 12 }, (_, i) => ({ t: now + (i - 1) * 36e5, e: now + i * 36e5, p: i === 5 ? 4.5 : 1.5 }));
  const demo = buildPreviewPowerSave(pts, now);
  assert.ok(demo && demo.lv.length === 3);
  const classicOv = overlay([demo], pts[0].t, pts.at(-1).e, now, { powerSaveStyle: 'classic' });
  const flowOv = overlay([demo], pts[0].t, pts.at(-1).e, now, { powerSaveStyle: 'flow' });
  const zoneOv = overlay([demo], pts[0].t, pts.at(-1).e, now, { powerSaveStyle: 'zone' });
  assert.ok(!classicOv.html.includes('ppsf'));
  assert.ok(flowOv.html.includes('ppsf') && flowOv.html.includes('ppsd'));
  assert.ok(zoneOv.html.includes('ppz-lbl') && zoneOv.html.includes('SPARE'));
  assert.equal(POWER_SAVE_OPTIONS.length, 7);
}

console.log('th-electricity-price-card animation tests passed');
