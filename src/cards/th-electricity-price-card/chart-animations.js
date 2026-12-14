/* Chart animation library & visual editor options for custom:th-electricity-price-card.
 * Keeps every effect lightweight (SVG SMIL + GPU-friendly CSS transforms/opacity, no heavy blur filters)
 * so kiosk displays stay smooth while offering rich, distinct looks for cheap, expensive, EV, power-save,
 * line chart and "now" marker modes.
 */

export const ANIMATION_PRESETS = {
  classic: {
    label: 'Klassisk (Bobler · Små lyn på EV · Gnister)',
    cheap: 'bubbles',
    expensive: 'sparks',
    powerSave: 'classic',
    line: 'comet',
    ev: 'bolts',
    now: 'pulse',
  },
  nordic: {
    label: 'Nordisk ro (Nordlys · Varmeglød · Skjold-aura)',
    cheap: 'aurora',
    expensive: 'ember',
    powerSave: 'aurora',
    line: 'pulse',
    ev: 'same',
    now: 'glow',
  },
  luxury: {
    label: 'Eksklusiv glans (Diamantglimt · Radar-scan · Energistrøm)',
    cheap: 'shimmer',
    expensive: 'beacon',
    powerSave: 'flow',
    line: 'comet',
    ev: 'same',
    now: 'radar',
  },
  vivid: {
    label: 'Levende energi (Energibølge · Højspænding · Bølge-puls)',
    cheap: 'wave',
    expensive: 'electric',
    powerSave: 'wave',
    line: 'comet',
    ev: 'same',
    now: 'radar',
  },
  zone: {
    label: 'Tydelige zoner (Åndedræts-glød · Radar-scan · Spare-zone)',
    cheap: 'pulse',
    expensive: 'beacon',
    powerSave: 'zone',
    line: 'pulse',
    ev: 'same',
    now: 'pulse',
  },
  cyber: {
    label: 'Neon / Laser (Krystal-prismer · Laser-gitter · Neon-skinner)',
    cheap: 'prism',
    expensive: 'laser',
    powerSave: 'rails',
    line: 'plasma',
    ev: 'shimmer',
    now: 'radar',
  },
  nature: {
    label: 'Natur / Øko (Ildfluer · Lava-bølger · Blad-svæv)',
    cheap: 'fireflies',
    expensive: 'lava',
    powerSave: 'leaves',
    line: 'flow',
    ev: 'bubbles',
    now: 'glow',
  },
  spotlight: {
    label: 'Arkitektonisk fokus (Spotlys · Advarsels-striber · Dobbelt-ramme)',
    cheap: 'spotlight',
    expensive: 'hazard',
    powerSave: 'frame',
    line: 'comet',
    ev: 'same',
    now: 'pulse',
  },
  cinema: {
    label: 'Biograf / Krystal (Solstråler · Flamme-opdrift · Glasmorfisme)',
    cheap: 'rays',
    expensive: 'flame',
    powerSave: 'glass',
    line: 'stars',
    ev: 'prism',
    now: 'glow',
  },
  calm: {
    label: 'Rolig / Minimal (Uden bevægelse · Minimal spare)',
    cheap: 'off',
    expensive: 'off',
    powerSave: 'minimal',
    line: 'off',
    ev: 'off',
    now: 'static',
  },
};

const CHEAP_STYLES = [
  { value: 'bubbles', label: 'Boblende væske' },
  { value: 'bolts', label: 'Små stigende lyn' },
  { value: 'aurora', label: 'Nordlys / Flydende skær' },
  { value: 'shimmer', label: 'Diamantglimt & lysbølge' },
  { value: 'wave', label: 'Blød energibølge' },
  { value: 'fireflies', label: 'Ildfluer / Svævende lysprikker' },
  { value: 'rays', label: 'Solstråler / Lysstråler oppefra' },
  { value: 'prism', label: 'Krystal-prismer / Skrå glansbånd' },
  { value: 'spotlight', label: 'Arkitektonisk spotlys' },
  { value: 'ripple', label: 'Koncentriske vandringe' },
  { value: 'pulse', label: 'Rolig åndedræts-glød' },
  { value: 'off', label: 'Ingen animation' },
];

export const CHEAP_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  ...CHEAP_STYLES,
];

export const EV_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  { value: 'same', label: 'Samme som Billig strøm' },
  ...CHEAP_STYLES,
];

export const EXPENSIVE_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  { value: 'sparks', label: 'Gnister & rød bølge' },
  { value: 'ember', label: 'Glødende varme / Varmebølger' },
  { value: 'beacon', label: 'Advarsels-scan / Radar' },
  { value: 'electric', label: 'Højspænding / Lyn-glimt' },
  { value: 'hazard', label: 'Advarsels-striber (bevægelige)' },
  { value: 'lava', label: 'Glødende lava / Magma' },
  { value: 'laser', label: 'Laser-gitter / Dobbelt-scan' },
  { value: 'heartbeat', label: 'Hjerteslag / Dobbelt-puls' },
  { value: 'flame', label: 'Flamme-tunger / Opdrift' },
  { value: 'pulse', label: 'Rolig advarsels-glød' },
  { value: 'off', label: 'Ingen animation' },
];

export const POWER_SAVE_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  { value: 'classic', label: 'Klassisk bundlinje' },
  { value: 'flow', label: 'Energistrøm & svævende blade' },
  { value: 'aurora', label: 'Skjold-glød / Aura' },
  { value: 'zone', label: 'Indrammet spare-zone (skravering)' },
  { value: 'wave', label: 'Bølge-puls fra bunden' },
  { value: 'rails', label: 'Neon-skinner (top + bund)' },
  { value: 'leaves', label: 'Blad-svæv / Øko-regn' },
  { value: 'glass', label: 'Glasmorfisme-bånd (frosted)' },
  { value: 'frame', label: 'Dobbelt-ramme & hjørnelys' },
  { value: 'breathe', label: 'Åndende bund-halo & patruljelys' },
  { value: 'minimal', label: 'Minimal (tynd linje)' },
];

export const LINE_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  { value: 'comet', label: 'Lysglimt (komet) & top/bund-ringe' },
  { value: 'plasma', label: 'Dobbelt strøm-puls (Plasma)' },
  { value: 'flow', label: 'Flydende bølge-skær under linjen' },
  { value: 'stars', label: 'Stjerneskud & top/bund-glimt' },
  { value: 'pulse', label: 'Rolig glød langs linjen' },
  { value: 'off', label: 'Ingen linje-animation' },
];

export const NOW_OPTIONS = [
  { value: 'auto', label: 'Følg valgt profil (standard)' },
  { value: 'pulse', label: 'Pulserende ring (standard)' },
  { value: 'radar', label: 'Dobbelt radar-bølge & lyslinje' },
  { value: 'glow', label: 'Rolig varm glød-prik' },
  { value: 'static', label: 'Stille (ingen bevægelse)' },
];

export const PRESET_KEYS = Object.keys(ANIMATION_PRESETS);

export const PRESET_SHORT_LABELS = {
  classic: 'Klassisk',
  nordic: 'Nordisk ro',
  luxury: 'Eksklusiv glans',
  vivid: 'Levende energi',
  zone: 'Tydelige zoner',
  cyber: 'Neon / Laser',
  nature: 'Natur / Øko',
  spotlight: 'Arkitektonisk fokus',
  cinema: 'Biograf / Krystal',
  calm: 'Rolig / Minimal',
};

/** Return the next concrete value in an options list (skipping 'auto' / 'same'). */
export function cycleOption(options, current) {
  const vals = options.map((o) => o.value).filter((v) => v !== 'auto' && v !== 'same');
  if (!vals.length) return current;
  const idx = vals.indexOf(current);
  return vals[(idx + 1) % vals.length];
}

/** Human-readable Danish label for an option value. */
export function optionLabel(options, value) {
  return options.find((o) => o.value === value)?.label || String(value || '');
}

const validIn = (opts, v) => opts.some((o) => o.value === v && v !== 'auto');

/** Resolve configured animation options + preset into concrete styles with backward-compatible defaults. */
export function resolveAnimations(cfg = {}) {
  const presetKey = ANIMATION_PRESETS[cfg.animation_preset] ? cfg.animation_preset : 'classic';
  const base = ANIMATION_PRESETS[presetKey];
  const cheap = validIn(CHEAP_OPTIONS, cfg.cheap_animation) ? cfg.cheap_animation : base.cheap;
  const expensive = validIn(EXPENSIVE_OPTIONS, cfg.expensive_animation) ? cfg.expensive_animation : base.expensive;
  const powerSave = validIn(POWER_SAVE_OPTIONS, cfg.power_save_animation) ? cfg.power_save_animation : base.powerSave;
  const line = validIn(LINE_OPTIONS, cfg.line_animation) ? cfg.line_animation : base.line;
  const rawEv = validIn(EV_OPTIONS, cfg.ev_animation) ? cfg.ev_animation : base.ev;
  const ev = rawEv === 'same' ? cheap : rawEv;
  const now = validIn(NOW_OPTIONS, cfg.now_animation) ? cfg.now_animation : base.now;
  const preview = cfg.animation_preview === true;
  return {
    preset: presetKey,
    cheap,
    expensive,
    powerSave,
    line,
    ev,
    now,
    preview,
    key: `${presetKey}:${cheap}:${expensive}:${powerSave}:${line}:${ev}:${now}:${preview ? 1 : 0}`,
  };
}

/** Home Assistant visual editor schema section (flatten top-level keys via name: ''). */
export function animationFormSchema() {
  const drop = (name, options) => ({ name, selector: { select: { mode: 'dropdown', options } } });
  return {
    type: 'expandable',
    name: '',
    title: 'Animationer & visning',
    schema: [
      drop('animation_preset', Object.entries(ANIMATION_PRESETS).map(([value, p]) => ({ value, label: p.label }))),
      drop('cheap_animation', CHEAP_OPTIONS),
      drop('expensive_animation', EXPENSIVE_OPTIONS),
      drop('power_save_animation', POWER_SAVE_OPTIONS),
      drop('line_animation', LINE_OPTIONS),
      drop('ev_animation', EV_OPTIONS),
      drop('now_animation', NOW_OPTIONS),
      { name: 'animation_preview', selector: { boolean: {} } },
      { name: 'animation_switcher', selector: { boolean: {} } },
    ],
  };
}

