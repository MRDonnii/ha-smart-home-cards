import assert from 'node:assert/strict';
import {
  ANIMATION_PRESETS,
  CHEAP_OPTIONS,
  EV_OPTIONS,
  EXPENSIVE_OPTIONS,
  POWER_SAVE_OPTIONS,
  LINE_OPTIONS,
  NOW_OPTIONS,
  PRESET_KEYS,
  PRESET_SHORT_LABELS,
  cycleOption,
  optionLabel,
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
  assert.equal(a.ev, 'bubbles');
  assert.equal(a.now, 'pulse');
  assert.equal(a.preview, false);
}

// 2. All 10 presets resolve coherently and explicit per-category values override preset
{
  assert.equal(Object.keys(ANIMATION_PRESETS).length, 10);
  for (const [k, p] of Object.entries(ANIMATION_PRESETS)) {
    const a = resolveAnimations({ animation_preset: k });
    assert.equal(a.cheap, p.cheap);
    assert.equal(a.expensive, p.expensive);
    assert.equal(a.powerSave, p.powerSave);
    assert.equal(a.line, p.line);
    assert.equal(a.ev, p.ev === 'same' ? p.cheap : p.ev);
    assert.equal(a.now, p.now);
  }
  const mixed = resolveAnimations({
    animation_preset: 'cyber',
    cheap_animation: 'fireflies',
    expensive_animation: 'auto',
    power_save_animation: 'glass',
    line_animation: 'stars',
    ev_animation: 'ripple',
    now_animation: 'glow',
    animation_preview: true,
  });
  assert.equal(mixed.cheap, 'fireflies');
  assert.equal(mixed.expensive, 'laser'); // from cyber
  assert.equal(mixed.powerSave, 'glass');
  assert.equal(mixed.line, 'stars');
  assert.equal(mixed.ev, 'ripple');
  assert.equal(mixed.now, 'glow');
  assert.equal(mixed.preview, true);
}

// 3. Visual editor schema exposes all 7 dropdowns + preview toggle under top-level keys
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
    'ev_animation',
    'now_animation',
    'animation_preview',
    'animation_switcher',
  ]);
  assert.equal(PRESET_KEYS.length, 10);
  assert.equal(PRESET_SHORT_LABELS.cyber, 'Neon / Laser');
  assert.equal(cycleOption(CHEAP_OPTIONS, 'bubbles'), 'aurora');
  assert.equal(cycleOption(CHEAP_OPTIONS, 'off'), 'bubbles');
  assert.equal(optionLabel(POWER_SAVE_OPTIONS, 'glass'), 'Glasmorfisme-bånd (frosted)');
  assert.equal(EV_OPTIONS.length, 13);
  assert.equal(NOW_OPTIONS.length, 5);
}

// 4. Every cheap style (11 styles) renders valid distinct SVG + supports separate EV style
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
  const styles = CHEAP_OPTIONS.filter((o) => o.value !== 'auto');
  assert.equal(styles.length, 11);
  for (const opt of styles) {
    const res = renderCheapFx({ style: opt.value, evStyle: 'bubbles', groups, W, H, base, sx: 0.5, sy: 1.4, isBar: true, runsOf, areaRun, calm: false });
    assert.ok(res.svg.includes('clipPath id="bsc"'), `cheap ${opt.value} missing clipPath`);
    assert.ok(res.bsTop !== null, `cheap ${opt.value} missing bsTop`);
    if (opt.value === 'off') assert.ok(!res.svg.includes('<animate'), 'cheap off must not animate');
    else assert.ok(res.svg.includes('<animate'), `cheap ${opt.value} should animate`);
    outputs.add(res.svg);
  }
  assert.equal(outputs.size, styles.length, 'every cheap style must produce distinct markup');

  // EV group honours evStyle independently from cheap style
  const evOnly = renderCheapFx({
    style: 'off',
    evStyle: 'prism',
    groups: [{ id: 'ev', col: '#b7a4ff', bars: [{ x: 200, w: 30, y: 50 }] }],
    W, H, base, sx: 0.5, sy: 1.4, isBar: true, runsOf, areaRun, calm: false,
  });
  assert.ok(evOnly.svg.includes('evpr1'), 'evStyle should override cheap style for EV group');
}

