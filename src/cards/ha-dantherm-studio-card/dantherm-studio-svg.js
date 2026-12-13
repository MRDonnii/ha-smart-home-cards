// dantherm-studio-svg.js — Completely fresh, playful-yet-precise "Air-Lab Capsule" cartoon cutaway
// (viewBox 920 x 430): panoramic glass observation window, sculpted glowing crystal counter-flow core,
// chunky 6-blade cartoon turbines, transparent lower bypass glass tunnel with mechanical flap valve
// & orange motor under the extract fan, and a glowing round copper-coil afterheat pod.
// All detailed numeric readouts live in crisp high-contrast HTML HUD cards around the diorama.

export const ROUTE_SUPPLY =
  "M906,122 H792 Q756,122 722,138 Q670,152 622,166 L530,204 L438,242 Q394,262 368,288 H16";

export const ROUTE_EXTRACT_CORE =
  "M16,122 H388 Q420,122 448,154 L530,204 L612,254 Q656,274 722,276 Q764,276 792,288 H906";

// Authentic Dantherm HCH5 bypass: Extract (T3) passes the extract filter, then drops down
// BEFORE the crystal core, rushes through the transparent lower glass bypass tunnel underneath
// the core, passes right through the open flap damper under the extract turbine, and exits to T4!
// Supply ALWAYS crosses the crystal core.
export const ROUTE_EXTRACT_BYPASS =
  "M16,122 H346 Q368,122 368,148 V314 Q368,338 394,338 H694 Q722,338 722,312 V276 Q764,276 792,288 H906";

/** Render a chunky, expressive 6-blade cartoon turbine fan. */
function cartoonTurbine(cx, cy, uid, role, entitySlot) {
  const r = 38;
  const blades = [];
  for (let i = 0; i < 6; i += 1) {
    const a = i * 60;
    blades.push(
      `<path d="M-3,-9 C4,-20 14,-28 28,-28 C33,-20 26,-9 11,-4 Z" transform="rotate(${a})" fill="url(#${uid}-blade-${role})" stroke="var(--dt-ink)" stroke-width="2" stroke-linejoin="round"/>`
    );
  }
  return `
    <g class="dt-fan-wrap dt-fan-${role}" data-entity-slot="${entitySlot}" transform="translate(${cx},${cy})" style="cursor:pointer">
      <circle cx="0" cy="4" r="${r + 7}" fill="rgba(2,6,23,0.32)"/>
      <circle cx="0" cy="0" r="${r + 6}" fill="url(#${uid}-ring-${role})" stroke="var(--dt-ink)" stroke-width="3"/>
      <circle cx="0" cy="0" r="${r}" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <circle class="dt-fan-blur dt-fan-blur-${role}" cx="0" cy="0" r="${r - 3}" fill="url(#${uid}-blur-${role})"/>
      <g class="dt-rotor dt-rotor-${role}">
        ${blades.join("")}
      </g>
      <circle cx="0" cy="0" r="12" fill="url(#${uid}-hub)" stroke="var(--dt-ink)" stroke-width="2.4"/>
      <circle cx="-3" cy="-3" r="3.5" fill="rgba(255,255,255,0.82)"/>
      <path d="M-${r * 0.65},-${r * 0.85} A${r + 4},${r + 4} 0 0,1 ${r * 0.65},-${r * 0.85}" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="2.6" stroke-linecap="round"/>
    </g>`;
}

/** Render a colorful cartoon filter cartridge capsule with health glow. */
function cartoonFilter(cx, cy, slot) {
  return `
    <g class="dt-filter dt-filter-${slot}" data-entity-slot="filter_life" transform="translate(${cx},${cy})" style="cursor:pointer">
      <rect x="-17" y="-34" width="34" height="68" rx="12" fill="var(--dt-filter-bg)" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <path d="M-9,-22 L9,-14 L-9,-6 L9,2 L-9,10 L9,18 L-9,24" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="-10" y1="-28" x2="10" y2="-28" stroke="rgba(255,255,255,0.65)" stroke-width="2.6" stroke-linecap="round"/>
      <circle class="dt-filter-led" cx="0" cy="34" r="5" fill="#22c55e" stroke="var(--dt-ink)" stroke-width="1.8"/>
    </g>`;
}

