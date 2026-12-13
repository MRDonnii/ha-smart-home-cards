// dantherm-studio-svg.js — Ultra-advanced, authentic 2.5D cartoon-illustrated cutaway SVG
// of the real Dantherm HCH5 unit (exact P1/P2/P3/P4 counter-flow exchanger geometry,
// true lower-channel extract bypass with motorized damper & orange actuator under the extract fan,
// slanted top-corner 3D filter cassettes, tilted 3D centrifugal fans, left-side water afterheat coil
// with thermal flow-to-return copper gradient & Shelly pulse ring, X-Ray core view, and Pi/RS485/HAC1 bus).

import { esc } from "./dantherm-studio-model.js";

// ==================== AUTHENTIC DANTHERM HCH5 GEOMETRY (viewBox 1260 x 630) ====================
// Right side = Outside (P1 top-right = Outdoor T1, P4 bottom-right = Exhaust T4, both fans on right)
// Left side  = House + External Water Afterheat (P3 top-left = Extract T3, P2 bottom-left = Supply T2 -> Coil -> T2AH)

export const ROUTE_SUPPLY =
  "M1170,154 C1105,160 1055,176 996,176 H930 Q890,176 856,196 Q810,206 765,214 L650,254 L535,294 Q492,310 470,334 Q452,356 420,356 H112";

export const ROUTE_EXTRACT_CORE =
  "M112,176 H460 Q495,176 535,212 L650,254 L765,296 Q814,316 874,332 C924,336 950,356 996,356 C1055,356 1105,342 1170,334";

// Real HCH5 bypass: Extract (T3) enters top-left, passes the extract filter, then drops down
// BEFORE the exchanger, runs through the full lower bypass channel underneath the core,
// passes straight through the open damper under the lower (extract) fan, and out Exhaust (T4)!
// Supply ALWAYS crosses the exchanger core.
export const ROUTE_EXTRACT_BYPASS =
  "M112,176 H414 Q444,176 444,206 V376 Q444,404 472,404 H844 Q874,404 874,374 V332 C924,336 950,356 996,356 C1055,356 1105,342 1170,334";

const CORE_CORNERS = [
  [544, 162],
  [756, 162],
  [828, 254],
  [756, 346],
  [544, 346],
  [472, 254],
];
const CORE_POINTS = CORE_CORNERS.map(([x, y]) => `${x},${y}`).join(" ");
const CORE_DEPTH = [-24, -20];
const FILTER_DEPTH = [-18, -15];

const pts = (list) => list.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join(" ");

/** Compute visible oblique 2.5D extruded side faces for a convex polygon. */
function prismSides(front, depth) {
  let area = 0;
  front.forEach(([x1, y1], i) => {
    const [x2, y2] = front[(i + 1) % front.length];
    area += x1 * y2 - x2 * y1;
  });
  const turn = area > 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < front.length; i += 1) {
    const a = front[i];
    const b = front[(i + 1) % front.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (turn * (b[1] - a[1])) / len;
    const ny = (-turn * (b[0] - a[0])) / len;
    if (nx * depth[0] + ny * depth[1] < 1) continue;
    const back = ([x, y]) => [x + depth[0], y + depth[1]];
    out.push({ points: pts([a, b, back(b), back(a)]), top: -ny > Math.abs(nx) });
  }
  return out;
}

/** Render a slanted 3D-extruded pleated filter cassette in the top corner of the HCH5. */
function slantedFilter3D(cx, cy, angle, label, slot) {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rect = [
    [-19, -48],
    [19, -48],
    [19, 48],
    [-19, 48],
  ].map(([px, py]) => [cx + px * cos - py * sin, cy + px * sin + py * cos]);

  const sides = prismSides(rect, FILTER_DEPTH)
    .map(
      (f) =>
        `<polygon points="${f.points}" fill="${f.top ? "var(--dt-filter-top)" : "var(--dt-filter-side)"}" stroke="var(--dt-ink)" stroke-width="2" stroke-linejoin="round"/>`
    )
    .join("");

  let zig = "M-12,-38";
  for (let i = 0; i < 6; i += 1) {
    const y1 = -38 + (i + 0.5) * 12.6;
    const y2 = -38 + (i + 1) * 12.6;
    zig += ` L12,${y1.toFixed(1)} L-12,${y2.toFixed(1)}`;
  }

  return `
    <g class="dt-filter dt-filter-${slot}" data-entity-slot="filter_life" style="cursor:pointer">
      ${sides}
      <g transform="translate(${cx},${cy}) rotate(${angle})">
        <rect x="-19" y="-48" width="38" height="96" rx="5" fill="var(--dt-filter-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
        <path d="${zig}" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="-13" y1="-42" x2="13" y2="-42" stroke="rgba(255,255,255,0.55)" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <text class="dt-part-lbl" x="${cx + (slot === "extract" ? -12 : 12)}" y="${cy + 68}" text-anchor="middle">${esc(label)}</text>
    </g>`;
}

/** Render a 3D tilted centrifugal impeller fan (authentic HCH5 right-side fan orientation). */
function tiltedFan3D(cx, cy, uid, role, label, entitySlot) {
  const r = 40;
  const tilt = "matrix(.64 -.13 0 1 0 0)";
  const blade = "M-3.5,-11.5 C2.5,-19.5 7,-26.5 16,-31.5 C18,-27 15.5,-19.5 6,-11 Z";
  const blades = [0, 51.43, 102.86, 154.29, 205.71, 257.14, 308.57]
    .map(
      (a) =>
        `<path d="${blade}" transform="rotate(${a})" fill="url(#${uid}-blade-${role})" stroke="var(--dt-ink)" stroke-width="1.5" stroke-linejoin="round"/>`
    )
    .join("");

  return `
    <g class="dt-fan-wrap dt-fan-${role}" data-entity-slot="${entitySlot}" transform="translate(${cx},${cy})" style="cursor:pointer">
      <!-- Receding 3D drum back -->
      <g transform="translate(11,-2)"><g transform="${tilt}"><circle r="${r}" fill="var(--dt-fan-drum-back)" stroke="var(--dt-ink)" stroke-width="2.2"/></g></g>
      <!-- Drum side wall -->
      <polygon points="3,-40.3 14,-42.3 8,38.3 -3,40.3" fill="url(#${uid}-fan-shell)" stroke="var(--dt-ink)" stroke-width="2"/>
      <!-- Tilted front impeller shroud -->
      <g transform="${tilt}">
        <circle r="${r}" fill="url(#${uid}-fan-shell)" stroke="var(--dt-ink)" stroke-width="2.6"/>
        <circle r="${r - 5}" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="1.8"/>
        <circle class="dt-fan-blur dt-fan-blur-${role}" r="${r - 7}" fill="url(#${uid}-blur-${role})"/>
        <g class="dt-rotor dt-rotor-${role}">
          ${blades}
        </g>
        <circle r="12.5" fill="url(#${uid}-hub)" stroke="var(--dt-ink)" stroke-width="2"/>
      </g>
      <!-- Protruding motor hub cap -->
      <g transform="translate(-7,1.5)"><g transform="${tilt}"><circle r="11" fill="url(#${uid}-hub)" stroke="var(--dt-ink)" stroke-width="1.8"/><circle cx="-2" cy="-2" r="3.5" fill="rgba(255,255,255,0.75)"/></g></g>
      <text class="dt-part-lbl" x="0" y="${role === "supply" ? -48 : 56}" text-anchor="middle">${esc(label)}</text>
    </g>`;
}

