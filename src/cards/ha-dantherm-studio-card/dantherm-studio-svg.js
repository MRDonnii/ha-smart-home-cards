// dantherm-studio-svg.js — Exclusive, refined Apple/B&O-inspired precision glass & brushed metal
// cutaway illustration of the Dantherm HCH5 unit (viewBox 920 x 430):
// silky 3-layer laminar fluid airflow streams (exact 180px modulo seamless loop, zero stutter),
// satin counter-flow exchanger core with X-Ray mode, precision brushed-metal 7-blade turbines,
// authentic Dantherm HCH5 lower-channel extract bypass with motorized damper & copper actuator
// under the extract turbine, and a refined glass-and-copper water afterheat module.

export const ROUTE_SUPPLY =
  "M908,122 H794 Q756,122 722,138 Q670,152 622,166 L530,204 L438,242 Q394,262 368,288 H12";

export const ROUTE_EXTRACT_CORE =
  "M12,122 H388 Q420,122 448,154 L530,204 L612,254 Q656,274 722,276 Q764,276 794,288 H908";

// Authentic Dantherm HCH5 bypass: Extract (T3) passes the extract filter, then drops down
// BEFORE the exchanger core, glides through the lower glass bypass channel underneath
// the core, passes through the open precision damper under the extract turbine, and exits to T4.
// Supply ALWAYS crosses the exchanger core (P1 -> P2).
export const ROUTE_EXTRACT_BYPASS =
  "M12,122 H348 Q368,122 368,146 V316 Q368,338 392,338 H694 Q722,338 722,312 V276 Q764,276 794,288 H908";

/** Render a sleek, precision 7-blade brushed-metal turbine fan. */
function precisionTurbine(cx, cy, uid, role, entitySlot) {
  const r = 38;
  const blades = [];
  for (let i = 0; i < 7; i += 1) {
    const a = (i * 360) / 7;
    blades.push(
      `<path d="M-2.5,-8 C3,-18 12,-27 27,-29 C30,-22 22,-11 9,-4.5 Z" transform="rotate(${a.toFixed(1)})" fill="url(#${uid}-blade-${role})" opacity="0.95"/>`
    );
  }
  return `
    <g class="dt-fan-wrap dt-fan-${role}" data-entity-slot="${entitySlot}" transform="translate(${cx},${cy})" style="cursor:pointer">
      <circle cx="0" cy="4" r="${r + 7}" fill="rgba(2,6,23,0.38)"/>
      <circle cx="0" cy="0" r="${r + 6}" fill="url(#${uid}-ring-${role})" stroke="var(--dt-hairline-hi)" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="${r}" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <circle class="dt-fan-blur dt-fan-blur-${role}" cx="0" cy="0" r="${r - 2}" fill="url(#${uid}-blur-${role})"/>
      <g class="dt-rotor dt-rotor-${role}">
        ${blades.join("")}
      </g>
      <circle cx="0" cy="0" r="11" fill="url(#${uid}-hub)" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <circle cx="-2.5" cy="-2.5" r="2.6" fill="rgba(255,255,255,0.72)"/>
    </g>`;
}

/** Render a sleek frosted-glass filter cassette with subtle health indicator LED. */
function precisionFilter(cx, cy, slot) {
  return `
    <g class="dt-filter dt-filter-${slot}" data-entity-slot="filter_life" transform="translate(${cx},${cy})" style="cursor:pointer">
      <rect x="-14" y="-32" width="28" height="64" rx="8" fill="var(--dt-filter-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.2"/>
      <path d="M-7,-21 L7,-14 L-7,-7 L7,0 L-7,7 L7,14 L-7,21" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle class="dt-filter-led" cx="0" cy="32" r="3.8" fill="#22c55e" stroke="var(--dt-chamber-bg)" stroke-width="1.5"/>
    </g>`;
}