export const ANIMATION_LABELS = {
  animation_preset: 'Hurtig profil',
  cheap_animation: 'Billig strøm (og billigste vindue)',
  expensive_animation: 'Dyr / meget dyr strøm',
  power_save_animation: 'Sparetilstand på grafen',
  line_animation: 'Linjegraf-effekt',
  ev_animation: 'Elbil-ladning på grafen',
  now_animation: '"Lige nu"-markør på grafen',
  animation_preview: 'Forhåndsvis alle effekter (viser billig, dyr & spare nu)',
  animation_switcher: 'Vis hurtig-skifter knap over grafen',
};

const mkRng = (seed0) => {
  let s = Math.abs(Math.floor(seed0)) || 17;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
};

const starPath = (cx, cy, rx, ry) =>
  `M${cx.toFixed(1)} ${(cy - ry).toFixed(1)}L${(cx + rx * 0.22).toFixed(1)} ${(cy - ry * 0.22).toFixed(1)}L${(cx + rx).toFixed(1)} ${cy.toFixed(1)}L${(cx + rx * 0.22).toFixed(1)} ${(cy + ry * 0.22).toFixed(1)}L${cx.toFixed(1)} ${(cy + ry).toFixed(1)}L${(cx - rx * 0.22).toFixed(1)} ${(cy + ry * 0.22).toFixed(1)}L${(cx - rx).toFixed(1)} ${cy.toFixed(1)}L${(cx - rx * 0.22).toFixed(1)} ${(cy - ry * 0.22).toFixed(1)}Z`;

const boltPath = (rx, ry) =>
  `M${(0.18 * rx).toFixed(2)} ${(-ry).toFixed(2)}L${(-0.85 * rx).toFixed(2)} ${(0.12 * ry).toFixed(2)}L${(-0.08 * rx).toFixed(2)} ${(0.12 * ry).toFixed(2)}L${(-0.22 * rx).toFixed(2)} ${ry.toFixed(2)}L${(0.85 * rx).toFixed(2)} ${(-0.12 * ry).toFixed(2)}L${(0.08 * rx).toFixed(2)} ${(-0.12 * ry).toFixed(2)}Z`;