/** Render receding 3D outdoor duct on the right side with perspective seams. */
function rearPerspectiveDuct(y, uid, kind) {
  const farY = y - 22;
  const body = `M994,${y - 30} H1022 C1070,${y - 30} 1114,${y - 42} 1178,${farY - 18} L1178,${farY + 18} C1114,${y + 2} 1070,${y + 30} 1022,${y + 30} H994 Z`;
  const shine = `M1006,${y - 20} H1024 C1070,${y - 20} 1114,${y - 34} 1174,${farY - 12}`;
  const seams = [
    [1044, y - 3, 28],
    [1088, y - 10, 24],
    [1130, y - 16, 20],
  ]
    .map(
      ([sx, sy, sr]) =>
        `<path d="M${sx},${sy - sr} Q${sx + sr * 0.25},${sy} ${sx},${sy + sr}" fill="none" stroke="rgba(15,23,42,0.35)" stroke-width="2"/>`
    )
    .join("");
  return `
    <g class="dt-rear-duct dt-rear-${kind}">
      <path d="${body}" fill="url(#${uid}-duct-metal)" stroke="var(--dt-ink)" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${shine}" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="3" stroke-linecap="round"/>
      ${seams}
      <rect x="992" y="${y - 35}" width="12" height="70" rx="4" fill="url(#${uid}-cab-bevel)" stroke="var(--dt-ink)" stroke-width="2.2"/>
    </g>`;
}

/** Build a clickable 2.5D cartoon sensor pill inside the SVG. */
function pillBadge(x, y, w, h, key, label, defaultVal, tone, entitySlot, subKey = "") {
  const rx = Math.round(h / 2);
  return `
    <g class="dt-pill dt-pill-${tone}" data-entity-slot="${entitySlot}" transform="translate(${x},${y})" style="cursor:pointer">
      <rect x="0" y="3.5" width="${w}" height="${h}" rx="${rx}" fill="rgba(2,6,23,0.28)"/>
      <rect class="dt-pill-bg" x="0" y="0" width="${w}" height="${h}" rx="${rx}" stroke="var(--dt-ink)" stroke-width="2.3"/>
      <path d="M${rx},3.8 H${w - rx}" stroke="rgba(255,255,255,0.45)" stroke-width="2.2" stroke-linecap="round"/>
      <text class="dt-pill-lbl" x="${w / 2}" y="${subKey ? 15 : 17}" text-anchor="middle">${esc(label)}</text>
      <text class="dt-pill-val" data-svg-text="${key}" x="${w / 2}" y="${subKey ? 35 : 38}" text-anchor="middle">${esc(defaultVal)}</text>
      ${subKey ? `<text class="dt-pill-sub" data-svg-text="${subKey}" x="${w / 2}" y="49" text-anchor="middle"></text>` : ""}
    </g>`;
}

