// dantherm-studio-svg.js — Full-width 1120 x 440 precision architectural Dantherm HCH5 cutaway SVG
// Pixel-locked 1:1 with DanthermFluidEngine Canvas overlay and 6 straight vertical architectural leader lines
// connecting top/bottom geographic telemetry cards directly to T3, T1, T2AH, Afterheat, T2 and T4.

export const ROUTE_SUPPLY =
  "M1080,126 H882 C856,126 842,136 822,144 C762,168 708,188 646,214 C584,240 532,270 492,296 C474,308 462,312 446,312 H40";

export const ROUTE_EXTRACT_CORE =
  "M40,126 H486 C524,126 568,166 646,214 C724,262 768,282 822,282 C860,282 878,312 920,312 H1080";

export const ROUTE_EXTRACT_BYPASS =
  "M40,126 H486 C504,126 508,142 508,164 V324 C508,342 518,349 536,349 H794 C814,349 822,340 822,322 V282 C860,282 878,312 920,312 H1080";

/** Precision 9-blade CNC EC centrifugal turbine (GPU-composited spin, zero layout thrash). */
function ecTurbine(cx, cy, uid, role, slot) {
  const blades = [];
  for (let i = 0; i < 9; i += 1) {
    blades.push(
      `<path d="M0,-6 C9,-11 19,-18 25,-30 C28,-36 22,-39 17,-34 C9,-26 4,-16 0,-6 Z" fill="url(#${uid}-blade-${role})" transform="rotate(${i * 40})"/>`
    );
  }
  return `
    <g class="dt-fan-unit" data-entity-slot="${slot}" transform="translate(${cx},${cy})" style="cursor:pointer">
      <circle cx="0" cy="0" r="40" fill="url(#${uid}-fan-ring)" stroke="var(--dt-hairline-hi)" stroke-width="1.3"/>
      <circle cx="0" cy="0" r="35" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <circle class="dt-fan-blur" cx="0" cy="0" r="31" fill="none" stroke="${role === "supply" ? "#38bdf8" : "#a855f7"}" stroke-width="2.5" opacity="0.16"/>
      <g class="dt-rotor dt-rotor-${role}">
        ${blades.join("")}
      </g>
      <circle cx="0" cy="0" r="10.5" fill="#0f172a" stroke="rgba(255,255,255,0.42)" stroke-width="1.3"/>
      <circle cx="0" cy="0" r="4" fill="${role === "supply" ? "#7dd3fc" : "#d8b4fe"}"/>
    </g>`;
}

/** Refined vertical micro-pleated air filter cassette. */
function precisionFilter(cx, cy, role) {
  return `
    <g class="dt-filter dt-filter-${role}" data-entity-slot="filter_life" transform="translate(${cx},${cy})" style="cursor:pointer">
      <rect x="-11" y="-26" width="22" height="52" rx="7" fill="var(--dt-filter-bg)" stroke="var(--dt-filter-stroke)" stroke-width="1.3"/>
      <path d="M-6,-18 L6,-12 L-6,-6 L6,0 L-6,6 L6,12 L-6,18" fill="none" stroke="var(--dt-filter-stroke)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>
      <circle class="dt-filter-led" cx="0" cy="-21" r="2.2" fill="#22c55e"/>
    </g>`;
}

/** Precision glowing sensor probe + clean micro-label on the duct. */
function probeDot(cx, cy, color, label, dx = 0, dy = -26) {
  return `
    <g class="dt-probe">
      <circle cx="${cx}" cy="${cy}" r="9" fill="${color}" opacity="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="4.3" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
      <text class="dt-probe-lbl" x="${cx + dx}" y="${cy + dy}" text-anchor="middle" fill="${color}">${label}</text>
    </g>`;
}

/** Subtle architectural directional chevrons inside ducts so airflow direction reads at a glance. */
function ductChevrons(x, y, dir, color) {
  const s = dir === "right" ? 1 : -1;
  return `
    <g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.45">
      <path d="M${-6 * s},-6 L0,0 L${-6 * s},6"/>
      <path d="M${2 * s},-6 L${8 * s},0 L${2 * s},6"/>
    </g>`;
}

