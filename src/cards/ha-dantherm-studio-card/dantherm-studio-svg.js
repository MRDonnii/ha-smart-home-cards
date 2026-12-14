// dantherm-studio-svg.js — Authentic classic Dantherm HCH5 2.5D isometric cutaway diagram
// upgraded with:
// 1) Circular recovery gauge medallion in the center of the heat exchanger (520, 262)
// 2) Live filter health coloring (amber when wearing out, red + pulse animation when due for change)
// 3) 100% unchanged classic HCH5 bypass damper & cross-fade mechanics
// 4) 6 straight/clean architectural leader lines to top/bottom geographic telemetry cards
// 5) 1:1 pixel-locked world coordinate space (viewBox "-195 50 1320 495") paired with 60 FPS Canvas fluid.

const REAR_FAR_X = 1058;
const REAR_FADE = { from: 970, to: 1052 };
const rearFarY = (y) => y - 28;
const rearDuctIn = (y) => `M${REAR_FAR_X} ${rearFarY(y)} C1025 ${y - 20} 990 ${y} 950 ${y}`;
const rearDuctOut = (y) => `H950 C990 ${y} 1025 ${y - 20} ${REAR_FAR_X} ${rearFarY(y)}`;
const ROOM_SIDE_X = -148;

export const ROUTE_SUPPLY = `${rearDuctIn(205)} H884 C850 205 812 210 770 212 Q715 212 660 216 L520 262 L380 308 Q342 322 322 345 Q308 365 278 365 H${ROOM_SIDE_X}`;
export const ROUTE_EXTRACT_CORE = `M${ROOM_SIDE_X} 205 H322 Q352 205 380 216 L520 262 L660 308 Q720 328 800 330 C842 331 852 365 884 365 ${rearDuctOut(365)}`;
export const ROUTE_EXTRACT_BYPASS = `M${ROOM_SIDE_X} 205 H268 Q294 205 294 231 V364 Q294 388 318 388 H772 Q800 388 800 360 V330 C842 331 852 365 884 365 ${rearDuctOut(365)}`;

const CORE_POINTS = "420,178 620,178 700,262 620,346 420,346 340,262";
const CORE_CORNERS = [[420, 178], [620, 178], [700, 262], [620, 346], [420, 346], [340, 262]];
const CORE_PLATES = [196, 214, 232, 250, 268, 286, 304, 322];
const CABINET_DEPTH = [-34, -30];
const CORE_DEPTH = [-26, -23];
const FILTER_DEPTH = [-20, -18];
const OPENING = { x: 211, y: 151, width: 692, height: 263 };

const FAN_BLADE = "M-3.5 -12.5C2 -20 6 -27 15 -31C16.5 -27.5 14 -20.5 5 -12Z";
const FAN_BLADE_ANGLES = [0, 51.43, 102.86, 154.29, 205.71, 257.14, 308.57];
const FAN_TILT = "matrix(.58 -.13 0 1 0 0)";
const FAN_DRUM = [10, -2];
const FAN_MOTOR = [-7, 1.5];
const REAR_SEAMS = [{ x: 968, r: 34 }, { x: 1012, r: 30 }, { x: 1047, r: 26 }, { x: 1074, r: 23 }];

const pointList = (pts) => pts.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join(" ");