/** Render cheap / EV charging SVG markup for each group in `groups`. Supports per-group style override (`evStyle`). */
export function renderCheapFx({ style, evStyle, groups, W, H, base, sx, sy, isBar, runsOf, areaRun, calm }) {
  let g = '';
  let bsTop = null;

  for (const { bars: liq, col: liqCol, id: liqId, hot } of groups) {
    if (!liq.length) continue;
    const picked = liqId === 'bs' ? style : (evStyle || style);
    const effective = calm ? 'off' : picked;
    const rnd = mkRng(liq.length * 7 + Math.floor(liq[0].x));
    const rise = H * 0.32;
    const topY = Math.min(...liq.map((b) => b.y));
    const minX = Math.min(...liq.map((b) => b.x));
    const maxX = Math.max(...liq.map((b) => b.x + b.w));
    const spanX = Math.max(20, maxX - minX);
    const midX = (minX + maxX) / 2;
    const mainCol = hot || liqCol;
    const tint = `color-mix(in srgb,${mainCol} 45%,#fff)`;
    const bright = `color-mix(in srgb,${mainCol} 22%,#fff)`;

    if (liqId === 'bs') {
      const lift = effective === 'bubbles' || effective === 'bolts' ? rise * 0.75
        : effective === 'fireflies' || effective === 'rays' || effective === 'spotlight' ? H * 0.22
        : effective === 'shimmer' || effective === 'ripple' ? H * 0.16
        : H * 0.12;
      bsTop = topY - lift;
    }

    const clipShapes =
      runsOf(liq.filter((b) => b.p).map((b) => b.p)).map((r) => `<path d="${areaRun(r)}"/>`).join('') +
      liq.filter((b) => !b.p).map((b) => `<rect x="${b.x.toFixed(2)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(2)}" height="${(base - b.y).toFixed(1)}" rx="1.5"/>`).join('');

    const fillGrad = hot
      ? `<linearGradient id="${liqId}l" gradientUnits="userSpaceOnUse" x1="0" y1="${topY.toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${hot}"/><stop offset=".7" stop-color="${liqCol}"/><stop offset="1" stop-color="${liqCol}" stop-opacity=".92"/></linearGradient>`
      : `<linearGradient id="${liqId}l" gradientUnits="userSpaceOnUse" x1="0" y1="${topY.toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${liqCol}" stop-opacity="1"/><stop offset="1" stop-color="${liqCol}" stop-opacity="${isBar ? 0.92 : 0.35}"/></linearGradient>`;

    if (effective === 'off') {
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs><g clip-path="url(#${liqId}c)"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/></g>`;
      continue;
    }

    if (effective === 'bubbles') {
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs><g clip-path="url(#${liqId}c)"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
        <rect x="0" y="0" width="${W}" height="${base}" fill="#fff" opacity="0"><animate attributeName="opacity" values="0;.14;0" dur="3.2s" repeatCount="indefinite"/></rect></g>`;
      liq.forEach((b) => {
        const n = Math.max(2, Math.round((base - b.y) / 16));
        for (let k = 0; k < n; k++) {
          const r = 1.8 + rnd() * 2.4;
          const cx = b.x + b.w * (0.2 + rnd() * 0.6);
          const dur = (2.8 + rnd() * 3).toFixed(2);
          const delay = (rnd() * 4.5).toFixed(2);
          const top = Math.max(3, b.y - rise * (0.35 + rnd() * 0.65));
          g += `<ellipse cx="${cx.toFixed(2)}" cy="${base}" rx="${(r / sx).toFixed(2)}" ry="${(r / sy).toFixed(2)}" style="fill:${k % 3 ? tint : mainCol}" opacity="0"><animate attributeName="cy" from="${base}" to="${top.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.6;.5;0" keyTimes="0;.15;.75;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></ellipse>`;
        }
      });
      continue;
    }

    if (effective === 'bolts') {
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs><g clip-path="url(#${liqId}c)"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
        <rect x="0" y="0" width="${W}" height="${base}" fill="#fff" opacity="0"><animate attributeName="opacity" values="0;.15;0" dur="3s" repeatCount="indefinite"/></rect></g>`;
      const step = liq.length > 14 ? 2 : 1;
      liq.forEach((b, idx) => {
        if (idx % step) return;
        const n = Math.max(2, Math.min(3, Math.round((base - b.y) / 18)));
        for (let k = 0; k < n; k++) {
          const sz = 4.0 + rnd() * 2.2;
          const cx = b.x + b.w * (0.18 + rnd() * 0.64);
          const dur = (2.5 + rnd() * 2.4).toFixed(2);
          const delay = (rnd() * 3.8).toFixed(2);
          const startY = Math.min(base - 2, Math.max(b.y + 2, base - rnd() * Math.max(6, (base - b.y) * 0.4)));
          const top = Math.max(4, b.y - rise * (0.45 + rnd() * 0.75));
          const col = k % 3 === 0 ? (hot ? '#ffe08a' : '#fff4bd') : k % 3 === 1 ? tint : mainCol;
          g += `<path d="${boltPath((sz * 0.62) / sx, sz / sy)}" style="fill:${col};pointer-events:none" opacity="0"><animateTransform attributeName="transform" type="translate" from="${cx.toFixed(2)} ${startY.toFixed(1)}" to="${cx.toFixed(2)} ${top.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.95;.82;0" keyTimes="0;.15;.75;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></path>`;
        }
      });
      continue;
    }

    if (effective === 'aurora') {
      const a1 = `${liqId}au1`;
      const a2 = `${liqId}au2`;
      const wBand = Math.max(50, spanX * 0.55);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${a1}" gradientUnits="userSpaceOnUse" x1="${(minX - wBand).toFixed(1)}" y1="${topY.toFixed(1)}" x2="${minX.toFixed(1)}" y2="${base}">
          <stop offset="0" stop-color="${bright}" stop-opacity="0"/><stop offset=".5" stop-color="${bright}" stop-opacity=".55"/><stop offset="1" stop-color="${mainCol}" stop-opacity="0"/>
          <animate attributeName="x1" values="${(minX - wBand).toFixed(1)};${(maxX + 10).toFixed(1)};${(minX - wBand).toFixed(1)}" dur="6.8s" repeatCount="indefinite"/>
          <animate attributeName="x2" values="${minX.toFixed(1)};${(maxX + wBand + 10).toFixed(1)};${minX.toFixed(1)}" dur="6.8s" repeatCount="indefinite"/>
        </linearGradient>
        <linearGradient id="${a2}" gradientUnits="userSpaceOnUse" x1="${maxX.toFixed(1)}" y1="${base}" x2="${(maxX + wBand).toFixed(1)}" y2="${topY.toFixed(1)}">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".48" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="${mainCol}" stop-opacity="0"/>
          <animate attributeName="x1" values="${maxX.toFixed(1)};${(minX - wBand).toFixed(1)};${maxX.toFixed(1)}" dur="8.6s" repeatCount="indefinite"/>
          <animate attributeName="x2" values="${(maxX + wBand).toFixed(1)};${minX.toFixed(1)};${(maxX + wBand).toFixed(1)}" dur="8.6s" repeatCount="indefinite"/>
        </linearGradient>
        <linearGradient id="${liqId}veil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${mainCol}" stop-opacity="0"/><stop offset=".65" stop-color="${bright}" stop-opacity=".24"/><stop offset="1" stop-color="${mainCol}" stop-opacity=".46"/>
        </linearGradient></defs>
        <rect x="${minX.toFixed(1)}" y="${Math.max(0, topY - H * 0.30).toFixed(1)}" width="${spanX.toFixed(1)}" height="${(H * 0.32).toFixed(1)}" rx="6" fill="url(#${liqId}veil)" style="pointer-events:none"><animate attributeName="opacity" values=".32;.92;.32" dur="4.6s" repeatCount="indefinite"/></rect>
        <line x1="${minX.toFixed(1)}" y1="${Math.max(2, topY - 1).toFixed(1)}" x2="${maxX.toFixed(1)}" y2="${Math.max(2, topY - 1).toFixed(1)}" stroke="${bright}" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".5" style="pointer-events:none"><animate attributeName="opacity" values=".2;.9;.2" dur="4.6s" repeatCount="indefinite"/></line>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${a1})"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${a2})"/>
        </g>`;
      continue;
    }

    if (effective === 'shimmer') {
      const swId = `${liqId}sw`;
      const swW = Math.max(36, spanX * 0.35);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${swId}" gradientUnits="userSpaceOnUse" x1="${(minX - swW).toFixed(1)}" y1="${topY.toFixed(1)}" x2="${minX.toFixed(1)}" y2="${(base * 0.9).toFixed(1)}">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".68"/><stop offset=".62" stop-color="${bright}" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
          <animate attributeName="x1" values="${(minX - swW).toFixed(1)};${(maxX + swW).toFixed(1)};${(maxX + swW).toFixed(1)}" keyTimes="0;.58;1" dur="4.2s" repeatCount="indefinite"/>
          <animate attributeName="x2" values="${minX.toFixed(1)};${(maxX + swW * 2).toFixed(1)};${(maxX + swW * 2).toFixed(1)}" keyTimes="0;.58;1" dur="4.2s" repeatCount="indefinite"/>
        </linearGradient></defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${swId})"/>
        </g>`;
      const stars = Math.min(6, Math.max(3, Math.round(liq.length / 2)));
      for (let i = 0; i < stars; i++) {
        const b = liq[Math.min(liq.length - 1, Math.floor((i + 0.5) * liq.length / stars))];
        const cx = b.x + b.w * (0.3 + rnd() * 0.4);
        const cy = Math.max(4, b.y - (4 + rnd() * 9));
        const rx = (4.5 + rnd() * 2.5) / sx;
        const ry = (4.5 + rnd() * 2.5) / sy;
        const dur = (2.4 + rnd() * 1.4).toFixed(2);
        const delay = (i * 0.55 + rnd() * 0.4).toFixed(2);
        g += `<path d="${starPath(cx, cy, rx, ry)}" fill="${i % 2 ? '#fff' : bright}" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;0;.95;0;0" keyTimes="0;.25;.45;.7;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></path>`;
      }
      continue;
    }

    if (effective === 'wave') {
      const midY = topY + (base - topY) * 0.35;
      const seg = Math.max(35, spanX * 0.42);
      const wavePath = (y0, amp) => {
        let p = `M${(minX - seg * 2).toFixed(1)} ${y0.toFixed(1)}`;
        for (let x = minX - seg * 2; x <= maxX + seg * 2; x += seg) {
          p += `Q${(x + seg * 0.25).toFixed(1)} ${(y0 - amp).toFixed(1)} ${(x + seg * 0.5).toFixed(1)} ${y0.toFixed(1)}T${(x + seg).toFixed(1)} ${y0.toFixed(1)}`;
        }
        return `${p}L${(maxX + seg * 3).toFixed(1)} ${base}L${(minX - seg * 2).toFixed(1)} ${base}Z`;
      };
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <path d="${wavePath(midY, 6)}" fill="#fff" opacity=".20">
            <animateTransform attributeName="transform" type="translate" from="0 0" to="${seg.toFixed(1)} 0" dur="3.4s" repeatCount="indefinite"/>
          </path>
          <path d="${wavePath(midY + 9, 4.5)}" fill="${bright}" opacity=".26">
            <animateTransform attributeName="transform" type="translate" from="${seg.toFixed(1)} 0" to="0 0" dur="4.8s" repeatCount="indefinite"/>
          </path>
        </g>`;
      const crest = liq.map((b, idx) => `${idx ? 'L' : 'M'}${(b.x + b.w / 2).toFixed(1)} ${Math.max(2, b.y - 1.5).toFixed(1)}`).join('');
      if (liq.length > 1) {
        g += `<path d="${crest}" fill="none" stroke="${bright}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".8" style="pointer-events:none"><animate attributeName="opacity" values=".35;1;.35" dur="2.8s" repeatCount="indefinite"/></path>
          <path d="${crest}" fill="none" stroke="${mainCol}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="0" style="pointer-events:none"><animateTransform attributeName="transform" type="translate" from="0 0" to="0 -14" dur="2.8s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.75;0" keyTimes="0;.25;1" dur="2.8s" repeatCount="indefinite"/></path>`;
      }
      continue;
    }

    if (effective === 'fireflies') {
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="${bright}" opacity=".06"><animate attributeName="opacity" values=".04;.22;.04" dur="4.4s" repeatCount="indefinite"/></rect>
        </g>`;
      const count = Math.min(12, Math.max(6, liq.length * 2));
      for (let i = 0; i < count; i++) {
        const b = liq[i % liq.length];
        const x0 = b.x + b.w * (0.15 + rnd() * 0.7);
        const y0 = Math.max(6, b.y - rnd() * 12);
        const dx1 = (rnd() - 0.5) * 28;
        const dx2 = (rnd() - 0.5) * 22;
        const dy1 = -(6 + rnd() * 16);
        const dy2 = -(14 + rnd() * 18);
        const rCore = 1.6 + rnd() * 1.4;
        const rHalo = rCore * 2.5;
        const dur = (3.4 + rnd() * 2.4).toFixed(2);
        const delay = (rnd() * 3.5).toFixed(2);
        const col = i % 3 === 0 ? '#fff2a6' : bright;
        g += `<g style="pointer-events:none">
          <ellipse cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" rx="${(rHalo / sx).toFixed(2)}" ry="${(rHalo / sy).toFixed(2)}" fill="${mainCol}" opacity="0">
            <animate attributeName="cx" values="${x0.toFixed(1)};${(x0 + dx1).toFixed(1)};${(x0 + dx2).toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
            <animate attributeName="cy" values="${y0.toFixed(1)};${Math.max(3, y0 + dy1).toFixed(1)};${Math.max(2, y0 + dy2).toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0;.42;.12;.48;0" keyTimes="0;.25;.5;.78;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
          </ellipse>
          <ellipse cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" rx="${(rCore / sx).toFixed(2)}" ry="${(rCore / sy).toFixed(2)}" fill="${col}" opacity="0">
            <animate attributeName="cx" values="${x0.toFixed(1)};${(x0 + dx1).toFixed(1)};${(x0 + dx2).toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
            <animate attributeName="cy" values="${y0.toFixed(1)};${Math.max(3, y0 + dy1).toFixed(1)};${Math.max(2, y0 + dy2).toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0;.98;.35;1;0" keyTimes="0;.25;.5;.78;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
          </ellipse>
        </g>`;
      }
      continue;
    }

    if (effective === 'rays') {
      const rId = `${liqId}ry`;
      const slant = Math.max(16, spanX * 0.18);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${rId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${bright}" stop-opacity=".42"/><stop offset=".65" stop-color="${mainCol}" stop-opacity=".16"/><stop offset="1" stop-color="${mainCol}" stop-opacity="0"/>
        </linearGradient></defs>
        <g style="pointer-events:none">${[0, 1, 2].map((k) => {
          const rx0 = minX + (spanX * (0.08 + k * 0.3));
          const rw = spanX * 0.24;
          const dur = (4.6 + k * 1.1).toFixed(1);
          const d = `M${(rx0 + slant).toFixed(1)} 0L${(rx0 + rw + slant).toFixed(1)} 0L${(rx0 + rw).toFixed(1)} ${base}L${rx0.toFixed(1)} ${base}Z`;
          return `<path d="${d}" fill="url(#${rId})" opacity=".25"><animate attributeName="opacity" values=".18;.78;.18" dur="${dur}s" begin="${(k * 1.2).toFixed(1)}s" repeatCount="indefinite"/></path>`;
        }).join('')}</g>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="#fff" opacity="0"><animate attributeName="opacity" values="0;.18;0" dur="4.2s" repeatCount="indefinite"/></rect>
        </g>`;
      continue;
    }

    if (effective === 'prism') {
      const p1 = `${liqId}pr1`;
      const p2 = `${liqId}pr2`;
      const wP = Math.max(24, spanX * 0.28);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${p1}" gradientUnits="userSpaceOnUse" x1="${(minX - wP).toFixed(1)}" y1="0" x2="${minX.toFixed(1)}" y2="${base}">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#b8fff4" stop-opacity=".75"/><stop offset=".58" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="${mainCol}" stop-opacity="0"/>
          <animate attributeName="x1" values="${(minX - wP).toFixed(1)};${(maxX + wP).toFixed(1)}" dur="3.2s" repeatCount="indefinite"/>
          <animate attributeName="x2" values="${minX.toFixed(1)};${(maxX + wP * 2).toFixed(1)}" dur="3.2s" repeatCount="indefinite"/>
        </linearGradient>
        <linearGradient id="${p2}" gradientUnits="userSpaceOnUse" x1="${(maxX + wP).toFixed(1)}" y1="0" x2="${maxX.toFixed(1)}" y2="${base}">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#88f7ff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
          <animate attributeName="x1" values="${(maxX + wP).toFixed(1)};${(minX - wP).toFixed(1)}" dur="4.7s" repeatCount="indefinite"/>
          <animate attributeName="x2" values="${maxX.toFixed(1)};${(minX - wP * 2).toFixed(1)}" dur="4.7s" repeatCount="indefinite"/>
        </linearGradient></defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${p1})"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${p2})"/>
        </g>`;
      // Faceted diamond ticks along top edge
      liq.forEach((b, i) => {
        if (i % 2) return;
        const cx = b.x + b.w / 2;
        const cy = Math.max(3, b.y - 2.5);
        g += `<path d="${starPath(cx, cy, 3.2 / sx, 3.2 / sy)}" fill="#fff" opacity=".25" style="pointer-events:none"><animate attributeName="opacity" values=".15;1;.15" dur="2.1s" begin="${(i * 0.35).toFixed(2)}s" repeatCount="indefinite"/></path>`;
      });
      continue;
    }

    if (effective === 'spotlight') {
      const spId = `${liqId}sp`;
      const pad = Math.max(8, spanX * 0.14);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${spId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${bright}" stop-opacity=".36"/><stop offset=".55" stop-color="${mainCol}" stop-opacity=".18"/><stop offset="1" stop-color="${mainCol}" stop-opacity=".04"/>
        </linearGradient></defs>
        <path d="M${(midX - spanX * 0.28).toFixed(1)} 0L${(midX + spanX * 0.28).toFixed(1)} 0L${(maxX + pad).toFixed(1)} ${base}L${(minX - pad).toFixed(1)} ${base}Z" fill="url(#${spId})" style="pointer-events:none">
          <animate attributeName="opacity" values=".45;.92;.45" dur="4.2s" repeatCount="indefinite"/>
        </path>
        <line x1="${(midX - spanX * 0.28).toFixed(1)}" y1="1.2" x2="${(midX + spanX * 0.28).toFixed(1)}" y2="1.2" stroke="${bright}" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".8" style="pointer-events:none"/>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="#fff" opacity=".05"><animate attributeName="opacity" values=".04;.24;.04" dur="4.2s" repeatCount="indefinite"/></rect>
        </g>`;
      continue;
    }

    if (effective === 'ripple') {
      const bestBar = liq.reduce((m, b) => (b.y > m.y ? b : m), liq[0]); // lowest price = largest y
      const cx = bestBar.x + bestBar.w / 2;
      const cy = Math.max(6, bestBar.y - 2);
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}</defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="${bright}" opacity=".08"><animate attributeName="opacity" values=".05;.28;.05" dur="3.4s" repeatCount="indefinite"/></rect>
        </g>
        <g style="pointer-events:none">${[0, 1.1, 2.2].map((off) => `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(3 / sx).toFixed(2)}" ry="${(3 / sy).toFixed(2)}" fill="none" stroke="${bright}" stroke-width="1.6" vector-effect="non-scaling-stroke" opacity="0">
          <animate attributeName="rx" values="${(3 / sx).toFixed(2)};${(22 / sx).toFixed(2)}" dur="3.3s" begin="${off}s" repeatCount="indefinite"/>
          <animate attributeName="ry" values="${(3 / sy).toFixed(2)};${(22 / sy).toFixed(2)}" dur="3.3s" begin="${off}s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values=".95;0" dur="3.3s" begin="${off}s" repeatCount="indefinite"/>
        </ellipse>`).join('')}
        <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(3.2 / sx).toFixed(2)}" ry="${(3.2 / sy).toFixed(2)}" fill="#fff" stroke="${mainCol}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>`;
      continue;
    }

    if (effective === 'pulse') {
      g += `<defs><clipPath id="${liqId}c">${clipShapes}</clipPath>${fillGrad}
        <linearGradient id="${liqId}pg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".6" stop-color="${bright}" stop-opacity=".12"/><stop offset="1" stop-color="${mainCol}" stop-opacity="0"/>
        </linearGradient></defs>
        <g clip-path="url(#${liqId}c)" style="pointer-events:none">
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
          <rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}pg)" opacity=".05">
            <animate attributeName="opacity" values=".04;.55;.04" dur="3.8s" repeatCount="indefinite"/>
          </rect>
        </g>`;
      liq.forEach((b) => {
        if (!isBar) return;
        g += `<rect x="${b.x.toFixed(2)}" y="${Math.max(1, b.y - 1.2).toFixed(1)}" width="${b.w.toFixed(2)}" height="2.4" rx="1" fill="${bright}" opacity=".2" style="pointer-events:none"><animate attributeName="opacity" values=".2;.9;.2" dur="3.8s" repeatCount="indefinite"/></rect>`;
      });
    }
  }

  return { svg: g, bsTop };
}