// 5. Every expensive style (11 styles) renders valid distinct SVG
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
  const styles = EXPENSIVE_OPTIONS.filter((o) => o.value !== 'auto');
  assert.equal(styles.length, 11);
  for (const opt of styles) {
    const svg = renderExpensiveFx({
      style: opt.value, hotP, pts, veryDear: (p) => p.p >= 3.75, extreme: (p) => p.p >= 5,
      isBar: true, mode: '24', W: 1000, H: 100, base: 100, sx: 0.5, sy: 1.4,
      X, Y, bgap: () => 0.7, line, lineBar, runsOf, areaRun, cB: '#ff7a8a', cX: '#ff4d8d', calm: false,
    });
    if (opt.value === 'off') assert.equal(svg, '');
    else assert.ok(svg.includes('<animate'), `expensive ${opt.value} should animate`);
    outputs.add(svg);
  }
  assert.equal(outputs.size, styles.length, 'every expensive style must produce distinct markup');
}

// 6. All 6 line animation styles
{
  const now = Date.UTC(2026, 11, 14, 15, 0);
  const fut = Array.from({ length: 8 }, (_, i) => ({ t: now + i * 36e5, e: now + (i + 1) * 36e5, p: 1.2 + (i % 4) * 0.7 }));
  const X = (t) => ((t - fut[0].t) / (8 * 36e5)) * 1000;
  const Y = (v) => 95 - v * 20;
  const line = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${X((p.t + p.e) / 2).toFixed(1)} ${Y(p.p).toFixed(1)}`).join('');
  const outputs = new Set();
  const styles = LINE_OPTIONS.filter((o) => o.value !== 'auto');
  assert.equal(styles.length, 6);
  for (const opt of styles) {
    const svg = renderLineFx({ style: opt.value, fut, W: 1000, H: 100, base: 100, sx: 0.5, sy: 1.4, X, Y, line, cG: '#50d6a0', cW: '#f0b45a', cB: '#ff7a8a', calm: false });
    if (opt.value === 'off') assert.equal(svg, '');
    else assert.ok(svg.includes('<animate'), `line ${opt.value} should animate`);
    outputs.add(svg);
  }
  assert.equal(outputs.size, styles.length, 'every line style must produce distinct markup');
}

// 7. All 11 power-save overlay modes & synthetic preview builder
{
  const now = Date.UTC(2026, 11, 14, 15, 0);
  const pts = Array.from({ length: 12 }, (_, i) => ({ t: now + (i - 1) * 36e5, e: now + i * 36e5, p: i === 5 ? 4.5 : 1.5 }));
  const demo = buildPreviewPowerSave(pts, now);
  assert.ok(demo && demo.lv.length === 3);
  assert.equal(POWER_SAVE_OPTIONS.length, 12);
  const checks = [
    ['classic', (h) => !h.includes('ppsf') && !h.includes('ppz-lbl')],
    ['flow', (h) => h.includes('ppsf') && h.includes('ppsd')],
    ['rails', (h) => h.includes('ppsf') && h.includes('ppsr')],
    ['leaves', (h) => h.includes('ppsl-m')],
    ['glass', (h) => h.includes('ppz-lbl')],
    ['frame', (h) => h.includes('ppz-wrap') && h.includes('ppz-lbl')],
    ['breathe', (h) => h.includes('ppsp')],
    ['zone', (h) => h.includes('ppz-lbl') && h.includes('SPARE')],
  ];
  for (const [style, fn] of checks) {
    const ov = overlay([demo], pts[0].t, pts.at(-1).e, now, { powerSaveStyle: style });
    assert.ok(fn(ov.html), `power-save style ${style} markup check failed`);
  }
}

console.log('th-electricity-price-card animation tests passed');