/** Generate the full ultra-advanced authentic HCH5 2.5D cutaway SVG (mounted once, DOM-stable!). */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true, showBus = true } = {}) {
  const hxSides = prismSides(CORE_CORNERS, CORE_DEPTH)
    .map(
      (f) =>
        `<polygon points="${f.points}" fill="${f.top ? `url(#${uid}-hx-top)` : `url(#${uid}-hx-side)`}" stroke="var(--dt-ink)" stroke-width="2.4" stroke-linejoin="round"/>`
    )
    .join("");

  // Horizontal counter-flow exchanger plates + side edge depth lines
  const plateYs = [180, 198, 216, 234, 252, 270, 288, 306, 324];
  const hxPlates = plateYs
    .map((py) => `<line x1="474" y1="${py}" x2="826" y2="${py}" stroke="rgba(255,255,255,0.38)" stroke-width="2"/>`)
    .join("");
  const hxSideEdges = plateYs
    .filter((py) => py < 254)
    .map((py) => {
      const lx = (472 + ((254 - py) * 72) / 92).toFixed(1);
      return `<path d="M${lx},${py} l${CORE_DEPTH[0]},${CORE_DEPTH[1]}" stroke="rgba(15,23,42,0.34)" stroke-width="1.6"/>`;
    })
    .join("");

  // Water coil serpentine copper path (centered around 234, 356)
  const coilSerpentine =
    "M208,408 V318 Q208,310 216,310 Q224,310 224,318 V394 Q224,402 232,402 Q240,402 240,394 V318 Q240,310 248,310 Q256,310 256,318 V408";

  return `
<svg class="dt-unit-svg" viewBox="0 0 1260 628" role="img" aria-label="Dantherm HCH5 autentisk 2.5D cutaway-illustration">
  <defs>
    <!-- Sky & House zone backdrops -->
    <linearGradient id="${uid}-in-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-in-top)"/>
      <stop offset="100%" stop-color="var(--dt-in-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-out-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-out-top)"/>
      <stop offset="100%" stop-color="var(--dt-out-bot)"/>
    </linearGradient>

    <!-- 2.5D HCH5 Cabinet Metal Faces -->
    <linearGradient id="${uid}-cab-front" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cab-top)"/>
      <stop offset="50%" stop-color="var(--dt-cab-mid)"/>
      <stop offset="100%" stop-color="var(--dt-cab-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-cab-top" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="var(--dt-cab-bevel-hi)"/>
      <stop offset="55%" stop-color="var(--dt-cab-top)"/>
      <stop offset="100%" stop-color="var(--dt-cab-mid)"/>
    </linearGradient>
    <linearGradient id="${uid}-cab-side" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cab-top)"/>
      <stop offset="100%" stop-color="var(--dt-cab-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-cab-bevel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="45%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>

    <!-- Dynamic Thermal Airflow Gradients (stops updated live via JS without rebuilding DOM!) -->
    <linearGradient id="${uid}-air-supply" gradientUnits="userSpaceOnUse" x1="1150" y1="0" x2="120" y2="0">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-1" offset="40%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="sup-2" offset="68%" stop-color="#22c55e"/>
      <stop data-grad-stop="sup-3" offset="86%" stop-color="#f59e0b"/>
      <stop data-grad-stop="sup-4" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-air-extract" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="1150" y2="0">
      <stop data-grad-stop="ext-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="ext-1" offset="38%" stop-color="#ec4899"/>
      <stop data-grad-stop="ext-2" offset="68%" stop-color="#6366f1"/>
      <stop data-grad-stop="ext-3" offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="${uid}-air-bypass" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="1150" y2="0">
      <stop data-grad-stop="byp-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="byp-1" offset="50%" stop-color="#fb7185"/>
      <stop data-grad-stop="byp-2" offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- Heat Exchanger 3D Core Faces -->
    <linearGradient id="${uid}-hx-core" x1="1" y1="0.15" x2="0" y2="0.85">
      <stop data-grad-stop="hx-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="hx-1" offset="42%" stop-color="#14b8a6"/>
      <stop data-grad-stop="hx-2" offset="74%" stop-color="#f59e0b"/>
      <stop data-grad-stop="hx-3" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-hx-top" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <linearGradient id="${uid}-hx-side" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>

    <!-- Fans -->
    <linearGradient id="${uid}-fan-shell" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-supply" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7dd3fc"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-extract" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f0abfc"/>
      <stop offset="100%" stop-color="#9333ea"/>
    </linearGradient>
    <radialGradient id="${uid}-blur-supply" cx="50%" cy="50%" r="50%">
      <stop offset="35%" stop-color="#38bdf8" stop-opacity="0"/>
      <stop offset="80%" stop-color="#38bdf8" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#bae6fd" stop-opacity="0.06"/>
    </radialGradient>
    <radialGradient id="${uid}-blur-extract" cx="50%" cy="50%" r="50%">
      <stop offset="35%" stop-color="#c084fc" stop-opacity="0"/>
      <stop offset="80%" stop-color="#c084fc" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#f5d0fe" stop-opacity="0.06"/>
    </radialGradient>
    <radialGradient id="${uid}-hub" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#475569"/>
    </radialGradient>

    <!-- Water Afterheat Copper Gradient (flow hot -> mid -> return cool) -->
    <linearGradient id="${uid}-water-coil" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="w-flow" offset="0%" stop-color="#ef4444"/>
      <stop data-grad-stop="w-mid" offset="50%" stop-color="#f97316"/>
      <stop data-grad-stop="w-ret" offset="100%" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.88"/>
      <stop offset="60%" stop-color="#ef4444" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
    </radialGradient>

    <clipPath id="${uid}-hx-clip">
      <polygon points="${CORE_POINTS}"/>
    </clipPath>
    <clipPath id="${uid}-cab-clip">
      <rect x="364" y="98" width="612" height="348" rx="14"/>
    </clipPath>

    <filter id="${uid}-shadow" x="-10%" y="-10%" width="120%" height="125%">
      <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#020617" flood-opacity="0.34"/>
    </filter>
    <filter id="${uid}-fog" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="7"/>
    </filter>
  </defs>

  <!-- ==================== 1. LEFT ZONE: HOUSE (T3 Extract top, T2AH Supply bottom) ==================== -->
  <g class="dt-zone-inside">
    <rect x="12" y="22" width="184" height="466" rx="28" fill="url(#${uid}-in-bg)" stroke="var(--dt-zone-stroke)" stroke-width="2"/>
    <text class="dt-zone-title" x="104" y="48" text-anchor="middle">INDENFOR · HUSET</text>

    <!-- Cozy 2.5D stylized cartoon house -->
    <g transform="translate(104, 256)">
      <path d="M-46,-8 L0,-44 L46,-8 V38 C46,43 42,47 37,47 H-37 C-42,47 -46,43 -46,38 Z" fill="var(--dt-house-fill)" stroke="var(--dt-ink)" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Chimney -->
      <rect x="20" y="-38" width="12" height="22" rx="2" fill="#94a3b8" stroke="var(--dt-ink)" stroke-width="2"/>
      <path d="M-54,-4 L0,-48 L54,-4" fill="none" stroke="#f97316" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-54,-4 L0,-48 L54,-4" fill="none" stroke="var(--dt-ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Glowing window -->
      <rect x="-18" y="-4" width="36" height="30" rx="6" fill="#fef08a" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <line x1="0" y1="-4" x2="0" y2="26" stroke="var(--dt-ink)" stroke-width="2"/>
      <line x1="-18" y1="11" x2="18" y2="11" stroke="var(--dt-ink)" stroke-width="2"/>
      <!-- Fireplace flame overlay -->
      <g class="dt-house-flame" transform="translate(0, 14)">
        <g class="dt-house-flame-inner">
          <path d="M0,-22 C10,-10 14,0 10,10 C6,18 -6,18 -10,10 C-14,0 -10,-10 0,-22 Z" fill="#f97316" stroke="var(--dt-ink)" stroke-width="1.8"/>
          <path d="M0,-12 C5,-4 6,4 4,9 C2,13 -2,13 -4,9 C-6,4 -5,-4 0,-12 Z" fill="#fde047"/>
        </g>
      </g>
    </g>

    <!-- House CO2 & RH chips -->
    <g class="dt-mini-chip" data-entity-slot="highest_co2" transform="translate(24, 314)" style="cursor:pointer">
      <rect width="160" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="80" y="17" text-anchor="middle" data-svg-text="house_co2">CO₂ —</text>
    </g>
    <g class="dt-mini-chip" data-entity-slot="highest_humidity" transform="translate(24, 450)" style="cursor:pointer">
      <rect width="160" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="80" y="17" text-anchor="middle" data-svg-text="house_rh">Fugt —</text>
    </g>
  </g>

  <!-- ==================== 2. RIGHT ZONE: OUTSIDE & WEATHER (T1 Outdoor top, T4 Exhaust bottom) ==================== -->
  <g class="dt-zone-outside">
    <rect x="1064" y="22" width="184" height="466" rx="28" fill="url(#${uid}-out-bg)" stroke="var(--dt-zone-stroke)" stroke-width="2"/>
    <text class="dt-zone-title" x="1156" y="48" text-anchor="middle">UDENFOR</text>

    <!-- Animated weather emblem -->
    <g class="dt-weather-frost" transform="translate(1156, 206)">
      <path d="M-34,8 C-44,8 -50,0 -50,-9 C-50,-19 -42,-26 -32,-26 C-29,-37 -18,-44 -6,-44 C8,-44 19,-33 21,-19 C32,-19 40,-10 40,1 C40,11 32,19 21,19 L-32,19 C-42,19 -48,14 -34,8 Z" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M-24,-24 C-20,-32 -12,-36 -4,-36" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <g class="dt-snow dt-snow-1"><circle cx="-24" cy="27" r="3.8" fill="#bae6fd" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
      <g class="dt-snow dt-snow-2"><circle cx="0" cy="34" r="4.4" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
      <g class="dt-snow dt-snow-3"><circle cx="22" cy="25" r="3.5" fill="#7dd3fc" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
    </g>

    <g class="dt-weather-sun" transform="translate(1156, 206)">
      <g class="dt-sun-rays">
        <line x1="0" y1="-38" x2="0" y2="-28" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="0" y1="28" x2="0" y2="38" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-38" y1="0" x2="-28" y2="0" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="28" y1="0" x2="38" y2="0" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-27" y1="-27" x2="-19" y2="-19" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="19" y1="19" x2="27" y2="27" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="27" y1="-27" x2="19" y2="-19" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-19" y1="19" x2="-27" y2="27" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
      </g>
      <circle cx="0" cy="0" r="21" fill="#fde047" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <path d="M-9,-7 A12,12 0 0,1 7,-10" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </g>

    <g class="dt-weather-mild" transform="translate(1156, 206)">
      <path d="M-34,-10 Q-10,-24 14,-10 T38,-10" fill="none" stroke="#38bdf8" stroke-width="4.5" stroke-linecap="round" class="dt-breeze-1"/>
      <path d="M-38,8 Q-12,-6 12,8 T34,8" fill="none" stroke="#2dd4bf" stroke-width="4" stroke-linecap="round" class="dt-breeze-2"/>
      <path d="M-24,24 Q-4,14 18,24" fill="none" stroke="#7dd3fc" stroke-width="3.5" stroke-linecap="round" class="dt-breeze-1"/>
    </g>

    <!-- Attic & EAQI chips (positioned cleanly between top & bottom outdoor ducts!) -->
    <g class="dt-mini-chip" data-entity-slot="attic_temperature" transform="translate(1076, 266)" style="cursor:pointer">
      <rect width="160" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="80" y="17" text-anchor="middle" data-svg-text="attic">Loftrum —</text>
    </g>
    <g class="dt-mini-chip" data-entity-slot="outdoor_air_quality" transform="translate(1076, 450)" style="cursor:pointer">
      <rect width="160" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="80" y="17" text-anchor="middle" data-svg-text="eaqi">Udeluft —</text>
    </g>
  </g>

  <!-- ==================== 3. RETRACTING 3D REAR DUCTS (OUTSIDE) & FRONT COLLARS (HOUSE) ==================== -->
  <ellipse cx="660" cy="488" rx="340" ry="20" fill="rgba(2,6,23,0.26)"/>
  ${rearPerspectiveDuct(176, uid, "intake")}
  ${rearPerspectiveDuct(356, uid, "exhaust")}

  <!-- Left horizontal ducts connecting house <-> cabinet -->
  <g stroke="var(--dt-ink)" stroke-width="2.4">
    <!-- Top-left Extract pipe (T3) -->
    <rect x="148" y="150" width="198" height="52" rx="8" fill="url(#${uid}-duct-metal)"/>
    <line x1="158" y1="159" x2="334" y2="159" stroke="rgba(255,255,255,0.38)" stroke-width="3" stroke-linecap="round"/>
    <!-- Bottom-left Supply pipe (P2 -> Coil -> T2AH) -->
    <rect x="148" y="330" width="198" height="52" rx="8" fill="url(#${uid}-duct-metal)"/>
    <line x1="158" y1="339" x2="334" y2="339" stroke="rgba(255,255,255,0.38)" stroke-width="3" stroke-linecap="round"/>
  </g>

  <!-- ==================== 4. 2.5D OBLIQUE DANTHERM HCH5 CABINET ==================== -->
  <g filter="url(#${uid}-shadow)">
    <!-- 3D Top Bevel Face -->
    <polygon points="344,78 314,52 966,52 996,78" fill="url(#${uid}-cab-top)" stroke="var(--dt-ink)" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M332,62 H962" stroke="rgba(255,255,255,0.48)" stroke-width="3" stroke-linecap="round"/>
    <!-- 3D Left Side Face -->
    <polygon points="344,78 314,52 314,440 344,466" fill="url(#${uid}-cab-side)" stroke="var(--dt-ink)" stroke-width="2.8" stroke-linejoin="round"/>
    <line x1="328" y1="74" x2="328" y2="442" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
    <!-- Main Front Chassis -->
    <rect x="344" y="78" width="652" height="388" rx="18" fill="url(#${uid}-cab-front)" stroke="var(--dt-ink)" stroke-width="3"/>
    <!-- Rubber gasket rim around open cutaway -->
    <rect x="358" y="92" width="624" height="360" rx="17" fill="none" stroke="var(--dt-ink)" stroke-width="3.5" opacity="0.55"/>
    <!-- Inner Cutaway Cavity -->
    <rect x="364" y="98" width="612" height="348" rx="14" fill="var(--dt-chamber-bg)" stroke="var(--dt-ink)" stroke-width="2.4"/>

    <!-- 4 corner cabinet fasteners -->
    <circle cx="355" cy="89" r="3.8" fill="#cbd5e1" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="985" cy="89" r="3.8" fill="#cbd5e1" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="355" cy="455" r="3.8" fill="#cbd5e1" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="985" cy="455" r="3.8" fill="#cbd5e1" stroke="var(--dt-ink)" stroke-width="1.5"/>

    <!-- Brand Nameplate on top lip -->
    <rect x="556" y="71" width="228" height="24" rx="12" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="2"/>
    <text class="dt-brand-plate" x="670" y="87" text-anchor="middle" data-svg-text="unit_name">DANTHERM · HCH5</text>

    <!-- Inside the Cutaway Cavity -->
    <g clip-path="url(#${uid}-cab-clip)">
      <!-- 2.5D perspective cavity floor & right wall -->
      <polygon points="364,422 946,422 976,446 364,446" fill="var(--dt-chamber-deep)" stroke="rgba(148,163,184,0.16)" stroke-width="1.5"/>
      <polygon points="946,98 976,98 976,446 946,422" fill="var(--dt-chamber-deep)" stroke="rgba(148,163,184,0.16)" stroke-width="1.5"/>
      <line x1="380" y1="112" x2="936" y2="112" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>

      <!-- ===== AUTHENTIC LOWER BYPASS CHANNEL (underneath the exchanger!) ===== -->
      <g class="dt-bypass-channel-wrap">
        <rect x="436" y="384" width="424" height="38" rx="14" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2.4"/>
        <rect class="dt-bypass-channel-glow" x="438" y="386" width="420" height="34" rx="12" fill="url(#${uid}-air-bypass)"/>
      </g>

      <!-- Internal service / control module box bottom-left -->
      <g data-entity-slot="filter_life" style="cursor:pointer">
        <rect x="372" y="388" width="56" height="46" rx="9" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="2"/>
        <circle cx="386" cy="402" r="3" fill="#22c55e"/>
        <circle cx="397" cy="402" r="3" fill="#38bdf8"/>
        <text class="dt-micro-lbl" x="400" y="423" text-anchor="middle" data-svg-text="filter_mini">80%</text>
      </g>

      <!-- Two Slanted 3D Corner Filter Cassettes -->
      ${slantedFilter3D(422, 174, 24, "Udsugning", "extract")}
      ${slantedFilter3D(920, 174, -24, "Udeluft", "intake")}

      <!-- ===== AIRFLOW LAYER BEHIND SOLID CORE (always visible in X-Ray mode!) ===== -->
      <g class="dt-air-under-core">
        <!-- Blurred thermal fog aura -->
        <g filter="url(#${uid}-fog)" opacity="0.52">
          <path class="dt-fog dt-fog-supply" d="${ROUTE_SUPPLY}" fill="none" stroke="url(#${uid}-air-supply)" stroke-width="24" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-extract dt-route-core" d="${ROUTE_EXTRACT_CORE}" fill="none" stroke="url(#${uid}-air-extract)" stroke-width="24" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-bypass dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" fill="none" stroke="url(#${uid}-air-bypass)" stroke-width="24" stroke-linecap="round"/>
        </g>
        <!-- Crisp animated cartoon streamlines -->
        <g fill="none" stroke-linecap="round">
          <path class="dt-flow dt-flow-supply" d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="11"/>
          <path class="dt-flow dt-flow-supply dt-flow-wisp" d="${ROUTE_SUPPLY}" stroke="#ffffff" stroke-width="3.6"/>

          <g class="dt-route-core">
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="11"/>
            <path class="dt-flow dt-flow-extract dt-flow-wisp" d="${ROUTE_EXTRACT_CORE}" stroke="#ffffff" stroke-width="3.6"/>
          </g>

          <g class="dt-route-bypass">
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="11"/>
            <path class="dt-flow dt-flow-extract dt-flow-wisp" d="${ROUTE_EXTRACT_BYPASS}" stroke="#fef3c7" stroke-width="3.8"/>
          </g>
        </g>
      </g>

      <!-- ===== CENTRAL 3D HEXAGONAL COUNTER-FLOW HEAT EXCHANGER (CLICK FOR X-RAY!) ===== -->
      <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
        <title>Tryk på varmeveksleren for at skifte mellem massiv kappe og røntgen-visning</title>
        <g class="dt-hx-shell">
          ${hxSides}
          ${hxSideEdges}
          <polygon class="dt-hx-face" points="${CORE_POINTS}" fill="url(#${uid}-hx-core)" stroke="var(--dt-ink)" stroke-width="3" stroke-linejoin="round"/>
          <g clip-path="url(#${uid}-hx-clip)">
            ${hxPlates}
            <polygon points="544,162 668,162 560,346 472,254" fill="rgba(255,255,255,0.12)"/>
          </g>
          <polygon points="${CORE_POINTS}" fill="none" stroke="rgba(255,255,255,0.36)" stroke-width="2"/>
        </g>

        <!-- Authentic HCH5 Port Stickers: P3 top-left, P1 top-right, P2 bottom-left, P4 bottom-right -->
        <g class="dt-port-badges">
          <rect x="540" y="174" width="28" height="18" rx="6" fill="rgba(15,23,42,0.72)" stroke="var(--dt-ink)" stroke-width="1.4"/>
          <text class="dt-port-txt" x="554" y="187" text-anchor="middle">P3</text>
          <rect x="732" y="174" width="28" height="18" rx="6" fill="rgba(15,23,42,0.72)" stroke="var(--dt-ink)" stroke-width="1.4"/>
          <text class="dt-port-txt" x="746" y="187" text-anchor="middle">P1</text>
          <rect x="540" y="316" width="28" height="18" rx="6" fill="rgba(15,23,42,0.72)" stroke="var(--dt-ink)" stroke-width="1.4"/>
          <text class="dt-port-txt" x="554" y="329" text-anchor="middle">P2</text>
          <rect x="732" y="316" width="28" height="18" rx="6" fill="rgba(15,23,42,0.72)" stroke="var(--dt-ink)" stroke-width="1.4"/>
          <text class="dt-port-txt" x="746" y="329" text-anchor="middle">P4</text>
        </g>

        <!-- X-Ray thermal exchange sparks (visible when X-Ray open & not bypassed!) -->
        <g class="dt-xray-sparks" transform="translate(650, 254)">
          <circle cx="0" cy="0" r="68" fill="rgba(253,224,71,0.12)"/>
          <circle class="dt-spark-ring" cx="0" cy="0" r="64" fill="none" stroke="#fde047" stroke-width="2.8" stroke-dasharray="9 9"/>
        </g>

        <!-- Frost crystal warning on the cold P4 exhaust corner of the exchanger -->
        <g class="dt-hx-frost" transform="translate(768, 286)">
          <g class="dt-hx-frost-inner">
            <circle cx="0" cy="0" r="18" fill="rgba(56,189,248,0.36)" stroke="#38bdf8" stroke-width="2.2"/>
            <path d="M0,-12 V12 M-12,0 H12 M-8,-8 L8,8 M8,-8 L-8,8" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="0" cy="0" r="3" fill="#ffffff"/>
          </g>
        </g>

        <!-- Center Recovery / Bypass Travel Medallion -->
        <g class="dt-core-medallion" transform="translate(650, 254)">
          <circle cx="0" cy="3" r="55" fill="rgba(2,6,23,0.38)"/>
          <circle cx="0" cy="0" r="55" fill="var(--dt-medallion-bg)" stroke="var(--dt-ink)" stroke-width="2.8"/>
          <circle cx="0" cy="0" r="47" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="5.5"/>
          <circle class="dt-hx-ring" cx="0" cy="0" r="47" fill="none" stroke="#22c55e" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="220 300" transform="rotate(-90)"/>
          <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-2" text-anchor="middle">—%</text>
          <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="15" text-anchor="middle">GENVINDING</text>
          <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="29" text-anchor="middle">TRYK · RØNTGEN</text>
        </g>
      </g>

      <!-- Crisp Bypass Channel Label Pill ABOVE the airflow so it is always 100% readable -->
      <g class="dt-bypass-ch-pill" data-entity-slot="bypass" transform="translate(486, 392)" style="cursor:pointer">
        <rect width="324" height="22" rx="11" fill="rgba(9,15,29,0.88)" stroke="var(--dt-ink)" stroke-width="1.6"/>
        <text class="dt-bypass-ch-lbl" x="162" y="14.5" text-anchor="middle" data-svg-text="bypass_channel_lbl">BYPASS-KANAL · LUKKET</text>
      </g>

      <!-- ===== TWO AUTHENTIC RIGHT-SIDE 3D TILTED CENTRIFUGAL FANS ===== -->
      ${tiltedFan3D(856, 196, uid, "supply", "Tilluft", "supply_fan_rpm")}
      ${tiltedFan3D(874, 330, uid, "extract", "Fraluft", "extract_fan_rpm")}

      <!-- ===== AUTHENTIC MOTORIZED BYPASS DAMPER UNDER THE EXTRACT FAN (ORANGE ACTUATOR!) ===== -->
      <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(874, 404)" style="cursor:pointer">
        <!-- Damper metal housing frame -->
        <rect x="-24" y="-16" width="48" height="28" rx="7" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="2.4"/>
        <!-- Rotating mechanical blade (90° vertical = closed, 0° horizontal = open!) -->
        <g class="dt-damper-blade">
          <rect x="-18" y="-4" width="36" height="8" rx="4" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="2"/>
          <line x1="-11" y1="-1" x2="11" y2="-1" stroke="rgba(255,255,255,0.7)" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <circle cx="0" cy="0" r="4.5" fill="#f8fafc" stroke="var(--dt-ink)" stroke-width="1.6"/>
        <!-- Iconic Dantherm orange actuator motor box at the bottom -->
        <rect x="-18" y="13" width="36" height="13" rx="4" fill="#f97316" stroke="var(--dt-ink)" stroke-width="2"/>
        <line x1="-10" y1="17" x2="10" y2="17" stroke="rgba(255,255,255,0.55)" stroke-width="1.6" stroke-linecap="round"/>
        <!-- Spinning gear while damper travels -->
        <g class="dt-bypass-gear" transform="translate(34, -4)">
          <g class="dt-bypass-gear-inner">
            <circle cx="0" cy="0" r="9.5" fill="#fbbf24" stroke="var(--dt-ink)" stroke-width="1.8" stroke-dasharray="4 3"/>
            <circle cx="0" cy="0" r="3.5" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.4"/>
          </g>
        </g>
      </g>
    </g>
  </g>

  <!-- ==================== 5. EXTERNAL AIRFLOW OVERLAY OUTSIDE THE CABINET ==================== -->
  <g class="dt-air-outside" fill="none" stroke-linecap="round">
    <!-- Left Extract (House -> Cabinet) -->
    <path class="dt-flow dt-flow-extract" d="M112,176 H344" stroke="url(#${uid}-air-extract)" stroke-width="11"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp" d="M112,176 H344" stroke="#ffffff" stroke-width="3.6"/>
    <!-- Left Supply (Cabinet -> Afterheat -> House) -->
    <path class="dt-flow dt-flow-supply" d="M344,356 H112" stroke="url(#${uid}-air-supply)" stroke-width="11"/>
    <path class="dt-flow dt-flow-supply dt-flow-wisp" d="M344,356 H112" stroke="#ffffff" stroke-width="3.6"/>
    <!-- Right Outdoor Intake (Outside -> Cabinet) -->
    <path class="dt-flow dt-flow-supply" d="M1168,154 C1105,160 1055,176 996,176" stroke="url(#${uid}-air-supply)" stroke-width="10"/>
    <path class="dt-flow dt-flow-supply dt-flow-wisp" d="M1168,154 C1105,160 1055,176 996,176" stroke="#ffffff" stroke-width="3.2"/>
    <!-- Right Exhaust (Cabinet -> Outside) -->
    <path class="dt-flow dt-flow-extract dt-route-core" d="M996,356 C1055,356 1105,342 1168,334" stroke="url(#${uid}-air-extract)" stroke-width="10"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp dt-route-core" d="M996,356 C1055,356 1105,342 1168,334" stroke="#ffffff" stroke-width="3.2"/>
    <path class="dt-flow dt-flow-extract dt-route-bypass" d="M996,356 C1055,356 1105,342 1168,334" stroke="url(#${uid}-air-bypass)" stroke-width="10"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp dt-route-bypass" d="M996,356 C1055,356 1105,342 1168,334" stroke="#fef3c7" stroke-width="3.2"/>
  </g>

  <!-- Warm supply air plumes entering the house -->
  <g class="dt-plumes" fill="none" stroke="#fb923c" stroke-width="3" stroke-linecap="round">
    <path class="dt-plume-1" d="M116,346 Q94,335 76,344"/>
    <path class="dt-plume-2" d="M114,356 Q88,356 68,356"/>
    <path class="dt-plume-3" d="M116,366 Q94,377 76,368"/>
  </g>

  <!-- ==================== 6. LEFT-SIDE EXTERNAL WATER AFTERHEAT COIL (AUTHENTIC POSITION!) ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <ellipse class="dt-heat-aura" cx="232" cy="356" rx="68" ry="68" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <!-- Copper Flow (left) & Return (right) pipes dropping down below coil -->
    <g stroke="var(--dt-ink)" stroke-width="2.2">
      <rect x="201" y="408" width="14" height="92" rx="5" fill="#ef4444"/>
      <rect x="249" y="408" width="14" height="92" rx="5" fill="#3b82f6"/>
    </g>
    <path class="dt-water-flow dt-water-up" d="M208,494 V412" fill="none" stroke="#fef2f2" stroke-width="3.4" stroke-linecap="round"/>
    <path class="dt-water-flow dt-water-down" d="M256,412 V494" fill="none" stroke="#dbeafe" stroke-width="3.4" stroke-linecap="round"/>

    <!-- Motorized 0-10V / Shelly valve actuator on flow pipe -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(208, 456)" style="cursor:pointer">
      <circle cx="0" cy="0" r="16" fill="#1e293b" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="20" fill="none" stroke="#fb923c" stroke-width="2.6"/>
      <circle cx="0" cy="0" r="10.5" fill="#f97316" stroke="var(--dt-ink)" stroke-width="1.6"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3.2" text-anchor="middle">—%</text>
    </g>

    <!-- Water Flow, Return & Delta chips -->
    <g class="dt-mini-chip" data-entity-slot="water_flow" transform="translate(132, 496)" style="cursor:pointer">
      <rect width="88" height="25" rx="12.5" fill="var(--dt-chip-bg)" stroke="#ef4444" stroke-width="2"/>
      <text class="dt-chip-txt" x="44" y="16.5" text-anchor="middle" data-svg-text="water_flow">Frem —</text>
    </g>
    <g class="dt-mini-chip" data-entity-slot="water_return" transform="translate(226, 496)" style="cursor:pointer">
      <rect width="88" height="25" rx="12.5" fill="var(--dt-chip-bg)" stroke="#3b82f6" stroke-width="2"/>
      <text class="dt-chip-txt" x="44" y="16.5" text-anchor="middle" data-svg-text="water_return">Retur —</text>
    </g>
    ` : ""}

    <!-- Water Coil Box sitting directly on the P2 -> T2AH supply duct -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect x="184" y="296" width="96" height="120" rx="16" fill="url(#${uid}-cab-front)" stroke="var(--dt-ink)" stroke-width="2.8"/>
      <rect x="193" y="305" width="78" height="102" rx="10" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2"/>
      <!-- Aluminum fins -->
      <g stroke="rgba(148,163,184,0.34)" stroke-width="1.6">
        <line x1="198" y1="322" x2="266" y2="322"/><line x1="198" y1="336" x2="266" y2="336"/>
        <line x1="198" y1="350" x2="266" y2="350"/><line x1="198" y1="364" x2="266" y2="364"/>
        <line x1="198" y1="378" x2="266" y2="378"/><line x1="198" y1="392" x2="266" y2="392"/>
      </g>
      <!-- Serpentine Copper Coil with live hot->cool water gradient -->
      <path d="${coilSerpentine}" fill="none" stroke="var(--dt-ink)" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="dt-coil-tube" d="${coilSerpentine}" fill="none" stroke="url(#${uid}-water-coil)" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="dt-water-flow dt-water-up" d="${coilSerpentine}" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>

      <!-- Coil nameplate -->
      <rect x="184" y="278" width="96" height="22" rx="11" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-brand-plate" x="232" y="293" text-anchor="middle">EFTERVARME</text>
    </g>

    <!-- Frost Sensor Pin & Frost Lock Shield above Coil (clean separation from T2!) -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(222, 224)" style="cursor:pointer">
      <line x1="10" y1="22" x2="10" y2="56" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <rect x="-56" y="0" width="112" height="23" rx="11.5" fill="#0ea5e9" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-shield-txt" x="0" y="15" text-anchor="middle" data-svg-text="frost_pin">❄ Frostføler —</text>
    </g>

    <!-- Measured T2 Sensor Pin on the supply duct between Unit (P2) and Coil! -->
    <g class="dt-t2-pin" data-entity-slot="afterheat_before" transform="translate(322, 330)" style="cursor:pointer">
      <line x1="0" y1="0" x2="0" y2="-44" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <circle cx="0" cy="0" r="5" fill="#14b8a6" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <rect x="-40" y="-86" width="80" height="42" rx="11" fill="#0d9488" stroke="var(--dt-ink)" stroke-width="2"/>
      <text class="dt-pill-lbl" x="0" y="-72" text-anchor="middle">T2 · MÅLT</text>
      <text class="dt-t2-val" data-svg-text="t_before" x="0" y="-52" text-anchor="middle">—</text>
    </g>
  </g>
  ` : ""}

  <!-- ==================== 7. FOUR AUTHENTIC THERMAL SENSOR PORT PILLS ==================== -->
  ${pillBadge(24, 72, 160, 54, "t_extract", "UDSUGNING · T3", "—", "extract", "extract_temperature")}
  ${pillBadge(24, 384, 160, 58, "t_supply", "INDBLÆSNING · T2AH", "—", "warm", "supply_temperature", "t_lift")}
  ${pillBadge(1076, 72, 160, 54, "t_outdoor", "UDELUFT · T1", "—", "cold", "outdoor_temperature")}
  ${pillBadge(1076, 384, 160, 54, "t_exhaust", "AFKAST · T4", "—", "exhaust", "exhaust_temperature")}

  <!-- ==================== 8. BOTTOM CONTROL BUS: HAC1/SHELLY <-> RS485 <-> RASPBERRY PI ==================== -->
  ${showBus ? `
  <g class="dt-bus-bar" transform="translate(0, 540)">
    <!-- Control wire from HAC1/Shelly up to Afterheat Valve -->
    ${showAfterheat ? `<path d="M208,-42 V28 H348" fill="none" stroke="var(--dt-ink)" stroke-width="3" stroke-dasharray="5 5" opacity="0.5"/>` : ""}
    <!-- RS485 data bus cable -->
    <path d="M610,32 H802" stroke="var(--dt-ink)" stroke-width="7" stroke-linecap="round"/>
    <path class="dt-rs485-wire" d="M610,32 H802" stroke="#22c55e" stroke-width="3.2" stroke-linecap="round"/>
    <path class="dt-rs485-pulse" d="M614,32 H798" stroke="#dcfce7" stroke-width="3.6" stroke-linecap="round"/>

    <!-- HAC1 + Shelly module (left, near afterheat coil) -->
    <g class="dt-hac1-box" data-entity-slot="afterheat_climate" transform="translate(342, 6)" style="cursor:pointer">
      <rect width="272" height="52" rx="15" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <rect x="10" y="11" width="36" height="30" rx="6" fill="#475569" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <rect x="15" y="16" width="26" height="10" rx="2" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="1.2"/>
      <circle cx="21" cy="34" r="2.6" fill="#fb923c"/>
      <circle cx="30" cy="34" r="2.6" fill="#22c55e"/>
      <text class="dt-bus-title" x="56" y="25">HAC1 · Eftervarme</text>
      <text class="dt-bus-sub" x="56" y="41" data-svg-text="bus_hac1">Ventil —</text>
    </g>

    <!-- RS485 health badge in the center -->
    <g class="dt-rs485-pill" data-entity-slot="rs485_healthy" transform="translate(640, 16)" style="cursor:pointer">
      <rect width="136" height="32" rx="16" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2"/>
      <circle class="dt-rs485-dot" cx="18" cy="16" r="5" fill="#22c55e"/>
      <text class="dt-chip-txt" x="76" y="20" text-anchor="middle" data-svg-text="bus_rs485">RS485 · —</text>
    </g>

    <!-- Raspberry Pi controller board (right) -->
    <g class="dt-pi-box" data-entity-slot="active_master" transform="translate(798, 6)" style="cursor:pointer">
      <rect width="234" height="52" rx="15" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <rect x="10" y="11" width="36" height="30" rx="5" fill="#16a34a" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <rect x="19" y="18" width="13" height="13" rx="2" fill="#334155" stroke="var(--dt-ink)" stroke-width="1.2"/>
      <circle class="dt-pi-led" cx="38" cy="17" r="3.2" fill="#4ade80"/>
      <text class="dt-bus-title" x="56" y="25">Raspberry Pi</text>
      <text class="dt-bus-sub" x="56" y="41" data-svg-text="bus_master">Master: —</text>
    </g>
  </g>
  ` : ""}
</svg>`;
}

