// appliances-svg.js — Bespoke, phase-reactive animated SVG appliances + WashData live/reference power chart.
import { esc, formatDurationSeconds, formatPower } from "./appliances-model.js";

function ledLabel(model) {
  if (model.mode === "done") return "OK";
  if (model.mode === "paused") return "PAUS";
  if (model.mode === "delay") return "WAIT";
  if (model.mode === "error") return "ERR";
  if (model.mode === "running") {
    if (model.endTime) return model.endTime;
    if (model.progress > 0) return `${Math.round(model.progress)}%`;
    return "RUN";
  }
  return "--:--";
}

function renderSparkles(uid, accent) {
  return `<g class="sparkles">
    <path d="M22 24 L24.5 18 L27 24 L33 26.5 L27 29 L24.5 35 L22 29 L16 26.5 Z" fill="#34d399" class="sp1"/>
    <path d="M126 30 L127.8 25.5 L129.6 30 L134 31.8 L129.6 33.6 L127.8 38 L126 33.6 L121.6 31.8 Z" fill="#a7f3d0" class="sp2"/>
    <path d="M122 146 L123.5 142 L125 146 L129 147.5 L125 149 L123.5 153 L122 149 L118 147.5 Z" fill="${accent}" class="sp3"/>
  </g>`;
}