/** Render expensive / very-dear / extreme-dear SVG markup. */
export function renderExpensiveFx({ style, hotP, pts, veryDear, extreme, isBar, mode, W, H, base, sx, sy, X, Y, bgap, line, lineBar, runsOf, areaRun, cB, cX, calm }) {
  if (!hotP.length || calm || style === 'off') return '';
  let g = '';
  const hasExtreme = hotP.some(extreme);
  const peakCol = hasExtreme ? cX : cB;
  const colOf = (p) => (extreme(p) ? cX : cB);
  const hr = mkRng(hotP.length * 13 + Math.floor(X(hotP[0].t)));
  const hotRuns = runsOf(hotP);

  const hotClip = (id) => {
    const shapes = isBar
      ? hotP.map((p) => {
          const x = Math.max(0, X(p.t));
          const w = Math.max(0.5, Math.min(W, X(p.e)) - x - bgap(p));
          const top = Y(p.p);
          return `<rect x="${x.toFixed(2)}" y="${top.toFixed(1)}" width="${w.toFixed(2)}" height="${(base - top).toFixed(1)}" rx="1.5"/>`;
        }).join('')
      : hotRuns.map((r) => `<path d="${areaRun(r)}"/>`).join('');
    return `<clipPath id="${id}">${shapes}</clipPath>`;
  };

  const hotLineGlow = (dur = '1.4s', width = '4.5', vals = '.25;1;.25') => {
    if (isBar) return '';
    let out = '';
    const runs = [];
    for (const p of pts) {
      const last = runs[runs.length - 1];
      if (veryDear(p)) {
        if (last && last.open) last.ps.push(p);
        else runs.push({ ps: [p], open: true });
      } else if (last) last.open = false;
    }
    for (const r of runs) {
      const i0 = pts.indexOf(r.ps[0]);
      const i1 = pts.indexOf(r.ps[r.ps.length - 1]);
      const seg = pts.slice(Math.max(0, i0 - 1), Math.min(pts.length, i1 + 2));
      const rc = r.ps.some(extreme) ? cX : cB;
      out += `<path d="${line(seg)}" fill="none" stroke="${rc}" stroke-width="${width}" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".5" style="pointer-events:none"><animate attributeName="opacity" values="${vals}" dur="${dur}" repeatCount="indefinite"/></path>`;
    }
    return out;
  };

  if (style === 'sparks') {
    g += `<defs><linearGradient id="hotg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${peakCol}" stop-opacity=".75"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".05"/></linearGradient></defs>`;
    if (!isBar) {
      for (const r of hotRuns) {
        g += `<path d="${areaRun(r)}" fill="url(#hotg)" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;.85;0" dur="1.8s" repeatCount="indefinite"/></path>`;
      }
    }
    hotP.forEach((p, i) => {
      const x = Math.max(0, X(p.t));
      const w = Math.max(0.5, Math.min(W, X(p.e)) - x - (isBar ? bgap(p) : 0));
      const top = isBar ? Y(p.p) : lineBar(p).y;
      if (isBar) {
        g += `<rect x="${x.toFixed(2)}" y="${top.toFixed(1)}" width="${w.toFixed(2)}" height="${(base - top).toFixed(1)}" rx="1.5" fill="url(#hotg)" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;.85;0" dur="1.8s" begin="${((i % 6) * 0.22).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
      }
      if (i % (mode === '24' ? 1 : 3)) return;
      const r = 1.4 + hr() * 1.4;
      const cx = x + w * (0.25 + hr() * 0.5);
      const dur = (1.6 + hr() * 1.4).toFixed(2);
      const delay = (hr() * 2).toFixed(2);
      const up = Math.max(2, top - H * (0.12 + hr() * 0.14));
      g += `<ellipse cx="${cx.toFixed(2)}" cy="${top.toFixed(1)}" rx="${(r / sx).toFixed(2)}" ry="${(r / sy).toFixed(2)}" fill="${i % 2 ? '#ffb347' : colOf(p)}" opacity="0" style="pointer-events:none"><animate attributeName="cy" from="${top.toFixed(1)}" to="${up.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.95;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></ellipse>`;
    });
    g += hotLineGlow('1.4s', '4.5', '.25;1;.25');
    return g;
  }

  if (style === 'ember') {
    const minY = Math.min(...hotP.map((p) => (isBar ? Y(p.p) : lineBar(p).y)));
    const bandH = Math.max(18, (base - minY) * 0.42);
    g += `<defs>${hotClip('hotec')}
      <linearGradient id="hoteb" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="${peakCol}" stop-opacity=".72"/><stop offset=".55" stop-color="#ff8c42" stop-opacity=".42"/><stop offset="1" stop-color="#ffd166" stop-opacity=".18"/>
      </linearGradient>
      <linearGradient id="hotew" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${(base + bandH).toFixed(1)}">
        <stop offset="0" stop-color="#ffd166" stop-opacity="0"/><stop offset=".45" stop-color="#ff9b54" stop-opacity=".68"/><stop offset="1" stop-color="${peakCol}" stop-opacity="0"/>
        <animate attributeName="y1" values="${base};${(minY - bandH).toFixed(1)}" dur="2.9s" repeatCount="indefinite"/>
        <animate attributeName="y2" values="${(base + bandH).toFixed(1)};${minY.toFixed(1)}" dur="2.9s" repeatCount="indefinite"/>
      </linearGradient></defs>
      <g clip-path="url(#hotec)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hoteb)" opacity=".2"><animate attributeName="opacity" values=".16;.52;.16" dur="3.1s" repeatCount="indefinite"/></rect>
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotew)"/>
      </g>`;
    hotP.forEach((p, i) => {
      if (i % (mode === '24' ? 2 : 4)) return;
      const x = Math.max(0, X(p.t));
      const w = Math.max(0.5, Math.min(W, X(p.e)) - x - (isBar ? bgap(p) : 0));
      const top = isBar ? Y(p.p) : lineBar(p).y;
      const cx0 = x + w * (0.25 + hr() * 0.5);
      const drift = (hr() - 0.5) * 16;
      const r = 2 + hr() * 2;
      const dur = (2.6 + hr() * 1.6).toFixed(2);
      const delay = (hr() * 2.4).toFixed(2);
      const up = Math.max(2, top - H * (0.16 + hr() * 0.14));
      g += `<ellipse cx="${cx0.toFixed(1)}" cy="${top.toFixed(1)}" rx="${(r / sx).toFixed(2)}" ry="${(r / sy).toFixed(2)}" fill="${i % 2 ? '#ffd166' : colOf(p)}" opacity="0" style="pointer-events:none"><animate attributeName="cy" from="${top.toFixed(1)}" to="${up.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="cx" values="${cx0.toFixed(1)};${(cx0 + drift).toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.65;.35;0" keyTimes="0;.2;.7;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></ellipse>`;
    });
    g += hotLineGlow('2.4s', '5', '.25;.85;.25');
    return g;
  }

  if (style === 'beacon') {
    const minY = Math.min(...hotP.map((p) => (isBar ? Y(p.p) : lineBar(p).y)));
    const scanH = Math.max(10, (base - minY) * 0.22);
    g += `<defs>${hotClip('hotbc')}
      <linearGradient id="hotsc" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${(base + scanH).toFixed(1)}">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="${peakCol}" stop-opacity=".68"/><stop offset="1" stop-color="${peakCol}" stop-opacity="0"/>
        <animate attributeName="y1" values="${base};${(minY - scanH).toFixed(1)};${(minY - scanH).toFixed(1)}" keyTimes="0;.78;1" dur="2.4s" repeatCount="indefinite"/>
        <animate attributeName="y2" values="${(base + scanH).toFixed(1)};${minY.toFixed(1)};${minY.toFixed(1)}" keyTimes="0;.78;1" dur="2.4s" repeatCount="indefinite"/>
      </linearGradient></defs>
      <g clip-path="url(#hotbc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotsc)"/>
        <rect x="0" y="${base}" width="${W}" height="2.4" fill="#fff" opacity=".88">
          <animate attributeName="y" values="${base};${minY.toFixed(1)};${minY.toFixed(1)}" keyTimes="0;.78;1" dur="2.4s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values="0;.95;.95;0;0" keyTimes="0;.08;.7;.78;1" dur="2.4s" repeatCount="indefinite"/>
        </rect>
      </g>`;
    for (const r of hotRuns) {
      const peak = r.reduce((m, p) => (p.p > m.p ? p : m), r[0]);
      const cx = X((peak.t + peak.e) / 2);
      const cy = isBar ? Y(peak.p) : lineBar(peak).y;
      const rc = colOf(peak);
      const r0 = 3;
      const r1 = 15;
      g += `<g style="pointer-events:none">${[0, 1.1].map((off) => `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r0 / sx).toFixed(2)}" ry="${(r0 / sy).toFixed(2)}" fill="none" stroke="${rc}" stroke-width="1.8" vector-effect="non-scaling-stroke" opacity="0"><animate attributeName="rx" values="${(r0 / sx).toFixed(2)};${(r1 / sx).toFixed(2)}" dur="2.2s" begin="${off}s" repeatCount="indefinite"/><animate attributeName="ry" values="${(r0 / sy).toFixed(2)};${(r1 / sy).toFixed(2)}" dur="2.2s" begin="${off}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".95;0" dur="2.2s" begin="${off}s" repeatCount="indefinite"/></ellipse>`).join('')}
        <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(3 / sx).toFixed(2)}" ry="${(3 / sy).toFixed(2)}" fill="#fff" stroke="${rc}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></g>`;
    }
    g += hotLineGlow('2.2s', '3.8', '.35;.95;.35');
    return g;
  }

  if (style === 'electric') {
    g += `<defs>${hotClip('hotelc')}
      <linearGradient id="hotef" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff8d6" stop-opacity=".85"/><stop offset=".35" stop-color="${peakCol}" stop-opacity=".7"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".08"/>
      </linearGradient></defs>
      <g clip-path="url(#hotelc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotef)" opacity="0">
          <animate attributeName="opacity" values="0;.9;.12;.78;0;0" keyTimes="0;.06;.11;.17;.26;1" dur="2.7s" repeatCount="indefinite"/>
        </rect>
      </g>`;
    for (const r of hotRuns) {
      const picks = r.length <= 2 ? [r[0]] : [r[Math.floor(r.length * 0.2)], r[Math.floor(r.length * 0.5)], r[Math.floor(r.length * 0.8)]];
      picks.forEach((p, idx) => {
        const cx = X((p.t + p.e) / 2);
        const top = isBar ? Y(p.p) : lineBar(p).y;
        const dx = 5.2 / sx;
        const dy = 7.2 / sy;
        const bolt = `M${(cx - dx * 0.65).toFixed(1)} ${Math.max(1, top - dy * 2.2).toFixed(1)}L${(cx + dx * 0.55).toFixed(1)} ${Math.max(2, top - dy * 1.1).toFixed(1)}L${(cx - dx * 0.25).toFixed(1)} ${Math.max(2, top - dy * 0.95).toFixed(1)}L${(cx + dx * 0.7).toFixed(1)} ${Math.max(3, top - 0.5).toFixed(1)}`;
        const delay = (idx * 0.8 + hr() * 0.35).toFixed(2);
        g += `<path d="${bolt}" fill="none" stroke="${idx % 2 ? '#fff4b8' : colOf(p)}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;1;.15;.95;0;0" keyTimes="0;.07;.14;.22;.34;1" dur="2.4s" begin="${delay}s" repeatCount="indefinite"/></path>`;
      });
    }
    g += hotLineGlow('2.7s', '4.2', '.2;.95;.25;.9;.2;.2');
    return g;
  }

  if (style === 'hazard') {
    g += `<defs>${hotClip('hothzc')}
      <pattern id="hothzp" width="22" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <rect width="10" height="16" fill="#fff" opacity=".26"/>
        <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="22 0" dur="1.8s" repeatCount="indefinite" additive="sum"/>
      </pattern>
      <linearGradient id="hothzg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".06"/></linearGradient></defs>
      <g clip-path="url(#hothzc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hothzg)"/>
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hothzp)"/>
      </g>`;
    hotP.forEach((p) => {
      if (!isBar) return;
      const x = Math.max(0, X(p.t));
      const w = Math.max(0.5, Math.min(W, X(p.e)) - x - bgap(p));
      const top = Y(p.p);
      g += `<rect x="${x.toFixed(2)}" y="${Math.max(1, top - 1).toFixed(1)}" width="${w.toFixed(2)}" height="2.4" rx="1" fill="#fff" opacity=".75" style="pointer-events:none"><animate attributeName="opacity" values=".35;.95;.35" dur="1.8s" repeatCount="indefinite"/></rect>`;
    });
    g += hotLineGlow('1.8s', '4', '.35;.95;.35');
    return g;
  }

  if (style === 'lava') {
    const minY = Math.min(...hotP.map((p) => (isBar ? Y(p.p) : lineBar(p).y)));
    const minX = Math.min(...hotP.map((p) => Math.max(0, X(p.t))));
    const maxX = Math.max(...hotP.map((p) => Math.min(W, X(p.e))));
    const seg = Math.max(38, (maxX - minX) * 0.45);
    const midY = minY + (base - minY) * 0.45;
    const lavaWave = (y0, amp) => {
      let p = `M${(minX - seg * 2).toFixed(1)} ${y0.toFixed(1)}`;
      for (let x = minX - seg * 2; x <= maxX + seg * 2; x += seg) {
        p += `Q${(x + seg * 0.25).toFixed(1)} ${(y0 - amp).toFixed(1)} ${(x + seg * 0.5).toFixed(1)} ${y0.toFixed(1)}T${(x + seg).toFixed(1)} ${y0.toFixed(1)}`;
      }
      return `${p}L${(maxX + seg * 3).toFixed(1)} ${base}L${(minX - seg * 2).toFixed(1)} ${base}Z`;
    };
    g += `<defs>${hotClip('hotlvc')}
      <linearGradient id="hotlv1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd166" stop-opacity=".75"/><stop offset=".5" stop-color="#ff6b35" stop-opacity=".55"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".2"/></linearGradient>
      <linearGradient id="hotlv2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a6" stop-opacity=".55"/><stop offset="1" stop-color="#ff4d6d" stop-opacity=".15"/></linearGradient></defs>
      <g clip-path="url(#hotlvc)" style="pointer-events:none">
        <path d="${lavaWave(midY, 7)}" fill="url(#hotlv1)"><animateTransform attributeName="transform" type="translate" from="0 0" to="${seg.toFixed(1)} 0" dur="3.6s" repeatCount="indefinite"/></path>
        <path d="${lavaWave(midY + 12, 5)}" fill="url(#hotlv2)"><animateTransform attributeName="transform" type="translate" from="${seg.toFixed(1)} 0" to="0 0" dur="5.0s" repeatCount="indefinite"/></path>
      </g>`;
    g += hotLineGlow('2.8s', '4.8', '.3;.95;.3');
    return g;
  }

  if (style === 'laser') {
    const minY = Math.min(...hotP.map((p) => (isBar ? Y(p.p) : lineBar(p).y)));
    g += `<defs>${hotClip('hotlsc')}
      <linearGradient id="hotlsbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${peakCol}" stop-opacity=".34"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".04"/></linearGradient></defs>
      <g clip-path="url(#hotlsc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotlsbg)"/>
        <rect x="0" y="${base}" width="${W}" height="2" fill="#fff" opacity=".95"><animate attributeName="y" values="${base};${minY.toFixed(1)};${base}" dur="2.6s" repeatCount="indefinite"/></rect>
        <rect x="0" y="${minY.toFixed(1)}" width="${W}" height="1.8" fill="#ffd166" opacity=".88"><animate attributeName="y" values="${minY.toFixed(1)};${base};${minY.toFixed(1)}" dur="2.6s" repeatCount="indefinite"/></rect>
      </g>`;
    for (const r of hotRuns) {
      const peak = r.reduce((m, p) => (p.p > m.p ? p : m), r[0]);
      const cx = X((peak.t + peak.e) / 2);
      const cy = isBar ? Y(peak.p) : lineBar(peak).y;
      const rw = 8 / sx;
      const rh = 8 / sy;
      g += `<g style="pointer-events:none" stroke="#fff" stroke-width="1.4" vector-effect="non-scaling-stroke" opacity=".85">
        <line x1="${(cx - rw).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + rw).toFixed(1)}" y2="${cy.toFixed(1)}"><animate attributeName="opacity" values=".3;1;.3" dur="1.3s" repeatCount="indefinite"/></line>
        <line x1="${cx.toFixed(1)}" y1="${Math.max(1, cy - rh).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + rh).toFixed(1)}"><animate attributeName="opacity" values=".3;1;.3" dur="1.3s" repeatCount="indefinite"/></line>
      </g>`;
    }
    g += hotLineGlow('1.3s', '3.5', '.3;1;.3');
    return g;
  }

  if (style === 'heartbeat') {
    g += `<defs>${hotClip('hothbc')}
      <linearGradient id="hothbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="${peakCol}" stop-opacity=".75"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".08"/></linearGradient></defs>
      <g clip-path="url(#hothbc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hothbg)" opacity="0">
          <animate attributeName="opacity" values="0;.88;.12;.65;0;0" keyTimes="0;.1;.2;.3;.44;1" dur="2.2s" repeatCount="indefinite"/>
        </rect>
      </g>`;
    g += hotLineGlow('2.2s', '4.8', '.2;.98;.3;.8;.2;.2');
    return g;
  }

  if (style === 'flame') {
    g += `<defs>${hotClip('hotflc')}
      <linearGradient id="hotflb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${peakCol}" stop-opacity=".55"/><stop offset=".6" stop-color="#ff8c42" stop-opacity=".42"/><stop offset="1" stop-color="#ffe066" stop-opacity=".28"/></linearGradient>
      <linearGradient id="hotflt" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb347" stop-opacity=".85"/><stop offset=".5" stop-color="${peakCol}" stop-opacity=".55"/><stop offset="1" stop-color="${peakCol}" stop-opacity="0"/></linearGradient></defs>
      <g clip-path="url(#hotflc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotflb)" opacity=".3"><animate attributeName="opacity" values=".22;.62;.22" dur="2.0s" repeatCount="indefinite"/></rect>
      </g>`;
    hotP.forEach((p, i) => {
      if (i % (mode === '24' ? 1 : 3)) return;
      const x = Math.max(0, X(p.t));
      const w = Math.max(0.5, Math.min(W, X(p.e)) - x - (isBar ? bgap(p) : 0));
      const cx = x + w * 0.5;
      const top = isBar ? Y(p.p) : lineBar(p).y;
      const fw = Math.max(3.5 / sx, w * 0.44);
      const fh = H * (0.14 + hr() * 0.14);
      const sway = (hr() - 0.5) * 6;
      const dur = (1.5 + hr() * 1.1).toFixed(2);
      const delay = (hr() * 1.5).toFixed(2);
      const d = `M${(cx - fw).toFixed(1)} ${(top + 1).toFixed(1)}Q${(cx - fw * 0.4 + sway).toFixed(1)} ${(top - fh * 0.5).toFixed(1)} ${(cx + sway).toFixed(1)} ${Math.max(1, top - fh).toFixed(1)}Q${(cx + fw * 0.4 + sway).toFixed(1)} ${(top - fh * 0.5).toFixed(1)} ${(cx + fw).toFixed(1)} ${(top + 1).toFixed(1)}Z`;
      g += `<path d="${d}" fill="url(#hotflt)" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;.88;.45;0" keyTimes="0;.3;.7;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 2;0 -4;0 -8" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></path>`;
    });
    g += hotLineGlow('1.8s', '4.5', '.3;.95;.3');
    return g;
  }

  if (style === 'pulse') {
    g += `<defs>${hotClip('hotpc')}
      <linearGradient id="hotpg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${peakCol}" stop-opacity=".52"/><stop offset="1" stop-color="${peakCol}" stop-opacity=".04"/>
      </linearGradient></defs>
      <g clip-path="url(#hotpc)" style="pointer-events:none">
        <rect x="0" y="0" width="${W}" height="${base}" fill="url(#hotpg)" opacity=".1">
          <animate attributeName="opacity" values=".08;.62;.08" dur="3.4s" repeatCount="indefinite"/>
        </rect>
      </g>`;
    g += hotLineGlow('3.4s', '3.6', '.25;.75;.25');
    return g;
  }

  return '';
}