/** Generate the refined, luxury precision glass & brushed metal HCH5 SVG (920 x 430). */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true } = {}) {
  const corePoly = "460,126 600,126 654,204 600,282 460,282 406,204";
  const coilPath =
    "M98,324 V260 Q98,253 107,253 Q116,253 116,260 V316 Q116,323 125,323 Q134,323 134,316 V260 Q134,253 143,253 Q152,253 152,260 V324";

  return `
<svg class="dt-unit-svg" viewBox="0 0 920 430" role="img" aria-label="Dantherm HCH5 præcisions-tværsnit">
  <defs>
    <!-- Brushed Titanium / Satin Chassis -->
    <linearGradient id="${uid}-chassis" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cap-top)"/>
      <stop offset="52%" stop-color="var(--dt-cap-mid)"/>
      <stop offset="100%" stop-color="var(--dt-cap-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.09)"/>
      <stop offset="42%" stop-color="rgba(255,255,255,0.01)"/>
      <stop offset="100%" stop-color="rgba(56,189,248,0.04)"/>
    </linearGradient>
    <linearGradient id="${uid}-pipe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-pipe-hi)"/>
      <stop offset="48%" stop-color="var(--dt-pipe-mid)"/>
      <stop offset="100%" stop-color="var(--dt-pipe-lo)"/>
    </linearGradient>

    <!-- Dynamic Thermal Airflow Gradients (stops live-patched smoothly!) -->
    <linearGradient id="${uid}-air-supply" gradientUnits="userSpaceOnUse" x1="900" y1="0" x2="20" y2="0">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-1" offset="34%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="sup-2" offset="64%" stop-color="#10b981"/>
      <stop data-grad-stop="sup-3" offset="84%" stop-color="#f59e0b"/>
      <stop data-grad-stop="sup-4" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-air-extract" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="900" y2="0">
      <stop data-grad-stop="ext-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="ext-1" offset="40%" stop-color="#ec4899"/>
      <stop data-grad-stop="ext-2" offset="72%" stop-color="#6366f1"/>
      <stop data-grad-stop="ext-3" offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="${uid}-air-bypass" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="900" y2="0">
      <stop data-grad-stop="byp-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="byp-1" offset="55%" stop-color="#fb7185"/>
      <stop data-grad-stop="byp-2" offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- Satin Heat Exchanger Core -->
    <linearGradient id="${uid}-hx-core" x1="1" y1="0.15" x2="0" y2="0.85">
      <stop data-grad-stop="hx-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="hx-1" offset="45%" stop-color="#14b8a6"/>
      <stop data-grad-stop="hx-2" offset="78%" stop-color="#f59e0b"/>
      <stop data-grad-stop="hx-3" offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- Brushed Metal Turbine Rings & Blades -->
    <linearGradient id="${uid}-ring-supply" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="${uid}-ring-extract" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-supply" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#bae6fd"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-extract" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f5d0fe"/>
      <stop offset="100%" stop-color="#9333ea"/>
    </linearGradient>
    <radialGradient id="${uid}-blur-supply" cx="50%" cy="50%" r="50%">
      <stop offset="32%" stop-color="#38bdf8" stop-opacity="0"/>
      <stop offset="84%" stop-color="#38bdf8" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.04"/>
    </radialGradient>
    <radialGradient id="${uid}-blur-extract" cx="50%" cy="50%" r="50%">
      <stop offset="32%" stop-color="#d946ef" stop-opacity="0"/>
      <stop offset="84%" stop-color="#c084fc" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#fae8ff" stop-opacity="0.04"/>
    </radialGradient>
    <radialGradient id="${uid}-hub" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#e2e8f0"/>
      <stop offset="100%" stop-color="#475569"/>
    </radialGradient>

    <!-- Polished Copper Water Coil Gradient & Soft Thermal Glow -->
    <linearGradient id="${uid}-water-coil" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="w-flow" offset="0%" stop-color="#ef4444"/>
      <stop data-grad-stop="w-mid" offset="50%" stop-color="#f97316"/>
      <stop data-grad-stop="w-ret" offset="100%" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="54%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.72"/>
      <stop offset="60%" stop-color="#ef4444" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
    </radialGradient>

    <clipPath id="${uid}-hx-clip">
      <polygon points="${corePoly}"/>
    </clipPath>
    <clipPath id="${uid}-win-clip">
      <rect x="268" y="44" width="576" height="336" rx="34"/>
    </clipPath>

    <filter id="${uid}-shadow" x="-10%" y="-10%" width="120%" height="128%">
      <feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#020617" flood-opacity="0.34"/>
    </filter>
    <filter id="${uid}-fog" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
  </defs>

  <!-- Subtle Ambient Ground Shadow -->
  <ellipse cx="556" cy="406" rx="296" ry="15" fill="rgba(2,6,23,0.22)"/>
  ${showAfterheat ? `<ellipse cx="125" cy="406" rx="68" ry="10" fill="rgba(2,6,23,0.18)"/>` : ""}

  <!-- ==================== 1. SLEEK BRUSHED-METAL DUCT PIPES ==================== -->
  <g stroke="var(--dt-hairline)" stroke-width="1.2">
    <rect x="10" y="98" width="252" height="48" rx="12" fill="url(#${uid}-pipe)"/>
    <rect x="10" y="264" width="252" height="48" rx="12" fill="url(#${uid}-pipe)"/>
    <rect x="844" y="98" width="66" height="48" rx="12" fill="url(#${uid}-pipe)"/>
    <rect x="844" y="264" width="66" height="48" rx="12" fill="url(#${uid}-pipe)"/>
  </g>
  <g fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.8" stroke-linecap="round">
    <line x1="20" y1="104" x2="250" y2="104"/>
    <line x1="20" y1="270" x2="250" y2="270"/>
    <line x1="852" y1="104" x2="900" y2="104"/>
    <line x1="852" y1="270" x2="900" y2="270"/>
  </g>

  <!-- Fireplace Subtle Flame Emblem (visible only when fireplace active) -->
  <g class="dt-house-flame" transform="translate(125, 62)">
    <g class="dt-house-flame-inner">
      <circle cx="0" cy="0" r="22" fill="rgba(249,115,22,0.18)" stroke="rgba(251,146,60,0.65)" stroke-width="1.4"/>
      <path d="M0,-14 C8,-5 11,2 8,10 C5,15 -5,15 -8,10 C-11,2 -8,-5 0,-14 Z" fill="#f97316"/>
      <path d="M0,-6 C4,0 5,4 3,8 C1.5,11 -1.5,11 -3,8 C-5,4 -4,0 0,-6 Z" fill="#fde047"/>
    </g>
  </g>

  <!-- ==================== 2. PRECISION GLASS & TITANIUM UNIT CHASSIS ==================== -->
  <g filter="url(#${uid}-shadow)">
    <!-- Outer Satin Frame -->
    <rect x="250" y="26" width="612" height="372" rx="44" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.6"/>
    <!-- Delicate Top Rim Specular Highlight -->
    <path d="M298,28 H814" stroke="rgba(255,255,255,0.42)" stroke-width="2" stroke-linecap="round"/>
    <!-- Deep Glass Observation Chamber -->
    <rect x="268" y="44" width="576" height="336" rx="34" fill="var(--dt-chamber-bg)" stroke="var(--dt-hairline)" stroke-width="1.2"/>

    <g clip-path="url(#${uid}-win-clip)">
      <!-- Subtle Architectural Hairline Grid -->
      <g stroke="rgba(148,163,184,0.055)" stroke-width="1">
        <line x1="350" y1="44" x2="350" y2="380"/><line x1="440" y1="44" x2="440" y2="380"/>
        <line x1="530" y1="44" x2="530" y2="380"/><line x1="620" y1="44" x2="620" y2="380"/>
        <line x1="710" y1="44" x2="710" y2="380"/><line x1="800" y1="44" x2="800" y2="380"/>
        <line x1="268" y1="128" x2="844" y2="128"/><line x1="268" y1="204" x2="844" y2="204"/>
        <line x1="268" y1="280" x2="844" y2="280"/>
      </g>

      <!-- ===== INTEGRATED LOWER BYPASS GLASS CHANNEL (AUTHENTIC HCH5) ===== -->
      <g class="dt-bypass-channel-wrap" data-entity-slot="bypass" style="cursor:pointer">
        <rect x="352" y="320" width="386" height="36" rx="18" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.09)" stroke-width="1.2"/>
        <rect class="dt-bypass-channel-glow" x="354" y="322" width="382" height="32" rx="16" fill="url(#${uid}-air-bypass)"/>
      </g>

      <!-- ===== SILKY 3-LAYER LAMINAR FLUID AIRFLOW (EXACT 180px SEAMLESS LOOP!) ===== -->
      <g class="dt-air-under-core">
        <!-- Layer A: Soft Volumetric Thermal Glow -->
        <g filter="url(#${uid}-fog)" opacity="0.54">
          <path class="dt-fog dt-fog-supply" d="${ROUTE_SUPPLY}" fill="none" stroke="url(#${uid}-air-supply)" stroke-width="26" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-extract dt-route-core" d="${ROUTE_EXTRACT_CORE}" fill="none" stroke="url(#${uid}-air-extract)" stroke-width="26" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-bypass dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" fill="none" stroke="url(#${uid}-air-bypass)" stroke-width="26" stroke-linecap="round"/>
        </g>

        <!-- Layer B + C: Long Silky Laminar Streams + Floating Luminous Pearls -->
        <g fill="none" stroke-linecap="round">
          <path d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="10" opacity="0.28"/>
          <path class="dt-flow dt-flow-supply" d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="9.5"/>
          <path class="dt-flow dt-flow-supply dt-flow-pearl" d="${ROUTE_SUPPLY}" stroke="#ffffff" stroke-width="3.6"/>

          <g class="dt-route-core">
            <path d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="10" opacity="0.28"/>
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="9.5"/>
            <path class="dt-flow dt-flow-extract dt-flow-pearl" d="${ROUTE_EXTRACT_CORE}" stroke="#ffffff" stroke-width="3.6"/>
          </g>

          <g class="dt-route-bypass">
            <path d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="10" opacity="0.32"/>
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="9.5"/>
            <path class="dt-flow dt-flow-extract dt-flow-pearl" d="${ROUTE_EXTRACT_BYPASS}" stroke="#fef3c7" stroke-width="3.8"/>
          </g>
        </g>
      </g>

      <!-- ===== TWO REFINED FROSTED-GLASS FILTER CASSETTES ===== -->
      ${precisionFilter(318, 122, "extract")}
      ${precisionFilter(796, 122, "intake")}

      <!-- ===== PRECISION SATIN HEXAGONAL COUNTER-FLOW HEAT EXCHANGER (CLICK FOR X-RAY) ===== -->
      <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
        <title>Tryk på varmeveksleren for Røntgen-visning</title>
        <g class="dt-hx-shell">
          <!-- Soft ambient thermal halo behind core -->
          <polygon points="${corePoly}" fill="url(#${uid}-hx-core)" opacity="0.18" transform="translate(530,204) scale(1.06) translate(-530,-204)"/>
          <!-- Main satin metallic-glass face -->
          <polygon class="dt-hx-face" points="${corePoly}" fill="url(#${uid}-hx-core)" stroke="rgba(255,255,255,0.28)" stroke-width="1.6" stroke-linejoin="round"/>
          <!-- Precision etched counter-flow micro-plates -->
          <g clip-path="url(#${uid}-hx-clip)">
            <g stroke="rgba(255,255,255,0.24)" stroke-width="1.2">
              <line x1="406" y1="142" x2="654" y2="142"/><line x1="406" y1="156" x2="654" y2="156"/>
              <line x1="406" y1="170" x2="654" y2="170"/><line x1="406" y1="184" x2="654" y2="184"/>
              <line x1="406" y1="198" x2="654" y2="198"/><line x1="406" y1="212" x2="654" y2="212"/>
              <line x1="406" y1="226" x2="654" y2="226"/><line x1="406" y1="240" x2="654" y2="240"/>
              <line x1="406" y1="254" x2="654" y2="254"/><line x1="406" y1="268" x2="654" y2="268"/>
            </g>
            <!-- Soft architectural glass sheen -->
            <polygon points="460,126 550,126 470,282 406,204" fill="rgba(255,255,255,0.11)"/>
          </g>
        </g>

        <!-- Minimal Etched Port Markers (P3, P1, P2, P4) -->
        <g class="dt-port-badges">
          <circle cx="464" cy="144" r="11" fill="rgba(9,15,29,0.72)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/><text class="dt-port-txt" x="464" y="147.8" text-anchor="middle">P3</text>
          <circle cx="596" cy="144" r="11" fill="rgba(9,15,29,0.72)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/><text class="dt-port-txt" x="596" y="147.8" text-anchor="middle">P1</text>
          <circle cx="464" cy="264" r="11" fill="rgba(9,15,29,0.72)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/><text class="dt-port-txt" x="464" y="267.8" text-anchor="middle">P2</text>
          <circle cx="596" cy="264" r="11" fill="rgba(9,15,29,0.72)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/><text class="dt-port-txt" x="596" y="267.8" text-anchor="middle">P4</text>
        </g>

        <!-- X-Ray Thermal Exchange Halo -->
        <g class="dt-xray-sparks" transform="translate(530, 204)">
          <circle cx="0" cy="0" r="70" fill="rgba(253,224,71,0.08)"/>
          <circle class="dt-spark-ring" cx="0" cy="0" r="64" fill="none" stroke="rgba(253,224,71,0.75)" stroke-width="1.8" stroke-dasharray="14 14"/>
        </g>

        <!-- Frost Warning Emblem on Cold P4 Corner -->
        <g class="dt-hx-frost" transform="translate(626, 232)">
          <g class="dt-hx-frost-inner">
            <circle cx="0" cy="0" r="16" fill="rgba(14,165,233,0.28)" stroke="rgba(125,211,252,0.85)" stroke-width="1.4"/>
            <path d="M0,-9 V9 M-9,0 H9 M-6.5,-6.5 L6.5,6.5 M6.5,-6.5 L-6.5,6.5" stroke="#e0f2fe" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        </g>

        <!-- Refined Minimal Glass Medallion -->
        <g class="dt-core-medallion" transform="translate(530, 204)">
          <circle cx="0" cy="4" r="54" fill="rgba(2,6,23,0.42)"/>
          <circle cx="0" cy="0" r="54" fill="var(--dt-medallion-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
          <circle cx="0" cy="0" r="46" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="4.5"/>
          <circle class="dt-hx-ring" cx="0" cy="0" r="46" fill="none" stroke="#22c55e" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="216 300" transform="rotate(-90)"/>
          <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-4" text-anchor="middle">—%</text>
          <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="13" text-anchor="middle">GENVINDING</text>
          <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="27" text-anchor="middle">RØNTGEN</text>
        </g>
      </g>

      <!-- ===== TWO PRECISION BRUSHED-METAL TURBINE FANS (RIGHT SIDE) ===== -->
      ${precisionTurbine(722, 138, uid, "supply", "supply_fan_rpm")}
      ${precisionTurbine(722, 268, uid, "extract", "extract_fan_rpm")}

      <!-- ===== PRECISION MOTORIZED BYPASS DAMPER UNDER EXTRACT TURBINE ===== -->
      <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(722, 338)" style="cursor:pointer">
        <rect x="-25" y="-16" width="50" height="28" rx="8" fill="var(--dt-plate-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.4"/>
        <!-- Smoothly rotating brushed-aluminum damper blade (90° = closed, 0° = open) -->
        <g class="dt-damper-blade">
          <rect x="-19" y="-3.8" width="38" height="7.6" rx="3.8" fill="#38bdf8" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
        </g>
        <circle cx="0" cy="0" r="4.2" fill="#e2e8f0" stroke="var(--dt-chamber-deep)" stroke-width="1.4"/>
        <!-- Sleek Copper-Orange Actuator Housing -->
        <rect x="-18" y="14" width="36" height="12" rx="4" fill="#ea580c" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
        <!-- Subtle travel indicator ring -->
        <g class="dt-bypass-gear" transform="translate(36, -2)">
          <g class="dt-bypass-gear-inner">
            <circle cx="0" cy="0" r="9.5" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="5 3"/>
            <circle cx="0" cy="0" r="3" fill="#fbbf24"/>
          </g>
        </g>
      </g>

      <!-- Crisp Translucent Glass Bypass Status Pill ABOVE airflow -->
      <g class="dt-bypass-ch-pill" data-entity-slot="bypass" transform="translate(410, 326)" style="cursor:pointer">
        <rect width="240" height="24" rx="12" fill="rgba(9,15,29,0.82)" stroke="rgba(255,255,255,0.16)" stroke-width="1.1"/>
        <text class="dt-bypass-ch-lbl" x="120" y="15.5" text-anchor="middle" data-svg-text="bypass_channel_lbl">BYPASS · LUKKET</text>
      </g>

      <!-- Subtle Observation Glass Sheen -->
      <rect x="268" y="44" width="576" height="336" rx="34" fill="url(#${uid}-glass)" pointer-events="none"/>
    </g>
  </g>

  <!-- ==================== 3. EXTERNAL SILKY AIRFLOW OVERLAY ==================== -->
  <g class="dt-air-outside" fill="none" stroke-linecap="round">
    <path d="M12,122 H260" stroke="url(#${uid}-air-extract)" stroke-width="10" opacity="0.25"/>
    <path class="dt-flow dt-flow-extract" d="M12,122 H260" stroke="url(#${uid}-air-extract)" stroke-width="9"/>
    <path class="dt-flow dt-flow-extract dt-flow-pearl" d="M12,122 H260" stroke="#ffffff" stroke-width="3.4"/>

    <path d="M260,288 H12" stroke="url(#${uid}-air-supply)" stroke-width="10" opacity="0.25"/>
    <path class="dt-flow dt-flow-supply" d="M260,288 H12" stroke="url(#${uid}-air-supply)" stroke-width="9"/>
    <path class="dt-flow dt-flow-supply dt-flow-pearl" d="M260,288 H12" stroke="#ffffff" stroke-width="3.4"/>

    <path d="M908,122 H844" stroke="url(#${uid}-air-supply)" stroke-width="10" opacity="0.25"/>
    <path class="dt-flow dt-flow-supply" d="M908,122 H844" stroke="url(#${uid}-air-supply)" stroke-width="9"/>
    <path class="dt-flow dt-flow-supply dt-flow-pearl" d="M908,122 H844" stroke="#ffffff" stroke-width="3.4"/>

    <g class="dt-route-core">
      <path d="M844,288 H908" stroke="url(#${uid}-air-extract)" stroke-width="10" opacity="0.25"/>
      <path class="dt-flow dt-flow-extract" d="M844,288 H908" stroke="url(#${uid}-air-extract)" stroke-width="9"/>
      <path class="dt-flow dt-flow-extract dt-flow-pearl" d="M844,288 H908" stroke="#ffffff" stroke-width="3.4"/>
    </g>
    <g class="dt-route-bypass">
      <path d="M844,288 H908" stroke="url(#${uid}-air-bypass)" stroke-width="10" opacity="0.3"/>
      <path class="dt-flow dt-flow-extract" d="M844,288 H908" stroke="url(#${uid}-air-bypass)" stroke-width="9"/>
      <path class="dt-flow dt-flow-extract dt-flow-pearl" d="M844,288 H908" stroke="#fef3c7" stroke-width="3.4"/>
    </g>
  </g>

  <!-- ==================== 4. REFINED GLASS & COPPER WATER-COIL MODULE ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <circle class="dt-heat-aura" cx="125" cy="288" r="76" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <g stroke="var(--dt-hairline)" stroke-width="1.2">
      <rect x="92" y="330" width="14" height="72" rx="5" fill="#ef4444"/>
      <rect x="144" y="330" width="14" height="72" rx="5" fill="#3b82f6"/>
    </g>
    <path class="dt-water-flow dt-water-up" d="M99,396 V336" fill="none" stroke="#fef2f2" stroke-width="2.8" stroke-linecap="round"/>
    <path class="dt-water-flow dt-water-down" d="M151,336 V396" fill="none" stroke="#dbeafe" stroke-width="2.8" stroke-linecap="round"/>

    <!-- Motorized Valve + Breathing Shelly Pulse Ring -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(99, 370)" style="cursor:pointer">
      <circle cx="0" cy="0" r="18" fill="#0f172a" stroke="var(--dt-hairline-hi)" stroke-width="1.4"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="23" fill="none" stroke="#fb923c" stroke-width="2.2"/>
      <circle cx="0" cy="0" r="12.5" fill="#ea580c"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3.5" text-anchor="middle">—%</text>
    </g>
    ` : ""}

    <!-- Precision Round Glass & Titanium Coil Pod -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <circle cx="125" cy="292" r="54" fill="rgba(2,6,23,0.34)"/>
      <circle cx="125" cy="288" r="54" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.6"/>
      <circle cx="125" cy="288" r="45" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <path class="dt-coil-tube" d="${coilPath}" fill="none" stroke="url(#${uid}-water-coil)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="dt-water-flow dt-water-up" d="${coilPath}" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2" stroke-linecap="round"/>
      <path d="M97,258 A40,40 0 0,1 153,258" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-linecap="round"/>
    </g>

    <!-- Frosted Frost-Lock Shield Badge -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(125, 212)" style="cursor:pointer">
      <rect x="-46" y="0" width="92" height="24" rx="12" fill="rgba(14,165,233,0.9)" stroke="rgba(255,255,255,0.32)" stroke-width="1.1"/>
      <text class="dt-shield-txt" x="0" y="15.5" text-anchor="middle" data-svg-text="frost_pin">❄ 17,6°</text>
    </g>

    <!-- Sleek Measured T2 Sensor Badge -->
    <g class="dt-t2-pin" data-entity-slot="afterheat_before" transform="translate(216, 264)" style="cursor:pointer">
      <line x1="0" y1="0" x2="0" y2="-22" stroke="rgba(255,255,255,0.35)" stroke-width="1.6"/>
      <circle cx="0" cy="0" r="4.5" fill="#14b8a6" stroke="var(--dt-chamber-bg)" stroke-width="1.6"/>
      <rect x="-43" y="-54" width="86" height="32" rx="12" fill="rgba(13,148,136,0.92)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
      <text class="dt-t2-val" data-svg-text="t_before" x="0" y="-33" text-anchor="middle">T2 —</text>
    </g>
  </g>
  ` : ""}
</svg>`;
}