/** High-detail, phase-reactive animated SVG front-view machine (152x182 viewBox). */
export function renderApplianceMachineSvg(model, uid) {
  const { kind, mode, animPhase, accent, powerW } = model;
  const led = esc(ledLabel(model));
  const running = mode === "running";
  const done = mode === "done";
  const paused = mode === "paused";
  const delay = mode === "delay";
  const heating = animPhase === "heating";
  const spinning = animPhase === "spin";
  const cooling = animPhase === "cool";
  const steam = animPhase === "steam" || animPhase === "heating";

  const glowColor = done ? "#34d399" : mode === "error" ? "#f87171" : paused || delay ? "#f5b041" : heating ? "#ff7a3d" : accent;
  const statusDot = done ? "#34d399" : running ? glowColor : paused || delay ? "#f5b041" : "rgba(255,255,255,0.22)";

  if (kind === "washer") {
    const drumClass = spinning ? "drum-spin-fast" : running ? "drum-spin" : "";
    const bodyClass = spinning ? "cabinet-vibe" : "";
    return `<svg viewBox="0 0 152 182" class="machine-svg kind-washer mode-${esc(mode)} phase-${esc(animPhase)}" aria-hidden="true">
      <defs>
        <linearGradient id="cb-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--ap-metal-hi, #262c3a)"/>
          <stop offset="55%" stop-color="var(--ap-metal-mid, #181c26)"/>
          <stop offset="100%" stop-color="var(--ap-metal-lo, #10131a)"/>
        </linearGradient>
        <linearGradient id="rim-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="rgba(255,255,255,0.42)"/>
          <stop offset="45%" stop-color="rgba(255,255,255,0.10)"/>
          <stop offset="100%" stop-color="rgba(255,255,255,0.28)"/>
        </linearGradient>
        <radialGradient id="drum-${uid}" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stop-color="${running || done ? glowColor : "#202634"}" stop-opacity="${running ? 0.34 : done ? 0.28 : 0.14}"/>
          <stop offset="68%" stop-color="#0b0e15" stop-opacity="0.94"/>
          <stop offset="100%" stop-color="#06080d"/>
        </radialGradient>
        <linearGradient id="water-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${heating ? "#ff9852" : accent}" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="${heating ? "#d94f2b" : accent}" stop-opacity="0.96"/>
        </linearGradient>
        <radialGradient id="heat-${uid}" cx="50%" cy="95%" r="55%">
          <stop offset="0%" stop-color="#ff6b2c" stop-opacity="0.78"/>
          <stop offset="65%" stop-color="#ff8c42" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#ff6b2c" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="clip-${uid}"><circle cx="76" cy="108" r="39"/></clipPath>
      </defs>

      <g class="${bodyClass}">
        <!-- Ground shadow + ambient glow -->
        <ellipse cx="76" cy="173" rx="54" ry="5" fill="${running || done ? glowColor : "#000"}" opacity="${running || done ? 0.26 : 0.35}"/>
        <!-- Feet -->
        <rect x="28" y="167" width="12" height="6" rx="2.5" fill="#0b0d12"/>
        <rect x="112" y="167" width="12" height="6" rx="2.5" fill="#0b0d12"/>
        <!-- Main cabinet -->
        <rect x="18" y="12" width="116" height="156" rx="18" fill="url(#cb-${uid})" stroke="var(--ap-metal-stroke, rgba(255,255,255,0.14))" stroke-width="1.3"/>
        <!-- Top highlight -->
        <line x1="32" y1="13.5" x2="120" y2="13.5" stroke="${running || done ? glowColor : "rgba(255,255,255,0.22)"}" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>

        <!-- Control panel fascia -->
        <path d="M19 30 Q19 13 36 13 L116 13 Q133 13 133 30 L133 48 L19 48 Z" fill="rgba(0,0,0,0.26)"/>
        <line x1="20" y1="48" x2="132" y2="48" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
        <!-- Detergent drawer -->
        <rect x="27" y="21" width="28" height="18" rx="4.5" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <line x1="33" y1="30" x2="49" y2="30" stroke="rgba(255,255,255,0.22)" stroke-width="1.8" stroke-linecap="round"/>
        <!-- Program dial -->
        <circle cx="76" cy="30" r="10" fill="#131722" stroke="url(#rim-${uid})" stroke-width="1.6"/>
        <circle cx="76" cy="30" r="6" fill="rgba(255,255,255,0.05)"/>
        <line x1="76" y1="30" x2="${running ? 80 : 76}" y2="${running ? 25 : 23}" stroke="${glowColor}" stroke-width="2" stroke-linecap="round"/>
        <!-- LED display -->
        <rect x="94" y="21" width="31" height="18" rx="4.5" fill="#070a10" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <text x="109.5" y="33.2" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,monospace" font-size="8.2" font-weight="700" fill="${running || done ? glowColor : "rgba(255,255,255,0.45)"}">${led}</text>
        <circle cx="122" cy="43" r="2.2" fill="${statusDot}" class="${running ? "pulse-dot" : ""}"/>

        <!-- Outer chrome bezel -->
        <circle cx="76" cy="108" r="47.5" fill="#0d1017" stroke="url(#rim-${uid})" stroke-width="2.6"/>
        <circle cx="76" cy="108" r="42.5" fill="none" stroke="${running || done ? glowColor : "rgba(255,255,255,0.1)"}" stroke-opacity="${running || done ? 0.55 : 0.3}" stroke-width="1.6"/>
        <!-- Door handle latch -->
        <rect x="118.5" y="99" width="5.5" height="18" rx="2.7" fill="rgba(255,255,255,0.24)"/>
        <!-- Drum interior -->
        <circle cx="76" cy="108" r="39" fill="url(#drum-${uid})"/>

        <g clip-path="url(#clip-${uid})">
          <!-- Drum rear honeycomb ring -->
          <circle cx="76" cy="108" r="24" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1.4" stroke-dasharray="3 4"/>
          ${heating ? `<circle cx="76" cy="108" r="39" fill="url(#heat-${uid})" class="heat-pulse"/>` : ""}

          <!-- Rotating drum paddles + vivid laundry items -->
          <g class="drum-group ${drumClass}">
            <circle cx="76" cy="108" r="35.5" fill="none" stroke="${running ? glowColor : "rgba(255,255,255,0.12)"}" stroke-opacity="${running ? 0.38 : 0.2}" stroke-width="1.6" stroke-dasharray="10 12"/>
            <path d="M76 69 L81 89 L71 89 Z" fill="rgba(255,255,255,0.34)"/>
            <path d="M110 127 L91 121 L96 113 Z" fill="rgba(255,255,255,0.34)"/>
            <path d="M42 127 L56 113 L61 121 Z" fill="rgba(255,255,255,0.34)"/>
            <ellipse cx="60" cy="95" rx="13" ry="10" transform="rotate(-18 60 95)" fill="${running ? accent : "rgba(255,255,255,0.16)"}" opacity="${running ? 0.78 : 0.26}"/>
            <ellipse cx="90" cy="101" rx="13" ry="9.5" transform="rotate(24 90 101)" fill="${running ? "#c7ddff" : "rgba(255,255,255,0.13)"}" opacity="${running ? 0.68 : 0.22}"/>
            <ellipse cx="75" cy="121" rx="12" ry="9" fill="${running ? "#f4cf88" : "rgba(255,255,255,0.11)"}" opacity="${running ? 0.62 : 0.18}"/>
            ${spinning ? `<circle cx="76" cy="108" r="31" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="2.4" stroke-dasharray="22 12 10 14"/>` : ""}
          </g>

          <!-- Dynamic two-layer water waves, foam crest & rising bubbles -->
          ${running && !spinning ? `
          <g class="wave-layer">
            <path class="wave-back" d="M16 111 Q36 101 56 111 T96 111 T136 111 T176 111 L176 156 L16 156 Z" fill="url(#water-${uid})" opacity="0.52"/>
            <path class="wave-front" d="M16 116 Q38 106 60 116 T104 116 T148 116 T192 116 L192 156 L16 156 Z" fill="url(#water-${uid})" opacity="0.80"/>
            <path class="wave-front" d="M16 116 Q38 106 60 116 T104 116 T148 116 T192 116" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="2" stroke-linecap="round"/>
          </g>
          <g class="bubbles">
            <circle cx="52" cy="136" r="4.0" fill="#fff" class="b1"/>
            <circle cx="72" cy="140" r="3.1" fill="#fff" class="b2"/>
            <circle cx="94" cy="133" r="4.2" fill="#fff" class="b3"/>
            <circle cx="63" cy="127" r="2.7" fill="#fff" class="b4"/>
            <circle cx="84" cy="125" r="3.0" fill="#fff" class="b2"/>
            <circle cx="101" cy="122" r="2.3" fill="#fff" class="b1"/>
          </g>` : ""}

          ${done ? `
          <circle cx="76" cy="108" r="39" fill="rgba(52,211,153,0.16)"/>
          <path d="M62 108 L72 118 L92 96" fill="none" stroke="#34d399" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
          ` : ""}
          ${paused ? `
          <rect x="65" y="96" width="7" height="24" rx="3" fill="#f5b041"/>
          <rect x="80" y="96" width="7" height="24" rx="3" fill="#f5b041"/>
          ` : ""}
          ${delay ? `
          <circle cx="76" cy="108" r="16" fill="none" stroke="#f5b041" stroke-width="2.6" opacity="0.85"/>
          <path d="M76 99 L76 108 L83 112" fill="none" stroke="#f5b041" stroke-width="2.6" stroke-linecap="round"/>
          ` : ""}
        </g>

        <!-- Curved glass specular reflection -->
        <path d="M47 92 A34 34 0 0 1 88 73" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M51 99 A29 29 0 0 1 62 84" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2" stroke-linecap="round"/>
        ${done ? renderSparkles(uid, accent) : ""}
      </g>
    </svg>`;
  }

  if (kind === "dryer") {
    const drumClass = running ? (cooling ? "drum-spin-slow" : "drum-spin") : "";
    const airColor = cooling ? "#67c6ff" : "#ff9b4a";
    return `<svg viewBox="0 0 152 182" class="machine-svg kind-dryer mode-${esc(mode)} phase-${esc(animPhase)}" aria-hidden="true">
      <defs>
        <linearGradient id="cb-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--ap-metal-hi, #282423)"/>
          <stop offset="55%" stop-color="var(--ap-metal-mid, #1b1819)"/>
          <stop offset="100%" stop-color="var(--ap-metal-lo, #111013)"/>
        </linearGradient>
        <linearGradient id="rim-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="rgba(242,185,120,0.48)"/>
          <stop offset="50%" stop-color="rgba(255,255,255,0.10)"/>
          <stop offset="100%" stop-color="rgba(242,185,120,0.30)"/>
        </linearGradient>
        <radialGradient id="drum-${uid}" cx="50%" cy="50%" r="54%">
          <stop offset="0%" stop-color="${running ? airColor : done ? "#34d399" : "#222026"}" stop-opacity="${running ? 0.42 : done ? 0.28 : 0.14}"/>
          <stop offset="70%" stop-color="#100c0b" stop-opacity="0.94"/>
          <stop offset="100%" stop-color="#080607"/>
        </radialGradient>
        <clipPath id="clip-${uid}"><circle cx="76" cy="108" r="39"/></clipPath>
      </defs>

      <ellipse cx="76" cy="173" rx="54" ry="5" fill="${running || done ? glowColor : "#000"}" opacity="${running || done ? 0.26 : 0.35}"/>
      <rect x="28" y="167" width="12" height="6" rx="2.5" fill="#0b0d12"/>
      <rect x="112" y="167" width="12" height="6" rx="2.5" fill="#0b0d12"/>
      <rect x="18" y="12" width="116" height="156" rx="18" fill="url(#cb-${uid})" stroke="var(--ap-metal-stroke, rgba(255,255,255,0.14))" stroke-width="1.3"/>
      <line x1="32" y1="13.5" x2="120" y2="13.5" stroke="${running || done ? glowColor : "rgba(255,255,255,0.22)"}" stroke-opacity="0.58" stroke-width="1.4" stroke-linecap="round"/>

      <!-- Control panel -->
      <path d="M19 30 Q19 13 36 13 L116 13 Q133 13 133 30 L133 48 L19 48 Z" fill="rgba(0,0,0,0.28)"/>
      <line x1="20" y1="48" x2="132" y2="48" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
      <!-- Condenser tank drawer -->
      <rect x="27" y="21" width="28" height="18" rx="4.5" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
      <path d="M35 28 Q41 34 47 28" fill="none" stroke="${running ? "#67c6ff" : "rgba(255,255,255,0.24)"}" stroke-width="1.6" stroke-linecap="round"/>
      <!-- Dial -->
      <circle cx="76" cy="30" r="10" fill="#171416" stroke="url(#rim-${uid})" stroke-width="1.6"/>
      <line x1="76" y1="30" x2="${running ? 81 : 76}" y2="${running ? 26 : 23}" stroke="${glowColor}" stroke-width="2" stroke-linecap="round"/>
      <!-- LED -->
      <rect x="94" y="21" width="31" height="18" rx="4.5" fill="#09080a" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
      <text x="109.5" y="33.2" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,monospace" font-size="8.2" font-weight="700" fill="${running || done ? glowColor : "rgba(255,255,255,0.45)"}">${led}</text>
      <circle cx="122" cy="43" r="2.2" fill="${statusDot}" class="${running ? "pulse-dot" : ""}"/>

      <!-- Door bezel -->
      <circle cx="76" cy="108" r="47.5" fill="#110e10" stroke="url(#rim-${uid})" stroke-width="2.6"/>
      <circle cx="76" cy="108" r="42.5" fill="none" stroke="${running || done ? glowColor : "rgba(255,255,255,0.1)"}" stroke-opacity="${running || done ? 0.58 : 0.3}" stroke-width="1.6"/>
      <rect x="118.5" y="99" width="5.5" height="18" rx="2.7" fill="rgba(242,185,120,0.30)"/>
      <circle cx="76" cy="108" r="39" fill="url(#drum-${uid})"/>

      <g clip-path="url(#clip-${uid})">
        <!-- Rear perforation ring -->
        <circle cx="76" cy="108" r="22" fill="none" stroke="rgba(255,200,140,0.20)" stroke-width="1.4" stroke-dasharray="2 4"/>
        <!-- Rotating paddles & vivid warm tumbling items -->
        <g class="drum-group ${drumClass}">
          <circle cx="76" cy="108" r="35.5" fill="none" stroke="${running ? airColor : "rgba(255,255,255,0.12)"}" stroke-opacity="${running ? 0.42 : 0.18}" stroke-width="1.6" stroke-dasharray="12 10"/>
          <path d="M76 69 C83 78 83 89 76 94 C69 89 69 78 76 69 Z" fill="rgba(255,235,205,0.38)"/>
          <path d="M109 127 C99 128 90 123 89 116 C97 112 106 118 109 127 Z" fill="rgba(255,235,205,0.38)"/>
          <path d="M43 127 C46 118 55 112 63 116 C62 123 53 128 43 127 Z" fill="rgba(255,235,205,0.38)"/>
          <ellipse cx="62" cy="99" rx="13" ry="9.5" transform="rotate(-20 62 99)" fill="${running ? airColor : "rgba(255,255,255,0.16)"}" opacity="${running ? 0.56 : 0.2}"/>
          <ellipse cx="90" cy="111" rx="12" ry="9" transform="rotate(22 90 111)" fill="${running ? "#ffd29d" : "rgba(255,255,255,0.13)"}" opacity="${running ? 0.52 : 0.18}"/>
          <ellipse cx="73" cy="122" rx="11" ry="8" fill="${running ? "#ffb066" : "rgba(255,255,255,0.10)"}" opacity="${running ? 0.46 : 0.15}"/>
        </g>

        <!-- Heated airflow streams & floating warm motes -->
        ${running ? `
        <g class="heat-streams">
          <path d="M44 132 C58 118 60 98 48 84" fill="none" stroke="${airColor}" stroke-width="3.0" stroke-linecap="round" class="air1"/>
          <path d="M76 140 C88 122 88 96 76 78" fill="none" stroke="#ffe0b2" stroke-width="3.0" stroke-linecap="round" class="air2"/>
          <path d="M106 132 C94 116 94 98 104 84" fill="none" stroke="${airColor}" stroke-width="3.0" stroke-linecap="round" class="air3"/>
          <circle cx="58" cy="128" r="2.8" fill="#ffe1b5" class="b1"/>
          <circle cx="91" cy="132" r="3.1" fill="${airColor}" class="b3"/>
          <circle cx="74" cy="122" r="2.4" fill="#fff" class="b2"/>
          <circle cx="67" cy="136" r="2.2" fill="#ffd29d" class="b4"/>
        </g>` : ""}

        ${done ? `
        <circle cx="76" cy="108" r="39" fill="rgba(52,211,153,0.16)"/>
        <path d="M62 108 L72 118 L92 96" fill="none" stroke="#34d399" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        ` : ""}
        ${paused ? `
        <rect x="65" y="96" width="7" height="24" rx="3" fill="#f5b041"/>
        <rect x="80" y="96" width="7" height="24" rx="3" fill="#f5b041"/>
        ` : ""}
      </g>

      <path d="M47 92 A34 34 0 0 1 88 73" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="3" stroke-linecap="round"/>
      ${done ? renderSparkles(uid, accent) : ""}
    </svg>`;
  }

  if (kind === "dishwasher") {
    return `<svg viewBox="0 0 152 182" class="machine-svg kind-dishwasher mode-${esc(mode)} phase-${esc(animPhase)}" aria-hidden="true">
      <defs>
        <linearGradient id="cb-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--ap-metal-hi, #212c32)"/>
          <stop offset="55%" stop-color="var(--ap-metal-mid, #151c22)"/>
          <stop offset="100%" stop-color="var(--ap-metal-lo, #0d1217)"/>
        </linearGradient>
        <linearGradient id="bay-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#091117"/>
          <stop offset="100%" stop-color="${running ? accent : done ? "#34d399" : "#101820"}" stop-opacity="${running ? 0.30 : done ? 0.24 : 0.65}"/>
        </linearGradient>
        <radialGradient id="floor-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${glowColor}" stop-opacity="${running || done ? 0.85 : 0}"/>
          <stop offset="100%" stop-color="${glowColor}" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="clip-${uid}"><rect x="30" y="56" width="92" height="96" rx="11"/></clipPath>
      </defs>

      <!-- InfoLight floor projection -->
      <ellipse cx="76" cy="174" rx="48" ry="6.5" fill="url(#floor-${uid})" class="${running ? "pulse-dot" : ""}"/>
      <rect x="28" y="167" width="12" height="5" rx="2" fill="#0b0d12"/>
      <rect x="112" y="167" width="12" height="5" rx="2" fill="#0b0d12"/>

      <!-- Main cabinet -->
      <rect x="18" y="12" width="116" height="156" rx="18" fill="url(#cb-${uid})" stroke="var(--ap-metal-stroke, rgba(255,255,255,0.14))" stroke-width="1.3"/>
      <line x1="32" y1="13.5" x2="120" y2="13.5" stroke="${running || done ? glowColor : "rgba(255,255,255,0.22)"}" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>

      <!-- Top fascia + recessed handle -->
      <path d="M19 30 Q19 13 36 13 L116 13 Q133 13 133 30 L133 46 L19 46 Z" fill="rgba(0,0,0,0.28)"/>
      <rect x="44" y="22" width="44" height="14" rx="7" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <rect x="94" y="21" width="30" height="16" rx="4.5" fill="#070d11" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
      <text x="109" y="32" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,monospace" font-size="8" font-weight="700" fill="${running || done ? glowColor : "rgba(255,255,255,0.45)"}">${led}</text>
      <circle cx="31" cy="29" r="3" fill="${statusDot}" class="${running ? "pulse-dot" : ""}"/>

      <!-- Cutaway glass chamber -->
      <rect x="28" y="54" width="96" height="100" rx="13" fill="#080e13" stroke="rgba(255,255,255,0.14)" stroke-width="1.6"/>
      <rect x="30" y="56" width="92" height="96" rx="11" fill="url(#bay-${uid})"/>

      <g clip-path="url(#clip-${uid})">
        <!-- Upper rack: glasses & cups -->
        <line x1="35" y1="92" x2="117" y2="92" stroke="rgba(255,255,255,0.26)" stroke-width="1.8"/>
        <path d="M44 74 L47 90 L57 90 L60 74 Z" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>
        <path d="M68 74 L71 90 L81 90 L84 74 Z" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>
        <path d="M92 76 L95 90 L105 90 L108 76 Z" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>

        <!-- Lower rack: plates -->
        <line x1="35" y1="132" x2="117" y2="132" stroke="rgba(255,255,255,0.28)" stroke-width="1.8"/>
        <ellipse cx="48" cy="117" rx="4.5" ry="13.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.38)" stroke-width="1.3"/>
        <ellipse cx="62" cy="117" rx="4.5" ry="13.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.38)" stroke-width="1.3"/>
        <ellipse cx="76" cy="117" rx="4.5" ry="13.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.38)" stroke-width="1.3"/>
        <ellipse cx="90" cy="117" rx="4.5" ry="13.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.38)" stroke-width="1.3"/>
        <ellipse cx="104" cy="117" rx="4.5" ry="13.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.38)" stroke-width="1.3"/>

        <!-- Bottom spray arm -->
        <g class="${running && animPhase !== "steam" ? "spray-arm" : ""}">
          <rect x="44" y="139" width="64" height="5" rx="2.5" fill="${running ? accent : "rgba(255,255,255,0.28)"}"/>
          <circle cx="76" cy="141.5" r="4" fill="#fff" opacity="0.65"/>
        </g>

        <!-- Upward water jets & droplets during wash/heating -->
        ${running && animPhase !== "steam" ? `
        <g class="water-jets">
          <line x1="48" y1="138" x2="44" y2="66" stroke="${accent}" stroke-width="2.6" stroke-dasharray="7 6" stroke-linecap="round" class="jet1"/>
          <line x1="63" y1="138" x2="68" y2="62" stroke="#a7f3e8" stroke-width="2.6" stroke-dasharray="6 7" stroke-linecap="round" class="jet2"/>
          <line x1="89" y1="138" x2="84" y2="62" stroke="${accent}" stroke-width="2.6" stroke-dasharray="7 6" stroke-linecap="round" class="jet3"/>
          <line x1="104" y1="138" x2="108" y2="68" stroke="#a7f3e8" stroke-width="2.6" stroke-dasharray="6 7" stroke-linecap="round" class="jet1"/>
          <circle cx="56" cy="112" r="2.3" fill="#a7f3e8" class="b1"/>
          <circle cx="76" cy="108" r="2.5" fill="#fff" class="b2"/>
          <circle cx="96" cy="114" r="2.3" fill="${accent}" class="b3"/>
        </g>` : ""}

        <!-- Rising steam wisps during heating/drying -->
        ${running && steam ? `
        <g class="steam-layer">
          <path d="M52 146 Q46 122 54 102 T52 64" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.4" stroke-linecap="round" class="st1"/>
          <path d="M76 148 Q84 124 74 100 T78 62" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="2.8" stroke-linecap="round" class="st2"/>
          <path d="M100 146 Q94 124 102 104 T98 66" fill="none" stroke="rgba(255,255,255,0.40)" stroke-width="2.2" stroke-linecap="round" class="st3"/>
        </g>` : ""}

        ${done ? `
        <rect x="30" y="56" width="92" height="96" fill="rgba(52,211,153,0.14)"/>
        <circle cx="76" cy="104" r="20" fill="rgba(6,24,18,0.72)" stroke="#34d399" stroke-width="2"/>
        <path d="M67 104 L73.5 110.5 L86 96.5" fill="none" stroke="#34d399" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        ` : ""}
      </g>

      <!-- Subtle glass diagonal gloss -->
      <path d="M35 61 L64 61 L35 90 Z" fill="rgba(255,255,255,0.06)"/>
      ${done ? renderSparkles(uid, accent) : ""}
    </svg>`;
  }

  // Generic smart appliance
  return `<svg viewBox="0 0 152 182" class="machine-svg kind-generic mode-${esc(mode)}" aria-hidden="true">
    <defs>
      <linearGradient id="cb-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="var(--ap-metal-hi, #242733)"/>
        <stop offset="100%" stop-color="var(--ap-metal-lo, #101218)"/>
      </linearGradient>
    </defs>
    <rect x="20" y="16" width="112" height="150" rx="20" fill="url(#cb-${uid})" stroke="var(--ap-metal-stroke, rgba(255,255,255,0.14))" stroke-width="1.3"/>
    <circle cx="76" cy="94" r="36" fill="rgba(0,0,0,0.34)" stroke="${running || done ? glowColor : "rgba(255,255,255,0.16)"}" stroke-width="2.4"/>
    <path d="M78 72 L65 96 L76 96 L74 116 L88 92 L77 92 Z" fill="${running || done ? glowColor : "rgba(255,255,255,0.32)"}" class="${running ? "pulse-dot" : ""}"/>
    <text x="76" y="148" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,monospace" font-size="10" font-weight="700" fill="${running || done ? glowColor : "rgba(255,255,255,0.45)"}">${esc(formatPower(powerW))}</text>
  </svg>`;
}

