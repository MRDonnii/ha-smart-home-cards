// dantherm-studio-svg.js — Exclusive, high-precision architectural Dantherm HCH5 cutaway SVG
// on a 1240 x 520 logical coordinate grid (exact match for DanthermFluidEngine 60 FPS Canvas):
// - Zero cartoon outlines; brushed titanium/anodized aluminum & precision glass engineering aesthetic
// - Exact architectural leader lines (diagram lines) with glowing sensor probes directly on T1, T2, T2AH, T3 & T4
// - Double leader lines linking the unified left Supply card to BOTH T2 (before coil) and T2AH (after coil)
// - Dramatic CNC counter-flow aluminum exchanger core with 18 metallic plates, thermal energy glow & X-Ray view
// - 9-blade ebm-papst-style backward-curved EC turbines (GPU-composited rotation)
// - Authentic HCH5 lower-channel extract bypass with precision damper & copper actuator under extract fan

export const ROUTE_SUPPLY =
  "M994,136 H922 L858,152 Q790,174 734,200 L676,232 L618,264 Q556,298 520,326 Q496,344 468,344 H276";

export const ROUTE_EXTRACT_CORE =
  "M276,136 H506 Q544,148 564,166 L676,232 L788,294 Q824,302 858,302 Q906,336 994,344";

export const ROUTE_EXTRACT_BYPASS =
  "M276,136 H506 Q532,136 532,164 V362 Q532,389 558,389 H834 Q858,389 858,365 V302 Q906,336 994,344";

/** Render a sleek 9-blade CNC aluminum EC centrifugal turbine (pure GPU-composited spin). */
function ecTurbine(cx, cy, uid, role, entitySlot) {
  const r = 36;
  const blades = [];
  for (let i = 0; i < 9; i += 1) {
    const a = (i * 360) / 9;
    blades.push(
      `<path d="M-2,-8 C2,-17 10,-26 26,-29 C28,-24 20,-13 8,-5 Z" transform="rotate(${a.toFixed(1)})" fill="url(#${uid}-blade-${role})" opacity="0.92"/>`
    );
  }
  return `
    <g class="dt-fan-wrap dt-fan-${role}" data-entity-slot="${entitySlot}" transform="translate(${cx},${cy})" style="cursor:pointer">
      <circle cx="0" cy="0" r="${r + 6}" fill="url(#${uid}-fan-ring)" stroke="var(--dt-hairline-hi)" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="${r}" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <circle class="dt-fan-blur dt-fan-blur-${role}" cx="0" cy="0" r="${r - 2}" fill="url(#${uid}-blur-${role})"/>
      <g class="dt-rotor dt-rotor-${role}">
        ${blades.join("")}
      </g>
      <circle cx="0" cy="0" r="10.5" fill="url(#${uid}-hub)" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <circle cx="-2.5" cy="-2.5" r="2.2" fill="rgba(255,255,255,0.75)"/>
    </g>`;
}

/** Render a precision pleated filter cassette inside the duct. */
function precisionFilter(cx, cy, slot) {
  return `
    <g class="dt-filter dt-filter-${slot}" data-entity-slot="filter_life" transform="translate(${cx},${cy})" style="cursor:pointer">
      <rect x="-12" y="-30" width="24" height="60" rx="6" fill="var(--dt-filter-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.1"/>
      <path d="M-6,-20 L6,-13.5 L-6,-7 L6,-0.5 L-6,6 L6,12.5 L-6,19" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle class="dt-filter-led" cx="0" cy="30" r="3.4" fill="#22c55e" stroke="var(--dt-chamber-bg)" stroke-width="1.4"/>
    </g>`;
}

/** Architectural leader-line sensor probe marker directly on a duct. */
function probeDot(cx, cy, color, label, dy = -12) {
  return `
    <g class="dt-probe">
      <circle cx="${cx}" cy="${cy}" r="8.5" fill="${color}" opacity="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="4.2" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
      <text class="dt-probe-lbl" x="${cx}" y="${cy + dy}" text-anchor="middle" fill="${color}">${label}</text>
    </g>`;
}