/** Generate the full-width 1120 x 440 architectural Dantherm HCH5 cutaway SVG. */
export function buildUnitCutawaySvg(uid, { showAfterheat = true, showWater = true } = {}) {
  const corePoly = "562,126 730,126 784,214 730,302 562,302 508,214";
  // 20 ultra-fine anodized aluminum counter-flow plates
  const plates = [];
  for (let y = 132; y <= 296; y += 8.6) {
    plates.push(
      `<line x1="508" y1="${y.toFixed(1)}" x2="784" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,${Math.round(y) % 17 < 9 ? "0.22" : "0.09"})" stroke-width="1"/>`
    );
  }

  // Exact copper serpentine path matching buildExactWaterTable() in dantherm-studio-fluid.js:
  // 4 vertical pipes at x = 220, 234, 248, 262 (r = 7), y = 285..341
  const coilLoop =
    "M220,358 V285 A7,7 0 0 1 234,285 V341 A7,7 0 0 0 248,341 V285 A7,7 0 0 1 262,285 V358";

  return `
<svg class="dt-unit-svg" viewBox="0 0 1120 440" preserveAspectRatio="none" role="img" aria-label="Dantherm HCH5 arkitektonisk præcisionsdiagram">
  <defs>
    <!-- Brushed Titanium & Satin Anodized Aluminum Chassis -->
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

    <!-- Exclusive High-Contrast Thermal Exchanger Core Gradient -->
    <linearGradient id="${uid}-hx-core" x1="1" y1="0.1" x2="0" y2="0.9">
      <stop data-grad-stop="hx-0" offset="0%" stop-color="#0ea5e9"/>
      <stop data-grad-stop="hx-1" offset="38%" stop-color="#14b8a6"/>
      <stop data-grad-stop="hx-2" offset="72%" stop-color="#f59e0b"/>
      <stop data-grad-stop="hx-3" offset="100%" stop-color="#ea580c"/>
    </linearGradient>
    <radialGradient id="${uid}-hx-aura" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.28"/>
      <stop offset="55%" stop-color="#0ea5e9" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/>
    </radialGradient>

    <!-- Dynamic Thermal Air Channel Gradients -->
    <linearGradient id="${uid}-air-supply" x1="1" y1="0" x2="0" y2="1">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-1" offset="38%" stop-color="#38bdf8"/>
      <stop data-grad-stop="sup-2" offset="66%" stop-color="#14b8a6"/>
      <stop data-grad-stop="sup-3" offset="84%" stop-color="#f97316"/>
      <stop data-grad-stop="sup-4" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-air-extract" x1="0" y1="0" x2="1" y2="1">
      <stop data-grad-stop="ext-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="ext-1" offset="42%" stop-color="#ec4899"/>
      <stop data-grad-stop="ext-2" offset="74%" stop-color="#6366f1"/>
      <stop data-grad-stop="ext-3" offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="${uid}-air-bypass" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="byp-0" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="byp-1" offset="50%" stop-color="#ec4899"/>
      <stop data-grad-stop="byp-2" offset="100%" stop-color="#f97316"/>
    </linearGradient>

    <!-- Water Coil Gradient -->
    <linearGradient id="${uid}-water-coil" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="w-flow" offset="0%" stop-color="#ef4444"/>
      <stop data-grad-stop="w-mid" offset="52%" stop-color="#f97316"/>
      <stop data-grad-stop="w-ret" offset="100%" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.4"/>
      <stop offset="65%" stop-color="#f97316" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
    </radialGradient>

    <!-- Metallic EC Fan Blades -->
    <linearGradient id="${uid}-blade-supply" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e0f2fe"/>
      <stop offset="55%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${uid}-blade-extract" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f3e8ff"/>
      <stop offset="55%" stop-color="#c084fc"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>

    <clipPath id="${uid}-win-clip"><rect x="458" y="56" width="456" height="328" rx="20"/></clipPath>
    <clipPath id="${uid}-hx-clip"><polygon points="${corePoly}"/></clipPath>
  </defs>

  <!-- Subtle architectural floor contact shadow -->
  <ellipse cx="686" cy="410" rx="236" ry="10" fill="rgba(2,6,23,0.28)"/>

  <!-- ==================== 1. FOUR PRECISION ARCHITECTURAL AIR DUCTS ==================== -->
  <g stroke="var(--dt-hairline)" stroke-width="1.2">
    <!-- Top-left Extract duct (House T3 -> Cabinet) -->
    <rect x="34" y="104" width="416" height="44" rx="10" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-left Supply duct (Cabinet -> T2 -> Afterheat -> T2AH -> House) -->
    <rect x="34" y="290" width="416" height="44" rx="10" fill="url(#${uid}-pipe)"/>
    <!-- Top-right Outdoor Intake duct (Outside T1 -> Cabinet) -->
    <rect x="922" y="104" width="164" height="44" rx="10" fill="url(#${uid}-pipe)"/>
    <!-- Bottom-right Exhaust duct (Cabinet -> Outside T4) -->
    <rect x="922" y="290" width="164" height="44" rx="10" fill="url(#${uid}-pipe)"/>
  </g>
  <!-- Machined specular pipe highlights -->
  <g fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.4" stroke-linecap="round">
    <line x1="46" y1="110" x2="442" y2="110"/>
    <line x1="46" y1="296" x2="442" y2="296"/>
    <line x1="930" y1="110" x2="1076" y2="110"/>
    <line x1="930" y1="296" x2="1076" y2="296"/>
  </g>
  <!-- Crisp airflow direction chevrons inside ducts -->
  ${ductChevrons(90, 126, "right", "#f472b6")}
  ${ductChevrons(328, 126, "right", "#f472b6")}
  ${ductChevrons(142, 312, "left", "#fb923c")}
  ${ductChevrons(334, 312, "left", "#2dd4bf")}
  ${ductChevrons(1050, 126, "left", "#38bdf8")}
  ${ductChevrons(1050, 312, "right", "#818cf8")}

  <!-- Subtle Fireplace Flame Emblem above Extract Duct (visible in Fireplace mode) -->
  <g class="dt-house-flame" transform="translate(328, 66)">
    <g class="dt-house-flame-inner">
      <circle cx="0" cy="0" r="19" fill="rgba(249,115,22,0.16)" stroke="rgba(251,146,60,0.62)" stroke-width="1.2"/>
      <path d="M0,-11 C6.5,-3.5 9.5,2 6.5,8.5 C3.5,13 -3.5,13 -6.5,8.5 C-9.5,2 -6.5,-3.5 0,-11 Z" fill="#f97316"/>
      <path d="M0,-4.5 C3.2,0 4.2,3.8 2.2,7 C1,9.5 -1,9.5 -2.2,7 C-4.2,3.8 -3.2,0 0,-4.5 Z" fill="#fde047"/>
    </g>
  </g>

  <!-- ==================== 2. MAIN PRECISION BRUSHED-TITANIUM HCH5 CHASSIS ==================== -->
  <rect x="446" y="44" width="480" height="352" rx="26" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
  <path d="M476,46 H896" stroke="rgba(255,255,255,0.38)" stroke-width="1.8" stroke-linecap="round"/>
  <!-- Corner machined fasteners -->
  <circle cx="460" cy="58" r="2.4" fill="rgba(255,255,255,0.28)"/>
  <circle cx="912" cy="58" r="2.4" fill="rgba(255,255,255,0.28)"/>
  <circle cx="460" cy="382" r="2.4" fill="rgba(255,255,255,0.28)"/>
  <circle cx="912" cy="382" r="2.4" fill="rgba(255,255,255,0.28)"/>

  <!-- Deep Architectural Observation Chamber -->
  <rect x="458" y="56" width="456" height="328" rx="20" fill="var(--dt-chamber-bg)" stroke="var(--dt-hairline)" stroke-width="1.2"/>

  <g clip-path="url(#${uid}-win-clip)">
    <!-- Subtle architectural blueprint hairline grid -->
    <g stroke="rgba(148,163,184,0.05)" stroke-width="1">
      <line x1="530" y1="56" x2="530" y2="384"/><line x1="606" y1="56" x2="606" y2="384"/>
      <line x1="682" y1="56" x2="682" y2="384"/><line x1="758" y1="56" x2="758" y2="384"/>
      <line x1="834" y1="56" x2="834" y2="384"/><line x1="458" y1="138" x2="914" y2="138"/>
      <line x1="458" y1="214" x2="914" y2="214"/><line x1="458" y1="290" x2="914" y2="290"/>
    </g>

    <!-- Static low-opacity channel rails -->
    <g fill="none" stroke-linecap="round" opacity="0.22">
      <path d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="13"/>
      <path class="dt-route-core" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="13"/>
      <path class="dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="13"/>
    </g>

    <!-- ===== AUTHENTIC LOWER BYPASS CHANNEL UNDERNEATH THE EXCHANGER ===== -->
    <g class="dt-bypass-channel-wrap" data-entity-slot="bypass" style="cursor:pointer">
      <rect x="502" y="334" width="296" height="30" rx="15" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
      <rect class="dt-bypass-channel-glow" x="504" y="336" width="292" height="26" rx="13" fill="url(#${uid}-air-bypass)"/>
    </g>

    <!-- ===== TWO PRECISION FILTER CASSETTES ===== -->
    ${precisionFilter(484, 126, "extract")}
    ${precisionFilter(882, 126, "intake")}

    <!-- ===== EXCLUSIVE CNC COUNTER-FLOW HEAT EXCHANGER CORE (CLICK FOR X-RAY!) ===== -->
    <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
      <title>Tryk på varmeveksleren for Røntgen-visning</title>
      <g class="dt-hx-shell">
        <circle class="dt-hx-aura-el" cx="646" cy="214" r="140" fill="url(#${uid}-hx-aura)"/>
        <polygon points="${corePoly}" fill="none" stroke="rgba(255,255,255,0.36)" stroke-width="4.2" stroke-linejoin="round" opacity="0.34"/>
        <polygon class="dt-hx-face" points="${corePoly}" fill="url(#${uid}-hx-core)" stroke="rgba(255,255,255,0.36)" stroke-width="1.6" stroke-linejoin="round"/>
        <g clip-path="url(#${uid}-hx-clip)">
          ${plates.join("")}
          <!-- Refined diagonal architectural glass sheen -->
          <polygon points="562,126 664,126 580,302 508,214" fill="rgba(255,255,255,0.12)"/>
        </g>
      </g>

      <!-- Machined Port Identifiers (P3, P1, P2, P4) -->
      <g class="dt-port-badges">
        <circle cx="568" cy="144" r="10.5" fill="rgba(8,13,26,0.8)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/><text class="dt-port-txt" x="568" y="147.4" text-anchor="middle">P3</text>
        <circle cx="724" cy="144" r="10.5" fill="rgba(8,13,26,0.8)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/><text class="dt-port-txt" x="724" y="147.4" text-anchor="middle">P1</text>
        <circle cx="568" cy="284" r="10.5" fill="rgba(8,13,26,0.8)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/><text class="dt-port-txt" x="568" y="287.4" text-anchor="middle">P2</text>
        <circle cx="724" cy="284" r="10.5" fill="rgba(8,13,26,0.8)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/><text class="dt-port-txt" x="724" y="287.4" text-anchor="middle">P4</text>
      </g>

      <!-- Frost Crystal Indicator on Cold P4 Exhaust Corner -->
      <g class="dt-hx-frost" transform="translate(756, 238)">
        <g class="dt-hx-frost-inner">
          <circle cx="0" cy="0" r="14" fill="rgba(14,165,233,0.34)" stroke="rgba(125,211,252,0.9)" stroke-width="1.3"/>
          <path d="M0,-7.5 V7.5 M-7.5,0 H7.5 M-5.4,-5.4 L5.4,5.4 M5.4,-5.4 L-5.4,5.4" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round"/>
        </g>
      </g>

      <!-- Precision Glass Center Lens -->
      <g class="dt-core-medallion" transform="translate(646, 214)">
        <circle cx="0" cy="4" r="52" fill="rgba(2,6,23,0.46)"/>
        <circle cx="0" cy="0" r="52" fill="var(--dt-medallion-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
        <circle cx="0" cy="0" r="44" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="4.4"/>
        <circle class="dt-hx-ring" cx="0" cy="0" r="44" fill="none" stroke="#22c55e" stroke-width="4.4" stroke-linecap="round" stroke-dasharray="216 300" transform="rotate(-90)"/>
        <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-4" text-anchor="middle">—%</text>
        <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="12.5" text-anchor="middle">GENVINDING</text>
        <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="26" text-anchor="middle">RØNTGEN</text>
      </g>
    </g>

    <!-- ===== TWO CNC 9-BLADE EC TURBINES (RIGHT SIDE, PURE GPU ROTATION!) ===== -->
    ${ecTurbine(822, 144, uid, "supply", "supply_fan_rpm")}
    ${ecTurbine(822, 282, uid, "extract", "extract_fan_rpm")}

    <!-- ===== PRECISION BYPASS DAMPER + COPPER ACTUATOR UNDER EXTRACT TURBINE ===== -->
    <g class="dt-bypass-unit" data-entity-slot="bypass" transform="translate(822, 349)" style="cursor:pointer">
      <rect x="-22" y="-13" width="44" height="24" rx="6.5" fill="var(--dt-plate-bg)" stroke="var(--dt-hairline-hi)" stroke-width="1.2"/>
      <g class="dt-damper-blade">
        <rect x="-16" y="-3.2" width="32" height="6.4" rx="3.2" fill="#38bdf8" stroke="rgba(255,255,255,0.48)" stroke-width="1"/>
      </g>
      <circle cx="0" cy="0" r="3.6" fill="#e2e8f0" stroke="var(--dt-chamber-deep)" stroke-width="1.1"/>
      <rect x="-15" y="13" width="30" height="9.5" rx="3" fill="#ea580c" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <g class="dt-bypass-gear" transform="translate(32, -1)">
        <g class="dt-bypass-gear-inner">
          <circle cx="0" cy="0" r="8" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5 3"/>
          <circle cx="0" cy="0" r="2.6" fill="#fbbf24"/>
        </g>
      </g>
    </g>

    <!-- Clean Translucent Bypass Channel Pill strictly BELOW particle stream (y=366) -->
    <g class="dt-bypass-ch-pill" data-entity-slot="bypass" transform="translate(534, 365)" style="cursor:pointer">
      <rect width="232" height="18" rx="9" fill="rgba(8,13,26,0.9)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <text class="dt-bypass-ch-lbl" x="116" y="12.2" text-anchor="middle" data-svg-text="bypass_channel_lbl">BYPASS · LUKKET</text>
    </g>
  </g>

  <!-- ==================== 3. ARCHITECTURAL WATER AFTERHEAT REGISTER (CENTERED AT x=241) ==================== -->
  ${showAfterheat ? `
  <g class="dt-afterheat-unit">
    <circle class="dt-heat-aura" cx="241" cy="312" r="62" fill="url(#${uid}-heat-glow)"/>

    ${showWater ? `
    <!-- Exact centered feed (x=220) & return (x=262) vertical water risers -->
    <g stroke="var(--dt-hairline)" stroke-width="1">
      <rect x="215" y="356" width="10" height="50" rx="4" fill="#ef4444"/>
      <rect x="257" y="356" width="10" height="50" rx="4" fill="#3b82f6"/>
    </g>
    <!-- Motorized Valve + Breathing Shelly Pulse Ring centered on hot feed pipe (x=220) -->
    <g class="dt-valve-actuator" data-entity-slot="afterheat_valve" transform="translate(220, 386)" style="cursor:pointer">
      <circle cx="0" cy="0" r="14.5" fill="#0f172a" stroke="var(--dt-hairline-hi)" stroke-width="1.3"/>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="19.5" fill="none" stroke="#fb923c" stroke-width="2"/>
      <circle cx="0" cy="0" r="10" fill="#ea580c"/>
      <text class="dt-valve-pct-mini" data-svg-text="valve_mini" x="0" y="3" text-anchor="middle">—%</text>
    </g>
    ` : ""}

    <!-- Precision Brushed-Aluminum & Copper Heat Register Box (x=199..283, y=266..358) -->
    <g data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect x="199" y="266" width="84" height="92" rx="14" fill="url(#${uid}-chassis)" stroke="var(--dt-hairline-hi)" stroke-width="1.5"/>
      <rect x="207" y="274" width="68" height="76" rx="9" fill="var(--dt-chamber-deep)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <!-- Precision horizontal aluminum register fins -->
      <g stroke="rgba(148,163,184,0.2)" stroke-width="1">
        <line x1="211" y1="286" x2="271" y2="286"/><line x1="211" y1="298" x2="271" y2="298"/>
        <line x1="211" y1="310" x2="271" y2="310"/><line x1="211" y1="322" x2="271" y2="322"/>
        <line x1="211" y1="334" x2="271" y2="334"/><line x1="211" y1="346" x2="271" y2="346"/>
      </g>
      <!-- Exact 4-leg copper coil centered at x = 220, 234, 248, 262 (matches Canvas 1:1!) -->
      <path class="dt-coil-tube" d="${coilLoop}" fill="none" stroke="url(#${uid}-water-coil)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>

    <!-- Frost Sensor Shield cleanly above register -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(241, 232)" style="cursor:pointer">
      <rect x="-42" y="0" width="84" height="22" rx="11" fill="rgba(14,165,233,0.92)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
      <text class="dt-shield-txt" x="0" y="14.5" text-anchor="middle" data-svg-text="frost_pin">❄ 17,6°</text>
    </g>
  </g>
  ` : ""}

  <!-- ==================== 4. SIX STRAIGHT VERTICAL ARCHITECTURAL LEADER LINES (ZERO CROSSINGS!) ==================== -->
  <g class="dt-leaders" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <!-- Top Left: Extract T3 card (top edge y=0) -> Probe on upper-left extract duct (190,126) -->
    <path d="M190,2 V126" stroke="#c084fc" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="190" cy="4" r="3.4" fill="#c084fc"/>
    ${probeDot(190, 126, "#c084fc", "T3", 20, -28)}

    <!-- Top Right: Outdoor T1 card (top edge y=0) -> Probe on upper-right intake duct (1004,126) -->
    <path d="M1004,2 V126" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="1004" cy="4" r="3.4" fill="#38bdf8"/>
    ${probeDot(1004, 126, "#38bdf8", "T1", -20, -28)}

    <!-- Bottom Left Col 1: Supply After Coil T2AH (y=440) -> Probe on left supply duct (80,312) -->
    <path d="M80,438 V312" stroke="#f97316" stroke-width="2" stroke-dasharray="4 4" opacity="0.92"/>
    <circle cx="80" cy="436" r="3.4" fill="#f97316"/>
    ${probeDot(80, 312, "#f97316", showAfterheat ? "T2AH" : "T2", 24, -26)}

    <!-- Bottom Left Col 2: Afterheat & Valve (y=440) -> Straight up to register bottom terminal (241,360) -->
    ${showAfterheat ? `
    <path d="M241,438 V360" stroke="#fb923c" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="241" cy="436" r="3.4" fill="#fb923c"/>
    <circle cx="241" cy="360" r="3.8" fill="#fb923c" stroke="#ffffff" stroke-width="1.3"/>
    ` : ""}

    <!-- Bottom Left Col 3: Supply Before Coil T2 (y=440) -> Probe between exchanger & coil (401,312) -->
    ${showAfterheat ? `
    <path d="M401,438 V312" stroke="#14b8a6" stroke-width="2" stroke-dasharray="4 4" opacity="0.92"/>
    <circle cx="401" cy="436" r="3.4" fill="#14b8a6"/>
    ${probeDot(401, 312, "#14b8a6", "T2", -18, -26)}
    ` : ""}

    <!-- Bottom Right: Exhaust T4 card (y=440) -> Probe on lower-right exhaust duct (1004,312) -->
    <path d="M1004,438 V312" stroke="#818cf8" stroke-width="2" stroke-dasharray="4 4" opacity="0.88"/>
    <circle cx="1004" cy="436" r="3.4" fill="#818cf8"/>
    ${probeDot(1004, 312, "#818cf8", "T4", -20, -26)}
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