/** Mini animated badge icon for overview cockpit chips (32x32 viewBox). */
export function renderMiniMachineSvg(model, uid) {
  const { kind, mode, accent } = model;
  const running = mode === "running";
  const done = mode === "done";
  const col = done ? "#34d399" : running ? accent : "currentColor";
  if (kind === "washer" || kind === "dryer") {
    return `<svg viewBox="0 0 32 32" class="mini-svg mode-${esc(mode)}" aria-hidden="true">
      <rect x="4" y="2.5" width="24" height="27" rx="4.5" fill="none" stroke="${col}" stroke-width="1.8" opacity="${running || done ? 0.95 : 0.5}"/>
      <line x1="5" y1="9" x2="27" y2="9" stroke="${col}" stroke-width="1.3" opacity="0.5"/>
      <circle cx="16" cy="19" r="7" fill="none" stroke="${col}" stroke-width="1.8"/>
      <g class="${running ? "mini-spin" : ""}">
        <path d="M16 14 A5 5 0 0 1 21 19" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M16 24 A5 5 0 0 1 11 19" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
      </g>
    </svg>`;
  }
  if (kind === "dishwasher") {
    return `<svg viewBox="0 0 32 32" class="mini-svg mode-${esc(mode)}" aria-hidden="true">
      <rect x="4" y="2.5" width="24" height="27" rx="4.5" fill="none" stroke="${col}" stroke-width="1.8" opacity="${running || done ? 0.95 : 0.5}"/>
      <line x1="5" y1="9" x2="27" y2="9" stroke="${col}" stroke-width="1.3" opacity="0.5"/>
      <line x1="9" y1="22" x2="23" y2="22" stroke="${col}" stroke-width="2" stroke-linecap="round" class="${running ? "pulse-dot" : ""}"/>
      <path d="M12 18 L12 13 M16 18 L16 12 M20 18 L20 13" stroke="${col}" stroke-width="1.6" stroke-linecap="round" opacity="${running ? 0.95 : 0.45}"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 32 32" class="mini-svg mode-${esc(mode)}" aria-hidden="true">
    <circle cx="16" cy="16" r="11" fill="none" stroke="${col}" stroke-width="1.8"/>
    <path d="M17 9 L11 17 L16 17 L15 23 L21 15 L16 15 Z" fill="${col}"/>
  </svg>`;
}

/** Downsample an array of [t, w] points to at most `maxPts` while preserving peaks. */
export function downsampleCurve(points, maxPts = 96) {
  if (!Array.isArray(points) || points.length <= maxPts) return points || [];
  const step = points.length / maxPts;
  const out = [];
  for (let i = 0; i < maxPts; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.min(points.length, Math.floor((i + 1) * step));
    let best = points[start];
    for (let j = start + 1; j < end; j += 1) {
      if (points[j][1] > best[1]) best = points[j];
    }
    out.push(best);
  }
  return out;
}

/** Render a sleek SVG power curve overlaying WashData's reference_profile + live power trace. */
export function renderPowerCurveSvg(model, uid, localTrace = []) {
  const refPts = downsampleCurve(model.referenceCurve, 90);
  const liveRaw = model.liveCurve.length >= 2 ? model.liveCurve : localTrace;
  const livePts = downsampleCurve(liveRaw, 96);

  if (refPts.length < 2 && livePts.length < 2) {
    return "";
  }

  const W = 440;
  const H = 82;
  const padL = 4;
  const padR = 4;
  const padT = 8;
  const padB = 4;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const refMaxT = refPts.length ? refPts[refPts.length - 1][0] : 0;
  const liveMaxT = livePts.length ? livePts[livePts.length - 1][0] : 0;
  const maxT = Math.max(refMaxT, liveMaxT, model.expectedDurationS || 0, 300);

  let maxW = 100;
  for (const [, w] of refPts) if (w > maxW) maxW = w;
  for (const [, w] of livePts) if (w > maxW) maxW = w;
  if (model.powerW > maxW) maxW = model.powerW;
  maxW = Math.ceil(maxW / 100) * 100;

  const xOf = (t) => padL + Math.max(0, Math.min(1, t / maxT)) * plotW;
  const yOf = (w) => padT + plotH - Math.max(0, Math.min(1, w / maxW)) * plotH;

  const toPath = (pts) =>
    pts.map(([t, w], idx) => `${idx === 0 ? "M" : "L"}${xOf(t).toFixed(1)} ${yOf(w).toFixed(1)}`).join(" ");

  const toArea = (pts) => {
    if (pts.length < 2) return "";
    const baseY = (padT + plotH).toFixed(1);
    return `${toPath(pts)} L${xOf(pts[pts.length - 1][0]).toFixed(1)} ${baseY} L${xOf(pts[0][0]).toFixed(1)} ${baseY} Z`;
  };

  const refLine = refPts.length >= 2 ? toPath(refPts) : "";
  const refArea = refPts.length >= 2 ? toArea(refPts) : "";
  const liveLine = livePts.length >= 2 ? toPath(livePts) : "";
  const liveArea = livePts.length >= 2 ? toArea(livePts) : "";
  const lastLive = livePts.length ? livePts[livePts.length - 1] : null;

  const accent = model.mode === "done" ? "#34d399" : model.accent;
  const hasRef = Boolean(refLine);
  const hasLive = Boolean(liveLine);

  const dotLeftPct = lastLive ? ((xOf(lastLive[0]) / W) * 100).toFixed(2) : "0";
  const dotTopPct = lastLive ? ((yOf(lastLive[1]) / H) * 100).toFixed(2) : "0";

  return `<div class="curve-card">
    <div class="curve-head">
      <span class="curve-title">Effektprofil ${hasLive && hasRef ? "· Live mod reference" : hasLive ? "· Live forbrug" : "· WashData reference"}</span>
      <span class="curve-meta">Maks ${esc(formatPower(maxW))} · ${esc(formatDurationSeconds(maxT))}</span>
    </div>
    <div class="curve-plot">
      <svg viewBox="0 0 ${W} ${H}" class="curve-svg" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="cg-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="rf-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e8c37e" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="#e8c37e" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--ap-grid, rgba(255,255,255,0.07))" stroke-dasharray="3 4"/>
        <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${W - padR}" y2="${padT + plotH * 0.5}" stroke="var(--ap-grid, rgba(255,255,255,0.06))" stroke-dasharray="3 4"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--ap-grid, rgba(255,255,255,0.12))"/>

        ${hasRef ? `
        <path d="${refArea}" fill="url(#rf-${uid})"/>
        <path d="${refLine}" fill="none" stroke="rgba(232,195,126,0.62)" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>
        ` : ""}

        ${hasLive ? `
        <path d="${liveArea}" fill="url(#cg-${uid})"/>
        <path d="${liveLine}" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        ` : ""}

        ${lastLive && model.mode === "running" ? `
        <line x1="${xOf(lastLive[0]).toFixed(1)}" y1="${padT}" x2="${xOf(lastLive[0]).toFixed(1)}" y2="${padT + plotH}" stroke="${accent}" stroke-opacity="0.35" stroke-width="1" vector-effect="non-scaling-stroke"/>
        ` : ""}
      </svg>
      ${lastLive && model.mode === "running" ? `<span class="curve-live-dot" style="left:${dotLeftPct}%;top:${dotTopPct}%;background:${accent};--dot-col:${accent}"></span>` : ""}
    </div>
    <div class="curve-axis">
      <span>0 min</span>
      <span>${esc(formatDurationSeconds(maxT / 2))}</span>
      <span>${esc(formatDurationSeconds(maxT))}</span>
    </div>
    <div class="curve-legend">
      ${hasLive ? `<span><i class="leg-dot" style="background:${accent}"></i>Aktuel kurve</span>` : ""}
      ${hasRef ? `<span><i class="leg-dash"></i>Forventet forløb</span>` : ""}
      ${Number.isFinite(model.envelopePosition) && model.mode === "running" ? `<span>Kurveposition ${Math.round(model.envelopePosition * 100)} %</span>` : ""}
    </div>
  </div>`;
}
