// dantherm-studio-svg.js — High-resolution, DOM-stable 2.5D illustrated cartoon cutaway SVG
// of the Dantherm HCH5 ventilation unit, water afterheat coil, bypass damper, filters and Pi/HAC1 bus,
// plus bespoke animated cartoon badges for weather, modes and air quality.

import { esc } from "./dantherm-studio-model.js";

/** Render the 7-blade cartoon centrifugal fan rotor centered at (cx, cy). */
function fanRotor(cx, cy, r, uid, role) {
  const blades = [];
  const count = 7;
  for (let i = 0; i < count; i += 1) {
    const a = (i * 360) / count;
    blades.push(
      `<path d="M0,-4 C${(r * 0.34).toFixed(1)},${(-r * 0.28).toFixed(1)} ${(r * 0.72).toFixed(1)},${(-r * 0.54).toFixed(1)} ${(r * 0.88).toFixed(1)},${(-r * 0.14).toFixed(1)} C${(r * 0.76).toFixed(1)},${(r * 0.18).toFixed(1)} ${(r * 0.36).toFixed(1)},${(r * 0.16).toFixed(1)} 0,4 Z" transform="rotate(${a.toFixed(1)})" fill="url(#${uid}-blade-${role})" stroke="var(--dt-ink)" stroke-width="1.6" stroke-linejoin="round"/>`
    );
  }
  return `
    <g class="dt-fan-wrap dt-fan-${role}" data-entity-slot="${role === "supply" ? "supply_fan_rpm" : "extract_fan_rpm"}" style="cursor:pointer">
      <circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="url(#${uid}-fan-shell)" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <path d="M${cx - r * 0.65},${cy - r * 0.82} A${r + 5},${r + 5} 0 0,1 ${cx + r * 0.65},${cy - r * 0.82}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" stroke-linecap="round"/>
      <g class="dt-rotor dt-rotor-${role}" style="transform-origin:${cx}px ${cy}px">
        <g transform="translate(${cx},${cy})">${blades.join("")}</g>
      </g>
      <circle cx="${cx}" cy="${cy}" r="${(r * 0.28).toFixed(1)}" fill="url(#${uid}-hub)" stroke="var(--dt-ink)" stroke-width="2"/>
      <circle cx="${cx - 2.5}" cy="${cy - 2.5}" r="${(r * 0.09).toFixed(1)}" fill="rgba(255,255,255,0.75)"/>
    </g>`;
}

/** Render a pleated zig-zag filter cartridge inside a duct. */
function pleatedFilter(x, y, w, h, slot) {
  const pleats = 7;
  const step = h / pleats;
  let d = `M${x + 4},${y + 3}`;
  for (let i = 0; i < pleats; i += 1) {
    const yMid = y + 3 + (i + 0.5) * (step - 0.8);
    const yEnd = y + 3 + (i + 1) * (step - 0.8);
    d += ` L${x + w - 4},${yMid.toFixed(1)} L${x + 4},${yEnd.toFixed(1)}`;
  }
  return `
    <g class="dt-filter dt-filter-${slot}" data-entity-slot="filter_life" style="cursor:pointer">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="var(--dt-filter-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <path class="dt-filter-pleats" d="${d}" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="4" rx="2" fill="rgba(255,255,255,0.35)"/>
    </g>`;
}

/** Build the clickable cartoon sensor pill inside the SVG. */
function pillBadge(x, y, w, h, key, label, defaultVal, tone, entitySlot, subKey = "") {
  const rx = Math.round(h / 2);
  return `
    <g class="dt-pill dt-pill-${tone}" data-entity-slot="${entitySlot}" transform="translate(${x},${y})" style="cursor:pointer">
      <rect x="0" y="3" width="${w}" height="${h}" rx="${rx}" fill="rgba(0,0,0,0.22)"/>
      <rect class="dt-pill-bg" x="0" y="0" width="${w}" height="${h}" rx="${rx}" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <path d="M${rx},3.5 H${w - rx}" stroke="rgba(255,255,255,0.42)" stroke-width="2" stroke-linecap="round"/>
      <text class="dt-pill-lbl" x="${w / 2}" y="${subKey ? 15 : 16}" text-anchor="middle">${esc(label)}</text>
      <text class="dt-pill-val" data-svg-text="${key}" x="${w / 2}" y="${subKey ? 34 : 36}" text-anchor="middle">${esc(defaultVal)}</text>
      ${subKey ? `<text class="dt-pill-sub" data-svg-text="${subKey}" x="${w / 2}" y="47" text-anchor="middle"></text>` : ""}
    </g>`;
}