/** Render line-chart motion overlay (comet, plasma, flow, stars, pulse, or off). */
export function renderLineFx({ style, fut, W, H, base, sx, sy, X, Y, line, cG, cW, cB, calm }) {
  if (fut.length <= 2 || calm || style === 'off') return '';
  const fd = line(fut);
  const xs = X((fut[0].t + fut[0].e) / 2);
  const xe = X((fut[fut.length - 1].t + fut[fut.length - 1].e) / 2);

  if (style === 'pulse') {
    return `<path d="${fd}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".08" style="pointer-events:none"><animate attributeName="opacity" values=".04;.26;.04" dur="3.8s" repeatCount="indefinite"/></path>`;
  }

  if (style === 'flow') {
    const tail = Math.max(120, (xe - xs) * 0.34);
    const minY = Math.min(...fut.map((p) => Y(p.p)));
    return `<defs>
      <linearGradient id="lnfl" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        <animate attributeName="x1" values="${(xs - tail).toFixed(1)};${xe.toFixed(1)}" dur="6.4s" repeatCount="indefinite"/>
        <animate attributeName="x2" values="${xs.toFixed(1)};${(xe + tail).toFixed(1)}" dur="6.4s" repeatCount="indefinite"/>
      </linearGradient>
      <linearGradient id="lnflg" gradientUnits="userSpaceOnUse" x1="0" y1="${minY.toFixed(1)}" x2="0" y2="${base}">
        <stop offset="0" stop-color="${cW}" stop-opacity=".46"/><stop offset="1" stop-color="${cW}" stop-opacity="0"/>
      </linearGradient>
      <mask id="lnflm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${base}"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#lnfl)"/></mask>
      <clipPath id="lnflc"><path d="${fd}L${xe.toFixed(1)} ${base}L${xs.toFixed(1)} ${base}Z"/></clipPath></defs>
      <g clip-path="url(#lnflc)" style="pointer-events:none"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#lnflg)" mask="url(#lnflm)"/></g>
      <path d="${fd}" fill="none" stroke="url(#lnfl)" stroke-width="3.2" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".55" style="pointer-events:none"/>`;
  }

  if (style === 'plasma') {
    const tail = Math.max(70, (xe - xs) * 0.2);
    const lo = fut.reduce((m, p) => (p.p < m.p ? p : m));
    const hi = fut.reduce((m, p) => (p.p > m.p ? p : m));
    let g = `<defs>
      <linearGradient id="lnp1" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0">
        <stop offset="0" stop-color="${cG}" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="${cG}" stop-opacity="0"/>
        <animate attributeName="x1" values="${(xs - tail).toFixed(1)};${xe.toFixed(1)}" dur="4.4s" repeatCount="indefinite"/>
        <animate attributeName="x2" values="${xs.toFixed(1)};${(xe + tail).toFixed(1)}" dur="4.4s" repeatCount="indefinite"/>
      </linearGradient>
      <linearGradient id="lnp2" gradientUnits="userSpaceOnUse" x1="${xe}" y1="0" x2="${xe + tail}" y2="0">
        <stop offset="0" stop-color="${cB}" stop-opacity="0"/><stop offset=".4" stop-color="#ffd166" stop-opacity=".9"/><stop offset="1" stop-color="${cB}" stop-opacity="0"/>
        <animate attributeName="x1" values="${xe.toFixed(1)};${(xs - tail).toFixed(1)}" dur="5.6s" repeatCount="indefinite"/>
        <animate attributeName="x2" values="${(xe + tail).toFixed(1)};${xs.toFixed(1)}" dur="5.6s" repeatCount="indefinite"/>
      </linearGradient></defs>
      <path d="${fd}" fill="none" stroke="url(#lnp1)" stroke-width="4.5" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".75" style="pointer-events:none"/>
      <path d="${fd}" fill="none" stroke="url(#lnp2)" stroke-width="3.2" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".75" style="pointer-events:none"/>`;
    for (const [p, col] of [[lo, cG], [hi, cB]]) {
      if (hi.p - lo.p < 0.05) break;
      const cx = X((p.t + p.e) / 2), cy = Y(p.p);
      g += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(4 / sx).toFixed(2)}" ry="${(4 / sy).toFixed(2)}" fill="${col}" stroke="#fff" stroke-width="1.4" vector-effect="non-scaling-stroke" style="pointer-events:none"><animate attributeName="opacity" values=".5;1;.5" dur="1.8s" repeatCount="indefinite"/></ellipse>`;
    }
    return g;
  }

  if (style === 'stars') {
    const tail = Math.max(55, (xe - xs) * 0.14);
    const lo = fut.reduce((m, p) => (p.p < m.p ? p : m));
    const hi = fut.reduce((m, p) => (p.p > m.p ? p : m));
    let g = `<defs><linearGradient id="lnst" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      <animate attributeName="x1" values="${(xs - tail).toFixed(1)};${xe.toFixed(1)};${xe.toFixed(1)}" keyTimes="0;.38;1" dur="5.2s" repeatCount="indefinite"/>
      <animate attributeName="x2" values="${xs.toFixed(1)};${(xe + tail).toFixed(1)};${(xe + tail).toFixed(1)}" keyTimes="0;.38;1" dur="5.2s" repeatCount="indefinite"/>
    </linearGradient></defs>
    <path d="${fd}" fill="none" stroke="url(#lnst)" stroke-width="6" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".25" style="pointer-events:none"/>
    <path d="${fd}" fill="none" stroke="url(#lnst)" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity="1" style="pointer-events:none"/>`;
    for (const [p, col, off] of [[lo, cG, 0], [hi, cB, 1.3]]) {
      if (hi.p - lo.p < 0.05) break;
      const cx = X((p.t + p.e) / 2), cy = Y(p.p);
      g += `<path d="${starPath(cx, cy, 8 / sx, 8 / sy)}" fill="${col}" opacity=".2" style="pointer-events:none"><animate attributeName="opacity" values=".2;1;.2" dur="2.6s" begin="${off}s" repeatCount="indefinite"/></path>
        <path d="${starPath(cx, cy, 4.5 / sx, 4.5 / sy)}" fill="#fff" opacity=".6" style="pointer-events:none"><animate attributeName="opacity" values=".4;1;.4" dur="2.6s" begin="${off}s" repeatCount="indefinite"/></path>`;
    }
    return g;
  }

  // Default: comet
  const tail = Math.max(60, (xe - xs) * 0.16);
  const dur = Math.max(6, Math.min(14, fut.length / 10)).toFixed(1);
  const sweep = (a, b) =>
    `<animate attributeName="x1" values="${(xs - tail + a).toFixed(1)};${(xe + b).toFixed(1)};${(xe + b).toFixed(1)}" keyTimes="0;.8;1" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x2" values="${(xs + a).toFixed(1)};${(xe + tail + b).toFixed(1)};${(xe + tail + b).toFixed(1)}" keyTimes="0;.8;1" dur="${dur}s" repeatCount="indefinite"/>`;
  let g = `<defs><linearGradient id="cm" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>${sweep(0, 0)}</linearGradient>
    <linearGradient id="sh" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>${sweep(-tail * 0.3, -tail * 0.3)}</linearGradient>
    <linearGradient id="shg" gradientUnits="userSpaceOnUse" x1="0" y1="${Math.min(...fut.map((p) => Y(p.p))).toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${cW}" stop-opacity=".42"/><stop offset="1" stop-color="${cW}" stop-opacity="0"/></linearGradient>
    <mask id="shm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${base}"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#sh)"/></mask>
    <clipPath id="arc"><path d="${fd}L${xe.toFixed(1)} ${base}L${xs.toFixed(1)} ${base}Z"/></clipPath></defs>
    <g clip-path="url(#arc)" style="pointer-events:none"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#shg)" mask="url(#shm)"/></g>
    ${[[9, 0.12], [5.5, 0.28], [2.6, 1]].map(([w, o]) => `<path d="${fd}" fill="none" stroke="url(#cm)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="${o}" style="pointer-events:none"/>`).join('')}`;
  const lo = fut.reduce((m, p) => (p.p < m.p ? p : m));
  const hi = fut.reduce((m, p) => (p.p > m.p ? p : m));
  for (const [p, col, k] of [[lo, cG, 0], [hi, cB, 1]]) {
    if (hi.p - lo.p < 0.05) break;
    const cx = X((p.t + p.e) / 2);
    const cy = Y(p.p);
    const r0 = 3;
    const r1 = 13;
    const d2 = 2.6;
    const b2 = (k * 1.3).toFixed(1);
    g += `<g style="pointer-events:none">${[0, d2 / 2].map((off) => `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r0 / sx).toFixed(2)}" ry="${(r0 / sy).toFixed(2)}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke" opacity="0"><animate attributeName="rx" values="${(r0 / sx).toFixed(2)};${(r1 / sx).toFixed(2)}" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="ry" values="${(r0 / sy).toFixed(2)};${(r1 / sy).toFixed(2)}" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/></ellipse>`).join('')}
      <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(3.2 / sx).toFixed(2)}" ry="${(3.2 / sy).toFixed(2)}" fill="${col}" stroke="#fff" stroke-width="1.2" vector-effect="non-scaling-stroke"/></g>`;
  }
  return g;
}