/** Cartoon vector icons for controls, hero and health tiles (crisp outlined style). */
export const CARTOON_ICONS = {
  boost: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M22 5L9 20h9l-4 11 13-15h-9l4-11z" fill="#fbbf24" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  bypass: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M5 24h9c4 0 6-4 9-8s5-4 8-4" fill="none" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round"/><path d="M26 7l5 5-5 5" fill="none" stroke="var(--dt-ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="24" r="4" fill="#2dd4bf" stroke="var(--dt-ink)" stroke-width="2"/></svg>`,
  fireplace: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4c6 7 11 12 11 19a11 11 0 11-22 0c0-5 3-9 6-12 0 3 2 5 4 5-1-4 0-8 1-12z" fill="#f97316" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 16c3 4 5 6 5 10a5 5 0 11-10 0c0-4 2-6 5-10z" fill="#fde047"/></svg>`,
  bonfire: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M8 29l20-6M8 23l20 6" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/><path d="M18 6c5 6 8 10 8 15a8 8 0 11-16 0c0-5 3-9 8-15z" fill="#fb923c" stroke="var(--dt-ink)" stroke-width="2" stroke-linejoin="round"/><path d="M18 14c2 3 4 5 4 8a4 4 0 11-8 0c0-3 2-5 4-8z" fill="#fef08a"/></svg>`,
  cool: `<svg viewBox="0 0 36 36" aria-hidden="true"><g stroke="#38bdf8" stroke-width="3" stroke-linecap="round"><line x1="18" y1="5" x2="18" y2="31"/><line x1="5" y1="18" x2="31" y2="18"/><line x1="9" y1="9" x2="27" y2="27"/><line x1="27" y1="9" x2="9" y2="27"/></g><circle cx="18" cy="18" r="4.5" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="2"/></svg>`,
  filter: `<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="6" y="6" width="24" height="24" rx="6" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="2.2"/><path d="M10 12l4 12 4-12 4 12 4-12" fill="none" stroke="#0284c7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  co2: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M10 26h17a6 6 0 001-12 8 8 0 00-15-2 6 6 0 00-3 14z" fill="#86efac" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/><circle cx="14" cy="20" r="2" fill="var(--dt-ink)"/><circle cx="22" cy="20" r="2" fill="var(--dt-ink)"/></svg>`,
  drop: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 5c6 8 10 13 10 18a10 10 0 11-20 0c0-5 4-10 10-18z" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 22a4 4 0 004 4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  frost: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4l11 5v9c0 7-4.5 11.5-11 14-6.5-2.5-11-7-11-14V9l11-5z" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 11v12M12 17h12M14 13l8 8M22 13l-8 8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  leaf: `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M7 29C7 15 16 7 29 7c0 13-8 22-22 22z" fill="#4ade80" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linejoin="round"/><path d="M7 29c5-6 11-11 18-16" fill="none" stroke="var(--dt-ink)" stroke-width="2" stroke-linecap="round"/></svg>`,
};