/** Refined, minimal luxury stroke icons for section cards, controls and hero KPIs. */
export const CARTOON_ICONS = {
  unit: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="10"/><path d="M14 14c0-4 3-6 6-4s1 6-6 4zm0 0c4 0 6 3 4 6s-6 1-4-6zm0 0c0 4-3 6-6 4s-1-6 6-4zm0 0c-4 0-6-3-4-6s6-1 4 6z"/></svg>`,
  heat: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4 5 7 8 7 13a7 7 0 11-14 0c0-3 2-6 4-8 0 2 1.5 3.5 3 3.5-.5-2.5 0-5.5 0-8.5z"/></svg>`,
  air: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h13a3 3 0 10-3-3"/><path d="M4 16h17a3 3 0 11-3 3"/><path d="M4 21h9a2.5 2.5 0 11-2.5 2.5"/></svg>`,
  energy: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3L6 16h7l-2 9 11-13h-7l2-9z"/></svg>`,
  boost: `<svg viewBox="0 0 28 28" fill="none" stroke="#fbbf24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3L6 16h8l-2 9 10-13h-8l2-9z"/></svg>`,
  bypass: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h7c3 0 5-3 7-6s4-4 6-4"/><path d="M20 5l4 4-4 4"/><circle cx="11" cy="19" r="2.6"/></svg>`,
  fireplace: `<svg viewBox="0 0 28 28" fill="none" stroke="#fb923c" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4 5 7 8 7 13a7 7 0 11-14 0c0-3 2-6 4-8 0 2 1.5 3.5 3 3.5-.5-2.5 0-5.5 0-8.5z"/></svg>`,
  bonfire: `<svg viewBox="0 0 28 28" fill="none" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 23l16-4M6 19l16 4"/><path d="M14 5c3.5 4.5 5.5 7 5.5 10.5a5.5 5.5 0 11-11 0C8.5 12 10.5 9.5 14 5z"/></svg>`,
  cool: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v20M4 14h20M7 7l14 14M21 7L7 21"/></svg>`,
  filter: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="18" height="18" rx="4"/><path d="M8 10l3 8 3-8 3 8 3-8"/></svg>`,
  co2: `<svg viewBox="0 0 28 28" fill="none" stroke="#4ade80" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 20h13a4.5 4.5 0 00.5-9 6 6 0 00-11.5-1.5A4.5 4.5 0 008 20z"/></svg>`,
  drop: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4.5 6 7.5 10 7.5 13.5a7.5 7.5 0 11-15 0C6.5 14 9.5 10 14 4z"/></svg>`,
  frost: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3l8 3.5V13c0 5.5-3.5 9-8 11-4.5-2-8-5.5-8-11V6.5L14 3z"/></svg>`,
  leaf: `<svg viewBox="0 0 28 28" fill="none" stroke="#4ade80" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22C6 12 13 6 22 6c0 10-6 16-16 16z"/><path d="M6 22c4-4.5 8.5-8.5 13.5-12"/></svg>`,
};