/** Build a synthetic power-save preview plan when animation_preview is enabled and no real plan is visible. */
export function buildPreviewPowerSave(pts, now) {
  const fut = pts.filter((p) => p.e > now);
  if (fut.length < 3) return null;
  const peakIdx = fut.reduce((bi, p, i) => (p.p > fut[bi].p ? i : bi), 0);
  const startIdx = Math.max(0, Math.min(fut.length - 3, peakIdx - 1));
  const endIdx = Math.min(fut.length - 1, startIdx + Math.max(2, Math.min(8, Math.round(fut.length * 0.2))));
  const t = Math.max(now - 9e5, fut[startIdx].t);
  const e = fut[endIdx].e;
  const third = (e - t) / 3;
  return {
    id: 'preview:sparetilstand',
    name: 'Sparetilstand (eksempel)',
    icon: 'leaf',
    blocks: [{ t, e }],
    runs: [{ t, e }],
    lv: [
      { t, e: t + third, n: 'let' },
      { t: t + third, e: t + third * 2, n: 'mellem' },
      { t: t + third * 2, e, n: 'fuld' },
    ],
    col: { let: '#50d6a0', mellem: '#f0b45a', fuld: '#ff7a8a' },
    lvName: (n) => ({ let: 'Let', mellem: 'Mellem', fuld: 'Høj' }[n] || n),
    preview: true,
  };
}