/** Generate the full high-resolution 1120×570 cutaway SVG once per card mount. */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true, showBus = true } = {}) {
  // Diagonal heat-exchanger plates inside diamond centered at (480, 260), r = 104
  const hxPlates = [];
  for (let i = -6; i <= 6; i += 1) {
    const off = i * 13.5;
    const half = 96 - Math.abs(off) * 0.92;
    if (half < 16) continue;
    hxPlates.push(
      `<line x1="${(480 - half * 0.72 + off * 0.72).toFixed(1)}" y1="${(260 - half * 0.72 - off * 0.72).toFixed(1)}" x2="${(480 + half * 0.72 + off * 0.72).toFixed(1)}" y2="${(260 + half * 0.72 - off * 0.72).toFixed(1)}" stroke="rgba(255,255,255,0.42)" stroke-width="2.2" stroke-linecap="round"/>`
    );
    hxPlates.push(
      `<line x1="${(480 - half * 0.72 - off * 0.72).toFixed(1)}" y1="${(260 + half * 0.72 - off * 0.72).toFixed(1)}" x2="${(480 + half * 0.72 - off * 0.72).toFixed(1)}" y2="${(260 - half * 0.72 - off * 0.72).toFixed(1)}" stroke="rgba(15,23,42,0.22)" stroke-width="1.6" stroke-linecap="round"/>`
    );
  }

  return `
<svg class="dt-unit-svg" viewBox="0 0 1120 572" role="img" aria-label="Dantherm HCH5 live cutaway illustration">
  <defs>
    <!-- Backdrop sky & room gradients -->
    <linearGradient id="${uid}-out-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-out-top)"/>
      <stop offset="100%" stop-color="var(--dt-out-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-in-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-in-top)"/>
      <stop offset="100%" stop-color="var(--dt-in-bot)"/>
    </linearGradient>

    <!-- Main Dantherm cabinet 2.5D shell -->
    <linearGradient id="${uid}-cab" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cab-top)"/>
      <stop offset="48%" stop-color="var(--dt-cab-mid)"/>
      <stop offset="100%" stop-color="var(--dt-cab-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-cab-bevel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.34)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.03)"/>
    </linearGradient>

    <!-- Thermal airflow duct gradients -->
    <linearGradient id="${uid}-duct-intake" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-posthx" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#14b8a6"/>
      <stop offset="100%" stop-color="#22c55e"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-supply" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-extract" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0%" stop-color="#ec4899"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-exhaust" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="${uid}-duct-bypass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#34d399"/>
    </linearGradient>

    <!-- Heat exchanger thermal core -->
    <linearGradient id="${uid}-hx-core" x1="0" y1="0.2" x2="1" y2="0.8">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="35%" stop-color="#14b8a6"/>
      <stop offset="68%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- Fan shells and blades -->
    <linearGradient id="${uid}-fan-shell" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-supply" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#6ee7b7"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-extract" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c4b5fd"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
    <radialGradient id="${uid}-hub" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#64748b"/>
    </radialGradient>

    <!-- Copper water pipes & afterheat glow -->
    <linearGradient id="${uid}-copper-hot" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ef4444"/>
      <stop offset="42%" stop-color="#fca5a5"/>
      <stop offset="100%" stop-color="#b91c1c"/>
    </linearGradient>
    <linearGradient id="${uid}-copper-ret" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="42%" stop-color="#93c5fd"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.88"/>
      <stop offset="60%" stop-color="#ef4444" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
    </radialGradient>

    <!-- Clip for diamond exchanger -->
    <clipPath id="${uid}-hx-clip">
      <polygon points="480,156 584,260 480,364 376,260"/>
    </clipPath>

    <!-- Soft drop shadow -->
    <filter id="${uid}-shadow" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="7" stdDeviation="6" flood-color="#020617" flood-opacity="0.28"/>
    </filter>
  </defs>

  <!-- ==================== 1. LEFT ZONE: OUTSIDE / WEATHER ==================== -->
  <g class="dt-zone-outside">
    <rect x="12" y="20" width="194" height="444" rx="28" fill="url(#${uid}-out-bg)" stroke="var(--dt-zone-stroke)" stroke-width="2"/>
    <text class="dt-zone-title" x="109" y="48" text-anchor="middle">UDENFOR</text>

    <!-- Animated weather emblem (snowflakes when frost, sun when warm, breeze otherwise) -->
    <g class="dt-weather-frost" transform="translate(109, 255)">
      <!-- Fluffy winter cloud -->
      <path d="M-36,8 C-46,8 -52,0 -52,-9 C-52,-19 -44,-26 -34,-26 C-31,-37 -20,-44 -7,-44 C8,-44 20,-33 22,-19 C33,-19 42,-10 42,1 C42,11 33,19 22,19 L-34,19 C-44,19 -50,14 -36,8 Z" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M-26,-24 C-22,-32 -14,-36 -5,-36" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <!-- Falling crystal snowflakes -->
      <g class="dt-snow dt-snow-1"><circle cx="-24" cy="30" r="4" fill="#bae6fd" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
      <g class="dt-snow dt-snow-2"><circle cx="2" cy="36" r="4.5" fill="#e0f2fe" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
      <g class="dt-snow dt-snow-3"><circle cx="26" cy="28" r="3.6" fill="#7dd3fc" stroke="var(--dt-ink)" stroke-width="1.2"/></g>
    </g>

    <g class="dt-weather-sun" transform="translate(109, 255)">
      <g class="dt-sun-rays">
        <line x1="0" y1="-44" x2="0" y2="-32" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="0" y1="32" x2="0" y2="44" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-44" y1="0" x2="-32" y2="0" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="32" y1="0" x2="44" y2="0" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-31" y1="-31" x2="-22" y2="-22" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="22" y1="22" x2="31" y2="31" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="31" y1="-31" x2="22" y2="-22" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
        <line x1="-22" y1="22" x2="-31" y2="31" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
      </g>
      <circle cx="0" cy="0" r="24" fill="#fde047" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <path d="M-11,-9 A14,14 0 0,1 8,-12" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </g>

    <g class="dt-weather-mild" transform="translate(109, 255)">
      <path d="M-36,-10 Q-10,-26 16,-10 T42,-10" fill="none" stroke="#38bdf8" stroke-width="4.5" stroke-linecap="round" class="dt-breeze-1"/>
      <path d="M-42,8 Q-12,-6 14,8 T36,8" fill="none" stroke="#2dd4bf" stroke-width="4" stroke-linecap="round" class="dt-breeze-2"/>
      <path d="M-28,24 Q-4,14 20,24" fill="none" stroke="#7dd3fc" stroke-width="3.5" stroke-linecap="round" class="dt-breeze-1"/>
    </g>

    <!-- Attic & outdoor air chips -->
    <g class="dt-mini-chip" data-entity-slot="attic_temperature" transform="translate(26, 316)" style="cursor:pointer">
      <rect width="166" height="28" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="83" y="18" text-anchor="middle" data-svg-text="attic">Loftrum —</text>
    </g>
    <g class="dt-mini-chip" data-entity-slot="outdoor_air_quality" transform="translate(26, 424)" style="cursor:pointer">
      <rect width="166" height="28" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="83" y="18" text-anchor="middle" data-svg-text="eaqi">Udeluft —</text>
    </g>
  </g>

  <!-- ==================== 2. RIGHT ZONE: INSIDE THE HOUSE ==================== -->
  <g class="dt-zone-inside">
    <rect x="914" y="20" width="194" height="444" rx="28" fill="url(#${uid}-in-bg)" stroke="var(--dt-zone-stroke)" stroke-width="2"/>
    <text class="dt-zone-title" x="1011" y="48" text-anchor="middle">INDENFOR</text>

    <!-- Stylized cozy house roof & window silhouette -->
    <g transform="translate(1011, 260)">
      <path d="M-48,-10 L0,-46 L48,-10 V38 C48,43 44,47 39,47 H-39 C-44,47 -48,43 -48,38 Z" fill="var(--dt-house-fill)" stroke="var(--dt-ink)" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-56,-6 L0,-49 L56,-6" fill="none" stroke="#f97316" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-56,-6 L0,-49 L56,-6" fill="none" stroke="var(--dt-ink)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Warm glowing window -->
      <rect x="-18" y="-6" width="36" height="30" rx="6" fill="#fef08a" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <line x1="0" y1="-6" x2="0" y2="24" stroke="var(--dt-ink)" stroke-width="2"/>
      <line x1="-18" y1="9" x2="18" y2="9" stroke="var(--dt-ink)" stroke-width="2"/>
      <!-- Fireplace flame overlay (visible when fireplace active) -->
      <g class="dt-house-flame" transform="translate(0, 12)">
        <g class="dt-house-flame-inner">
          <path d="M0,-22 C10,-10 14,0 10,10 C6,18 -6,18 -10,10 C-14,0 -10,-10 0,-22 Z" fill="#f97316" stroke="var(--dt-ink)" stroke-width="1.8"/>
          <path d="M0,-12 C5,-4 6,4 4,9 C2,13 -2,13 -4,9 C-6,4 -5,-4 0,-12 Z" fill="#fde047"/>
        </g>
      </g>
    </g>

    <!-- House CO2 & RH chips -->
    <g class="dt-mini-chip" data-entity-slot="highest_co2" transform="translate(928, 316)" style="cursor:pointer">
      <rect width="166" height="28" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="83" y="18" text-anchor="middle" data-svg-text="house_co2">CO₂ —</text>
    </g>
    <g class="dt-mini-chip" data-entity-slot="highest_humidity" transform="translate(928, 424)" style="cursor:pointer">
      <rect width="166" height="28" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-chip-txt" x="83" y="18" text-anchor="middle" data-svg-text="house_rh">Fugt —</text>
    </g>
  </g>

  <!-- ==================== 3. MAIN DANTHERM HCH5 CABINET ==================== -->
  <ellipse cx="480" cy="482" rx="255" ry="14" fill="rgba(2,6,23,0.22)"/>
  <g filter="url(#${uid}-shadow)">
    <!-- Outer 2.5D unit chassis -->
    <rect x="224" y="42" width="512" height="426" rx="34" fill="url(#${uid}-cab)" stroke="var(--dt-ink)" stroke-width="3.2"/>
    <!-- Specular top bevel -->
    <path d="M258,48 H702" stroke="rgba(255,255,255,0.52)" stroke-width="4" stroke-linecap="round"/>
    <!-- Inner cutaway recess -->
    <rect x="242" y="72" width="476" height="378" rx="24" fill="var(--dt-chamber-bg)" stroke="var(--dt-ink)" stroke-width="2.4"/>
    <!-- Corner cartoon rivets -->
    <circle cx="242" cy="58" r="4" fill="#94a3b8" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="718" cy="58" r="4" fill="#94a3b8" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="242" cy="454" r="4" fill="#94a3b8" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <circle cx="718" cy="454" r="4" fill="#94a3b8" stroke="var(--dt-ink)" stroke-width="1.5"/>
    <!-- Brand nameplate -->
    <rect x="382" y="48" width="196" height="22" rx="11" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
    <text class="dt-brand-plate" x="480" y="63" text-anchor="middle" data-svg-text="unit_name">DANTHERM · HCH5</text>
  </g>

  <!-- ==================== 4. AIR DUCTS & ANIMATED FLOW STREAMS ==================== -->
  <!-- Duct outer walls (2.5D pipes) -->
  <g stroke="var(--dt-ink)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <!-- Top-left Intake duct: Outside -> Filter -> Exchanger -->
    <path d="M60,124 H345 Q388,124 418,162 L442,192 L408,224 L378,188 Q364,172 342,172 H60 Z" fill="url(#${uid}-duct-intake)"/>
    <!-- Top-right Post-HX duct: Exchanger -> Supply Fan -> Cabinet exit -->
    <path d="M518,192 L548,162 Q574,124 616,124 H768 V172 H618 Q594,172 578,190 L552,224 Z" fill="url(#${uid}-duct-posthx)"/>
    <!-- External Supply duct: Afterheat -> House diffuser -->
    <path d="M884,124 H976 V172 H884 Z" fill="url(#${uid}-duct-supply)"/>
    <!-- Bottom-right Extract duct: House -> Filter -> Exchanger (y: 356..404) -->
    <path d="M976,404 H612 Q570,404 540,368 L488,318 L522,286 L574,340 Q588,356 616,356 H976 Z" fill="url(#${uid}-duct-extract)"/>
    <!-- Bottom-left Exhaust duct: Exchanger -> Extract Fan -> Outside -->
    <path d="M442,290 L408,324 Q382,356 340,356 H60 V404 H346 Q392,404 422,368 L472,318 Z" fill="url(#${uid}-duct-exhaust)"/>
    <!-- Bypass arch duct above exchanger -->
    <path class="dt-bypass-duct" d="M350,126 Q390,82 480,82 Q570,82 610,126 L576,144 Q548,116 480,116 Q412,116 384,144 Z" fill="url(#${uid}-duct-bypass)"/>
  </g>

  <!-- Gloss highlights on horizontal ducts -->
  <g fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="3.2" stroke-linecap="round">
    <line x1="72" y1="133" x2="338" y2="133"/>
    <line x1="658" y1="133" x2="758" y2="133"/>
    <line x1="896" y1="133" x2="966" y2="133"/>
    <line x1="620" y1="365" x2="966" y2="365"/>
    <line x1="72" y1="365" x2="296" y2="365"/>
  </g>

  <!-- Animated continuous flow streamlines (DOM-stable CSS keyframes!) -->
  <g class="dt-flows" fill="none" stroke-linecap="round">
    <!-- Intake flow (left -> HX) -->
    <path class="dt-flow dt-flow-supply" d="M68,148 H342 Q378,148 408,182 L442,218" stroke="#e0f2fe" stroke-width="4.5"/>
    <path class="dt-flow dt-flow-supply dt-flow-alt" d="M68,158 H338 Q372,158 400,190 L432,226" stroke="#bae6fd" stroke-width="2.5"/>

    <!-- Bypass flow (visible when bypass is open/opening) -->
    <path class="dt-flow dt-flow-bypass" d="M356,136 Q400,98 480,98 Q560,98 604,136" stroke="#ecfeff" stroke-width="4.5"/>

    <!-- Post-HX -> Afterheat -> House flow -->
    <path class="dt-flow dt-flow-supply" d="M520,218 L558,180 Q584,148 620,148 H762" stroke="#dcfce7" stroke-width="4.5"/>
    <path class="dt-flow dt-flow-supply" d="M888,148 H992" stroke="#fef3c7" stroke-width="5"/>
    <path class="dt-flow dt-flow-supply dt-flow-alt" d="M888,158 H986" stroke="#fde68a" stroke-width="2.6"/>

    <!-- House -> Extract -> HX flow -->
    <path class="dt-flow dt-flow-extract" d="M982,380 H616 Q584,380 558,348 L522,306" stroke="#fce7f3" stroke-width="4.5"/>
    <path class="dt-flow dt-flow-extract dt-flow-alt" d="M982,390 H612 Q578,390 550,356 L516,314" stroke="#f5d0fe" stroke-width="2.5"/>

    <!-- HX -> Exhaust -> Outside flow -->
    <path class="dt-flow dt-flow-extract" d="M442,306 L402,350 Q374,380 338,380 H62" stroke="#dbeafe" stroke-width="4.5"/>
  </g>

  <!-- Diffuser plumes entering the house -->
  <g class="dt-plumes" fill="none" stroke="#fb923c" stroke-width="3" stroke-linecap="round">
    <path class="dt-plume-1" d="M982,138 Q1004,126 1024,136"/>
    <path class="dt-plume-2" d="M984,149 Q1010,149 1034,149"/>
    <path class="dt-plume-3" d="M982,160 Q1004,172 1024,162"/>
  </g>

  <!-- ==================== 5. PLEATED FILTERS ==================== -->
  ${pleatedFilter(260, 114, 30, 68, "intake")}
  ${pleatedFilter(670, 346, 30, 68, "extract")}

  <!-- ==================== 6. CENTRAL DIAMOND HEAT EXCHANGER ==================== -->
  <g class="dt-hx" data-entity-slot="supply_recovery" style="cursor:pointer">
    <!-- Outer diamond housing -->
    <polygon points="480,148 592,260 480,372 368,260" fill="url(#${uid}-hx-core)" stroke="var(--dt-ink)" stroke-width="3.2" stroke-linejoin="round"/>
    <!-- Internal cross-flow heat exchanger plates -->
    <g clip-path="url(#${uid}-hx-clip)">
      ${hxPlates.join("")}
      <!-- Glossy glass diagonal shine -->
      <polygon points="480,156 544,220 436,328 376,260" fill="rgba(255,255,255,0.12)"/>
    </g>
    <!-- Inner frame line -->
    <polygon points="480,158 582,260 480,362 378,260" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>

    <!-- Frost crystal alert overlay on cold corner of exchanger -->
    <g class="dt-hx-frost" transform="translate(414, 294)">
      <g class="dt-hx-frost-inner">
        <circle cx="0" cy="0" r="18" fill="rgba(56,189,248,0.34)" stroke="#38bdf8" stroke-width="2.2"/>
        <path d="M0,-12 V12 M-12,0 H12 M-8,-8 L8,8 M8,-8 L-8,8" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="3" fill="#ffffff"/>
      </g>
    </g>

    <!-- Center recovery medallion -->
    <g transform="translate(480, 260)">
      <circle cx="0" cy="3" r="46" fill="rgba(2,6,23,0.32)"/>
      <circle cx="0" cy="0" r="46" fill="var(--dt-medallion-bg)" stroke="var(--dt-ink)" stroke-width="2.8"/>
      <circle cx="0" cy="0" r="39" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="5"/>
      <circle class="dt-hx-ring" cx="0" cy="0" r="39" fill="none" stroke="#22c55e" stroke-width="5" stroke-linecap="round" stroke-dasharray="180 260" transform="rotate(-90)"/>
      <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-2" text-anchor="middle">—%</text>
      <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="15" text-anchor="middle">GENVINDING</text>
      <text class="dt-hx-micro" x="0" y="28" text-anchor="middle">VEKSLER</text>
    </g>
  </g>

  <!-- ==================== 7. MECHANICAL BYPASS DAMPER ==================== -->
  <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(480, 100)" style="cursor:pointer">
    <!-- Damper pivot housing -->
    <circle cx="0" cy="0" r="16" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
    <!-- Rotating mechanical damper blade -->
    <g class="dt-damper-blade">
      <rect x="-26" y="-4.5" width="52" height="9" rx="4.5" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="2"/>
      <line x1="-18" y1="-1.5" x2="18" y2="-1.5" stroke="rgba(255,255,255,0.65)" stroke-width="1.6" stroke-linecap="round"/>
    </g>
    <!-- Traveling gear indicator (spins while bypass opens/closes) -->
    <g class="dt-bypass-gear" transform="translate(34, -2)">
      <g class="dt-bypass-gear-inner">
        <circle cx="0" cy="0" r="9" fill="#fbbf24" stroke="var(--dt-ink)" stroke-width="1.8" stroke-dasharray="4 3"/>
        <circle cx="0" cy="0" r="3.5" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.4"/>
      </g>
    </g>
    <circle cx="0" cy="0" r="5" fill="#f8fafc" stroke="var(--dt-ink)" stroke-width="1.8"/>
  </g>
  <!-- Bypass status pill -->
  <g class="dt-mini-chip dt-bypass-chip" data-entity-slot="bypass" transform="translate(402, 121)" style="cursor:pointer">
    <rect width="156" height="24" rx="12" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
    <text class="dt-chip-txt" x="78" y="16" text-anchor="middle" data-svg-text="bypass_status">Bypass · Lukket</text>
  </g>

  <!-- ==================== 8. TWO 2.5D CENTRIFUGAL FANS ==================== -->
  ${fanRotor(620, 148, 36, uid, "supply")}
  ${fanRotor(340, 380, 36, uid, "extract")}

  <!-- Fan speed readouts -->
  <g class="dt-mini-chip" data-entity-slot="supply_fan_rpm" transform="translate(556, 200)" style="cursor:pointer">
    <rect width="128" height="24" rx="12" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
    <text class="dt-chip-txt" x="64" y="16" text-anchor="middle" data-svg-text="fan_supply">Indbl. —</text>
  </g>
  <g class="dt-mini-chip" data-entity-slot="extract_fan_rpm" transform="translate(276, 428)" style="cursor:pointer">
    <rect width="128" height="24" rx="12" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
    <text class="dt-chip-txt" x="64" y="16" text-anchor="middle" data-svg-text="fan_extract">Udsug. —</text>
  </g>

  <!-- ==================== 9. EXTERNAL WATER AFTERHEAT COIL ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <!-- Radiant heat glow behind coil when heating -->
    <ellipse class="dt-heat-aura" cx="826" cy="148" rx="76" ry="56" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <!-- Copper flow & return pipes running below the coil -->
    <g stroke="var(--dt-ink)" stroke-width="2.2">
      <!-- Flow (hot red) pipe -->
      <rect x="790" y="186" width="16" height="104" rx="6" fill="url(#${uid}-copper-hot)"/>
      <!-- Return (cooler blue) pipe -->
      <rect x="846" y="186" width="16" height="104" rx="6" fill="url(#${uid}-copper-ret)"/>
    </g>
    <!-- Animated water beads inside pipes -->
    <path class="dt-water-flow dt-water-up" d="M798,284 V194" fill="none" stroke="#fef2f2" stroke-width="3.6" stroke-linecap="round"/>
    <path class="dt-water-flow dt-water-down" d="M854,194 V284" fill="none" stroke="#dbeafe" stroke-width="3.6" stroke-linecap="round"/>

    <!-- Motorized 0-10V / Shelly valve actuator on flow pipe -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(798, 256)" style="cursor:pointer">
      <circle cx="0" cy="0" r="17" fill="#1e293b" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="21" fill="none" stroke="#fb923c" stroke-width="2.6"/>
      <circle cx="0" cy="0" r="11" fill="#f97316" stroke="var(--dt-ink)" stroke-width="1.6"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3.5" text-anchor="middle">—%</text>
    </g>

    <!-- Water Flow & Return pills -->
    <g class="dt-mini-chip dt-water-chip-hot" data-entity-slot="water_flow" transform="translate(746, 294)" style="cursor:pointer">
      <rect width="78" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="#ef4444" stroke-width="2"/>
      <text class="dt-chip-txt" x="39" y="17" text-anchor="middle" data-svg-text="water_flow">Frem —</text>
    </g>
    <g class="dt-mini-chip dt-water-chip-ret" data-entity-slot="water_return" transform="translate(830, 294)" style="cursor:pointer">
      <rect width="78" height="26" rx="13" fill="var(--dt-chip-bg)" stroke="#3b82f6" stroke-width="2"/>
      <text class="dt-chip-txt" x="39" y="17" text-anchor="middle" data-svg-text="water_return">Retur —</text>
    </g>
    ` : ""}

    <!-- Coil housing box -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect x="762" y="104" width="128" height="88" rx="18" fill="url(#${uid}-cab)" stroke="var(--dt-ink)" stroke-width="2.8"/>
      <rect x="772" y="114" width="108" height="68" rx="12" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2"/>
      <!-- Serpentine copper coil fins -->
      <g class="dt-coil-fins" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M786,174 V126 Q786,120 794,120 Q802,120 802,126 V168 Q802,174 810,174 Q818,174 818,168 V126 Q818,120 826,120 Q834,120 834,126 V168 Q834,174 842,174 Q850,174 850,168 V126 Q850,120 858,120 Q866,120 866,126 V174" stroke="var(--dt-ink)" stroke-width="9"/>
        <path class="dt-coil-tube" d="M786,174 V126 Q786,120 794,120 Q802,120 802,126 V168 Q802,174 810,174 Q818,174 818,168 V126 Q818,120 826,120 Q834,120 834,126 V168 Q834,174 842,174 Q850,174 850,168 V126 Q850,120 858,120 Q866,120 866,126 V174" stroke="#f97316" stroke-width="5.2"/>
        <path class="dt-coil-shine" d="M786,170 V128 M818,166 V128 M850,166 V128" stroke="rgba(255,255,255,0.45)" stroke-width="1.8"/>
      </g>
      <!-- Label plate above coil -->
      <rect x="774" y="84" width="104" height="22" rx="11" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-brand-plate" x="826" y="99" text-anchor="middle">EFTERVARME</text>
    </g>

    <!-- Frost lock shield + frost sensor pill -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(826, 208)" style="cursor:pointer">
      <rect x="-56" y="0" width="112" height="22" rx="11" fill="#0ea5e9" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-shield-txt" x="0" y="14.5" text-anchor="middle" data-svg-text="frost_pin">❄ Frostføler —</text>
    </g>
  </g>
  ` : ""}

  <!-- ==================== 10. CLICKABLE THERMAL SENSOR PILLS ==================== -->
  ${pillBadge(34, 62, 148, 52, "t_outdoor", "UDELUFT", "—", "cold", "outdoor_temperature")}
  ${pillBadge(574, 238, 146, 52, "t_before", "EFTER VEKSLER", "—", "teal", "afterheat_before")}
  ${pillBadge(938, 62, 148, 52, "t_supply", "IND I HUSET", "—", "warm", "supply_temperature", "t_lift")}
  ${pillBadge(938, 358, 148, 52, "t_extract", "FRA HUSET", "—", "extract", "extract_temperature")}
  ${pillBadge(34, 358, 148, 52, "t_exhaust", "AFKAST", "—", "exhaust", "exhaust_temperature")}

  <!-- Filter life badge inside cabinet bottom-right -->
  <g class="dt-mini-chip" data-entity-slot="filter_life" transform="translate(566, 428)" style="cursor:pointer">
    <rect width="140" height="24" rx="12" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="1.8"/>
    <text class="dt-chip-txt" x="70" y="16" text-anchor="middle" data-svg-text="filter_badge">Filter —</text>
  </g>

  <!-- ==================== 11. BOTTOM BUS: RASPBERRY PI <-> RS485 <-> HAC1 ==================== -->
  ${showBus ? `
  <g class="dt-bus-bar" transform="translate(0, 502)">
    <!-- RS485 cable -->
    <path d="M440,28 H680" stroke="var(--dt-ink)" stroke-width="7" stroke-linecap="round"/>
    <path class="dt-rs485-wire" d="M440,28 H680" stroke="#22c55e" stroke-width="3.2" stroke-linecap="round"/>
    <path class="dt-rs485-pulse" d="M444,28 H676" stroke="#dcfce7" stroke-width="3.4" stroke-linecap="round"/>

    <!-- Wire from HAC1 up to Afterheat Valve -->
    ${showAfterheat ? `<path d="M798,6 V-185" fill="none" stroke="var(--dt-ink)" stroke-width="3" stroke-dasharray="5 5" opacity="0.45"/>` : ""}

    <!-- Raspberry Pi cute cartoon board -->
    <g class="dt-pi-box" data-entity-slot="active_master" transform="translate(232, 4)" style="cursor:pointer">
      <rect width="210" height="48" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <!-- Mini green PCB -->
      <rect x="10" y="10" width="34" height="28" rx="5" fill="#16a34a" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <rect x="19" y="17" width="12" height="12" rx="2" fill="#334155" stroke="var(--dt-ink)" stroke-width="1.2"/>
      <circle class="dt-pi-led" cx="37" cy="16" r="3" fill="#4ade80"/>
      <text class="dt-bus-title" x="54" y="23">Raspberry Pi</text>
      <text class="dt-bus-sub" x="54" y="38" data-svg-text="bus_master">Master: —</text>
    </g>

    <!-- RS485 pill in the center -->
    <g class="dt-rs485-pill" data-entity-slot="rs485_healthy" transform="translate(490, 12)" style="cursor:pointer">
      <rect width="140" height="32" rx="16" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2"/>
      <circle class="dt-rs485-dot" cx="18" cy="16" r="5" fill="#22c55e"/>
      <text class="dt-chip-txt" x="78" y="20" text-anchor="middle" data-svg-text="bus_rs485">RS485 · —</text>
    </g>

    <!-- HAC1 + Shelly module -->
    <g class="dt-hac1-box" data-entity-slot="afterheat_climate" transform="translate(678, 4)" style="cursor:pointer">
      <rect width="210" height="48" rx="14" fill="var(--dt-chip-bg)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <rect x="10" y="10" width="34" height="28" rx="6" fill="#475569" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <rect x="15" y="15" width="24" height="10" rx="2" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="1.2"/>
      <circle cx="20" cy="32" r="2.4" fill="#fb923c"/>
      <circle cx="28" cy="32" r="2.4" fill="#22c55e"/>
      <text class="dt-bus-title" x="54" y="23">HAC1 · Eftervarme</text>
      <text class="dt-bus-sub" x="54" y="38" data-svg-text="bus_hac1">Ventil —</text>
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