/** Generate the fresh, airy, high-craft Air-Lab Capsule cutaway SVG (920 x 430). */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true } = {}) {
  const crystal = "460,126 600,126 654,204 600,282 460,282 406,204";
  const coilPath =
    "M98,326 V260 Q98,252 107,252 Q116,252 116,260 V316 Q116,324 125,324 Q134,324 134,316 V260 Q134,252 143,252 Q152,252 152,260 V326";

  return `
<svg class="dt-unit-svg" viewBox="0 0 920 430" role="img" aria-label="Dantherm HCH5 Air-Lab animeret tværsnit">
  <defs>
    <!-- Soft Capsule Shell -->
    <linearGradient id="${uid}-cap-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cap-top)"/>
      <stop offset="55%" stop-color="var(--dt-cap-mid)"/>
      <stop offset="100%" stop-color="var(--dt-cap-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.14)"/>
      <stop offset="45%" stop-color="rgba(255,255,255,0.02)"/>
      <stop offset="100%" stop-color="rgba(56,189,248,0.06)"/>
    </linearGradient>
    <linearGradient id="${uid}-pipe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-pipe-hi)"/>
      <stop offset="50%" stop-color="var(--dt-pipe-mid)"/>
      <stop offset="100%" stop-color="var(--dt-pipe-lo)"/>
    </linearGradient>

    <!-- Dynamic Thermal Airflow Gradients (live-updated via stop-color!) -->
    <linearGradient id="${uid}-air-supply" gradientUnits="userSpaceOnUse" x1="900" y1="0" x2="20" y2="0">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-1" offset="34%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="sup-2" offset="64%" stop-color="#22c55e"/>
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

    <!-- Crystal Exchanger Core -->
    <linearGradient id="${uid}-hx-core" x1="1" y1="0.1" x2="0" y2="0.9">
      <stop data-grad-stop="hx-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="hx-1" offset="42%" stop-color="#2dd4bf"/>
      <stop data-grad-stop="hx-2" offset="75%" stop-color="#fbbf24"/>
      <stop data-grad-stop="hx-3" offset="100%" stop-color="#fb7185"/>
    </linearGradient>

    <!-- Turbine Rings & Blades -->
    <linearGradient id="${uid}-ring-supply" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>
    <linearGradient id="${uid}-ring-extract" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e879f9"/>
      <stop offset="100%" stop-color="#7e22ce"/>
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
      <stop offset="30%" stop-color="#38bdf8" stop-opacity="0"/>
      <stop offset="82%" stop-color="#38bdf8" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.06"/>
    </radialGradient>
    <radialGradient id="${uid}-blur-extract" cx="50%" cy="50%" r="50%">
      <stop offset="30%" stop-color="#e879f9" stop-opacity="0"/>
      <stop offset="82%" stop-color="#c084fc" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#fae8ff" stop-opacity="0.06"/>
    </radialGradient>
    <radialGradient id="${uid}-hub" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#64748b"/>
    </radialGradient>

    <!-- Water Coil Gradient & Radiant Heat Aura -->
    <linearGradient id="${uid}-water-coil" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="w-flow" offset="0%" stop-color="#ef4444"/>
      <stop data-grad-stop="w-mid" offset="50%" stop-color="#f97316"/>
      <stop data-grad-stop="w-ret" offset="100%" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="54%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.9"/>
      <stop offset="58%" stop-color="#ef4444" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
    </radialGradient>

    <clipPath id="${uid}-hx-clip">
      <polygon points="${crystal}"/>
    </clipPath>
    <clipPath id="${uid}-win-clip">
      <rect x="272" y="48" width="568" height="328" rx="42"/>
    </clipPath>

    <filter id="${uid}-shadow" x="-10%" y="-10%" width="120%" height="128%">
      <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#020617" flood-opacity="0.32"/>
    </filter>
    <filter id="${uid}-fog" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8"/>
    </filter>
  </defs>

  <!-- Soft Floor Shadow under Capsule + Afterheat Pod -->
  <ellipse cx="556" cy="404" rx="292" ry="16" fill="rgba(2,6,23,0.24)"/>
  ${showAfterheat ? `<ellipse cx="125" cy="404" rx="72" ry="11" fill="rgba(2,6,23,0.20)"/>` : ""}

  <!-- ==================== 1. FOUR EXTERNAL AIR DUCT TUBES ==================== -->
  <g stroke="var(--dt-ink)" stroke-width="2.8" stroke-linejoin="round">
    <!-- Top-left Extract duct (from House T3) -->
    <rect x="14" y="96" width="248" height="52" rx="14" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-left Supply duct (to House T2AH via Afterheat Pod) -->
    <rect x="14" y="262" width="248" height="52" rx="14" fill="url(#${uid}-pipe)"/>
    <!-- Top-right Outdoor Intake duct (from Outside T1) -->
    <rect x="844" y="96" width="64" height="52" rx="14" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-right Exhaust duct (to Outside T4) -->
    <rect x="844" y="262" width="64" height="52" rx="14" fill="url(#${uid}-pipe)"/>
  </g>
  <!-- Crisp Cartoon Pipe Gloss -->
  <g fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="3.6" stroke-linecap="round">
    <line x1="26" y1="106" x2="246" y2="106"/>
    <line x1="26" y1="272" x2="246" y2="272"/>
    <line x1="854" y1="106" x2="896" y2="106"/>
    <line x1="854" y1="272" x2="896" y2="272"/>
  </g>

  <!-- Cute Cartoon House Flame Badge on Top-Left Extract Duct (visible in Fireplace mode!) -->
  <g class="dt-house-flame" transform="translate(125, 62)">
    <g class="dt-house-flame-inner">
      <circle cx="0" cy="0" r="26" fill="rgba(249,115,22,0.24)" stroke="#f97316" stroke-width="2.4"/>
      <path d="M0,-18 C10,-6 14,2 10,12 C6,19 -6,19 -10,12 C-14,2 -10,-6 0,-18 Z" fill="#f97316" stroke="var(--dt-ink)" stroke-width="2"/>
      <path d="M0,-8 C5,-1 6,5 4,10 C2,14 -2,14 -4,10 C-6,5 -5,-1 0,-8 Z" fill="#fde047"/>
    </g>
  </g>

  <!-- ==================== 2. MAIN AIR-LAB CAPSULE MACHINE ==================== -->
  <g filter="url(#${uid}-shadow)">
    <!-- Softly sculpted 2.5D Capsule Body -->
    <rect x="250" y="26" width="612" height="372" rx="58" fill="url(#${uid}-cap-body)" stroke="var(--dt-ink)" stroke-width="3.6"/>
    <!-- Top glossy rim highlight -->
    <path d="M308,34 H804" stroke="rgba(255,255,255,0.58)" stroke-width="5" stroke-linecap="round"/>
    <!-- Panoramic Dark Observation Window -->
    <rect x="272" y="48" width="568" height="328" rx="42" fill="var(--dt-chamber-bg)" stroke="var(--dt-ink)" stroke-width="3"/>

    <!-- Inside the Panoramic Observation Window -->
    <g clip-path="url(#${uid}-win-clip)">
      <!-- Subtle Blueprint Grid inside Observation Chamber -->
      <g stroke="rgba(148,163,184,0.07)" stroke-width="1.2">
        <line x1="350" y1="48" x2="350" y2="376"/><line x1="440" y1="48" x2="440" y2="376"/>
        <line x1="530" y1="48" x2="530" y2="376"/><line x1="620" y1="48" x2="620" y2="376"/>
        <line x1="710" y1="48" x2="710" y2="376"/><line x1="800" y1="48" x2="800" y2="376"/>
        <line x1="272" y1="128" x2="840" y2="128"/><line x1="272" y1="204" x2="840" y2="204"/>
        <line x1="272" y1="280" x2="840" y2="280"/>
      </g>

      <!-- ===== TRANSPARENT LOWER BYPASS GLASS TUNNEL (underneath the crystal core!) ===== -->
      <g class="dt-bypass-channel-wrap" data-entity-slot="bypass" style="cursor:pointer">
        <rect x="352" y="318" width="386" height="40" rx="20" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2.8"/>
        <rect class="dt-bypass-channel-glow" x="355" y="321" width="380" height="34" rx="17" fill="url(#${uid}-air-bypass)"/>
        <line x1="376" y1="326" x2="684" y2="326" stroke="rgba(255,255,255,0.28)" stroke-width="3" stroke-linecap="round"/>
      </g>

      <!-- ===== CONTINUOUS THERMAL AIRFLOW STREAMS (WITH TRUE BYPASS CROSS-FADE!) ===== -->
      <g class="dt-air-under-core">
        <!-- Soft glowing thermal aura -->
        <g filter="url(#${uid}-fog)" opacity="0.56">
          <path class="dt-fog dt-fog-supply" d="${ROUTE_SUPPLY}" fill="none" stroke="url(#${uid}-air-supply)" stroke-width="28" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-extract dt-route-core" d="${ROUTE_EXTRACT_CORE}" fill="none" stroke="url(#${uid}-air-extract)" stroke-width="28" stroke-linecap="round"/>
          <path class="dt-fog dt-fog-bypass dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" fill="none" stroke="url(#${uid}-air-bypass)" stroke-width="28" stroke-linecap="round"/>
        </g>

        <!-- Bold animated cartoon ribbons + white wind wisps -->
        <g fill="none" stroke-linecap="round">
          <path class="dt-flow dt-flow-supply" d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="14"/>
          <path class="dt-flow dt-flow-supply dt-flow-wisp" d="${ROUTE_SUPPLY}" stroke="#ffffff" stroke-width="4.4"/>

          <g class="dt-route-core">
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="14"/>
            <path class="dt-flow dt-flow-extract dt-flow-wisp" d="${ROUTE_EXTRACT_CORE}" stroke="#ffffff" stroke-width="4.4"/>
          </g>

          <g class="dt-route-bypass">
            <path class="dt-flow dt-flow-extract" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="14"/>
            <path class="dt-flow dt-flow-extract dt-flow-wisp" d="${ROUTE_EXTRACT_BYPASS}" stroke="#fef3c7" stroke-width="4.6"/>
          </g>
        </g>
      </g>

      <!-- ===== TWO COLORFUL CARTRIDGE FILTERS ===== -->
      ${cartoonFilter(318, 122, "extract")}
      ${cartoonFilter(796, 122, "intake")}

      <!-- ===== SCULPTED GLOWING CRYSTAL COUNTER-FLOW CORE (CLICK FOR X-RAY!) ===== -->
      <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
        <title>Tryk på varmeveksleren for Røntgen-visning</title>
        <g class="dt-hx-shell">
          <!-- Outer soft glow -->
          <polygon points="${crystal}" fill="url(#${uid}-hx-core)" opacity="0.24" transform="translate(530,204) scale(1.07) translate(-530,-204)"/>
          <!-- Main faceted crystal body -->
          <polygon class="dt-hx-face" points="${crystal}" fill="url(#${uid}-hx-core)" stroke="var(--dt-ink)" stroke-width="3.4" stroke-linejoin="round"/>
          <!-- Sculpted inner thermal ribs & glass shine -->
          <g clip-path="url(#${uid}-hx-clip)">
            <g stroke="rgba(255,255,255,0.36)" stroke-width="2.4">
              <line x1="406" y1="150" x2="654" y2="150"/><line x1="406" y1="168" x2="654" y2="168"/>
              <line x1="406" y1="186" x2="654" y2="186"/><line x1="406" y1="204" x2="654" y2="204"/>
              <line x1="406" y1="222" x2="654" y2="222"/><line x1="406" y1="240" x2="654" y2="240"/>
              <line x1="406" y1="258" x2="654" y2="258"/>
            </g>
            <polygon points="460,126 556,126 472,282 406,204" fill="rgba(255,255,255,0.16)"/>
          </g>
          <polygon points="${crystal}" fill="none" stroke="rgba(255,255,255,0.44)" stroke-width="2.2"/>
        </g>

        <!-- Clean round port markers (P3, P1, P2, P4) -->
        <g class="dt-port-badges">
          <circle cx="464" cy="144" r="12" fill="rgba(15,23,42,0.82)" stroke="var(--dt-ink)" stroke-width="1.8"/><text class="dt-port-txt" x="464" y="148" text-anchor="middle">P3</text>
          <circle cx="596" cy="144" r="12" fill="rgba(15,23,42,0.82)" stroke="var(--dt-ink)" stroke-width="1.8"/><text class="dt-port-txt" x="596" y="148" text-anchor="middle">P1</text>
          <circle cx="464" cy="264" r="12" fill="rgba(15,23,42,0.82)" stroke="var(--dt-ink)" stroke-width="1.8"/><text class="dt-port-txt" x="464" y="268" text-anchor="middle">P2</text>
          <circle cx="596" cy="264" r="12" fill="rgba(15,23,42,0.82)" stroke="var(--dt-ink)" stroke-width="1.8"/><text class="dt-port-txt" x="596" y="268" text-anchor="middle">P4</text>
        </g>

        <!-- X-Ray Thermal Exchange Halo -->
        <g class="dt-xray-sparks" transform="translate(530, 204)">
          <circle cx="0" cy="0" r="72" fill="rgba(253,224,71,0.14)"/>
          <circle class="dt-spark-ring" cx="0" cy="0" r="66" fill="none" stroke="#fde047" stroke-width="3.2" stroke-dasharray="10 10"/>
        </g>

        <!-- Frost crystal warning on cold P4 corner -->
        <g class="dt-hx-frost" transform="translate(626, 232)">
          <g class="dt-hx-frost-inner">
            <circle cx="0" cy="0" r="18" fill="rgba(56,189,248,0.4)" stroke="#38bdf8" stroke-width="2.4"/>
            <path d="M0,-11 V11 M-11,0 H11 M-8,-8 L8,8 M8,-8 L-8,8" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
          </g>
        </g>

        <!-- Big, Crisp Center Medallion -->
        <g class="dt-core-medallion" transform="translate(530, 204)">
          <circle cx="0" cy="4" r="56" fill="rgba(2,6,23,0.4)"/>
          <circle cx="0" cy="0" r="56" fill="var(--dt-medallion-bg)" stroke="var(--dt-ink)" stroke-width="3"/>
          <circle cx="0" cy="0" r="47" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="6.5"/>
          <circle class="dt-hx-ring" cx="0" cy="0" r="47" fill="none" stroke="#22c55e" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="220 300" transform="rotate(-90)"/>
          <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-4" text-anchor="middle">—%</text>
          <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="13" text-anchor="middle">GENVINDING</text>
          <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="27" text-anchor="middle">RØNTGEN</text>
        </g>
      </g>

      <!-- ===== TWO CHUNKY CARTOON TURBINE FANS (RIGHT SIDE) ===== -->
      ${cartoonTurbine(722, 138, uid, "supply", "supply_fan_rpm")}
      ${cartoonTurbine(722, 268, uid, "extract", "extract_fan_rpm")}

      <!-- ===== MECHANICAL BYPASS FLAP VALVE + ORANGE MOTOR UNDER EXTRACT FAN ===== -->
      <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(722, 338)" style="cursor:pointer">
        <!-- Valve housing collar -->
        <rect x="-26" y="-18" width="52" height="32" rx="10" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="2.8"/>
        <!-- Rotating flap blade: 90° vertical = CLOSED, 0° horizontal = OPEN! -->
        <g class="dt-damper-blade">
          <rect x="-20" y="-5" width="40" height="10" rx="5" fill="#38bdf8" stroke="var(--dt-ink)" stroke-width="2.2"/>
          <line x1="-12" y1="-1.5" x2="12" y2="-1.5" stroke="rgba(255,255,255,0.75)" stroke-width="1.8" stroke-linecap="round"/>
        </g>
        <circle cx="0" cy="0" r="5.5" fill="#ffffff" stroke="var(--dt-ink)" stroke-width="2"/>
        <!-- Iconic Dantherm Orange Actuator Motor -->
        <rect x="-20" y="15" width="40" height="15" rx="5" fill="#f97316" stroke="var(--dt-ink)" stroke-width="2.2"/>
        <line x1="-11" y1="20" x2="11" y2="20" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
        <!-- Spinning yellow travel gear -->
        <g class="dt-bypass-gear" transform="translate(38, -2)">
          <g class="dt-bypass-gear-inner">
            <circle cx="0" cy="0" r="11" fill="#fbbf24" stroke="var(--dt-ink)" stroke-width="2" stroke-dasharray="5 3"/>
            <circle cx="0" cy="0" r="4" fill="var(--dt-plate-bg)" stroke="var(--dt-ink)" stroke-width="1.6"/>
          </g>
        </g>
      </g>

      <!-- Bold Readable Bypass Tunnel Pill ABOVE the airflow -->
      <g class="dt-bypass-ch-pill" data-entity-slot="bypass" transform="translate(414, 326)" style="cursor:pointer">
        <rect width="232" height="24" rx="12" fill="rgba(9,15,29,0.88)" stroke="var(--dt-ink)" stroke-width="2"/>
        <text class="dt-bypass-ch-lbl" x="116" y="16" text-anchor="middle" data-svg-text="bypass_channel_lbl">BYPASS · LUKKET</text>
      </g>

      <!-- Subtle Glass Dome Reflection Overlay -->
      <path d="M294,66 Q430,52 570,66" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="4" stroke-linecap="round"/>
      <rect x="272" y="48" width="568" height="328" rx="42" fill="url(#${uid}-glass)" pointer-events="none"/>
    </g>
  </g>

  <!-- ==================== 3. EXTERNAL AIRFLOW OVERLAY OUTSIDE CAPSULE ==================== -->
  <g class="dt-air-outside" fill="none" stroke-linecap="round">
    <path class="dt-flow dt-flow-extract" d="M18,122 H260" stroke="url(#${uid}-air-extract)" stroke-width="13"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp" d="M18,122 H260" stroke="#ffffff" stroke-width="4"/>

    <path class="dt-flow dt-flow-supply" d="M260,288 H18" stroke="url(#${uid}-air-supply)" stroke-width="13"/>
    <path class="dt-flow dt-flow-supply dt-flow-wisp" d="M260,288 H18" stroke="#ffffff" stroke-width="4"/>

    <path class="dt-flow dt-flow-supply" d="M904,122 H844" stroke="url(#${uid}-air-supply)" stroke-width="13"/>
    <path class="dt-flow dt-flow-supply dt-flow-wisp" d="M904,122 H844" stroke="#ffffff" stroke-width="4"/>

    <path class="dt-flow dt-flow-extract dt-route-core" d="M844,288 H904" stroke="url(#${uid}-air-extract)" stroke-width="13"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp dt-route-core" d="M844,288 H904" stroke="#ffffff" stroke-width="4"/>
    <path class="dt-flow dt-flow-extract dt-route-bypass" d="M844,288 H904" stroke="url(#${uid}-air-bypass)" stroke-width="13"/>
    <path class="dt-flow dt-flow-extract dt-flow-wisp dt-route-bypass" d="M844,288 H904" stroke="#fef3c7" stroke-width="4"/>
  </g>

  <!-- ==================== 4. GLOWING ROUND COPPER WATER-COIL POD (LEFT SUPPLY DUCT) ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <!-- Radiant Heat Aura -->
    <circle class="dt-heat-aura" cx="125" cy="288" r="78" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <!-- Copper Flow (left) & Return (right) Pipes dropping below pod -->
    <g stroke="var(--dt-ink)" stroke-width="2.6">
      <rect x="91" y="330" width="16" height="72" rx="6" fill="#ef4444"/>
      <rect x="143" y="330" width="16" height="72" rx="6" fill="#3b82f6"/>
    </g>
    <path class="dt-water-flow dt-water-up" d="M99,396 V336" fill="none" stroke="#fef2f2" stroke-width="3.8" stroke-linecap="round"/>
    <path class="dt-water-flow dt-water-down" d="M151,336 V396" fill="none" stroke="#dbeafe" stroke-width="3.8" stroke-linecap="round"/>

    <!-- Motorized Valve + Shelly Pulse Ring -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(99, 370)" style="cursor:pointer">
      <circle cx="0" cy="0" r="19" fill="#1e293b" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="24" fill="none" stroke="#fb923c" stroke-width="3"/>
      <circle cx="0" cy="0" r="13" fill="#f97316" stroke="var(--dt-ink)" stroke-width="1.8"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3.8" text-anchor="middle">—%</text>
    </g>
    ` : ""}

    <!-- Round Glass & Metal Thermal Pod -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <circle cx="125" cy="292" r="56" fill="rgba(2,6,23,0.3)"/>
      <circle cx="125" cy="288" r="56" fill="url(#${uid}-cap-body)" stroke="var(--dt-ink)" stroke-width="3.4"/>
      <circle cx="125" cy="288" r="46" fill="var(--dt-chamber-deep)" stroke="var(--dt-ink)" stroke-width="2.4"/>
      <!-- Serpentine Copper Heating Coil -->
      <path d="${coilPath}" fill="none" stroke="var(--dt-ink)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="dt-coil-tube" d="${coilPath}" fill="none" stroke="url(#${uid}-water-coil)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="dt-water-flow dt-water-up" d="${coilPath}" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Gloss arc on pod glass -->
      <path d="M96,258 A42,42 0 0,1 154,258" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="3.2" stroke-linecap="round"/>
    </g>

    <!-- Crisp Frost-Lock Shield Badge perched on top of the Thermal Pod -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(125, 212)" style="cursor:pointer">
      <rect x="-46" y="0" width="92" height="26" rx="13" fill="#0ea5e9" stroke="var(--dt-ink)" stroke-width="2.2"/>
      <text class="dt-shield-txt" x="0" y="16.5" text-anchor="middle" data-svg-text="frost_pin">❄ 17,6°</text>
    </g>

    <!-- Crisp Measured T2 Bubble sitting cleanly between Capsule and Thermal Pod -->
    <g class="dt-t2-pin" data-entity-slot="afterheat_before" transform="translate(216, 262)" style="cursor:pointer">
      <line x1="0" y1="0" x2="0" y2="-22" stroke="var(--dt-ink)" stroke-width="2.6"/>
      <circle cx="0" cy="0" r="5.5" fill="#14b8a6" stroke="var(--dt-ink)" stroke-width="2"/>
      <rect x="-44" y="-58" width="88" height="36" rx="14" fill="#0d9488" stroke="var(--dt-ink)" stroke-width="2.4"/>
      <text class="dt-t2-val" data-svg-text="t_before" x="0" y="-34" text-anchor="middle">T2 —</text>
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