function prismSides(front, depth) {
  let area = 0;
  front.forEach(([x1, y1], i) => {
    const [x2, y2] = front[(i + 1) % front.length];
    area += x1 * y2 - x2 * y1;
  });
  const turn = area > 0 ? 1 : -1;
  return front.flatMap((a, i) => {
    const b = front[(i + 1) % front.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (turn * (b[1] - a[1])) / len;
    const ny = (-turn * (b[0] - a[0])) / len;
    if (nx * depth[0] + ny * depth[1] < 1) return [];
    const back = (p) => [p[0] + depth[0], p[1] + depth[1]];
    return [{ points: pointList([a, b, back(b), back(a)]), top: -ny > Math.abs(nx) }];
  });
}

function drumSide(r, offset) {
  const top = [0.075 * r, -1.008 * r];
  const bottom = [-0.075 * r, 1.008 * r];
  return pointList([
    top,
    [top[0] + offset[0], top[1] + offset[1]],
    [bottom[0] + offset[0], bottom[1] + offset[1]],
    bottom,
  ]);
}

function classicFan(x, y, uid, role, label, slot, labelRight = false) {
  const blades = FAN_BLADE_ANGLES.map((a) => `<path d="${FAN_BLADE}" transform="rotate(${a})"/>`).join("");
  return `
    <g class="hch-fan" data-entity-slot="${slot}" transform="translate(${x} ${y})" style="cursor:pointer">
      <g transform="translate(${FAN_DRUM[0]} ${FAN_DRUM[1]})"><g transform="${FAN_TILT}"><circle class="hch-fan-back" r="42"/></g></g>
      <polygon class="hch-fan-drum" fill="url(#${uid}-fanDrum)" points="${drumSide(42, FAN_DRUM)}"/>
      <g transform="${FAN_TILT}">
        <circle class="hch-fan-ring" r="42"/><circle class="hch-fan-shroud" r="36"/>
        <circle class="hch-fan-blur dt-fan-blur" fill="url(#${uid}-fanBlur)" r="33"/>
        <g class="hch-fan-rotor dt-rotor dt-rotor-${role}">
          ${blades}
        </g>
        <circle class="hch-fan-hub" r="13"/>
      </g>
      <polygon class="hch-fan-motor" points="${drumSide(13, FAN_MOTOR)}"/>
      <g transform="translate(${FAN_MOTOR[0]} ${FAN_MOTOR[1]})"><g transform="${FAN_TILT}"><circle class="hch-fan-cap" fill="url(#${uid}-fanHub)" r="13"/><circle class="hch-fan-cap-centre" r="4"/></g></g>
      ${labelRight
        ? `<text class="hch-part-label" x="-64" y="28" text-anchor="middle">${label}</text>`
        : `<text class="hch-part-label" x="-4" y="70" text-anchor="middle">${label}</text>`}
    </g>`;
}

/** Authentic 3D-extruded slanted HCH5 top-corner filter cassette with live wear color + pulse animation! */
function classicFilter(x, y, angle, label, uid, labelX = x, labelY = y + 82) {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const front = [[-20, -52], [20, -52], [20, 52], [-20, 52]].map(([px, py]) => [
    x + px * cos - py * sin,
    y + px * sin + py * cos,
  ]);
  const sides = prismSides(front, FILTER_DEPTH)
    .map((f) => `<polygon class="${f.top ? "filter-face-top" : "filter-face-side"}" points="${f.points}"/>`)
    .join("");
  const pleats = [-13, -6, 1, 8].map((o) => `<path d="M${o - 6} -43 L${o + 6} 43"/>`).join("");
  const lines = label
    .split(" · ")
    .map((line, i) => `<text class="hch-part-label" x="${labelX}" y="${labelY + i * 24}" text-anchor="middle">${line}</text>`)
    .join("");
  return `
    <g class="hch-filter" data-entity-slot="filter_life" style="cursor:pointer">
      <title>Filterstatus – tryk for historik</title>
      ${sides}
      <g transform="translate(${x} ${y}) rotate(${angle})">
        <rect class="hch-filter-pulse-halo" x="-26" y="-58" width="52" height="116" rx="7"/>
        <rect class="hch-filter-face" x="-20" y="-52" width="40" height="104" rx="2" fill="url(#${uid}-filterMesh)"/>
        <rect class="hch-filter-tint" x="-19" y="-51" width="38" height="102" rx="1.5"/>
        <g class="hch-filter-pleats">${pleats}</g>
        <circle class="hch-filter-led" cx="0" cy="-42" r="3.4"/>
      </g>
      ${lines}
    </g>`;
}

function classicExchanger(uid) {
  const leftEdgeX = (plate) => Math.round((340 + (Math.abs(262 - plate) * 80) / 84) * 10) / 10;
  const sides = prismSides(CORE_CORNERS, CORE_DEPTH)
    .map((f) => `<polygon class="${f.top ? "core-face-top" : "core-face-side"}" points="${f.points}"/>`)
    .join("");
  const edges = CORE_PLATES.filter((p) => p < 262)
    .map((p) => `<path class="core-plate-edge" d="M${leftEdgeX(p)} ${p} l${CORE_DEPTH[0]} ${CORE_DEPTH[1]}"/>`)
    .join("");
  const frontPlates = CORE_PLATES.map((o) => `<path d="M340 ${o}H700"/>`).join("");
  return `
    <g class="hch-exchanger dt-hx-shell">
      ${sides}
      ${edges}
      <!-- Classic brushed metallic exchanger base -->
      <polygon class="hch-exchanger-face" points="${CORE_POINTS}" fill="url(#${uid}-exchangerMetal)"/>
      <!-- Live 4-port Thermal Heat Map clipped cleanly to the hexagonal core -->
      <g class="hch-heatmap-layer" clip-path="url(#${uid}-coreClip)">
        <rect x="338" y="176" width="364" height="172" fill="url(#${uid}-hm-base)" opacity="0.62"/>
        <ellipse cx="426" cy="210" rx="145" ry="96" fill="url(#${uid}-hm-p3)"/>
        <ellipse cx="614" cy="210" rx="145" ry="96" fill="url(#${uid}-hm-p1)"/>
        <ellipse cx="426" cy="316" rx="145" ry="96" fill="url(#${uid}-hm-p2)"/>
        <ellipse cx="614" cy="316" rx="145" ry="96" fill="url(#${uid}-hm-p4)"/>
        <!-- Crisp specular diagonal glass sheen over the heat map -->
        <polygon points="420,178 532,178 446,346 340,262" fill="rgba(255,255,255,0.10)"/>
      </g>
      <!-- Counter-flow metal plates drawn ON TOP of the heat map so texture stays sharp -->
      <g clip-path="url(#${uid}-coreClip)">${frontPlates}</g>
    </g>`;
}

function ductCollar(x, y, uid) {
  const length = 44;
  const radius = 36;
  return `
    <g class="hch-duct-collar">
      <rect class="hch-duct-pipe" fill="url(#${uid}-ductPipe)" x="${x - length}" y="${y - radius}" width="${length}" height="${radius * 2}"/>
      <ellipse class="hch-duct-rim" fill="url(#${uid}-metalFace)" cx="${x - length}" cy="${y}" rx="11" ry="${radius}"/>
      <ellipse class="hch-duct-inner" cx="${x - length}" cy="${y}" rx="6" ry="${radius - 7}"/>
    </g>`;
}

function rearDuct(y, uid) {
  const far = rearFarY(y);
  const centre = (x) => {
    const t = Math.min(1, Math.max(0, (x - 950) / (REAR_FAR_X - 950)));
    return y + (far - y) * t * t * (3 - 2 * t);
  };
  const body = `M918 ${y - 36} H950 C1005 ${y - 36} 1055 ${y - 50} ${REAR_FAR_X} ${far - 20} L${REAR_FAR_X} ${far + 20} C1055 ${y + 6} 1005 ${y + 36} 950 ${y + 36} H918 Z`;
  const seams = REAR_SEAMS.map(({ x, r }) => {
    const c = centre(x);
    return `<path class="hch-rear-duct-seam" d="M${x} ${Math.round(c - r)} q${Math.round(r * 0.22)} ${r} 0 ${2 * r}"/>`;
  }).join("");
  return `
    <g class="hch-rear-duct" mask="url(#${uid}-rearDuctFade)">
      <path class="hch-rear-duct-body" fill="url(#${uid}-rearDuctMetal)" d="${body}"/>
      <path class="hch-rear-duct-shine" d="M932 ${y - 25} H950 C1005 ${y - 25} 1055 ${y - 42} ${REAR_FAR_X} ${far - 14}"/>
      <path class="hch-rear-duct-shade" d="M932 ${y + 27} H950 C1005 ${y + 27} 1055 ${y} ${REAR_FAR_X} ${far + 15}"/>
      ${seams}
      <rect class="hch-rear-duct-flange" fill="url(#${uid}-ductPipe)" x="920" y="${y - 41}" width="12" height="82" rx="3"/>
    </g>`;
}

function probeDot(cx, cy, color, label, dx = 0, dy = -26) {
  return `
    <g class="dt-probe">
      <circle cx="${cx}" cy="${cy}" r="9.5" fill="${color}" opacity="0.24"/>
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}" stroke="#ffffff" stroke-width="1.6"/>
      <text class="dt-probe-lbl" x="${cx + dx}" y="${cy + dy}" text-anchor="middle" fill="${color}">${label}</text>
    </g>`;
}

/** Generate the authentic classic HCH5 2.5D cutaway SVG paired 1:1 with the 60 FPS Canvas fluid engine. */
export function buildUnitCutawaySvg(uid, { showAfterheat = true } = {}) {
  const { x: ox, y: oy, width: ow, height: oh } = OPENING;
  const backX = ox + ow + CABINET_DEPTH[0];
  const backY = oy + oh + CABINET_DEPTH[1];
  const fasteners = [[199, 144], [916, 144], [199, 423], [916, 423]]
    .map(([fx, fy]) => `<g class="hch-cabinet-fastener" transform="translate(${fx} ${fy})"><circle r="4"/><path d="M-2 0 H2"/></g>`)
    .join("");
  const ports = [["P3", 438, 204], ["P1", 602, 204], ["P2", 438, 334], ["P4", 602, 334]]
    .map(([port, px, py]) => `<text class="hch-core-port" x="${px}" y="${py}" text-anchor="middle">${port}</text>`)
    .join("");
  const coilPipes = [-27, -14, -1, 12, 25]
    .map((o) => `<path class="coil-pipe" d="M${o} -42 C${o - 12} -24 ${o + 12} -8 ${o} 10 C${o - 12} 27 ${o + 12} 36 ${o} 43"/>`)
    .join("");
  const piGpio = Array.from({ length: 10 }, (_, i) => `<rect class="pi-gpio" x="${678 + i * 15}" y="449" width="7" height="6" rx="1"/>`).join("");

  return `
<svg class="dt-unit-svg hch-classic-svg" viewBox="-150 80 1210 422" preserveAspectRatio="none" role="img" aria-label="Dantherm HCH5 2.5D luftstrøm med intern bypass, filterstatus og animeret eftervarmeventil">
  <defs>
    <linearGradient id="${uid}-metalFace" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#596b76"/><stop offset=".4" stop-color="#263843"/><stop offset="1" stop-color="#14242e"/></linearGradient>
    <linearGradient id="${uid}-metalTop" x1="0" x2="1"><stop offset="0" stop-color="#7b8991"/><stop offset=".48" stop-color="#40515b"/><stop offset="1" stop-color="#263640"/></linearGradient>
    <linearGradient id="${uid}-metalSide" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6b7d88"/><stop offset=".55" stop-color="#3a4c57"/><stop offset="1" stop-color="#223440"/></linearGradient>
    <linearGradient id="${uid}-exchangerMetal" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#8e9aa1"/><stop offset=".55" stop-color="#455760"/><stop offset="1" stop-color="#25353e"/></linearGradient>
    <linearGradient id="${uid}-cavityFloor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0a1a24"/><stop offset="1" stop-color="#173041"/></linearGradient>
    <linearGradient id="${uid}-cavityWall" x1="0" x2="1"><stop offset="0" stop-color="#0b1a23"/><stop offset="1" stop-color="#1b3445"/></linearGradient>
    <linearGradient id="${uid}-rearDuctMetal" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8a99a2"/><stop offset=".42" stop-color="#4a5d68"/><stop offset="1" stop-color="#15242d"/></linearGradient>
    <linearGradient id="${uid}-fanDrum" x1="0" x2="1"><stop offset="0" stop-color="#2c4452"/><stop offset="1" stop-color="#0c1a22"/></linearGradient>
    <linearGradient id="${uid}-ductPipe" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7b8991"/><stop offset=".45" stop-color="#40515b"/><stop offset="1" stop-color="#1a2a33"/></linearGradient>
    <radialGradient id="${uid}-fanHub" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#c9d8e0"/><stop offset=".5" stop-color="#5f7a8a"/><stop offset="1" stop-color="#1d303b"/></radialGradient>
    <radialGradient id="${uid}-fanBlur"><stop offset=".3" stop-color="#68bcf0" stop-opacity="0"/><stop offset=".78" stop-color="#68bcf0" stop-opacity=".32"/><stop offset="1" stop-color="#a8ddff" stop-opacity=".08"/></radialGradient>

    <!-- Dynamic Thermal Air Channel Gradients (soft translucent under-stream beneath 60 FPS Canvas!) -->
    <linearGradient id="${uid}-air-supply" x1="1" y1="0" x2="0" y2="1">
      <stop data-grad-stop="sup-0" offset="0%" stop-color="#4abfff"/>
      <stop data-grad-stop="sup-1" offset="38%" stop-color="#4abfff"/>
      <stop data-grad-stop="sup-2" offset="66%" stop-color="#6bd2bc"/>
      <stop data-grad-stop="sup-3" offset="86%" stop-color="#f97316"/>
      <stop data-grad-stop="sup-4" offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="${uid}-air-extract" x1="0" y1="0" x2="1" y2="1">
      <stop data-grad-stop="ext-0" offset="0%" stop-color="#ff7171"/>
      <stop data-grad-stop="ext-1" offset="45%" stop-color="#ffae5a"/>
      <stop data-grad-stop="ext-2" offset="76%" stop-color="#818cf8"/>
      <stop data-grad-stop="ext-3" offset="100%" stop-color="#4abfff"/>
    </linearGradient>
    <linearGradient id="${uid}-air-bypass" x1="0" y1="0" x2="1" y2="0">
      <stop data-grad-stop="byp-0" offset="0%" stop-color="#ff7171"/>
      <stop data-grad-stop="byp-1" offset="50%" stop-color="#ffae5a"/>
      <stop data-grad-stop="byp-2" offset="100%" stop-color="#ff9345"/>
    </linearGradient>
    <radialGradient id="${uid}-heat-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#fb923c" stop-opacity="0.38"/>
      <stop offset="65%" stop-color="#f97316" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
    </radialGradient>

    <!-- Live 4-Port Thermal Heat Map Gradients for the Heat Exchanger Core -->
    <linearGradient id="${uid}-hm-base" x1="0" y1="0.2" x2="1" y2="0.8">
      <stop data-grad-stop="hm-base-l" offset="0%" stop-color="#f43f5e"/>
      <stop data-grad-stop="hm-base-m" offset="48%" stop-color="#f59e0b"/>
      <stop data-grad-stop="hm-base-r" offset="100%" stop-color="#0ea5e9"/>
    </linearGradient>
    <radialGradient id="${uid}-hm-p3" cx="50%" cy="50%" r="55%">
      <stop data-grad-stop="hm-p3" offset="0%" stop-color="#f43f5e" stop-opacity="0.92"/>
      <stop data-grad-stop="hm-p3-mid" offset="58%" stop-color="#f43f5e" stop-opacity="0.35"/>
      <stop data-grad-stop="hm-p3-end" offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-hm-p1" cx="50%" cy="50%" r="55%">
      <stop data-grad-stop="hm-p1" offset="0%" stop-color="#38bdf8" stop-opacity="0.92"/>
      <stop data-grad-stop="hm-p1-mid" offset="58%" stop-color="#38bdf8" stop-opacity="0.35"/>
      <stop data-grad-stop="hm-p1-end" offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-hm-p2" cx="50%" cy="50%" r="55%">
      <stop data-grad-stop="hm-p2" offset="0%" stop-color="#fb923c" stop-opacity="0.88"/>
      <stop data-grad-stop="hm-p2-mid" offset="58%" stop-color="#fb923c" stop-opacity="0.32"/>
      <stop data-grad-stop="hm-p2-end" offset="100%" stop-color="#fb923c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-hm-p4" cx="50%" cy="50%" r="55%">
      <stop data-grad-stop="hm-p4" offset="0%" stop-color="#6366f1" stop-opacity="0.88"/>
      <stop data-grad-stop="hm-p4-mid" offset="58%" stop-color="#6366f1" stop-opacity="0.32"/>
      <stop data-grad-stop="hm-p4-end" offset="100%" stop-color="#6366f1" stop-opacity="0"/>
    </radialGradient>

    <pattern id="${uid}-filterMesh" width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="#1a2d37"/>
      <path d="M0 8L8 0M-2 2L2-2M6 10L10 6" stroke="#aab9c1" stroke-width="1" opacity=".6"/>
    </pattern>

    <linearGradient id="${uid}-rearDuctFadeGradient" gradientUnits="userSpaceOnUse" x1="${REAR_FADE.from}" x2="${REAR_FADE.to}">
      <stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="${uid}-rearDuctFade" maskUnits="userSpaceOnUse" x="900" y="80" width="170" height="422">
      <rect x="900" y="80" width="170" height="422" fill="url(#${uid}-rearDuctFadeGradient)"/>
    </mask>
    <linearGradient id="${uid}-leftFadeGrad" gradientUnits="userSpaceOnUse" x1="-148" x2="-92">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/>
    </linearGradient>
    <mask id="${uid}-leftFadeMask" maskUnits="userSpaceOnUse" x="-150" y="80" width="1210" height="422">
      <rect x="-150" y="80" width="60" height="422" fill="url(#${uid}-leftFadeGrad)"/>
      <rect x="-90" y="80" width="1062" height="422" fill="#fff"/>
      <rect x="972" y="80" width="90" height="422" fill="url(#${uid}-rearDuctFadeGradient)"/>
    </mask>

    <clipPath id="${uid}-coreClip"><polygon points="${CORE_POINTS}"/></clipPath>
    <clipPath id="${uid}-cabinetOpening"><rect x="${ox}" y="${oy}" width="${ow}" height="${oh}" rx="5"/></clipPath>
  </defs>

  <ellipse class="hch-floor-shadow" cx="560" cy="462" rx="370" ry="24"/>

  <!-- Far-end perspective ducts (right / cold side) -->
  ${rearDuct(205, uid)}
  ${rearDuct(365, uid)}

  <!-- Subtle room-side duct extensions (left / warm side) so leader probes sit cleanly on ducts -->
  <g class="hch-left-ducts" mask="url(#${uid}-leftFadeMask)">
    <rect x="-180" y="182" width="302" height="46" rx="8" fill="url(#${uid}-ductPipe)" opacity="0.26"/>
    <rect x="-180" y="342" width="302" height="46" rx="8" fill="url(#${uid}-ductPipe)" opacity="0.26"/>
  </g>

  <!-- Subtle Fireplace Flame Emblem above Extract Duct (visible in Fireplace mode) -->
  <g class="dt-house-flame" transform="translate(108, 146)">
    <g class="dt-house-flame-inner">
      <circle cx="0" cy="0" r="19" fill="rgba(249,115,22,0.16)" stroke="rgba(251,146,60,0.62)" stroke-width="1.2"/>
      <path d="M0,-11 C6.5,-3.5 9.5,2 6.5,8.5 C3.5,13 -3.5,13 -6.5,8.5 C-9.5,2 -6.5,-3.5 0,-11 Z" fill="#f97316"/>
      <path d="M0,-4.5 C3.2,0 4.2,3.8 2.2,7 C1,9.5 -1,9.5 -2.2,7 C-4.2,3.8 -3.2,0 0,-4.5 Z" fill="#fde047"/>
    </g>
  </g>

  <!-- ==================== 1. AUTHENTIC CLASSIC 2.5D HCH5 CABINET ==================== -->
  <g class="hch-unit-body">
    <polygon class="hch-top-panel" points="188,132 154,102 890,102 924,132" fill="url(#${uid}-metalTop)"/>
    <path class="hch-top-fold" d="M172 113 H884 L907 132 H188"/>
    <rect class="hch-cabinet" x="188" y="132" width="736" height="302" rx="8" fill="url(#${uid}-metalFace)"/>
    <polygon class="hch-side-panel" points="188,132 154,102 154,404 188,434" fill="url(#${uid}-metalSide)"/>
    <polygon class="hch-side-inset" points="182,146 160,127 160,398 182,420"/>
    <path class="hch-side-seam" d="M166 140 V388 M175 149 V406"/>
    <rect class="hch-inner" x="${ox}" y="${oy}" width="${ow}" height="${oh}" rx="5"/>
    <rect class="hch-opening-gasket" x="${ox - 8}" y="${oy - 8}" width="${ow + 16}" height="${oh + 16}" rx="9"/>
    ${fasteners}

    <g clip-path="url(#${uid}-cabinetOpening)">
      <polygon class="hch-cavity-floor" fill="url(#${uid}-cavityFloor)" points="${pointList([[ox, backY], [backX, backY], [ox + ow, oy + oh], [ox, oy + oh]])}"/>
      <polygon class="hch-cavity-wall" fill="url(#${uid}-cavityWall)" points="${pointList([[backX, oy], [ox + ow, oy], [ox + ow, oy + oh], [backX, backY]])}"/>
      <path class="hch-cavity-edge" d="M${ox} ${backY} H${backX} V${oy}"/>
      <path class="hch-cavity-rail" d="M225 407 H858 M225 157 H855"/>

      <!-- Two authentic slanted 3D filter cassettes (change color + pulse when worn/due!) -->
      ${classicFilter(262, 206, 24, "Filter · udsugning", uid, 280, 288)}
      ${classicFilter(866, 204, -24, "Filter · udeluft", uid, 862, 272)}

      <!-- Authentic classic bypass channel (unchanged cross-fade mechanics!) -->
      <g data-entity-slot="bypass" style="cursor:pointer">
        <rect class="hch-bypass-channel" x="300" y="371" width="482" height="34" rx="12"/>
        <rect class="hch-bypass-channel-glow" x="300" y="371" width="482" height="34" rx="12"/>
        <text class="hch-channel-label" x="541" y="393" text-anchor="middle" data-svg-text="bypass_channel_lbl">Bypass-kanal</text>
      </g>

      <!-- Authentic 3D-extruded Hexagonal Heat Exchanger + Circular Recovery Medallion in Center! -->
      <g class="dt-hx" data-act="toggle-xray" style="cursor:pointer">
        <title>Tryk på varmeveksleren for Røntgen-visning</title>
        ${classicExchanger(uid)}
        ${ports}

        <!-- Frost Crystal Indicator on Cold P4 Exhaust Corner -->
        <g class="dt-hx-frost" transform="translate(658, 294)">
          <g class="dt-hx-frost-inner">
            <circle cx="0" cy="0" r="14" fill="rgba(14,165,233,0.34)" stroke="rgba(125,211,252,0.9)" stroke-width="1.3"/>
            <path d="M0,-7.5 V7.5 M-7.5,0 H7.5 M-5.4,-5.4 L5.4,5.4 M5.4,-5.4 L-5.4,5.4" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round"/>
          </g>
        </g>

        <!-- EXTRA-LARGE, CRYSTAL-CLEAR Circular Recovery Gauge Medallion in center (520, 262)! -->
        <g class="dt-core-medallion" transform="translate(520, 262)">
          <circle cx="0" cy="4" r="72" fill="rgba(2,6,23,0.6)"/>
          <circle cx="0" cy="0" r="72" fill="var(--dt-medallion-bg)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
          <circle cx="0" cy="0" r="61" fill="none" stroke="var(--dt-hx-ring-bg)" stroke-width="6.5"/>
          <circle class="dt-hx-ring" cx="0" cy="0" r="61" fill="none" stroke="#22c55e" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="300 400" transform="rotate(-90)"/>
          <text class="dt-hx-pct" data-svg-text="hx_eff" x="0" y="-2" text-anchor="middle">—%</text>
          <text class="dt-hx-sub" data-svg-text="hx_watts" x="0" y="21" text-anchor="middle">GENVINDING</text>
          <text class="dt-hx-micro" data-svg-text="hx_micro" x="0" y="40" text-anchor="middle">RØNTGEN</text>
        </g>
      </g>

      <!-- Two authentic 3D-tilted centrifugal fans -->
      ${classicFan(770, 212, uid, "supply", "Tilluft", "supply_fan_rpm", false)}
      ${classicFan(800, 330, uid, "extract", "Fraluft", "extract_fan_rpm", true)}

      <!-- Authentic classic bypass damper on lower extract fan motor (unchanged blade & actuator!) -->
      <g class="hch-bypass" data-entity-slot="bypass" transform="translate(800 386)" style="cursor:pointer">
        <rect class="damper-frame" x="-17" y="-12" width="34" height="24" rx="5"/>
        <rect class="bypass-blade dt-damper-blade" x="-12" y="-3" width="24" height="6" rx="3"/>
        <rect class="bypass-actuator" x="-15" y="13" width="30" height="11" rx="4"/>
      </g>

      <rect class="hch-service-box" x="210" y="370" width="96" height="40" rx="9"/>
      <text class="hch-part-label" x="258" y="397" text-anchor="middle">Styring</text>
    </g>
  </g>

  <!-- Duct collars on room side (left) -->
  ${ductCollar(164, 205, uid)}
  ${ductCollar(164, 365, uid)}

  <!-- ==================== 2. FADED AFTERHEAT COIL BACKDROP + EXTRA-LARGE ANIMATED MOTOR VALVE OVERLAID ON TOP! ==================== -->
  ${showAfterheat ? `
  <g class="hch-external-coil" transform="translate(57 365)">
    <circle class="dt-heat-aura" cx="0" cy="0" r="78" fill="url(#${uid}-heat-glow)"/>
    <!-- Softly faded afterheat coil backdrop (still visible & glowing behind the large valve!) -->
    <g class="hch-coil-backdrop" data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect class="coil-case" x="-52" y="-68" width="104" height="136" rx="14"/>
      <rect class="coil-duct" x="-64" y="-48" width="128" height="96" rx="20"/>
      ${coilPipes}
      <circle class="water-port" cx="34" cy="-75" r="4.5"/>
    </g>

    <!-- EXTRA-LARGE Animated Motor Valve OVERLAID DIRECTLY ON TOP of the faded afterheat coil (r=50, 32px % readout!) -->
    <g class="dt-ah-valve" data-entity-slot="afterheat_valve" transform="translate(0, 0)" style="cursor:pointer">
      <title>Eftervarme-ventil – tryk for historik</title>
      <circle class="dt-valve-pulse-ring" cx="0" cy="0" r="56" fill="none" stroke="#fb923c" stroke-width="3.6"/>
      <circle cx="0" cy="4" r="50" fill="rgba(2,6,23,0.62)"/>
      <circle class="dt-valve-body" cx="0" cy="0" r="50" fill="rgba(9,19,32,0.86)" stroke="#64748b" stroke-width="2.4"/>
      <!-- Mechanical rotating valve port vane behind the large percentage readout (0 deg closed -> 90 deg open!) -->
      <g class="dt-valve-vane">
        <rect x="-32" y="-5" width="64" height="10" rx="5" fill="rgba(251,146,60,0.34)" stroke="rgba(251,146,60,0.62)" stroke-width="1.3"/>
      </g>
      <!-- Live opening percentage gauge track + active pulse range band + progress arc + live dot (r = 42, C = 263.89) -->
      <circle cx="0" cy="0" r="42" fill="none" stroke="rgba(148,163,184,0.24)" stroke-width="6.5"/>
      <circle class="dt-valve-band" data-el="valve_band" cx="0" cy="0" r="42" fill="none" stroke="#fbbf24" stroke-width="9.5" stroke-linecap="butt" stroke-dasharray="0 280" stroke-dashoffset="0" transform="rotate(-90)" opacity="0"/>
      <circle class="dt-valve-arc" cx="0" cy="0" r="42" fill="none" stroke="#f97316" stroke-width="6.2" stroke-linecap="round" stroke-dasharray="0 280" transform="rotate(-90)"/>
      <g class="dt-valve-now-wrap" data-el="valve_now_wrap" opacity="0">
        <circle class="dt-valve-now-dot" cx="0" cy="-42" r="5" fill="#ffffff" stroke="#fb923c" stroke-width="2.2"/>
      </g>
      <text class="dt-valve-pct" data-el="valve_pct_txt" data-svg-text="valve_mini" x="0" y="6" text-anchor="middle">—%</text>
      <text class="dt-valve-cap" data-el="valve_cap_txt" data-svg-text="valve_cap" x="0" y="26" text-anchor="middle">VENTIL</text>
    </g>

    <!-- Large, High-Contrast Afterheat Power & Water Readout Pill right beneath the Valve -->
    <g class="dt-ah-info-pill" data-entity-slot="afterheat_climate" transform="translate(0, 88)" style="cursor:pointer">
      <rect x="-140" y="-19" width="280" height="38" rx="19" fill="rgba(10,20,34,0.94)" stroke="rgba(251,146,60,0.52)" stroke-width="1.6"/>
      <text class="dt-ah-info-txt" data-svg-text="afterheat_info" x="0" y="6" text-anchor="middle">+4,6° · 385 W · 48°/24°</text>
    </g>

    <!-- Extra-Readable Frost Shield cleanly above external coil -->
    <g class="dt-frost-shield" data-entity-slot="afterheat_frost" transform="translate(0, -106)" style="cursor:pointer">
      <rect x="-74" y="0" width="148" height="34" rx="17" fill="rgba(14,165,233,0.95)" stroke="rgba(255,255,255,0.38)" stroke-width="1.4"/>
      <text class="dt-shield-txt" x="0" y="23" text-anchor="middle" data-svg-text="frost_pin">❄ 17,6°</text>
    </g>
    <!-- Optional HAC1 summer lockout badge -->
    <g class="hch-lockout-badge" data-el="lockout_badge" hidden>
      <rect x="-64" y="-26" width="128" height="52" rx="10"/>
      <text x="0" y="-4" text-anchor="middle">Sommerstop</text>
      <text x="0" y="16" text-anchor="middle">ude ≥ 15 °C</text>
    </g>
  </g>
  ` : ""}

  <!-- ==================== 3. CLASSIC RS485 / MODBUS WIRING (CLEANLY COMPACT BELOW CABINET) ==================== -->
  <g class="hch-wiring">
    <path class="hch-bus-cable" d="M352 434 V470 H662"/>
    <path class="hch-bus-core" d="M352 434 V470 H662"/>
    <rect class="hch-cable-gland" x="344" y="428" width="16" height="12" rx="3"/>
    <circle class="hch-bus-joint" cx="352" cy="470" r="4"/>
    <text class="hch-bus-label" x="602" y="460" text-anchor="middle">RS485 · Bus</text>
    <g class="hch-device hch-hac1-box" data-entity-slot="afterheat_climate" style="cursor:pointer">
      <rect class="device-body" x="372" y="443" width="170" height="52" rx="10"/>
      <text x="457" y="466" text-anchor="middle">HAC1 styring</text>
      <text class="device-sub" x="457" y="486" text-anchor="middle">Modbus 0x40</text>
    </g>
    <g class="hch-device hch-pi" data-entity-slot="rs485_healthy" style="cursor:pointer">
      <rect class="pi-board" x="662" y="442" width="194" height="54" rx="8"/>
      ${piGpio}
      <rect class="pi-chip" x="674" y="462" width="24" height="24" rx="3"/>
      <text x="774" y="470" text-anchor="middle">Raspberry Pi</text>
      <text class="device-sub" x="774" y="488" text-anchor="middle">Gateway · RS485</text>
    </g>
  </g>

  <!-- ==================== 4. SOFT AMBIENT AIRFLOW UNDER-STRIPS (CLASSIC BYPASS CROSS-FADE!) ==================== -->
  <g fill="none" stroke-linecap="round" mask="url(#${uid}-leftFadeMask)">
    <path d="${ROUTE_SUPPLY}" stroke="url(#${uid}-air-supply)" stroke-width="24" opacity="0.16"/>
    <path class="hch-fog-route dt-route-core" d="${ROUTE_EXTRACT_CORE}" stroke="url(#${uid}-air-extract)" stroke-width="24" opacity="0.16"/>
    <path class="hch-fog-route dt-route-bypass" d="${ROUTE_EXTRACT_BYPASS}" stroke="url(#${uid}-air-bypass)" stroke-width="24" opacity="0.18"/>
  </g>

  <!-- ==================== 5. SIX SYMMETRIC ARCHITECTURAL LEADER LINES TO TOP (3) & BOTTOM (3) CARDS ==================== -->
  <g class="dt-leaders" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <!-- Top Left (1/3): Extract T3 (top edge y=80) -> Probe on upper-left extract duct (24,205) -->
    <path d="M24,82 V205" stroke="#c084fc" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.92"/>
    <circle cx="24" cy="84" r="4.2" fill="#c084fc"/>
    ${probeDot(24, 205, "#c084fc", "T3", 28, -32)}

    <!-- Top Center (2/3): Fans card (top edge y=80, x=630) -> Clean architectural elbow directly down to Supply/Extract fans (770,170) -->
    <path d="M630,82 V106 L646,120 H756 L770,134 V170" stroke="#38bdf8" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.92"/>
    <circle cx="630" cy="84" r="4.2" fill="#38bdf8"/>
    <circle cx="770" cy="170" r="8.5" fill="#38bdf8" opacity="0.24"/>
    <circle cx="770" cy="170" r="4.2" fill="#38bdf8" stroke="#ffffff" stroke-width="1.5"/>

    <!-- Top Right (3/3): Outdoor T1 (top edge y=80) -> Probe on upper-right rear duct (986,194) -->
    <path d="M986,82 V194" stroke="#38bdf8" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.92"/>
    <circle cx="986" cy="84" r="4.2" fill="#38bdf8"/>
    ${probeDot(986, 194, "#38bdf8", "T1", -30, -30)}

    <!-- Bottom Left (1/3): Supply After Coil T2AH (y=502) -> Straight up to probe (-100,365) -->
    <path d="M-100,500 V365" stroke="#f97316" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.94"/>
    <circle cx="-100" cy="498" r="4.2" fill="#f97316"/>
    ${probeDot(-100, 365, "#f97316", showAfterheat ? "T2AH" : "T2", 34, -30)}

    <!-- Bottom Center (2/3): Supply Before Coil T2 (y=502, x=330) -> Clean elbow to probe (144,365) -->
    ${showAfterheat ? `
    <path d="M330,500 V478 L198,438 H144 V365" stroke="#14b8a6" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.94"/>
    <circle cx="330" cy="498" r="4.2" fill="#14b8a6"/>
    ${probeDot(144, 365, "#14b8a6", "T2", -12, -38)}
    ` : ""}

    <!-- Bottom Right (3/3): Exhaust T4 (y=502) -> Straight up to probe (986,354) -->
    <path d="M986,500 V354" stroke="#818cf8" stroke-width="2.6" stroke-dasharray="5 4" opacity="0.92"/>
    <circle cx="986" cy="498" r="4.2" fill="#818cf8"/>
    ${probeDot(986, 354, "#818cf8", "T4", -30, -30)}
  </g>
</svg>`;
}

/** Refined, minimal luxury stroke icons for section cards, controls and hero KPIs. */
export const CARTOON_ICONS = {
  unit: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="10"/><path d="M14 14c0-4 3-6 6-4s1 6-6 4zm0 0c4 0 6 3 4 6s-6 1-4-6zm0 0c0 4-3 6-6 4s-1-6 6-4zm0 0c-4 0-6-3-4-6s6-1 4 6z"/></svg>`,
  heat: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4 5 7 8 7 13a7 7 0 11-14 0c0-3 2-6 4-8 0 2 1.5 3.5 3 3.5-.5-2.5 0-5.5 0-8.5z"/></svg>`,
  air: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h13a3 3 0 10-3-3"/><path d="M4 16h17a3 3 0 11-3 3"/><path d="M4 21h9a2.5 2.5 0 11-2.5 2.5"/></svg>`,
  energy: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3L6 16h7l-2 9 11-13h-7l2-9z"/></svg>`,
  boost: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3L6 16h8l-2 9 10-13h-8l2-9z"/></svg>`,
  bypass: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h7c3 0 5-3 7-6s4-4 6-4"/><path d="M20 5l4 4-4 4"/><circle cx="11" cy="19" r="2.6"/></svg>`,
  fireplace: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4 5 7 8 7 13a7 7 0 11-14 0c0-3 2-6 4-8 0 2 1.5 3.5 3 3.5-.5-2.5 0-5.5 0-8.5z"/></svg>`,
  bonfire: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 23l16-4M6 19l16 4"/><path d="M14 5c3.5 4.5 5.5 7 5.5 10.5a5.5 5.5 0 11-11 0C8.5 12 10.5 9.5 14 5z"/></svg>`,
  cool: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v20M4 14h20M7 7l14 14M21 7L7 21"/></svg>`,
  power: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v8"/><path d="M18.36 6.64a9 9 0 11-12.73 0"/></svg>`,
  filter: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="18" height="18" rx="4"/><path d="M8 10l3 8 3-8 3 8 3-8"/></svg>`,
  co2: `<svg viewBox="0 0 28 28" fill="none" stroke="#4ade80" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 20h13a4.5 4.5 0 00.5-9 6 6 0 00-11.5-1.5A4.5 4.5 0 008 20z"/></svg>`,
  drop: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4c4.5 6 7.5 10 7.5 13.5a7.5 7.5 0 11-15 0C6.5 14 9.5 10 14 4z"/></svg>`,
  frost: `<svg viewBox="0 0 28 28" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3l8 3.5V13c0 5.5-3.5 9-8 11-4.5-2-8-5.5-8-11V6.5L14 3z"/></svg>`,
  leaf: `<svg viewBox="0 0 28 28" fill="none" stroke="#4ade80" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22C6 12 13 6 22 6c0 10-6 16-16 16z"/><path d="M6 22c4-4.5 8.5-8.5 13.5-12"/></svg>`,
};