/** Additional CSS for the selectable badge, "now" marker and 11 power-save visual styles. */
export const ANIM_CSS = `
/* Hot badge variations */
.pc .band.hot.hot-ember span,.pc .band.hot.hot-lava span,.pc .band.hot.hot-flame span{animation:hotEmber 2.6s ease-in-out infinite}
@keyframes hotEmber{50%{box-shadow:0 0 20px 2px color-mix(in srgb,var(--bad) 80%,#ffb347);filter:brightness(1.12)}}
.pc .band.hot.hot-beacon span,.pc .band.hot.hot-laser span{box-shadow:0 0 0 1px rgba(255,255,255,.55),0 0 14px -1px var(--bad);animation:hotBeacon 2.2s ease-out infinite}
@keyframes hotBeacon{0%{box-shadow:0 0 0 1px rgba(255,255,255,.55),0 0 0 0 color-mix(in srgb,var(--bad) 75%,transparent)}70%{box-shadow:0 0 0 1px rgba(255,255,255,.55),0 0 0 10px transparent}100%{box-shadow:0 0 0 1px rgba(255,255,255,.55),0 0 0 0 transparent}}
.pc .band.hot.hot-electric span{animation:hotElec 2.7s linear infinite}
@keyframes hotElec{0%,26%,100%{box-shadow:0 0 12px -2px var(--bad);filter:none}6%,17%{box-shadow:0 0 18px 2px #fff2b2,0 0 24px 1px var(--bad);filter:brightness(1.22)}11%{filter:brightness(.95)}}
.pc .band.hot.hot-hazard span{box-shadow:0 0 0 1px rgba(255,255,255,.45),0 0 12px -2px var(--bad);animation:hotSoft 2.2s ease-in-out infinite}
.pc .band.hot.hot-heartbeat span{animation:hotBeat 2.2s ease-out infinite}
@keyframes hotBeat{0%,44%,100%{transform:translateX(-50%) scale(1)}10%{transform:translateX(-50%) scale(1.09);box-shadow:0 0 20px 2px var(--bad)}20%{transform:translateX(-50%) scale(1)}30%{transform:translateX(-50%) scale(1.06);box-shadow:0 0 16px 1px var(--bad)}}
.pc .band.hot.hot-pulse span{animation:hotSoft 3.4s ease-in-out infinite}
@keyframes hotSoft{50%{box-shadow:0 0 16px 0 color-mix(in srgb,var(--bad) 75%,transparent)}}
.pc .band.hot.hot-off span{animation:none}

/* "Now" marker styles */
.pc .now.now-radar{width:1.5px;background:linear-gradient(to bottom,transparent,color-mix(in srgb,var(--acc) 75%,var(--ink)) 40%,color-mix(in srgb,var(--acc) 55%,var(--ink)));box-shadow:0 0 10px color-mix(in srgb,var(--acc) 55%,transparent)}
.pc .nd.now-radar{animation:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--acc) 70%,transparent)}
.pc .nd.now-radar::before,.pc .nd.now-radar::after{content:"";position:absolute;inset:-2px;border-radius:50%;border:1.8px solid var(--acc);animation:ppsRing 2.2s ease-out infinite}
.pc .nd.now-radar::after{animation-delay:1.1s}
.pc .nd.now-glow{animation:nowGlow 3s ease-in-out infinite}
@keyframes nowGlow{0%,100%{box-shadow:0 0 8px 1px color-mix(in srgb,var(--acc) 45%,transparent)}50%{box-shadow:0 0 18px 4px color-mix(in srgb,var(--acc) 85%,transparent)}}
.pc .nd.now-static{animation:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--ink) 28%,transparent)}

/* Power-save visual styles on .ppo */
.ppo.pps-minimal .ppb.ppsv{background:none}
.ppo.pps-minimal .ppb.ppsv::after{height:2.5px;box-shadow:none;opacity:.92}
.ppo.pps-minimal .ppm:not(.ppmc) span{width:14px;height:14px;box-shadow:0 0 0 1.5px rgba(255,255,255,.85),0 1px 4px rgba(0,0,0,.4)}
.ppo.pps-minimal .ppm:not(.ppmc) span svg{width:8.5px;height:8.5px}
.ppo.pps-minimal .ppm:not(.ppmc){width:14px;height:14px;bottom:4px}

.ppo.pps-flow .ppb.ppsv{overflow:hidden;background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 24%,transparent),transparent 36%)}
.ppo.pps-flow .ppb.ppsv::after{height:5px;box-shadow:0 0 0 1px rgba(10,12,18,.5),0 0 12px color-mix(in srgb,var(--lvc) 75%,transparent)}
.ppo.pps-flow .ppb.ppsv .ppsf{position:absolute;left:0;right:0;bottom:0;height:5px;overflow:hidden;z-index:2}
.ppo.pps-flow .ppb.ppsv .ppsf::before{content:"";position:absolute;top:0;bottom:0;left:-45%;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent);animation:ppsFlow 2.6s linear infinite}
.ppo.pps-flow .ppb.ppsv .ppsd{position:absolute;bottom:4px;width:4px;height:4px;border-radius:50%;background:color-mix(in srgb,var(--lvc) 55%,#fff);box-shadow:0 0 6px var(--lvc);opacity:0;animation:ppsRise 3.2s ease-out infinite}
.ppo.pps-flow .ppm:not(.ppmc) span{animation:ppsIconGlow 2.4s ease-in-out infinite}
@keyframes ppsFlow{to{left:100%}}
@keyframes ppsRise{0%{transform:translateY(0) scale(.7);opacity:0}18%{opacity:.85}80%{opacity:.45}100%{transform:translateY(-36px) scale(1.1);opacity:0}}
@keyframes ppsIconGlow{50%{box-shadow:0 0 0 2px rgba(255,255,255,.95),0 0 0 4px color-mix(in srgb,var(--lvc) 55%,transparent),0 0 14px var(--lvc)}}

.ppo.pps-aurora .ppb.ppsv{background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 30%,transparent),color-mix(in srgb,var(--lvc) 9%,transparent) 52%,transparent 82%);animation:ppsAura 4.4s ease-in-out infinite}
.ppo.pps-aurora .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.45),0 0 14px 1px color-mix(in srgb,var(--lvc) 75%,transparent)}
.ppo.pps-aurora .ppm:not(.ppmc)::before{content:"";position:absolute;inset:-2px;border-radius:50%;border:2px solid var(--lvc);animation:ppsRing 2.4s ease-out infinite}
.ppo.pps-aurora .ppm:not(.ppmc){animation:ppsFloat 3.6s ease-in-out infinite}
@keyframes ppsAura{50%{filter:brightness(1.22)}}
@keyframes ppsRing{0%{transform:scale(1);opacity:.85}100%{transform:scale(2.1);opacity:0}}
@keyframes ppsFloat{50%{transform:translate(-50%,-2.5px)}}

.ppo.pps-zone .ppb.ppsv{background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--lvc) 13%,transparent) 0 4px,transparent 4px 10px),linear-gradient(to top,color-mix(in srgb,var(--lvc) 20%,transparent),color-mix(in srgb,var(--lvc) 4%,transparent) 70%,color-mix(in srgb,var(--lvc) 12%,transparent));box-shadow:inset 0 2px 0 color-mix(in srgb,var(--lvc) 85%,transparent)}
.ppo.pps-zone .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 10px color-mix(in srgb,var(--lvc) 70%,transparent)}
.ppo .ppz-lbl{position:absolute;top:4px;left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:4px;padding:1.5px 7px;border-radius:99px;font-size:8.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#fff;white-space:nowrap;background:color-mix(in srgb,var(--lvc) 62%,rgba(10,12,18,.84));box-shadow:0 0 0 1px rgba(255,255,255,.5),0 2px 8px rgba(0,0,0,.45)}
.ppo .ppz-lbl svg{width:9px;height:9px}
.ppo.pps-zone .ppm:not(.ppmc) span{animation:ppsIconGlow 2.8s ease-in-out infinite}

.ppo.pps-wave .ppb.ppsv{overflow:hidden;background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 24%,transparent),transparent 46%)}
.ppo.pps-wave .ppb.ppsv::before{content:"";position:absolute;left:0;right:0;bottom:0;height:52%;border-top:1.5px solid color-mix(in srgb,var(--lvc) 80%,#fff);background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 48%,transparent),color-mix(in srgb,var(--lvc) 12%,transparent) 60%,transparent);transform-origin:bottom;animation:ppsWave 3.2s ease-out infinite}
.ppo.pps-wave .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.5),0 0 12px color-mix(in srgb,var(--lvc) 80%,transparent)}
.ppo.pps-wave .ppm:not(.ppmc)::before{content:"";position:absolute;inset:-2px;border-radius:50%;border:1.8px solid var(--lvc);animation:ppsRing 3.2s ease-out infinite}
@keyframes ppsWave{0%{transform:translateY(35%) scaleY(.35);opacity:0}20%{opacity:.92}78%{opacity:.65}100%{transform:translateY(-68%) scaleY(1.05);opacity:0}}

.ppo.pps-rails .ppb.ppsv{overflow:hidden;background:linear-gradient(to bottom,color-mix(in srgb,var(--lvc) 18%,transparent),transparent 22%,transparent 78%,color-mix(in srgb,var(--lvc) 20%,transparent))}
.ppo.pps-rails .ppb.ppsv::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--lvc);box-shadow:0 0 10px var(--lvc)}
.ppo.pps-rails .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.5),0 0 12px var(--lvc)}
.ppo.pps-rails .ppb.ppsv .ppsf{position:absolute;left:0;right:0;bottom:0;height:4px;overflow:hidden;z-index:2}
.ppo.pps-rails .ppb.ppsv .ppsf::before,.ppo.pps-rails .ppb.ppsv .ppsr::before{content:"";position:absolute;top:0;bottom:0;left:-45%;width:45%;background:linear-gradient(90deg,transparent,#fff,transparent);animation:ppsFlow 2.2s linear infinite}
.ppo.pps-rails .ppb.ppsv .ppsr{position:absolute;left:0;right:0;top:0;height:3px;overflow:hidden;z-index:2}
.ppo.pps-rails .ppm:not(.ppmc) span{animation:ppsIconGlow 2s ease-in-out infinite}

.ppo.pps-leaves .ppb.ppsv{overflow:hidden;background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 22%,transparent),transparent 38%)}
.ppo.pps-leaves .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.5),0 0 10px color-mix(in srgb,var(--lvc) 70%,transparent)}
.ppo.pps-leaves .ppb.ppsv .ppsl-m{position:absolute;bottom:5px;width:6px;height:4px;border-radius:6px 1px 6px 1px;background:color-mix(in srgb,var(--lvc) 72%,#fff);box-shadow:0 0 6px var(--lvc);opacity:0;animation:ppsLeaf 3.6s ease-in-out infinite}
.ppo.pps-leaves .ppm:not(.ppmc){animation:ppsSway 3.4s ease-in-out infinite}
@keyframes ppsLeaf{0%{transform:translate(0,0) rotate(-20deg) scale(.7);opacity:0}20%{opacity:.92}75%{opacity:.55}100%{transform:translate(10px,-42px) rotate(35deg) scale(1.05);opacity:0}}
@keyframes ppsSway{0%,100%{transform:translateX(-50%) rotate(-5deg)}50%{transform:translateX(-50%) rotate(5deg)}}

.ppo.pps-glass .ppb.ppsv{overflow:hidden;background:linear-gradient(180deg,color-mix(in srgb,var(--lvc) 16%,rgba(255,255,255,.06)),color-mix(in srgb,var(--lvc) 7%,transparent) 45%,color-mix(in srgb,var(--lvc) 20%,transparent));box-shadow:inset 0 1px 0 rgba(255,255,255,.32)}
.ppo.pps-glass .ppb.ppsv::before{content:"";position:absolute;inset:0;left:-60%;width:55%;background:linear-gradient(105deg,transparent,rgba(255,255,255,.22),transparent);animation:ppsGlass 4.8s ease-in-out infinite}
.ppo.pps-glass .ppb.ppsv::after{height:3.5px;box-shadow:0 0 10px color-mix(in srgb,var(--lvc) 65%,transparent)}
.ppo.pps-glass .ppz-lbl{background:color-mix(in srgb,var(--lvc) 48%,rgba(12,16,24,.78));backdrop-filter:blur(6px)}
.ppo.pps-glass .ppm:not(.ppmc) span{animation:ppsIconGlow 3s ease-in-out infinite}
@keyframes ppsGlass{0%,20%{transform:translateX(0)}70%,100%{transform:translateX(320%)}}

.ppo.pps-frame .ppb.ppsv{background:linear-gradient(to top,color-mix(in srgb,var(--lvc) 18%,transparent),transparent 52%);border-top:1.5px dashed color-mix(in srgb,var(--lvc) 75%,transparent)}
.ppo.pps-frame .ppb.ppsv::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.5),0 0 10px color-mix(in srgb,var(--lvc) 70%,transparent)}
.ppo.pps-frame .ppz-wrap{border-left:2px solid color-mix(in srgb,var(--lvc) 85%,#fff);border-right:2px solid color-mix(in srgb,var(--lvc) 85%,#fff);box-shadow:inset 6px 0 12px -8px var(--lvc),inset -6px 0 12px -8px var(--lvc)}
.ppo.pps-frame .ppm:not(.ppmc)::before{content:"";position:absolute;inset:-2px;border-radius:50%;border:1.8px solid var(--lvc);animation:ppsRing 2.6s ease-out infinite}

.ppo.pps-breathe .ppb.ppsv{overflow:hidden;background:radial-gradient(120% 70% at 50% 100%,color-mix(in srgb,var(--lvc) 38%,transparent),transparent 72%);animation:ppsBreathe 3.8s ease-in-out infinite}
.ppo.pps-breathe .ppb.ppsv::after{height:4.5px;box-shadow:0 0 14px 1px color-mix(in srgb,var(--lvc) 85%,transparent)}
.ppo.pps-breathe .ppb.ppsv .ppsp{position:absolute;bottom:0;left:0;width:16px;height:4.5px;border-radius:4px;background:#fff;box-shadow:0 0 10px 2px var(--lvc);animation:ppsPatrol 3.6s ease-in-out infinite alternate}
.ppo.pps-breathe .ppm:not(.ppmc) span{animation:ppsIconGlow 3.2s ease-in-out infinite}
@keyframes ppsBreathe{50%{opacity:.55}}
@keyframes ppsPatrol{from{left:0}to{left:calc(100% - 16px)}}

@media (prefers-reduced-motion:reduce){
  .pc .band.hot span,.pc .nd,.pc .nd::before,.pc .nd::after,.ppo .ppb.ppsv,.ppo .ppb.ppsv::before,.ppo .ppsf::before,.ppo .ppsr::before,.ppo .ppsd,.ppo .ppsl-m,.ppo .ppsp,.ppo .ppm,.ppo .ppm::before,.ppo .ppm span{animation:none!important}
}

/* Optional on-card animation quick-switcher (enabled via animation_switcher: true) */
.anbar{display:none;flex-direction:column;gap:5px;margin-top:8px;flex:none}
.anbar.on{display:flex}
.anrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.anbtn{appearance:none;border:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:99px;font-size:11px;font-weight:700;line-height:1.2;color:var(--ink);background:color-mix(in srgb,var(--ink) 6%,transparent);box-shadow:inset 0 0 0 1px var(--hair);transition:background .18s,box-shadow .18s,transform .15s}
.anbtn:hover{background:color-mix(in srgb,var(--acc) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc) 45%,transparent)}
.anbtn:active{transform:scale(.97)}
.anbtn.main{background:linear-gradient(180deg,color-mix(in srgb,var(--acc) 22%,transparent),color-mix(in srgb,var(--acc) 8%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc) 42%,transparent)}
.anbtn.main b{color:var(--ink);font-weight:800}.anbtn.main small{color:var(--mut);font-weight:700;font-size:10px}
.anbtn.on{color:#141018;background:var(--acc);box-shadow:0 4px 12px -4px color-mix(in srgb,var(--acc) 75%,transparent)}
.anbtn.on small{color:#141018;opacity:.75}
.anmix{display:none;align-items:center;gap:5px;flex-wrap:wrap}
.anmix.open{display:flex}
.anmix .anbtn{font-size:10.5px;padding:3px 8px;color:var(--mut);font-weight:600}
.anmix .anbtn b{color:var(--ink);font-weight:750}
`;