/** Generate the precision architectural Dantherm HCH5 SVG (1240 x 520, paired with 60 FPS Canvas). */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true } = {}) {
  const corePoly = "590,140 762,140 818,232 762,324 590,324 534,232";
  // 16 precision anodized heat-exchanger plate lines
  const plates = [];
  for (let y = 148; y <= 316; y += 11.2) {
    plates.push(
      `<line x1="534" y1="${y.toFixed(1)}" x2="818" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,${y % 22.4 < 11.2 ? "0.24" : "0.10"})" stroke-width="1.1"/>`
    );
  }

  const coilLoop =
    "M334,386 V316 Q334,311 340,311 Q346,311 346,316 V374 Q346,379 353,379 Q360,379 360,374 V316 Q360,311 367,311 Q374,311 374,316 V386";

  return `
<svg class="dt-unit-svg" viewBox="0 0 1240 520" role="img" aria-label="Dantherm HCH5 præcisionsdiagram med målepunkter">
  <defs>
    <!-- Brushed Titanium & Satin Aluminum Chassis -->
    <linearGradient id="${uid}-chassis" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-cap-top)"/>
      <stop offset="50%" stop-color="var(--dt-cap-mid)"/>
      <stop offset="100%" stop-color="var(--dt-cap-bot)"/>
    </linearGradient>
    <linearGradient id="${uid}-pipe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dt-pipe-hi)"/>
      <stop offset="48%" stop-color="var(--dt-pipe-mid)"/>
      <stop offset="100%" stop-color="var(--dt-pipe-lo)"/>
    </linearGradient>
    <linearGradient id="${uid}-fan-ring" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>

    <!-- Dynamic Thermal Exchanger Core Gradient (intense exclusive thermal contrast) -->
    <linearGradient id="${uid}-hx-core" x1="1" y1="0.12" x2="0" y2="0.88">
      <stop data-grad-stop="hx-0" offset="0%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="hx-1" offset="38%" stop-color="#14b8a6"/>
      <stop data-grad-stop="hx-2" offset="72%" stop-color="#f59e0b"/>
      <stop data-grad-stop="hx-3" offset="100%" stop-color="#ea580c"/>
    </linearGradient>
    <radialGradient id="${uid}-hx-aura" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.26"/>
      <stop offset="55%" stop-color="#0ea5e9" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/>
    </radialGradient>

    <!-- Duct base tint gradients (static subtle channel glow underneath the 60 FPS Canvas) -->
    <linearGradient id="${uid}-air-supply" gradientUnits="userSpaceOnUse" x1="994" y1="0" x2="276" y2="0">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-1" offset="38%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="sup-2" offset="68%" stop-color="#14b8a6"/>
      <stop data-grad-stop="sup-3" offset="88%" stop-color="#f59e0b"/>
      <stop data-grad-stop="sup-4" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-air-extract" gradientUnits="userSpaceOnUse" x1="276" y1="0" x2="994" y2="0">
      <stop data-grad-stop="ext-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="ext-1" offset="40%" stop-color="#ec4899"/>
      <stop data-grad-stop="ext-2" offset="72%" stop-color="#6366f1"/>
      <stop data-grad-stop="ext-3" offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="${uid}-air-bypass" gradientUnits="userSpaceOnUse" x1="276" y1="0" x2="994" y2="0">
      <stop data-grad-stop="byp-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="byp-1" offset="55%" stop-color="#fb7185"/>
      <stop data-grad-stop="byp-2" offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- CNC Brushed Turbine Blades -->
    <linearGradient id="${uid}-blade-supply" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e0f2fe"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-extract" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fae8ff"/>
      <stop offset="100%" stop-color="#9333ea"/>
    </linearGradient>
    <radialGradient id="${uid}-blur-supply" cx="50%" cy="50%" r="50%">
      <stop offset="35%" stop-color="#38bdf8" stop-opacity="0"/>
      <stop offset="85%" stop-color="#38bdf8" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.04"/>
    </radialGradient>
    <radialGradient id="${uid}-blur-extract" cx="50%" cy="50%" r="50%">
      <stop offset="35%" stop-color="#d946ef" stop-opacity="0"/>
      <stop offset="85%" stop-color="#c084fc" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#fae8ff" stop-opacity="0.04"/>
    </radialGradient>
    <radialGradient id="${uid}-hub" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#f1f5f9"/>
      <stop offset="100%" stop-color="#475569"/>
    </radialGradient>

    <!-- Copper Water Coil Gradient & Radiant Glow -->
    <linearGradient id="${uid}-water-coil" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="w-flow" offset="0%" stop-color="#ef4444"/>
      <stop data-grad-stop="w-mid" offset="50%" stop-color="#f97316"/>
      <stop data-grad-stop="w-ret" offset="100%" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.58"/>
      <stop offset="60%" stop-color="#ef4444" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
    </radialGradient>

    <clipPath id="${uid}-hx-clip">
      <polygon points="${corePoly}"/>
    </clipPath>
    <clipPath id="${uid}-win-clip">
      <rect x="466" y="64" width="496" height="368" rx="22"/>
    </clipPath>
  </defs>

  <!-- Subtle Ground Shadow (pure gradient/ellipse, zero CPU filter!) -->
  <ellipse cx="714" cy="458" rx="260" ry="12" fill="rgba(2,6,23,0.22)"/>
  ${showAfterheat ? `<ellipse cx="354" cy="472" rx="48" ry="8" fill="rgba(2,6,23,0.18)"/>` : ""}

  <!-- ==================== 1. FOUR PRECISION DUCT PIPES ==================== -->
  <g stroke="var(--dt-hairline)" stroke-width="1.2">
    <!-- Top-left Extract duct (T3 -> Cabinet) -->
    <rect x="272" y="114" width="184" height="44" rx="8" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-left Supply duct (Cabinet P2 -> T2 -> Afterheat -> T2AH) -->
    <rect x="272" y="322" width="184" height="44" rx="8" fill="url(#${uid}-pipe)"/>
    <!-- Top-right Outdoor Intake duct (T1 -> Cabinet) -->
    <rect x="972" y="114" width="30" height="44" rx="6" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-right Exhaust duct (Cabinet -> T4) -->
    <rect x="972" y="322" width="30" height="44" rx="6" fill="url(#${uid}-pipe)"/>
  </g>
  <g fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" stroke-linecap="round">
    <line x1="280" y1="120" x2="448" y2="120"/>
    <line x1="280" y1="328" x2="448" y2="328"/>
  </g>

  <!-- Subtle Fireplace Flame Emblem above Extract Duct (visible in Fireplace mode) -->
  <g class="dt-house-flame" transform="translate(354, 72)">
    <g class="dt-house-flame-inner">
      <circle cx="0" cy="0" r="20" fill="rgba(249,115,22,0.16)" stroke="rgba(251,146,60,0.6)" stroke-width="1.2"/>
      <path d="M0,-12 C7,-4 10,2 7,9 C4,14 -4,14 -7,9 C-10,2 -7,-4 0,-12 Z" fill="#f97316"/>
      <path d="M0,-5 C3.5,0 4.5,4 2.5,7.5 C1,10 -1,10 -2.5,7.5 C-4.5,4 -3.5,0 0,-5 Z" fill="#fde047"/>
    </g>
  </g>

  <!-- ==================== 2. MAIN PRECISION BRUSHED-METAL HCH5 CHASSIS ==================== -->
  <rect x="452" y="50" width="524" height="396" rx="28" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
  <path d="M482,52 H946" stroke="rgba(255,255,255,0.36)" stroke-width="1.8" stroke-linecap="round"/>
  <!-- Corner machined micro-fasteners -->
  <circle cx="466" cy="64" r="2.6" fill="rgba(255,255,255,0.26)"/>
  <circle cx="962" cy="64" r="2.6" fill="rgba(255,255,255,0.26)"/>
  <circle cx="466" cy="432" r="2.6" fill="rgba(255,255,255,0.26)"/>
  <circle cx="962" cy="432" r="2.6" fill="rgba(255,255,255,0.26)"/>

  <!-- Deep Precision Observation Chamber -->
  <rect x="466" y="64" width="496" height="368" rx="22" fill="var(--dt-chamber-bg)" stroke="var(--dt-hairline)" stroke-width="1.2"/>

  <g clip-path="url(#${uid}-win-clip)">
    <!-- Subtle architectural blueprint hairline grid -->
    <g stroke="rgba(148,163,184,0.05)" stroke-width="1">
      <line x1="540" y1="64" x2="540" y2="432"/><line x1="620" y1="64" x2="620" y2="432"/>
      <line x1="700" y1="64" x2="700" y2="432"/><line x1="780" y1="64" x2="780" y2="432"/>
      <line x1="860" y1="64" x2="860" y2="432"/><line x1="466" y1="150" x2="962" y2="150"/>
      <line x1="466" y1="232" x2="962" y2="232"/><line x1="466" y1="314" x2="962" y2="314"/>
    </g>

    <!-- Static low-opacity channel rails (shows airflow path clearly even when paused/reduced-motion) -->
    <g fill="none" stroke-linecap="round" opacity="0.24">
      <path d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="14"/>
      <path class="dt-route-core" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="14"/>
      <path class="dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="14"/>
    </g>

    <!-- ===== AUTHENTIC LOWER BYPASS CHANNEL UNDERNEATH THE EXCHANGER ===== -->
    <g class="dt-bypass-channel-wrap" data-entity-slot="bypass" style="cursor:pointer">
      <rect x="524" y="372" width="318" height="34" rx="17" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.1)" stroke-width="1.1"/>
      <rect class="dt-bypass-channel-glow" x="526" y="374" width="314" height="30" rx="15" fill="url(#${uid}-air-bypass)"/>
    </g>

    <!-- ===== TWO PRECISION FILTER CASSETTES ===== -->
    ${precisionFilter(504, 136, "extract")}
    ${precisionFilter(924, 136, "intake")}

    <!-- ===== EXCLUSIVE CNC COUNTER-FLOW HEAT EXCHANGER CORE (CLICK FOR X-RAY!) ===== -->
    <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
      <title>Tryk på varmeveksleren for Røntgen-visning</title>
      <g class="dt-hx-shell">
        <!-- Explosive yet refined radial thermal core energy halo -->
        <circle class="dt-hx-aura-el" cx="676" cy="232" r="142" fill="url(#${uid}-hx-aura)"/>
        <!-- Outer machined aluminum bevel frame -->
        <polygon points="${corePoly}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="4" stroke-linejoin="round" opacity="0.35"/>
        <!-- Dramatic thermal core gradient -->
        <polygon class="dt-hx-face" points="${corePoly}" fill="url(#${uid}-hx-core)" stroke="rgba(255,255,255,0.32)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 16 Precision Metallic Counter-Flow Plates -->
        <g clip-path="url(#${uid}-hx-clip)">
          ${plates.join("")}
          <!-- Architectural glass specular diagonal -->
          <polygon points="590,140 692,140 606,324 534,232" fill="rgba(255,255,255,0.12)"/>
        </g>
      </g>

      <!-- Machined Port Identifiers (P3, P1, P2, P4) -->
      <g class="dt-port-badges">
        <circle cx="596" cy="158" r="11" fill="rgba(8,13,26,0.78)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><text class="dt-port-txt" x="596" y="161.6" text-anchor="middle">P3</text>
        <circle cx="756" cy="158" r="11" fill="rgba(8,13,26,0.78)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><text class="dt-port-txt" x="756" y="161.6" text-anchor="middle">P1</text>
        <circle cx="596" cy="306" r="11" fill="rgba(8,13,26,0.78)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><text class="dt-port-txt" x="596" y="309.6" text-anchor="middle">P2</text>
        <circle cx="756" cy="306" r="11" fill="rgba(8,13,26,0.78)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/><text class="dt-port-txt" x="756" y="309.6" text-anchor="middle">P4</text>
      </g>

      <!-- Frost Crystal Indicator on Cold P4 Exhaust Corner -->
      <g class="dt-hx-frost" transform="translate(788, 256)">
        <g class="dt-hx-frost-inner">
          <circle cx="0" cy="0" r="15" fill="rgba(14,165,233,0.32)" stroke="rgba(125,211,252,0.88)" stroke-width="1.3"/>
          <path d="M0,-8 V8 M-8,0 H8 M-5.8,-5.8 L5.8,5.8 M5.8,-5.8 L-5.8,5.8" stroke="#e0f2fe" stroke-width="1.7" stroke-linecap="round"/>
        </g>
      </g>

      <!-- Precision Glass Center Lens -->
      <g class="dt-core-medallion" transform="translate(676, 232)">
        <circle cx="0" cy="4" r="54" fill="rgba(2,6,23,0.44)"/>
        <circle cx="0" cy="0" r="54" fill="var(--dt-medallion-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
        <circle cx="0" cy="0" r="46" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="4.5"/>
        <circle class="dt-hx-ring" cx="0" cy="0" r="46" fill="none" stroke="#22c55e" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="216 300" transform="rotate(-90)"/>
        <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-4" text-anchor="middle">—%</text>
        <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="13" text-anchor="middle">GENVINDING</text>
        <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="27" text-anchor="middle">RØNTGEN</text>
      </g>
    </g>

    <!-- ===== TWO CNC 9-BLADE EC TURBINES (RIGHT SIDE, PURE GPU ROTATION!) ===== -->
    ${ecTurbine(858, 152, uid, "supply", "supply_fan_rpm")}
    ${ecTurbine(858, 302, uid, "extract", "extract_fan_rpm")}

    <!-- ===== PRECISION BYPASS DAMPER + COPPER ACTUATOR UNDER EXTRACT TURBINE ===== -->
    <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(858, 389)" style="cursor:pointer">
      <rect x="-24" y="-15" width="48" height="27" rx="7" fill="var(--dt-plate-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.3"/>
      <g class="dt-damper-blade">
        <rect x="-18" y="-3.5" width="36" height="7" rx="3.5" fill="#38bdf8" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
      </g>
      <circle cx="0" cy="0" r="4" fill="#e2e8f0" stroke="var(--dt-chamber-deep)" stroke-width="1.2"/>
      <rect x="-17" y="14" width="34" height="11" rx="3.5" fill="#ea580c" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <g class="dt-bypass-gear" transform="translate(34, -2)">
        <g class="dt-bypass-gear-inner">
          <circle cx="0" cy="0" r="8.5" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5 3"/>
          <circle cx="0" cy="0" r="2.8" fill="#fbbf24"/>
        </g>
      </g>
    </g>

    <!-- Clean Translucent Bypass Channel Pill (sits neatly below channel at y=412, never covered by particles!) -->
    <g class="dt-bypass-ch-pill" data-entity-slot="bypass" transform="translate(566, 409)" style="cursor:pointer">
      <rect width="234" height="21" rx="10.5" fill="rgba(8,13,26,0.88)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <text class="dt-bypass-ch-lbl" x="117" y="14" text-anchor="middle" data-svg-text="bypass_channel_lbl">BYPASS · LUKKET</text>
    </g>
  </g>

  <!-- ==================== 3. ARCHITECTURAL RECTANGULAR WATER AFTERHEAT REGISTER (LEFT SUPPLY DUCT) ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <circle class="dt-heat-aura" cx="354" cy="344" r="64" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <g stroke="var(--dt-hairline)" stroke-width="1.1">
      <rect x="328" y="388" width="12" height="78" rx="4" fill="#ef4444"/>
      <rect x="368" y="388" width="12" height="78" rx="4" fill="#3b82f6"/>
    </g>
    <!-- Motorized Valve + Breathing Shelly Pulse Ring -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(334, 434)" style="cursor:pointer">
      <circle cx="0" cy="0" r="16" fill="#0f172a" stroke="var(--dt-hairline-hi)" stroke-width="1.3"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="21" fill="none" stroke="#fb923c" stroke-width="2"/>
      <circle cx="0" cy="0" r="11" fill="#ea580c"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3.2" text-anchor="middle">—%</text>
    </g>
    ` : ""}

    <!-- Precision Rectangular Aluminum & Copper Heat Register -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect x="314" y="298" width="80" height="92" rx="14" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
      <rect x="322" y="306" width="64" height="76" rx="9" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <!-- Precision horizontal aluminum register fins -->
      <g stroke="rgba(148,163,184,0.22)" stroke-width="1">
        <line x1="326" y1="318" x2="382" y2="318"/><line x1="326" y1="330" x2="382" y2="330"/>
        <line x1="326" y1="342" x2="382" y2="342"/><line x1="326" y1="354" x2="382" y2="354"/>
        <line x1="326" y1="366" x2="382" y2="366"/><line x1="326" y1="378" x2="382" y2="378"/>
      </g>
      <path class="dt-coil-tube" d="${coilLoop}" fill="none" stroke="url(#${uid}-water-coil)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>

    <!-- Frost Sensor Shield cleanly above register -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(354, 260)" style="cursor:pointer">
      <rect x="-42" y="0" width="84" height="22" rx="11" fill="rgba(14,165,233,0.9)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
      <text class="dt-shield-txt" x="0" y="14.5" text-anchor="middle" data-svg-text="frost_pin">❄ 17,6°</text>
    </g>
  </g>
  ` : ""}

  <!-- ==================== 4. ARCHITECTURAL LEADER LINES (DIAGRAM LINES TO EXACT SENSOR PROBES!) ==================== -->
  <g class="dt-leaders" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <!-- Left Top: Extract T3 card -> Probe on upper-left extract duct -->
    <path d="M226,136 H296" stroke="#c084fc" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="226" cy="136" r="3.2" fill="#c084fc"/>
    ${probeDot(296, 136, "#c084fc", "T3", -26)}

    <!-- Left Bottom (DUAL LEADER LINES from the unified Before/After Coil card!): -->
    <!-- 1) Teal T2 line -> aligned with Row 1 ("Før flade T2"), arches above coil straight to probe BEFORE coil (x=426)! -->
    <path d="M226,342 H246 L278,292 H414 L426,304 V344" stroke="#14b8a6" stroke-width="2" stroke-dasharray="4 4" opacity="0.92"/>
    <circle cx="226" cy="342" r="3.2" fill="#14b8a6"/>
    ${probeDot(426, 344, "#14b8a6", "T2", 34)}

    <!-- 2) Warm Orange T2AH line -> aligned with Row 2 ("Efter flade T2AH"), angles cleanly to probe AFTER coil (x=286)! -->
    ${showAfterheat ? `
    <path d="M226,384 H254 L270,344 H286" stroke="#f97316" stroke-width="2" stroke-dasharray="4 4" opacity="0.94"/>
    <circle cx="226" cy="384" r="3.2" fill="#f97316"/>
    ${probeDot(286, 344, "#f97316", "T2AH", 34)}
    ` : ""}

    <!-- Right Top: Outdoor T1 card -> Probe on upper-right intake duct -->
    <path d="M1014,136 H988" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="1014" cy="136" r="3.2" fill="#38bdf8"/>
    ${probeDot(988, 136, "#38bdf8", "T1", -26)}

    <!-- Right Bottom: Exhaust T4 card -> Probe on lower-right exhaust duct -->
    <path d="M1014,344 H988" stroke="#818cf8" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="1014" cy="344" r="3.2" fill="#818cf8"/>
    ${probeDot(988, 344, "#818cf8", "T4", 34)}
  </g>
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
