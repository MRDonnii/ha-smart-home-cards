import { clamp, esc, formatTemp, formatWatts } from "./room-model.js";

/**
 * Infers which architectural miniature diorama scene to draw from the room's icon/flags
 * (completely generic, zero private household names).
 */
export function inferSceneKind(room) {
  if (room.scene_type) return room.scene_type;
  if (room.outdoor) return "outdoor";
  const ic = String(room.icon || "").toLowerCase();
  if (ic.includes("sofa")) return "living";
  if (ic.includes("countertop") || ic.includes("fridge") || ic.includes("silverware")) return "kitchen";
  if (ic.includes("table-chair")) return "dining";
  if (ic.includes("garage")) return "garage";
  if (ic.includes("bed-king") || ic.includes("bed-double")) return "bedroom";
  if (ic.includes("bed-single") || ic.includes("gamepad")) return "kids";
  if (ic.includes("shower") || ic.includes("bathtub")) return "bath";
  if (ic.includes("washing") || ic.includes("tumble") || ic.includes("boiler")) return "utility";
  if (ic.includes("desk") || ic.includes("monitor") || ic.includes("laptop")) return "office";
  if (ic.includes("toilet")) return "wc";
  return "living";
}

/**
 * Shared architectural room backdrop (3D recessed walls, reflective floor, soft ambient shadows & volumetric light).
 */
function roomFrame(uid, bodySvg, { hasAc = false, hasRad = false, hasFloorHeat = false, hasWindow = true, hasMusicAmbient = true, hasBathLights = false, hasCeilingFixture = true, fit = "xMidYMid slice" } = {}) {
  return `<svg class="diorama-svg" viewBox="0 0 320 148" preserveAspectRatio="${fit}" aria-hidden="true">
    <defs>
      <!-- Soft architectural ceiling wash & floor reflection (follows ceiling zone only!) -->
      <radialGradient id="cone-${uid}" cx="50%" cy="6%" r="72%" fx="50%" fy="4%">
        <stop offset="0%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0.52"/>
        <stop offset="38%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0.20"/>
        <stop offset="76%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0.05"/>
        <stop offset="100%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="floorglow-${uid}" cx="50%" cy="50%" r="52%">
        <stop offset="0%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0.26"/>
        <stop offset="60%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0.07"/>
        <stop offset="100%" stop-color="rgb(var(--z-ceiling-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <!-- Warm Nordic charcoal/slate architectural palette -->
      <linearGradient id="wall-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#111319"/>
        <stop offset="62%" stop-color="#191c25"/>
        <stop offset="100%" stop-color="#141720"/>
      </linearGradient>
      <linearGradient id="sideL-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0a0c11" stop-opacity="0.86"/>
        <stop offset="100%" stop-color="#151821" stop-opacity="0.06"/>
      </linearGradient>
      <linearGradient id="sideR-${uid}" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0%" stop-color="#0a0c11" stop-opacity="0.86"/>
        <stop offset="100%" stop-color="#151821" stop-opacity="0.06"/>
      </linearGradient>
      <linearGradient id="floor-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1c202a"/>
        <stop offset="48%" stop-color="#14171f"/>
        <stop offset="100%" stop-color="#0e1017"/>
      </linearGradient>
      <linearGradient id="mat-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2f3442"/>
        <stop offset="100%" stop-color="#1c202b"/>
      </linearGradient>
      <linearGradient id="matHi-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3e4455"/>
        <stop offset="100%" stop-color="#252a37"/>
      </linearGradient>
      <linearGradient id="metal-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#272c38"/>
        <stop offset="50%" stop-color="#181c25"/>
        <stop offset="100%" stop-color="#0f1219"/>
      </linearGradient>
      <linearGradient id="glass-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--win-sky-top, #1f2d44)" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="var(--win-sky-bot, #0b101b)" stop-opacity="0.94"/>
      </linearGradient>
      <linearGradient id="sunshaft-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="rgb(var(--sun-rgb, 245, 212, 148))" stop-opacity="0.28"/>
        <stop offset="55%" stop-color="rgb(var(--sun-rgb, 245, 212, 148))" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="rgb(var(--sun-rgb, 245, 212, 148))" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="accentglow-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0.78"/>
        <stop offset="52%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0.26"/>
        <stop offset="100%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="stripglow-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.72"/>
        <stop offset="55%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="underbedglow-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgb(var(--z-underbed-rgb, var(--lrgb)))" stop-opacity="0.74"/>
        <stop offset="55%" stop-color="rgb(var(--z-underbed-rgb, var(--lrgb)))" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="rgb(var(--z-underbed-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pendantcone-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgb(var(--z-pendant-rgb, var(--lrgb)))" stop-opacity="0.76"/>
        <stop offset="45%" stop-color="rgb(var(--z-pendant-rgb, var(--lrgb)))" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="rgb(var(--z-pendant-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="deskcone-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0.82"/>
        <stop offset="55%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="rgb(var(--z-accent-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="cabwash-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.74"/>
        <stop offset="52%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="backwash-${uid}" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.78"/>
        <stop offset="48%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="glare-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.14"/>
        <stop offset="45%" stop-color="#ffffff" stop-opacity="0.02"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="ao-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.58"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="radglow-${uid}" cx="50%" cy="65%" r="55%">
        <stop offset="0%" stop-color="#e59555" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="#e59555" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="tvambi-${uid}" cx="50%" cy="50%" r="54%">
        <stop offset="0%" stop-color="var(--tv-color, #d8b77a)" stop-opacity="0.34"/>
        <stop offset="55%" stop-color="var(--tv-color, #d8b77a)" stop-opacity="0.09"/>
        <stop offset="100%" stop-color="var(--tv-color, #d8b77a)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="fireglow-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#e59555" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#e59555" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="heatg-${uid}" x1="0.5" y1="1" x2="0.5" y2="0">
        <stop offset="0%" stop-color="#e59555" stop-opacity="0.68"/>
        <stop offset="100%" stop-color="#e59555" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="acg-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="var(--ac-flow)" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="var(--ac-flow)" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="music-aura-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0.46"/>
        <stop offset="52%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="music-ribbon-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0"/>
        <stop offset="22%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0.78"/>
        <stop offset="50%" stop-color="#f8e5be" stop-opacity="0.92"/>
        <stop offset="78%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0.78"/>
        <stop offset="100%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="music-ribbon2-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0"/>
        <stop offset="28%" stop-color="#93c5fd" stop-opacity="0.48"/>
        <stop offset="50%" stop-color="var(--music-color, #d8b77a)" stop-opacity="0.65"/>
        <stop offset="72%" stop-color="#93c5fd" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sonos-bezel-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#6b7385"/>
        <stop offset="48%" stop-color="#454c5c"/>
        <stop offset="100%" stop-color="#2b303c"/>
      </linearGradient>
      <linearGradient id="sonos-grille-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1c202a"/>
        <stop offset="100%" stop-color="#0d1017"/>
      </linearGradient>
      <filter id="music-blur-${uid}" x="-25%" y="-40%" width="150%" height="180%">
        <feGaussianBlur stdDeviation="2.4"/>
      </filter>${hasFloorHeat ? `
      <radialGradient id="fh-pool-${uid}" cx="50%" cy="65%" r="62%">
        <stop offset="0%" stop-color="#e5934c" stop-opacity="0.26"/>
        <stop offset="55%" stop-color="#df8d49" stop-opacity="0.12"/>
        <stop offset="88%" stop-color="#e8a45c" stop-opacity="0.03"/>
        <stop offset="100%" stop-color="#e8a45c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fh-pipe-${uid}" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#d97a38"/>
        <stop offset="50%" stop-color="#e8a056"/>
        <stop offset="82%" stop-color="#f3c584"/>
        <stop offset="100%" stop-color="#d9833f"/>
      </linearGradient>
      <linearGradient id="fh-veil-${uid}" x1="0.5" y1="1" x2="0.5" y2="0">
        <stop offset="0%" stop-color="#e5964f" stop-opacity="0.14"/>
        <stop offset="55%" stop-color="#ebb16e" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#f5d29c" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="fh-mote-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fde8bc" stop-opacity="0.68"/>
        <stop offset="50%" stop-color="#e89b4e" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#d97a38" stop-opacity="0"/>
      </radialGradient>
      <filter id="fh-blur-${uid}" x="-18%" y="-30%" width="136%" height="160%">
        <feGaussianBlur stdDeviation="2.6"/>
      </filter>` : ""}${hasBathLights ? `
      <linearGradient id="sconce-up-${uid}" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.92"/>
        <stop offset="30%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.48"/>
        <stop offset="72%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sconce-dn-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.92"/>
        <stop offset="30%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.48"/>
        <stop offset="72%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sconce-halo-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.54"/>
        <stop offset="52%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="rgb(var(--z-mirror-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="spaglow-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.62"/>
        <stop offset="55%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="rgb(var(--z-strip-rgb, var(--lrgb)))" stop-opacity="0"/>
      </radialGradient>` : ""}
      <linearGradient id="fadebot-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0f1219" stop-opacity="0"/>
        <stop offset="100%" stop-color="#0f1219" stop-opacity="0.72"/>
      </linearGradient>
    </defs>

    <!-- Recessed 3D Architectural Room Shell -->
    <rect x="0" y="0" width="320" height="106" fill="url(#wall-${uid})"/>
    <!-- Left & right architectural corner vignettes for room depth -->
    <polygon points="0,0 24,14 24,106 0,126" fill="url(#sideL-${uid})"/>
    <polygon points="320,0 296,14 296,106 320,126" fill="url(#sideR-${uid})"/>
    <line x1="24" y1="14" x2="296" y2="14" class="sc-ceil-line"/>
    <line x1="24" y1="14" x2="24" y2="106" class="sc-corner-line"/>
    <line x1="296" y1="14" x2="296" y2="106" class="sc-corner-line"/>

    <!-- Reflective Perspective Floor + Skirting Board -->
    <polygon points="0,106 320,106 320,148 0,148" fill="url(#floor-${uid})"/>
    ${hasFloorHeat ? `
    <!-- Understated Full-Width Hydronic Underfloor Radiant Heating -->
    <g class="sc-fh">
      <polygon class="sc-fh-pool" points="0,106 320,106 320,148 0,148" fill="url(#fh-pool-${uid})"/>
      <ellipse class="sc-fh-aura" cx="160" cy="128" rx="156" ry="20" fill="url(#fh-pool-${uid})" filter="url(#fh-blur-${uid})"/>
      <path class="sc-fh-bloom" d="M12,141 L308,141 Q314,136 302,131 L20,131 Q14,126 26,121.5 L294,121.5 Q300,117 288,113 L32,113" filter="url(#fh-blur-${uid})"/>
      <path class="sc-fh-coil" d="M12,141 L308,141 Q314,136 302,131 L20,131 Q14,126 26,121.5 L294,121.5 Q300,117 288,113 L32,113"/>
      <path class="sc-fh-flow f1" pathLength="100" stroke="url(#fh-pipe-${uid})" d="M12,141 L308,141 Q314,136 302,131 L20,131 Q14,126 26,121.5 L294,121.5 Q300,117 288,113 L32,113"/>
      <path class="sc-fh-flow f2" pathLength="100" stroke="url(#fh-pipe-${uid})" d="M12,141 L308,141 Q314,136 302,131 L20,131 Q14,126 26,121.5 L294,121.5 Q300,117 288,113 L32,113"/>
    </g>` : ""}
    <rect x="0" y="102" width="320" height="4" class="sc-skirt"/>
    <line x1="0" y1="106" x2="320" y2="106" class="sc-line"/>
    <line x1="84" y1="106" x2="34" y2="148" class="sc-grid"/>
    <line x1="160" y1="106" x2="160" y2="148" class="sc-grid"/>
    <line x1="236" y1="106" x2="286" y2="148" class="sc-grid"/>

    ${hasWindow ? `
    <!-- Recessed Glass Window with Live Circadian Sky, Diagonal Sunbeam & Rain Streaks -->
    <g class="sc-win">
      <polygon class="sc-sunshaft" points="23,25 69,25 148,136 62,136" fill="url(#sunshaft-${uid})"/>
      <rect x="19" y="21" width="54" height="53" rx="3.5" fill="url(#metal-${uid})" class="sc-win-frame"/>
      <rect x="23" y="25" width="21" height="45" rx="1.8" fill="url(#glass-${uid})" class="sc-win-glass"/>
      <rect x="48" y="25" width="21" height="45" rx="1.8" fill="url(#glass-${uid})" class="sc-win-glass sc-win-pane"/>
      <g class="sc-win-rain">
        <line class="wr1" x1="29" y1="28" x2="26" y2="42"/>
        <line class="wr2" x1="39" y1="36" x2="36" y2="54"/>
        <line class="wr3" x1="54" y1="29" x2="51" y2="46"/>
        <line class="wr4" x1="63" y1="40" x2="60" y2="58"/>
      </g>
      <polygon points="23,25 44,25 32,70 23,70" fill="url(#glare-${uid})"/>
      <polygon points="48,25 69,25 57,70 48,70" fill="url(#glare-${uid})"/>
      <line x1="23" y1="47" x2="69" y2="47" class="sc-win-bar"/>
      <line x1="18" y1="74" x2="74" y2="74" class="sc-spec-line"/>
      <path class="sc-draft d1" d="M52,36 Q70,32 86,39"/>
      <path class="sc-draft d2" d="M54,54 Q74,50 92,58"/>
    </g>` : ""}

    ${hasRad ? `
    <!-- Metallic Panel Radiator with Proportional Thermal Aura & Convection Shimmer -->
    <g class="sc-rad">
      <ellipse class="sc-rad-aura" cx="46" cy="88" rx="36" ry="22" fill="url(#radglow-${uid})"/>
      <ellipse cx="46" cy="105" rx="25" ry="4" fill="url(#ao-${uid})"/>
      <rect x="23" y="79" width="46" height="22" rx="2.5" fill="url(#metal-${uid})" class="sc-rad-body"/>
      <line x1="25" y1="80" x2="67" y2="80" class="sc-spec-line"/>
      <line x1="31" y1="83" x2="31" y2="98" class="sc-rad-fin"/>
      <line x1="38.5" y1="83" x2="38.5" y2="98" class="sc-rad-fin"/>
      <line x1="46" y1="83" x2="46" y2="98" class="sc-rad-fin"/>
      <line x1="53.5" y1="83" x2="53.5" y2="98" class="sc-rad-fin"/>
      <line x1="61" y1="83" x2="61" y2="98" class="sc-rad-fin"/>
      <path class="sc-rad-wave w1" d="M29,77 Q26,68 30,58" stroke="url(#heatg-${uid})"/>
      <path class="sc-rad-wave w2" d="M38,77 Q35,67 39,56" stroke="url(#heatg-${uid})"/>
      <path class="sc-rad-wave w3" d="M46,77 Q43,66 47,54" stroke="url(#heatg-${uid})"/>
      <path class="sc-rad-wave w4" d="M54,77 Q51,67 55,56" stroke="url(#heatg-${uid})"/>
      <path class="sc-rad-wave w5" d="M62,77 Q59,68 63,58" stroke="url(#heatg-${uid})"/>
    </g>` : ""}

    ${hasAc ? `
    <!-- Brushed Inverter Heat Pump Unit with Swinging Louver & Multi-Ribbon Laminar Airflow -->
    <g class="sc-ac">
      <ellipse cx="264" cy="40" rx="36" ry="5" fill="url(#ao-${uid})"/>
      <rect x="228" y="16" width="72" height="21" rx="5" fill="url(#matHi-${uid})" class="sc-ac-body"/>
      <line x1="232" y1="17" x2="296" y2="17" class="sc-spec-line"/>
      <rect x="282" y="21" width="12" height="4.5" rx="2" class="sc-ac-led"/>
      <line x1="234" y1="32.5" x2="294" y2="32.5" class="sc-ac-louver"/>
      <path class="sc-ac-air a1" d="M238,38 Q228,53 212,66" stroke="url(#acg-${uid})"/>
      <path class="sc-ac-air a2" d="M250,38 Q242,57 226,74" stroke="url(#acg-${uid})"/>
      <path class="sc-ac-air a3" d="M264,38 Q256,59 242,78" stroke="url(#acg-${uid})"/>
      <path class="sc-ac-air a4" d="M276,38 Q270,56 256,72" stroke="url(#acg-${uid})"/>
      <path class="sc-ac-air a5" d="M288,38 Q282,53 272,66" stroke="url(#acg-${uid})"/>
    </g>` : ""}

    <!-- Room-Specific Furniture & Animated Appliances -->
    ${bodySvg}

    ${hasMusicAmbient ? `
    <!-- Refined Room-Wide Ambient Music Wave Layer (active ONLY when room audio plays) -->
    <g class="sc-music-ambient">
      <ellipse class="sc-ma-aura" cx="160" cy="21" rx="86" ry="13" fill="url(#music-aura-${uid})" filter="url(#music-blur-${uid})"/>
      <path class="sc-mwave mw1" stroke="url(#music-ribbon-${uid})" d="M78,20 C104,13 130,27 160,20 C190,13 216,27 242,20"/>
      <path class="sc-mwave mw2" stroke="url(#music-ribbon2-${uid})" d="M86,20 C112,26 134,14 160,20 C186,26 208,14 234,20"/>
      <circle class="sc-mpulse mp1" cx="106" cy="20" r="4.5" stroke="var(--music-color, #d8b77a)"/>
      <circle class="sc-mpulse mp2" cx="214" cy="20" r="4.5" stroke="var(--music-color, #d8b77a)"/>
    </g>` : ""}

    <!-- Soft Architectural Ceiling Wash & Floor Glow (ONLY when ceiling light is on) -->
    <g class="sc-light-fx">
      <rect class="sc-cone" x="0" y="0" width="320" height="148" fill="url(#cone-${uid})"/>
      <ellipse class="sc-pool" cx="160" cy="126" rx="116" ry="20" fill="url(#floorglow-${uid})"/>
      ${hasCeilingFixture ? `<line x1="160" y1="0" x2="160" y2="9" class="sc-cord"/>
      <path d="M150,13 Q160,7.5 170,13 Z" fill="url(#metal-${uid})"/>
      <ellipse class="sc-bulb" cx="160" cy="13.5" rx="5.5" ry="2"/>` : ""}
    </g>

    <!-- Seamless Bottom Vignette into Card Surface -->
    <rect x="0" y="${hasFloorHeat ? "128" : "120"}" width="320" height="${hasFloorHeat ? "20" : "28"}" fill="url(#fadebot-${uid})" pointer-events="none"/>
    ${hasFloorHeat ? `
    <!-- Whisper-Soft Radiant Heat Veils & Subtle Rising Warm Motes across Full Floor Width -->
    <g class="sc-fh-air">
      <path class="sc-fh-veil v1" fill="url(#fh-veil-${uid})" filter="url(#fh-blur-${uid})" d="M8,138 C64,114 128,128 182,106 C234,88 278,116 312,138 Z"/>
      <path class="sc-fh-veil v2" fill="url(#fh-veil-${uid})" filter="url(#fh-blur-${uid})" d="M16,140 C82,110 156,126 218,104 C264,90 294,118 308,140 Z"/>
      <circle class="sc-fh-mote m1" cx="44" cy="136" r="1.9" fill="url(#fh-mote-${uid})"/>
      <circle class="sc-fh-mote m2" cx="102" cy="139" r="1.7" fill="url(#fh-mote-${uid})"/>
      <circle class="sc-fh-mote m3" cx="160" cy="135" r="2.1" fill="url(#fh-mote-${uid})"/>
      <circle class="sc-fh-mote m4" cx="218" cy="138" r="1.8" fill="url(#fh-mote-${uid})"/>
      <circle class="sc-fh-mote m5" cx="276" cy="136" r="1.7" fill="url(#fh-mote-${uid})"/>
    </g>` : ""}
  </svg>`;
}

/**
 * Builds a tailored, architectural glass-and-light SVG diorama for each room type.
 */
export function buildRoomDioramaSvg(room, uid, fit = "xMidYMid slice") {
  const kind = inferSceneKind(room);
  const hasAc = Boolean(room.ac);
  const hasRad = Boolean(room.climate || room.optimization);
  const hasFloorHeat = Boolean(room.floor_heating);

  if (kind === "outdoor") {
    const xmasPts = [
      // Left-to-peak gable roof edge (98,81 -> 159,55)
      [101, 80], [111, 75.5], [121, 71.2], [131, 67], [141, 62.7], [150, 58.8], [159, 55.2],
      // Peak-to-right gable roof edge (159,55 -> 220,81)
      [168, 58.8], [177, 62.7], [187, 67], [197, 71.2], [207, 75.5], [217, 80],
      // Horizontal front eave edge (104,82 -> 214,82)
      [114, 82.2], [130, 82.2], [146, 82.2], [172, 82.2], [188, 82.2], [204, 82.2],
    ];
    const xmasSvg = xmasPts.map(([cx, cy], idx) =>
      `<circle class="sc-xl xl${(idx % 3) + 1}" cx="${cx}" cy="${cy}" r="1.45"/>`
    ).join("");
    const facadeSpots = [112, 146, 172, 206].map((fx) => `
      <g class="sc-flamp">
        <polygon class="sc-fl-up" points="${fx - 2.2},94 ${fx + 2.2},94 ${fx + 8.5},82.5 ${fx - 8.5},82.5" fill="url(#facade-up-${uid})"/>
        <polygon class="sc-fl-dn" points="${fx - 2.2},97 ${fx + 2.2},97 ${fx + 10.5},115 ${fx - 10.5},115" fill="url(#facade-dn-${uid})"/>
        <rect x="${fx - 1.7}" y="93.5" width="3.4" height="4.2" rx="0.9" fill="#0d1320" stroke="rgba(226,232,240,0.3)" stroke-width="0.45"/>
        <circle class="sc-fl-core" cx="${fx}" cy="95.6" r="1"/>
      </g>`).join("");
    return `<svg class="diorama-svg outdoor-svg" viewBox="0 0 320 148" preserveAspectRatio="${fit}" aria-hidden="true">
      <defs>
        <linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--out-sky-top, #050b18)"/>
          <stop offset="60%" stop-color="var(--out-sky-mid, #0d1d38)"/>
          <stop offset="100%" stop-color="var(--out-sky-bot, #13294b)"/>
        </linearGradient>
        <radialGradient id="moon-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef3c7" stop-opacity="0.95"/>
          <stop offset="35%" stop-color="#fde68a" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#fde68a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="sunorb-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff4cc" stop-opacity="0.95"/>
          <stop offset="40%" stop-color="#f5c06b" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#f5c06b" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="outglow-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgb(var(--lrgb))" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="rgb(var(--lrgb))" stop-opacity="0.2"/>
          <stop offset="100%" stop-color="rgb(var(--lrgb))" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="facade-up-${uid}" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="rgb(var(--lrgb))" stop-opacity="0.82"/>
          <stop offset="55%" stop-color="rgb(var(--lrgb))" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="rgb(var(--lrgb))" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="facade-dn-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgb(var(--lrgb))" stop-opacity="0.88"/>
          <stop offset="52%" stop-color="rgb(var(--lrgb))" stop-opacity="0.30"/>
          <stop offset="100%" stop-color="rgb(var(--lrgb))" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="housew-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22324d"/>
          <stop offset="100%" stop-color="#111a2c"/>
        </linearGradient>
        <linearGradient id="winwarm-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.88"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.52"/>
        </linearGradient>
        <linearGradient id="gnd-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f1c2e"/>
          <stop offset="100%" stop-color="#070c16"/>
        </linearGradient>
        <linearGradient id="drive-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#172234"/>
          <stop offset="100%" stop-color="#0b111d"/>
        </linearGradient>
        <linearGradient id="m3body-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#dce4f2"/>
          <stop offset="48%" stop-color="#9aa8bf"/>
          <stop offset="100%" stop-color="#5d6a80"/>
        </linearGradient>
        <linearGradient id="m3glass-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2b3f5e"/>
          <stop offset="55%" stop-color="#121b2c"/>
          <stop offset="100%" stop-color="#090e18"/>
        </linearGradient>
        <radialGradient id="evchg-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#22c55e" stop-opacity="0.55"/>
          <stop offset="60%" stop-color="#22c55e" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="poolw-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0e5b7d"/>
          <stop offset="45%" stop-color="#1585ab"/>
          <stop offset="100%" stop-color="#0b4a68"/>
        </linearGradient>
        <radialGradient id="poolglow-${uid}" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.48"/>
          <stop offset="65%" stop-color="#0ea5e9" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="ao-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- Circadian Sky, Stars, Moon/Sun, Clouds & Rain -->
      <rect width="320" height="148" fill="url(#sky-${uid})"/>
      <circle class="sc-star s1" cx="42" cy="22" r="1.1"/>
      <circle class="sc-star s2" cx="98" cy="15" r="1.35"/>
      <circle class="sc-star s3" cx="182" cy="20" r="1.0"/>
      <circle class="sc-star s4" cx="242" cy="18" r="1.2"/>
      <g class="sc-moon-orb">
        <circle cx="228" cy="30" r="28" fill="url(#moon-${uid})"/>
        <circle cx="228" cy="30" r="7.5" fill="#fef3c7" opacity="0.92"/>
      </g>
      <g class="sc-sun-orb">
        <circle cx="224" cy="32" r="36" fill="url(#sunorb-${uid})"/>
        <circle cx="224" cy="32" r="10" fill="#fff3c4" opacity="0.95"/>
      </g>
      <g class="sc-cloud c1"><path d="M28,44 Q40,32 56,36 Q68,26 86,33 Q98,33 102,44 Z" class="sc-cloud-fill"/></g>
      <g class="sc-cloud c2"><path d="M168,46 Q182,35 200,39 Q210,31 228,38 Q238,38 240,46 Z" class="sc-cloud-fill"/></g>
      <g class="sc-rain">
        <line class="r1" x1="56" y1="42" x2="50" y2="68"/>
        <line class="r2" x1="118" y1="34" x2="112" y2="62"/>
        <line class="r3" x1="184" y1="40" x2="178" y2="66"/>
        <line class="r4" x1="238" y1="46" x2="232" y2="72"/>
      </g>

      <!-- Garden Lawn & Paved Driveway -->
      <path d="M0,113 Q85,105 165,112 T320,109 L320,148 L0,148 Z" fill="url(#gnd-${uid})"/>
      <polygon points="0,115 112,115 104,148 0,148" fill="url(#drive-${uid})"/>
      <line x1="112" y1="115" x2="104" y2="148" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/>

      <!-- Modern Nordic House with Dimmer-Reactive Up/Down Facade Lights & Roofline Christmas Lights -->
      <g class="sc-house">
        <!-- Chimney + House Wall Silhouette -->
        <rect x="184" y="57" width="8.5" height="14" rx="1" fill="#1b283f" class="sc-arch-stroke"/>
        <polygon points="104,116 104,81 159,56 214,81 214,116" fill="url(#housew-${uid})" class="sc-arch-stroke"/>
        <!-- Dimmer-Reactive Architectural Up/Down Facade Wall Spots -->
        <g class="sc-facade-lights">
          ${facadeSpots}
        </g>
        <!-- Warm Interior Windows & Entrance Door -->
        <rect x="119" y="88" width="21" height="15" rx="1.6" fill="url(#winwarm-${uid})" class="sc-out-win"/>
        <line x1="129.5" y1="88" x2="129.5" y2="103" stroke="#182234" stroke-width="0.9"/>
        <rect x="178" y="88" width="21" height="15" rx="1.6" fill="url(#winwarm-${uid})" class="sc-out-win"/>
        <line x1="188.5" y1="88" x2="188.5" y2="103" stroke="#182234" stroke-width="0.9"/>
        <rect x="152.5" y="93" width="13" height="23" rx="1.4" fill="#0b1220" stroke="rgba(255,255,255,0.14)" stroke-width="0.8"/>
        <circle cx="163" cy="105" r="0.9" fill="#d8b77a"/>
        <!-- Wallbox EV Charger Mounted on Left House Wall -->
        <rect x="100.5" y="97" width="4.8" height="7.5" rx="1.1" fill="#cbd5e1" stroke="#334155" stroke-width="0.6"/>
        <rect class="sc-ev-wb-led" x="102" y="99" width="1.8" height="3.2" rx="0.7"/>
        <!-- Roof Overhang & Eave Line -->
        <polyline points="98,81 159,55 220,81" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="102" y1="82" x2="216" y2="82" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
        <!-- Roofline & Eave Christmas String Lights (active when Julelys is on) -->
        <g class="sc-xmas">
          <polyline class="sc-xmas-glow" points="99,80.5 159,55 219,80.5"/>
          <line class="sc-xmas-glow" x1="103" y1="82.2" x2="215" y2="82.2"/>
          ${xmasSvg}
        </g>
      </g>

      <!-- Garden Tree / Lystræ Between House & Pool -->
      <g class="sc-tree">
        <circle class="sc-out-lamp" cx="226" cy="94" r="24" fill="url(#outglow-${uid})"/>
        <line x1="226" y1="113" x2="226" y2="96" class="sc-furn-stroke"/>
        <circle cx="226" cy="89" r="10.5" fill="url(#housew-${uid})" class="sc-arch-stroke"/>
      </g>

      <!-- Swimming Pool in the Garden with Decking, Water Ripples & Underwater Glow -->
      <g class="sc-pool">
        <ellipse class="sc-pool-glow" cx="266" cy="123" rx="44" ry="16" fill="url(#poolglow-${uid})"/>
        <!-- Perspective Pool Coping / Wooden Deck -->
        <polygon points="234,113 296,113 306,133 224,133" fill="#232c3d" stroke="rgba(255,255,255,0.16)" stroke-width="0.9"/>
        <polygon points="238,115.2 292,115.2 300,130.5 230,130.5" fill="url(#poolw-${uid})" stroke="rgba(125,211,252,0.34)" stroke-width="0.7"/>
        <!-- Water Depth Rim + Subtle Animated Water Ripples -->
        <line x1="238.5" y1="116.5" x2="291.5" y2="116.5" stroke="#08334a" stroke-width="1.3" opacity="0.65"/>
        <path class="sc-pool-wave pw1" d="M242,120.5 Q256,118.8 270,120.5 T292,120.5"/>
        <path class="sc-pool-wave pw2" d="M236,124.8 Q252,123.2 268,124.8 T295,124.8"/>
        <path class="sc-pool-wave pw3" d="M244,128.2 Q262,126.8 282,128.2"/>
        <!-- Stainless Pool Ladder Accent -->
        <path d="M286,111.5 L286,117 M290,111.5 L290,117 M286,112 Q288,110 290,112" fill="none" stroke="rgba(226,232,240,0.48)" stroke-width="0.8" stroke-linecap="round"/>
        <!-- Warm Pool Steam when Heating -->
        <g class="sc-pool-steam">
          <path class="ps1" d="M254,115 Q250,106 255,98"/>
          <path class="ps2" d="M268,115 Q264,104 269,96"/>
          <path class="ps3" d="M280,115 Q276,106 281,99"/>
        </g>
      </g>

      <!-- Tesla Model 3 Silhouette Parked in Driveway (hides when away, animates when charging/preheating) -->
      <g class="sc-ev">
        <!-- Charging Aura Under Car & Cable from Wallbox to Rear-Left Charge Port -->
        <ellipse class="sc-ev-chg-aura" cx="55" cy="126" rx="44" ry="8" fill="url(#evchg-${uid})"/>
        <path class="sc-ev-cable" d="M102,104 C102,115 95,115 89,112.5"/>
        <path class="sc-ev-cable-flow" d="M102,104 C102,115 95,115 89,112.5"/>
        <!-- Ground Shadow -->
        <ellipse cx="53" cy="127" rx="41" ry="4.5" fill="url(#ao-${uid})"/>
        <!-- Model 3 Fastback Body Silhouette (front left x=13, fastback rear right x=92) -->
        <path d="M14,121.5 L14,116.5 Q14.5,113 21,111.5 L33,109.5 C40,103.8 49,101.2 60,101.4 C70,101.6 78,104.8 86,109.6 L90.8,110.5 Q92.5,111.4 92.2,115.5 L91.5,121.5 Q91,123 88,123 L17,123 Q14.2,123 14,121.5 Z" fill="url(#m3body-${uid})" stroke="rgba(255,255,255,0.28)" stroke-width="0.65"/>
        <!-- Panoramic Glass Roof & Cabin Windows -->
        <path class="sc-ev-cabin" d="M35.5,109.6 C42,104.6 50,102.6 59.5,102.8 C68.5,103 75.5,105.6 82.5,109.8 Z" fill="url(#m3glass-${uid})" stroke="rgba(148,163,184,0.3)" stroke-width="0.5"/>
        <line x1="57" y1="103" x2="55.5" y2="109.7" stroke="#0c1220" stroke-width="1.1"/>
        <!-- Model 3 Sleek Shoulder Crease & Flush Door Handles -->
        <path d="M21,114.5 Q54,112.6 88,113.5" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="0.6"/>
        <line x1="48" y1="113.8" x2="51.5" y2="113.8" stroke="#1e293b" stroke-width="0.9" stroke-linecap="round"/>
        <line x1="65" y1="113.8" x2="68.5" y2="113.8" stroke="#1e293b" stroke-width="0.9" stroke-linecap="round"/>
        <!-- Iconic Model 3 Headlight & Taillight Signature + Charge Port LED -->
        <path d="M14.8,115.2 L21.2,113.8 L20,116.2 Z" fill="#f8fafc" opacity="0.88"/>
        <path d="M88.2,112.2 L91.8,112.5 L91.5,114.6 L88.2,114.2 Z" fill="#ef4444" opacity="0.82"/>
        <circle class="sc-ev-port-led" cx="87.8" cy="112.2" r="1.25"/>
        <!-- Aero Wheels (Front & Rear) -->
        <g class="sc-ev-wheel">
          <circle cx="29.5" cy="122.5" r="5.6" fill="#0b0f18" stroke="#334155" stroke-width="0.8"/>
          <circle cx="29.5" cy="122.5" r="3.4" fill="#334155" stroke="#94a3b8" stroke-width="0.55"/>
          <circle cx="29.5" cy="122.5" r="1.1" fill="#cbd5e1"/>
          <circle cx="76.5" cy="122.5" r="5.6" fill="#0b0f18" stroke="#334155" stroke-width="0.8"/>
          <circle cx="76.5" cy="122.5" r="3.4" fill="#334155" stroke="#94a3b8" stroke-width="0.55"/>
          <circle cx="76.5" cy="122.5" r="1.1" fill="#cbd5e1"/>
        </g>
      </g>
    </svg>`;
  }

  const networkRack = (rx, ry) => `
      <!-- Wall-Mounted Compact Network Patch Rack / Krydsfelt -->
      <g class="sc-rack">
        <rect x="${rx}" y="${ry}" width="38" height="24" rx="2.4" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <line x1="${rx + 2}" y1="${ry + 0.9}" x2="${rx + 36}" y2="${ry + 0.9}" class="sc-spec-line"/>
        <!-- Inner Recessed Rack Bay -->
        <rect x="${rx + 2.5}" y="${ry + 2.5}" width="33" height="19" rx="1.4" fill="#0b0f17" stroke="rgba(226,232,240,0.14)" stroke-width="0.55"/>
        <!-- 1U Silver Gateway / Switch Bar with Mini LCM Screen -->
        <rect x="${rx + 4}" y="${ry + 4.2}" width="30" height="4.2" rx="0.8" fill="url(#sonos-bezel-${uid})"/>
        <rect x="${rx + 5.2}" y="${ry + 5.1}" width="3.6" height="2.4" rx="0.4" fill="#38bdf8" opacity="0.82"/>
        <rect x="${rx + 10.5}" y="${ry + 5.4}" width="18" height="1.8" rx="0.4" fill="#111622"/>
        <circle class="sc-rack-led l1" cx="${rx + 12}" cy="${ry + 6.3}" r="0.65"/>
        <circle class="sc-rack-led l2" cx="${rx + 15.2}" cy="${ry + 6.3}" r="0.65"/>
        <circle class="sc-rack-led l3" cx="${rx + 18.4}" cy="${ry + 6.3}" r="0.65"/>
        <circle class="sc-rack-led l4" cx="${rx + 21.6}" cy="${ry + 6.3}" r="0.65"/>
        <circle class="sc-rack-led l2" cx="${rx + 24.8}" cy="${ry + 6.3}" r="0.65"/>
        <circle class="sc-rack-led l1" cx="${rx + 31.2}" cy="${ry + 6.3}" r="0.7"/>
        <!-- 1U Patch Panel (Krydsfelt) with Tiny Keystone Ports & Patch Cords -->
        <rect x="${rx + 4}" y="${ry + 9.8}" width="30" height="4.2" rx="0.8" fill="#1b2130" stroke="rgba(255,255,255,0.08)" stroke-width="0.45"/>
        <rect x="${rx + 6}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 9.4}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 12.8}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 16.2}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 19.6}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 23}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 26.4}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <rect x="${rx + 29.8}" y="${ry + 11.1}" width="2.2" height="1.6" rx="0.3" fill="#090c12"/>
        <!-- 1U Lower Switch / PoE Bar -->
        <rect x="${rx + 4}" y="${ry + 15.4}" width="30" height="4.4" rx="0.8" fill="url(#matHi-${uid})"/>
        <circle class="sc-rack-led l3" cx="${rx + 7}" cy="${ry + 17.6}" r="0.65"/>
        <circle class="sc-rack-led l1" cx="${rx + 10.5}" cy="${ry + 17.6}" r="0.65"/>
        <circle class="sc-rack-led l4" cx="${rx + 14}" cy="${ry + 17.6}" r="0.65"/>
        <circle class="sc-rack-led l2" cx="${rx + 17.5}" cy="${ry + 17.6}" r="0.65"/>
        <circle class="sc-rack-led l1" cx="${rx + 21}" cy="${ry + 17.6}" r="0.65"/>
        <rect x="${rx + 25.5}" y="${ry + 16.6}" width="6.5" height="2" rx="0.5" fill="#0c1018"/>
        <!-- Subtle Curved Patch Cords Linking Patch Panel & Switches -->
        <path d="M${rx + 10.5},${ry + 11.9} Q${rx + 8.5},${ry + 14.8} ${rx + 10.5},${ry + 16.6}" fill="none" stroke="#38bdf8" stroke-width="0.65" opacity="0.55"/>
        <path d="M${rx + 17.3},${ry + 11.9} Q${rx + 19.2},${ry + 14.8} ${rx + 17.5},${ry + 16.6}" fill="none" stroke="#d8b77a" stroke-width="0.65" opacity="0.55"/>
        <path d="M${rx + 24.1},${ry + 11.9} Q${rx + 25.8},${ry + 9} ${rx + 24.8},${ry + 7.2}" fill="none" stroke="#34d399" stroke-width="0.65" opacity="0.5"/>
        <!-- Smoked Glass Door Glare -->
        <polygon points="${rx + 2.5},${ry + 2.5} ${rx + 19},${ry + 2.5} ${rx + 10},${ry + 21.5} ${rx + 2.5},${ry + 21.5}" fill="url(#glare-${uid})" pointer-events="none"/>
      </g>`;

  const robotVacuum = (cx, compact = false) => `
      <!-- Robot Vacuum & Auto-Empty Dock Station -->
      <g class="sc-vac${compact ? " sc-vac-compact" : ""}">
        <!-- Dock Base & Floor Shadow -->
        <ellipse cx="${cx}" cy="118" rx="${compact ? 21 : 26}" ry="${compact ? 4.2 : 5}" fill="url(#ao-${uid})"/>
        <path d="M${cx - (compact ? 17 : 20)},115 L${cx - (compact ? 12 : 14)},109.5 L${cx + (compact ? 12 : 14)},109.5 L${cx + (compact ? 17 : 20)},115 Q${cx + (compact ? 17 : 20)},117.5 ${cx + (compact ? 14 : 17)},117.5 L${cx - (compact ? 14 : 17)},117.5 Q${cx - (compact ? 17 : 20)},117.5 ${cx - (compact ? 17 : 20)},115 Z" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <!-- Auto-Empty / Charging Dock Tower -->
        <rect x="${cx - (compact ? 11.5 : 14)}" y="${compact ? 88 : 72}" width="${compact ? 23 : 28}" height="${compact ? 22 : 38}" rx="${compact ? 3.5 : 4.5}" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <line x1="${cx - (compact ? 8.5 : 10)}" y1="${compact ? 89 : 73.2}" x2="${cx + (compact ? 8.5 : 10)}" y2="${compact ? 89 : 73.2}" class="sc-spec-line"/>
        ${compact ? "" : `<line x1="${cx - 12.5}" y1="80" x2="${cx + 12.5}" y2="80" stroke="rgba(255,255,255,0.09)" stroke-width="0.7"/>`}
        <rect x="${cx - (compact ? 7.5 : 9)}" y="${compact ? 94.5 : 83.5}" width="${compact ? 15 : 18}" height="${compact ? 11.5 : 19}" rx="2.2" fill="#10141e" stroke="rgba(226,232,240,0.12)" stroke-width="0.6"/>
        <polygon points="${cx - (compact ? 7.5 : 9)},${compact ? 94.5 : 83.5} ${cx + 1},${compact ? 94.5 : 83.5} ${cx - 4},${compact ? 106 : 102.5} ${cx - (compact ? 7.5 : 9)},${compact ? 106 : 102.5}" fill="url(#glare-${uid})" pointer-events="none"/>
        <rect class="sc-vac-dock-led" x="${cx - 3.5}" y="${compact ? 91.2 : 75.8}" width="7" height="1.5" rx="0.75"/>

        <!-- Robot Vacuum Disc + LiDAR Turret (glides out when cleaning!) -->
        <g class="sc-vac-bot">
          <ellipse class="sc-vac-glow" cx="${cx}" cy="115" rx="${compact ? 19 : 22}" ry="${compact ? 6.5 : 7.5}" fill="url(#tvambi-${uid})"/>
          <ellipse cx="${cx}" cy="116.5" rx="${compact ? 13.5 : 15.5}" ry="${compact ? 4 : 4.6}" fill="url(#ao-${uid})"/>
          <ellipse cx="${cx}" cy="114.2" rx="${compact ? 12.8 : 14.8}" ry="${compact ? 4.9 : 5.6}" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <ellipse cx="${cx}" cy="113.1" rx="${compact ? 12.2 : 14.2}" ry="${compact ? 4.3 : 4.9}" fill="url(#matHi-${uid})" stroke="rgba(255,255,255,0.18)" stroke-width="0.65"/>
          <ellipse class="sc-vac-ring" cx="${cx}" cy="113.1" rx="${compact ? 9.2 : 10.8}" ry="${compact ? 3 : 3.4}"/>
          <!-- Raised LiDAR Turret -->
          <ellipse cx="${cx}" cy="111.5" rx="${compact ? 4.2 : 4.8}" ry="${compact ? 1.9 : 2.2}" fill="#0f131d" stroke="rgba(226,232,240,0.28)" stroke-width="0.6"/>
          <ellipse cx="${cx}" cy="110.5" rx="${compact ? 3.8 : 4.4}" ry="${compact ? 1.6 : 1.8}" fill="url(#mat-${uid})" stroke="rgba(255,255,255,0.22)" stroke-width="0.5"/>
          <circle class="sc-vac-lidar" cx="${cx}" cy="110.5" r="1.15"/>
          <!-- Subtle Cleaning Laser Arc when Active -->
          <path class="sc-vac-scan" d="M${cx - (compact ? 13 : 15)},113.5 Q${cx - (compact ? 18 : 21)},115.5 ${cx - (compact ? 13 : 15)},118"/>
        </g>
      </g>`;

  let body = "";
  if (kind === "living") {
    const mlVista = (cx, side) => {
      const x = cx - 7;
      const isLeft = side === "left";
      const wx1 = isLeft ? cx + 9 : cx - 9;
      const wx2 = isLeft ? cx + 13 : cx - 13;
      const wx3 = isLeft ? cx + 17 : cx - 17;
      const ctrl1 = isLeft ? cx + 12.5 : cx - 12.5;
      const ctrl2 = isLeft ? cx + 18 : cx - 18;
      const ctrl3 = isLeft ? cx + 23.5 : cx - 23.5;
      return `
        <g class="sc-ml-unit ${side}">
          <!-- Soft Electrostatic Acoustic Halo Behind Panel (active ONLY when music plays) -->
          <ellipse class="sc-ml-aura ${isLeft ? "aL" : "aR"}" cx="${cx}" cy="60" rx="18" ry="34" fill="url(#music-aura-${uid})" filter="url(#music-blur-${uid})"/>
          <!-- Floor Shadow & Isolation Spikes -->
          <ellipse cx="${cx}" cy="114.5" rx="10" ry="2.6" fill="url(#ao-${uid})"/>
          <line x1="${x + 2.5}" y1="110.5" x2="${x + 2.5}" y2="113.5" stroke="#64748b" stroke-width="0.9"/>
          <line x1="${x + 11.5}" y1="110.5" x2="${x + 11.5}" y2="113.5" stroke="#64748b" stroke-width="0.9"/>
          <!-- Compact Woofer Enclosure Base (y=82..111) -->
          <rect x="${x - 0.5}" y="82" width="15" height="29" rx="2.2" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <rect x="${x - 0.5}" y="83" width="1.9" height="27" rx="0.8" fill="#4f3e2e" opacity="0.72"/>
          <rect x="${x + 12.6}" y="83" width="1.9" height="27" rx="0.8" fill="#4f3e2e" opacity="0.72"/>
          <line x1="${x + 1}" y1="82.8" x2="${x + 13}" y2="82.8" class="sc-spec-line"/>
          <circle class="sc-sonos-driver sc-ml-woofer" cx="${cx}" cy="97.5" r="4.5"/>
          <circle class="sc-sonos-tweeter" cx="${cx}" cy="97.5" r="1.4"/>
          <rect x="${cx - 2.6}" y="85.2" width="5.2" height="0.9" rx="0.45" fill="rgba(226,232,240,0.34)"/>
          <circle class="sc-sonos-led" cx="${cx}" cy="87.8" r="0.8"/>
          <!-- Tall Semi-Transparent Curved XStat Electrostatic Panel (y=30..82) -->
          <rect x="${x + 0.8}" y="30" width="12.4" height="52" rx="1.8" class="sc-ml-panel"/>
          <!-- Anodized Aluminum Side Rails -->
          <rect x="${x + 0.5}" y="30" width="1.7" height="52" rx="0.8" fill="url(#sonos-bezel-${uid})"/>
          <rect x="${x + 11.8}" y="30" width="1.7" height="52" rx="0.8" fill="url(#sonos-bezel-${uid})"/>
          <line x1="${x + 1.2}" y1="31" x2="${x + 1.2}" y2="81" stroke="rgba(255,255,255,0.22)" stroke-width="0.5"/>
          <line x1="${x + 12.6}" y1="31" x2="${x + 12.6}" y2="81" stroke="rgba(255,255,255,0.16)" stroke-width="0.5"/>
          <line x1="${x + 1}" y1="30.4" x2="${x + 13}" y2="30.4" class="sc-spec-line"/>
          <!-- Horizontal Electrostatic Stator Spars + Curvilinear Sheen -->
          <g class="sc-ml-stators">
            <line x1="${x + 2.2}" y1="36.5" x2="${x + 11.8}" y2="36.5"/>
            <line x1="${x + 2.2}" y1="43" x2="${x + 11.8}" y2="43"/>
            <line x1="${x + 2.2}" y1="49.5" x2="${x + 11.8}" y2="49.5"/>
            <line x1="${x + 2.2}" y1="56" x2="${x + 11.8}" y2="56"/>
            <line x1="${x + 2.2}" y1="62.5" x2="${x + 11.8}" y2="62.5"/>
            <line x1="${x + 2.2}" y1="69" x2="${x + 11.8}" y2="69"/>
            <line x1="${x + 2.2}" y1="75.5" x2="${x + 11.8}" y2="75.5"/>
          </g>
          <rect x="${x + 2.4}" y="31" width="3.2" height="50" fill="url(#glare-${uid})" pointer-events="none"/>
          <!-- Electrostatic Line-Source Acoustic Ripples (active ONLY when music plays) -->
          <path class="sc-ml-wave w1" d="M${wx1},40 Q${ctrl1},56 ${wx1},72"/>
          <path class="sc-ml-wave w2" d="M${wx2},36 Q${ctrl2},56 ${wx2},76"/>
          <path class="sc-ml-wave w3" d="M${wx3},32 Q${ctrl3},56 ${wx3},80"/>
        </g>`;
    };
    body = `
      <!-- Sculptural Nordic Floor Lamp (Stor Panthella Accent Zone) -->
      <g class="sc-accent-lamp sc-panthella">
        <circle class="sc-zone-accent" cx="79" cy="79" r="24" fill="url(#accentglow-${uid})"/>
        <ellipse cx="79" cy="115" rx="7.5" ry="2.2" fill="url(#ao-${uid})"/>
        <path d="M72.5,114 Q77.5,112 78.2,107 L78.4,83 L79.6,83 L79.8,107 Q80.5,112 85.5,114 Z" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <path class="sc-panthella-dome" d="M69,83 Q69,71 79,71 Q89,71 89,83 Z" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <ellipse class="sc-panthella-under" cx="79" cy="83.4" rx="8.2" ry="1.6"/>
      </g>
      <!-- Wall TV with Soft Ambilight Wall Halo & Glass Glare -->
      <g class="sc-tv">
        <ellipse class="sc-tv-ambi" cx="159" cy="56" rx="64" ry="28" fill="url(#tvambi-${uid})"/>
        <rect x="114" y="35" width="90" height="42" rx="4.2" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <rect x="117" y="38" width="84" height="36" rx="2.4" class="sc-tv-screen"/>
        <polygon points="117,38 158,38 136,74 117,74" fill="url(#glare-${uid})" pointer-events="none"/>
        <circle class="sc-tv-dot" cx="124" cy="45.5" r="2.2"/>
        <text class="sc-tv-app" x="129.5" y="47.8"></text>
        <text class="sc-tv-title" x="121.5" y="59"></text>
        <text class="sc-tv-sub" x="121.5" y="68"></text>
      </g>
      <!-- Martin Logan Vista Electrostatic Tower Pair Flanking the TV -->
      <g class="sc-ml-pair">
        <g class="sc-ml-stage">
          <path class="sc-mwave mw1" stroke="url(#music-ribbon-${uid})" d="M98,22 C118,15 138,29 159,22 C180,15 200,29 220,22"/>
          <path class="sc-mwave mw2" stroke="url(#music-ribbon2-${uid})" d="M104,22 C124,28 141,16 159,22 C177,28 194,16 214,22"/>
        </g>
        ${mlVista(99, "left")}
        ${mlVista(219, "right")}
      </g>
      <!-- Sculpted Modern Sofa with Floor Shadow, Cushion Highlights & Under-Sofa Ambient LED -->
      <g class="sc-sofa">
        <ellipse cx="159" cy="118" rx="54" ry="6.5" fill="url(#ao-${uid})"/>
        <ellipse class="sc-strip-wash" cx="159" cy="117.5" rx="55" ry="8.5" fill="url(#stripglow-${uid})"/>
        <line x1="115" y1="115.5" x2="203" y2="115.5" class="sc-ledstrip sc-zone-strip"/>
        <rect x="114" y="86" width="90" height="25" rx="6.5" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <rect x="110" y="94" width="10" height="22" rx="4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="198" y="94" width="10" height="22" rx="4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="121" y="97" width="37" height="15" rx="4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="160" y="97" width="37" height="15" rx="4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <line x1="124" y1="98.5" x2="155" y2="98.5" class="sc-spec-line"/>
        <line x1="163" y1="98.5" x2="194" y2="98.5" class="sc-spec-line"/>
      </g>
      <!-- Cast-Iron Wood-Burning Stove with Visible Flue Pipe, Glass Door, Logs & Wood Niche -->
      <g class="sc-stove">
        <ellipse class="sc-hearth-wash" cx="234" cy="123" rx="74" ry="21" fill="url(#fireglow-${uid})"/>
        <ellipse class="sc-fire-aura" cx="258" cy="86" rx="28" ry="24" fill="url(#fireglow-${uid})"/>
        <ellipse cx="258" cy="115.5" rx="22" ry="4.5" fill="url(#ao-${uid})"/>
        <!-- Ceiling Collar & Visible Cast-Iron Flue Pipe -->
        <rect x="252" y="0" width="12" height="3.2" rx="1.2" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="254.8" y="3" width="6.4" height="63" fill="url(#metal-${uid})" stroke="rgba(226,232,240,0.16)" stroke-width="0.6"/>
        <line x1="256.3" y1="3.5" x2="256.3" y2="65" stroke="rgba(255,255,255,0.22)" stroke-width="0.7"/>
        <!-- Hearth Floor Plate -->
        <rect x="239" y="112.5" width="38" height="2.6" rx="1.3" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <!-- Main Cast-Iron Stove Body -->
        <rect x="242" y="65" width="32" height="48" rx="4.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <rect x="241" y="64" width="34" height="3.2" rx="1.6" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <line x1="244" y1="65" x2="272" y2="65" class="sc-spec-line"/>
        <!-- Glass Firebox Door with Metallic Handle & Stacked Firewood Inside -->
        <rect x="247" y="71" width="22" height="23" rx="3" class="sc-firebox" stroke="rgba(226,232,240,0.26)" stroke-width="0.8"/>
        <polygon points="248,72 259,72 252,93 248,93" fill="url(#glare-${uid})" pointer-events="none"/>
        <line x1="270.4" y1="78" x2="270.4" y2="87" stroke="#94a3b8" stroke-width="1.2" stroke-linecap="round"/>
        <!-- Firewood Logs Inside Chamber (always visible so stove is unmistakable when off) -->
        <line x1="251" y1="90.5" x2="264.5" y2="87.8" stroke="#6b4b32" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="251.5" y1="87.6" x2="264.5" y2="90.8" stroke="#855d3d" stroke-width="2.2" stroke-linecap="round"/>
        <!-- Live Flames (active ONLY when stove is on) -->
        <path class="sc-flame f1" d="M258,90.5 C253,86.5 254,79.5 258,75.5 C262,79.5 263,86.5 258,90.5 Z"/>
        <path class="sc-flame f2" d="M254,90.5 C251,87.5 252,82.5 254,80.5 C257,82.5 257,87.5 254,90.5 Z"/>
        <path class="sc-flame f3" d="M262,90.5 C259,87.5 260,82.5 262,80.5 C265,82.5 265,87.5 262,90.5 Z"/>
        <!-- Lower Firewood Storage Niche -->
        <rect x="247.5" y="98.5" width="21" height="11" rx="2" fill="#0d1017" stroke="rgba(255,255,255,0.08)" stroke-width="0.6"/>
        <circle cx="252.5" cy="106.2" r="2.1" fill="#7c5638" stroke="#452e1d" stroke-width="0.5"/>
        <circle cx="257.6" cy="106.2" r="2.2" fill="#6b482e" stroke="#452e1d" stroke-width="0.5"/>
        <circle cx="262.8" cy="106.2" r="2.1" fill="#886140" stroke="#452e1d" stroke-width="0.5"/>
        <circle cx="255.1" cy="102.6" r="2.0" fill="#825b3b" stroke="#452e1d" stroke-width="0.5"/>
        <circle cx="260.2" cy="102.6" r="2.0" fill="#6f4b30" stroke="#452e1d" stroke-width="0.5"/>
      </g>
    `;
  } else if (kind === "kitchen") {
    body = `
      <!-- Recessed Upper Cabinets + Under-Cabinet LED Strip & Downward Backsplash Wash -->
      <polygon class="sc-strip-wash" points="105,53 213,53 221,71 97,71" fill="url(#cabwash-${uid})"/>
      <rect x="104" y="28" width="110" height="24" rx="3" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <line x1="106" y1="29.5" x2="212" y2="29.5" class="sc-spec-line"/>
      <line x1="106" y1="53" x2="212" y2="53" class="sc-ledstrip sc-zone-strip"/>
      <!-- Kitchen Island with Stone Countertop & Live Miniature Studio Dishwasher -->
      <ellipse cx="162" cy="116" rx="74" ry="6" fill="url(#ao-${uid})"/>
      <rect x="94" y="72" width="136" height="42" rx="3.5" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <rect x="92" y="70" width="140" height="4.5" rx="2" fill="url(#matHi-${uid})"/>
      <line x1="94" y1="71" x2="230" y2="71" class="sc-spec-line"/>
      <rect x="102" y="80" width="36" height="28" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
      <line x1="108" y1="86" x2="132" y2="86" class="sc-spec-line"/>
      <rect x="188" y="80" width="34" height="28" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
      <line x1="194" y1="93" x2="216" y2="93" class="sc-spec-line"/>
      <g class="sc-mini-slot" data-ap-slot="dishwasher" data-x="144" data-y="72" data-w="38" data-h="45" data-uid="${uid}-dw"></g>
    `;
  } else if (kind === "dining") {
    body = `
      <!-- 4 Symmetric Square Wall Shelves: 2 Outer High (32x32) + 2 Inner Low (32x32) -->
      <g class="sc-dining-shelves">
        <!-- Outer-Left High Square Shelf -->
        <rect x="88" y="54" width="32" height="32" rx="1.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <rect x="90.2" y="56.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="105" y="56.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="90.2" y="71" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="105" y="71" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="92.5" y="61" width="2.4" height="7.5" rx="0.5" fill="#465066"/>
        <rect x="95.5" y="62.5" width="2.2" height="6" rx="0.5" fill="#63533d"/>
        <circle cx="111.4" cy="79.5" r="2.7" fill="#3a4254"/>
        <line x1="89.5" y1="54.8" x2="118.5" y2="54.8" class="sc-spec-line"/>

        <!-- Inner-Left Low Square Shelf -->
        <rect x="124" y="64" width="32" height="32" rx="1.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <!-- Lille Panthella Standing Between the Two Sonos Speakers, Slightly to the Left -->
        <g class="sc-accent-lamp sc-panthella sc-mini-panthella">
          <circle class="sc-zone-accent" cx="146" cy="56" r="19" fill="url(#accentglow-${uid})"/>
          <path d="M142.5,64 Q145.2,62.8 145.5,58.5 L146.5,58.5 Q146.8,62.8 149.5,64 Z" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
          <path class="sc-panthella-dome" d="M139.5,58.5 Q139.5,51.2 146,51.2 Q152.5,51.2 152.5,58.5 Z" fill="url(#matHi-${uid})"/>
          <ellipse class="sc-panthella-under" cx="146" cy="58.8" rx="5.4" ry="1.1"/>
        </g>
        <rect x="126.2" y="66.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="141" y="66.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="126.2" y="81" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="141" y="81" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="129" y="71.5" width="7" height="6.8" rx="0.8" fill="#2c3344"/>
        <rect x="144" y="72" width="2.3" height="6.4" rx="0.5" fill="#5b667c"/>
        <rect x="147" y="73.5" width="2.2" height="4.9" rx="0.5" fill="#756145"/>
        <line x1="125.5" y1="64.8" x2="154.5" y2="64.8" class="sc-spec-line"/>

        <!-- Inner-Right Low Square Shelf -->
        <rect x="160" y="64" width="32" height="32" rx="1.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <rect x="162.2" y="66.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="177" y="66.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="162.2" y="81" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="177" y="81" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <circle cx="168.6" cy="74.5" r="2.6" fill="#465066"/>
        <rect x="180" y="71" width="2.3" height="7.4" rx="0.5" fill="#63533d"/>
        <rect x="183" y="72.8" width="2.2" height="5.6" rx="0.5" fill="#475569"/>
        <line x1="161.5" y1="64.8" x2="190.5" y2="64.8" class="sc-spec-line"/>

        <!-- Outer-Right High Square Shelf -->
        <rect x="196" y="54" width="32" height="32" rx="1.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <rect x="198.2" y="56.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="213" y="56.2" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="198.2" y="71" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="213" y="71" width="12.8" height="12.8" rx="0.8" fill="#10131b" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/>
        <rect x="200.5" y="62" width="6.5" height="6.5" rx="0.8" fill="#2c3344"/>
        <rect x="216.5" y="61" width="2.3" height="7.5" rx="0.5" fill="#525d73"/>
        <rect x="219.4" y="62.5" width="2.2" height="6" rx="0.5" fill="#6e5b41"/>
        <line x1="197.5" y1="54.8" x2="226.5" y2="54.8" class="sc-spec-line"/>
      </g>

      <!-- Stereo Sonos Play:5 Gen 1 Pair Atop the Two Outer High Square Shelves -->
      <g class="sc-sonos-pair">
        <!-- Soft Breathing Acoustic Halos Behind Both Speakers (active ONLY when playing) -->
        <ellipse class="sc-sonos-aura aL" cx="104" cy="45" rx="28" ry="18" fill="url(#music-aura-${uid})" filter="url(#music-blur-${uid})"/>
        <ellipse class="sc-sonos-aura aR" cx="212" cy="45" rx="28" ry="18" fill="url(#music-aura-${uid})" filter="url(#music-blur-${uid})"/>

        <!-- Center Stereo Harmonic Soundstage Waves Spanning Between the Pair -->
        <g class="sc-sonos-stage">
          <path class="sc-mwave mw1" stroke="url(#music-ribbon-${uid})" d="M120,46 C134,37 146,55 158,46 C170,37 182,55 196,46"/>
          <path class="sc-mwave mw2" stroke="url(#music-ribbon2-${uid})" d="M122,46 C136,54 147,38 158,46 C169,54 180,38 194,46"/>
          <g class="sc-meq sc-meq-dining">
            <rect class="eb b1" x="148" y="42" width="2" height="9" rx="1"/>
            <rect class="eb b2" x="152.5" y="40" width="2" height="11" rx="1"/>
            <rect class="eb b3" x="157" y="38" width="2" height="13" rx="1"/>
            <rect class="eb b4" x="161.5" y="40" width="2" height="11" rx="1"/>
            <rect class="eb b5" x="166" y="42" width="2" height="9" rx="1"/>
          </g>
        </g>

        <!-- Left Sonos Play:5 Gen 1 (x=90.5..117.5, y=38.5..54) -->
        <g class="sc-sonos-unit left">
          <rect x="93" y="53" width="22" height="1.4" rx="0.7" fill="#090b10"/>
          <rect x="90.5" y="38.5" width="27" height="14.8" rx="4.2" fill="url(#sonos-bezel-${uid})" class="sc-arch-stroke"/>
          <line x1="94" y1="39.4" x2="114" y2="39.4" class="sc-spec-line"/>
          <rect x="99" y="38.7" width="10" height="1.5" rx="0.7" fill="#181d27"/>
          <rect x="92.5" y="41" width="23" height="10.4" rx="2.8" fill="url(#sonos-grille-${uid})" stroke="rgba(226,232,240,0.16)" stroke-width="0.55"/>
          <circle class="sc-sonos-driver" cx="98.2" cy="46.2" r="3.1"/>
          <circle class="sc-sonos-driver" cx="109.8" cy="46.2" r="3.1"/>
          <circle class="sc-sonos-tweeter" cx="104" cy="46.2" r="1.5"/>
          <rect x="101.6" y="50.1" width="4.8" height="0.9" rx="0.45" fill="rgba(226,232,240,0.34)"/>
          <circle class="sc-sonos-led" cx="104" cy="39.5" r="0.85"/>
          <!-- Silky Concentric Stereo Ripples Radiating Inward -->
          <path class="sc-srip r1" d="M119.5,42.5 Q123.5,46 119.5,49.5"/>
          <path class="sc-srip r2" d="M122.5,39.5 Q128.5,46 122.5,52.5"/>
          <path class="sc-srip r3" d="M125.5,36.5 Q133.5,46 125.5,55.5"/>
        </g>

        <!-- Right Sonos Play:5 Gen 1 (x=198.5..225.5, y=38.5..54) -->
        <g class="sc-sonos-unit right">
          <rect x="201" y="53" width="22" height="1.4" rx="0.7" fill="#090b10"/>
          <rect x="198.5" y="38.5" width="27" height="14.8" rx="4.2" fill="url(#sonos-bezel-${uid})" class="sc-arch-stroke"/>
          <line x1="202" y1="39.4" x2="222" y2="39.4" class="sc-spec-line"/>
          <rect x="207" y="38.7" width="10" height="1.5" rx="0.7" fill="#181d27"/>
          <rect x="200.5" y="41" width="23" height="10.4" rx="2.8" fill="url(#sonos-grille-${uid})" stroke="rgba(226,232,240,0.16)" stroke-width="0.55"/>
          <circle class="sc-sonos-driver" cx="206.2" cy="46.2" r="3.1"/>
          <circle class="sc-sonos-driver" cx="217.8" cy="46.2" r="3.1"/>
          <circle class="sc-sonos-tweeter" cx="212" cy="46.2" r="1.5"/>
          <rect x="209.6" y="50.1" width="4.8" height="0.9" rx="0.45" fill="rgba(226,232,240,0.34)"/>
          <circle class="sc-sonos-led" cx="212" cy="39.5" r="0.85"/>
          <!-- Silky Concentric Stereo Ripples Radiating Inward -->
          <path class="sc-srip r1" d="M196.5,42.5 Q192.5,46 196.5,49.5"/>
          <path class="sc-srip r2" d="M193.5,39.5 Q187.5,46 193.5,52.5"/>
          <path class="sc-srip r3" d="M190.5,36.5 Q182.5,46 190.5,55.5"/>
        </g>
      </g>

      <!-- Architectural Dining Table & Chairs in Foreground -->
      <ellipse cx="158" cy="123" rx="62" ry="5.5" fill="url(#ao-${uid})"/>
      <rect x="106" y="99" width="104" height="5.5" rx="2.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <line x1="110" y1="100.2" x2="206" y2="100.2" class="sc-spec-line"/>
      <line x1="115" y1="104.5" x2="115" y2="122" class="sc-furn-stroke"/>
      <line x1="201" y1="104.5" x2="201" y2="122" class="sc-furn-stroke"/>
      <rect x="120" y="106" width="17" height="15" rx="3" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <rect x="149.5" y="106" width="17" height="15" rx="3" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <rect x="179" y="106" width="17" height="15" rx="3" fill="url(#mat-${uid})" class="sc-arch-stroke"/>

      <!-- Twin White Louis Poulsen PH 5 Pendants Hanging Low Over the Dining Table -->
      <g class="sc-dining-pendants sc-ph5-pair">
        ${[132, 184].map((px) => `
        <g class="sc-pendant sc-ph5">
          <!-- Downward Light Cone & Soft Tabletop Spill -->
          <polygon class="sc-pendant-cone" points="${px - 10},78 ${px + 10},78 ${px + 25},101 ${px - 25},101" fill="url(#pendantcone-${uid})"/>
          <ellipse class="sc-pendant-cone" cx="${px}" cy="100" rx="21" ry="3.2" fill="url(#pendantcone-${uid})"/>
          <!-- White Fabric Suspension Cord -->
          <line x1="${px}" y1="0" x2="${px}" y2="65.5" class="sc-ph5-cord"/>
          <!-- Iconic PH 5 Multi-Tier White Layered Shades -->
          <!-- 1. Top Trumpet Collar -->
          <path class="sc-ph5-shade top" d="M${px - 1.8},65.2 L${px + 1.8},65.2 L${px + 4.4},69.4 L${px - 4.4},69.4 Z"/>
          <!-- 2. Upper Curved Crown -->
          <path class="sc-ph5-shade upper" d="M${px - 6.2},69.4 Q${px},67.6 ${px + 6.2},69.4 L${px + 10.6},72.8 L${px - 10.6},72.8 Z"/>
          <!-- 3. Signature Wide Aerodynamic Main Shade -->
          <path class="sc-ph5-shade main" d="M${px - 13.6},74.8 Q${px},70.6 ${px + 13.6},74.8 Q${px + 12.6},76.8 ${px + 9.4},76.8 L${px - 9.4},76.8 Q${px - 12.6},76.8 ${px - 13.6},74.8 Z"/>
          <!-- 4. Recessed Inner PH 5 Glow Slot Between Tiers -->
          <rect class="sc-ph5-slot" x="${px - 8.6}" y="76.3" width="17.2" height="1.5" rx="0.7"/>
          <!-- 5. Middle Flared Reflector Shade -->
          <path class="sc-ph5-shade mid" d="M${px - 8.2},77.4 L${px + 8.2},77.4 L${px + 6.6},79.4 L${px - 6.6},79.4 Z"/>
          <!-- 6. Lower Diffuser Bowl & Glowing Bottom Rim -->
          <ellipse class="sc-pendant-bulb" cx="${px}" cy="79.9" rx="5.4" ry="1.3"/>
          <path class="sc-ph5-shade bot" d="M${px - 4.4},79.6 L${px + 4.4},79.6 Q${px},81.5 ${px - 4.4},79.6 Z"/>
        </g>`).join("")}
      </g>
    `;
  } else if (kind === "garage") {
    body = `
      <!-- Wall-Mounted Network Patch Rack / Krydsfelt Between Overhead Studio Speakers -->
      ${networkRack(140, 20)}

      <!-- Triple-Monitor Workstation Desk with Behind-Desk Ambient LED & Overhead Studio Speakers -->
      <g class="sc-pc">
        <!-- Ambient LED Strip & Upward Wall Glow Behind the Desk (strip zone -> --z-strip-rgb) -->
        <g class="sc-desk-backlight">
          <polygon class="sc-strip-wash" points="82,91 236,91 244,60 74,60" fill="url(#backwash-${uid})"/>
          <ellipse class="sc-strip-wash" cx="159" cy="95" rx="76" ry="9" fill="url(#stripglow-${uid})"/>
          <line x1="82" y1="90.6" x2="236" y2="90.6" class="sc-ledstrip sc-zone-strip"/>
        </g>
        <!-- Soft Wall & Desk Ambilight Glow when PC is On -->
        <ellipse class="sc-pc-glow" cx="159" cy="68" rx="82" ry="30" fill="url(#tvambi-${uid})"/>

        <!-- Left Overhead Wall Shelf + Studio Monitor Speaker -->
        <g class="sc-spk">
          <rect x="85" y="42" width="27" height="2.8" rx="1.2" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
          <rect x="91" y="21" width="15" height="21" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <circle cx="98.5" cy="27" r="2.2" fill="#10141e" stroke="rgba(226,232,240,0.34)" stroke-width="0.7"/>
          <circle cx="98.5" cy="35" r="4.3" fill="#0d111a" stroke="rgba(216,183,122,0.52)" stroke-width="0.85"/>
          <circle cx="98.5" cy="35" r="1.4" fill="rgba(216,183,122,0.45)"/>
          <circle class="sc-spk-led" cx="103.5" cy="23.4" r="0.9"/>
        </g>

        <!-- Right Overhead Wall Shelf + Studio Monitor Speaker -->
        <g class="sc-spk">
          <rect x="206" y="42" width="27" height="2.8" rx="1.2" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
          <rect x="212" y="21" width="15" height="21" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <circle cx="219.5" cy="27" r="2.2" fill="#10141e" stroke="rgba(226,232,240,0.34)" stroke-width="0.7"/>
          <circle cx="219.5" cy="35" r="4.3" fill="#0d111a" stroke="rgba(216,183,122,0.52)" stroke-width="0.85"/>
          <circle cx="219.5" cy="35" r="1.4" fill="rgba(216,183,122,0.45)"/>
          <circle class="sc-spk-led" cx="224.5" cy="23.4" r="0.9"/>
        </g>

        <!-- Left Vertical Monitor (Portrait) -->
        <g class="sc-mon sc-mon-left">
          <rect x="97" y="84" width="3.5" height="8" rx="1" fill="url(#metal-${uid})"/>
          <rect x="87" y="47" width="23" height="39" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <rect x="89" y="49" width="19" height="35" rx="1.5" class="sc-pc-screen"/>
          <g class="sc-pc-ui">
            <rect x="89" y="49" width="19" height="4" rx="1" fill="#162238"/>
            <circle cx="91.5" cy="51" r="0.8" fill="#f87171"/>
            <circle cx="94" cy="51" r="0.8" fill="#fbbf24"/>
            <circle cx="96.5" cy="51" r="0.8" fill="#34d399"/>
            <rect x="91" y="55" width="12" height="1.8" rx="0.8" fill="#38bdf8" opacity="0.88"/>
            <rect x="91" y="58.5" width="15" height="1.5" rx="0.7" fill="#94a3b8" opacity="0.58"/>
            <rect x="91" y="61.5" width="10" height="1.5" rx="0.7" fill="#a78bfa" opacity="0.75"/>
            <rect x="91" y="65" width="15" height="6" rx="1.2" fill="#112036" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="0.6"/>
            <polyline points="92.5,69.5 95.5,68 98.5,69 101.5,66.8 104.5,67.5" fill="none" stroke="#34d399" stroke-width="0.9" stroke-linecap="round"/>
            <rect x="91" y="73" width="15" height="1.5" rx="0.7" fill="#d8b77a" opacity="0.75"/>
            <rect x="91" y="76" width="11" height="1.5" rx="0.7" fill="#94a3b8" opacity="0.5"/>
            <rect x="91" y="79" width="13" height="1.5" rx="0.7" fill="#38bdf8" opacity="0.65"/>
          </g>
          <polygon points="89,49 101,49 93,84 89,84" fill="url(#glare-${uid})" pointer-events="none"/>
        </g>

        <!-- Center Horizontal Widescreen Monitor (Live Miniature Home Assistant Dashboard) -->
        <g class="sc-mon sc-mon-center">
          <rect x="155" y="84" width="8" height="8" rx="1" fill="url(#metal-${uid})"/>
          <rect x="146" y="90.5" width="26" height="2" rx="1" fill="url(#matHi-${uid})"/>
          <rect x="114" y="51" width="90" height="35" rx="3" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <rect x="116.5" y="53.5" width="85" height="30" rx="1.6" class="sc-pc-screen"/>
          <g class="sc-pc-ui sc-pc-ha">
            <!-- HA Sidebar -->
            <rect x="116.5" y="53.5" width="9.5" height="30" rx="1" fill="#0d1524"/>
            <path d="M121.25,56.2 L124.2,58.6 L124.2,61.2 L118.3,61.2 L118.3,58.6 Z" fill="#18bcf2"/>
            <rect x="119.2" y="64" width="4" height="1.5" rx="0.7" fill="#38bdf8" opacity="0.9"/>
            <rect x="119.2" y="67.5" width="4" height="1.5" rx="0.7" fill="#64748b" opacity="0.65"/>
            <rect x="119.2" y="71" width="4" height="1.5" rx="0.7" fill="#64748b" opacity="0.65"/>
            <rect x="119.2" y="74.5" width="4" height="1.5" rx="0.7" fill="#d8b77a" opacity="0.7"/>
            <!-- HA Top Header Bar -->
            <rect x="128" y="55" width="71.5" height="5.5" rx="1.4" fill="#131e33"/>
            <rect x="130" y="56.8" width="16" height="2" rx="0.9" fill="#e2e8f0" opacity="0.88"/>
            <rect x="176" y="56.4" width="11" height="2.8" rx="1.2" fill="#38bdf8" opacity="0.32"/>
            <rect x="189" y="56.4" width="8.5" height="2.8" rx="1.2" fill="#d8b77a" opacity="0.45"/>
            <!-- HA Card 1: Rooms / Lights -->
            <rect x="128" y="62.2" width="34.5" height="9.2" rx="1.6" fill="#131c2e" stroke="rgba(255,255,255,0.08)" stroke-width="0.5"/>
            <circle cx="132" cy="66.8" r="1.8" fill="#fbbf24"/>
            <rect x="135.5" y="64.8" width="14" height="1.6" rx="0.7" fill="#e2e8f0" opacity="0.8"/>
            <rect x="135.5" y="67.8" width="22" height="1.8" rx="0.8" fill="#fbbf24" opacity="0.55"/>
            <!-- HA Card 2: Electricity Price Bars -->
            <rect x="164.5" y="62.2" width="35" height="9.2" rx="1.6" fill="#131c2e" stroke="rgba(255,255,255,0.08)" stroke-width="0.5"/>
            <rect x="167.5" y="67.5" width="3" height="2.8" rx="0.5" fill="#34d399"/>
            <rect x="172" y="66.2" width="3" height="4.1" rx="0.5" fill="#34d399"/>
            <rect x="176.5" y="64.6" width="3" height="5.7" rx="0.5" fill="#38bdf8"/>
            <rect x="181" y="65.6" width="3" height="4.7" rx="0.5" fill="#38bdf8"/>
            <rect x="185.5" y="66.8" width="3" height="3.5" rx="0.5" fill="#fbbf24"/>
            <rect x="190" y="65.2" width="3" height="5.1" rx="0.5" fill="#f59e0b"/>
            <rect x="194.5" y="67.2" width="3" height="3.1" rx="0.5" fill="#34d399"/>
            <!-- HA Card 3: Front Status Rings (Hus / Bil / Vent) -->
            <rect x="128" y="73" width="34.5" height="9.2" rx="1.6" fill="#131c2e" stroke="rgba(255,255,255,0.08)" stroke-width="0.5"/>
            <circle cx="134.5" cy="77.6" r="2.7" fill="none" stroke="#38bdf8" stroke-width="1.1"/>
            <circle cx="145.2" cy="77.6" r="2.7" fill="none" stroke="#20e3a2" stroke-width="1.1"/>
            <circle cx="155.9" cy="77.6" r="2.7" fill="none" stroke="#d8b77a" stroke-width="1.1"/>
            <!-- HA Card 4: Climate & Energy Sparkline -->
            <rect x="164.5" y="73" width="35" height="9.2" rx="1.6" fill="#131c2e" stroke="rgba(255,255,255,0.08)" stroke-width="0.5"/>
            <polyline class="sc-pc-spark" points="167,80.2 172,78.4 177,79.2 182,76.4 187,77.1 192,75.2 197,76.2" fill="none" stroke="#38bdf8" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <polygon points="116.5,53.5 156,53.5 138,83.5 116.5,83.5" fill="url(#glare-${uid})" pointer-events="none"/>
        </g>

        <!-- Right Vertical Monitor (Portrait Browser) -->
        <g class="sc-mon sc-mon-right">
          <rect x="217.5" y="84" width="3.5" height="8" rx="1" fill="url(#metal-${uid})"/>
          <rect x="208" y="47" width="23" height="39" rx="2.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <rect x="210" y="49" width="19" height="35" rx="1.5" class="sc-pc-screen"/>
          <g class="sc-pc-ui">
            <rect x="210" y="49" width="19" height="4" rx="1" fill="#162238"/>
            <rect x="212" y="50.3" width="13" height="1.4" rx="0.7" fill="#38bdf8" opacity="0.55"/>
            <rect x="212" y="55" width="15" height="7" rx="1.2" fill="#142138"/>
            <rect x="213.5" y="56.8" width="9" height="1.5" rx="0.7" fill="#e2e8f0" opacity="0.78"/>
            <rect x="213.5" y="59.4" width="12" height="1.3" rx="0.6" fill="#38bdf8" opacity="0.58"/>
            <rect x="212" y="64" width="15" height="7.5" rx="1.2" fill="#142138"/>
            <rect x="213.5" y="65.8" width="11" height="1.5" rx="0.7" fill="#d8b77a" opacity="0.78"/>
            <rect x="213.5" y="68.5" width="8" height="1.3" rx="0.6" fill="#94a3b8" opacity="0.55"/>
            <rect x="212" y="73.5" width="15" height="8.5" rx="1.2" fill="#142138"/>
            <circle cx="215" cy="77.8" r="1.5" fill="#34d399"/>
            <rect x="218" y="76.5" width="7.5" height="1.4" rx="0.6" fill="#e2e8f0" opacity="0.7"/>
            <rect x="218" y="79" width="5.5" height="1.2" rx="0.6" fill="#94a3b8" opacity="0.48"/>
          </g>
          <polygon points="210,49 222,49 214,84 210,84" fill="url(#glare-${uid})" pointer-events="none"/>
        </g>

        <!-- Architectural Workstation Desk + Backlit Keyboard & Mouse -->
        <ellipse cx="159" cy="116" rx="74" ry="5.5" fill="url(#ao-${uid})"/>
        <rect x="86" y="95" width="4.5" height="19" rx="1.5" fill="url(#metal-${uid})"/>
        <rect x="227.5" y="95" width="4.5" height="19" rx="1.5" fill="url(#metal-${uid})"/>
        <rect x="80" y="91" width="158" height="4.8" rx="2.2" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <line x1="84" y1="92.2" x2="234" y2="92.2" class="sc-spec-line"/>
        <rect class="sc-pc-desk-bounce" x="92" y="91.4" width="134" height="3.2" rx="1.5" fill="url(#tvambi-${uid})"/>
        <rect x="139" y="89.4" width="38" height="2" rx="0.8" fill="url(#metal-${uid})" class="sc-kb-glow"/>
        <rect x="183" y="89.4" width="7.5" height="2" rx="0.9" fill="url(#metal-${uid})"/>
      </g>

      <!-- Workbench with Enclosed 3D Printer Above & Robot Vacuum Station Parked Underneath -->
      <g class="sc-printer">
        <rect x="251" y="84" width="3.2" height="29" rx="1.2" fill="url(#metal-${uid})"/>
        <rect x="290.8" y="84" width="3.2" height="29" rx="1.2" fill="url(#metal-${uid})"/>
        <rect x="249" y="81.5" width="47" height="3.6" rx="1.4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <line x1="251" y1="82.4" x2="294" y2="82.4" class="sc-spec-line"/>
        <rect x="254" y="44" width="37" height="37.5" rx="4" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <line x1="258" y1="45.3" x2="287" y2="45.3" class="sc-spec-line"/>
        <rect x="258.5" y="50" width="28" height="24" rx="2.2" class="sc-firebox"/>
        <polygon points="258.5,50 274,50 265,74 258.5,74" fill="url(#glare-${uid})"/>
        <line x1="260.5" y1="59.5" x2="284.5" y2="59.5" class="sc-line"/>
        <rect class="sc-printhead" x="265" y="56.5" width="7" height="6" rx="1.3"/>
      </g>
      ${robotVacuum(272.5, true)}
    `;
  } else if (kind === "bedroom") {
    body = `
      <!-- Sculpted Ceiling Fan with Dual 3D Rotating Blades, Motion Disc & Downward Breeze -->
      <g class="sc-cfan">
        <line x1="160" y1="0" x2="160" y2="21" class="sc-furn-stroke"/>
        <ellipse class="sc-cfan-blur" cx="160" cy="22" rx="46" ry="5.5" fill="url(#tvambi-${uid})"/>
        <g class="sc-cfan-blades b1" transform="translate(160 22)">
          <ellipse cx="-24" cy="0" rx="22" ry="3.1" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
          <ellipse cx="24" cy="0" rx="22" ry="3.1" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        </g>
        <g class="sc-cfan-blades b2" transform="translate(160 22)">
          <ellipse cx="-21" cy="0.5" rx="19" ry="2.4" fill="url(#mat-${uid})" opacity="0.88"/>
          <ellipse cx="21" cy="0.5" rx="19" ry="2.4" fill="url(#mat-${uid})" opacity="0.88"/>
        </g>
        <ellipse cx="160" cy="22" rx="6.5" ry="3.8" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <circle class="sc-cfan-led" cx="160" cy="22.8" r="1.3"/>
        <path class="sc-cfan-air a1" d="M132,30 Q126,44 132,58" stroke="url(#acg-${uid})"/>
        <path class="sc-cfan-air a2" d="M160,31 Q154,46 160,62" stroke="url(#acg-${uid})"/>
        <path class="sc-cfan-air a3" d="M188,30 Q182,44 188,58" stroke="url(#acg-${uid})"/>
      </g>
      <!-- Bedroom Wall TV with Ambilight Halo (cleanly below card temp-chip) -->
      <g class="sc-tv">
        <ellipse class="sc-tv-ambi" cx="250" cy="80" rx="64" ry="28" fill="url(#tvambi-${uid})"/>
        <rect x="196" y="56" width="108" height="48" rx="4.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <rect x="199" y="59" width="102" height="42" rx="2.5" class="sc-tv-screen"/>
        <polygon points="199,59 246,59 224,101 199,101" fill="url(#glare-${uid})" pointer-events="none"/>
        <circle class="sc-tv-dot" cx="206" cy="68" r="2.4"/>
        <text class="sc-tv-app" x="212" y="70.5"></text>
        <text class="sc-tv-title" x="204" y="83"></text>
        <text class="sc-tv-sub" x="204" y="93"></text>
      </g>
      <!-- Upholstered King Bed with Soft Pillows, Bedside Accent Lamp & Under-Bed LED -->
      <ellipse cx="122" cy="118" rx="68" ry="6.5" fill="url(#ao-${uid})"/>
      <ellipse class="sc-underbed-wash" cx="122" cy="116" rx="68" ry="9" fill="url(#underbedglow-${uid})"/>
      <rect x="64" y="70" width="116" height="30" rx="6" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <rect x="73" y="76" width="44" height="13" rx="4.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <rect x="127" y="76" width="44" height="13" rx="4.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <rect x="60" y="88" width="124" height="24" rx="5.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <line x1="66" y1="90" x2="178" y2="90" class="sc-spec-line"/>
      <line x1="66" y1="113.2" x2="178" y2="113.2" class="sc-ledstrip sc-zone-underbed"/>
      <g class="sc-accent-lamp sc-bedside">
        <circle class="sc-zone-accent" cx="48" cy="94" r="18" fill="url(#accentglow-${uid})"/>
        <rect x="44" y="101" width="8" height="12" rx="1.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <path class="sc-panthella-dome" d="M43.5,99 Q43.5,92.5 48,92.5 Q52.5,92.5 52.5,99 Z" fill="url(#matHi-${uid})"/>
      </g>
    `;
  } else if (kind === "kids") {
    body = `
      <!-- Single Bed with Under-Bed Ambient LED Strip, Hue Go Accent Lamp & Gaming/TV Display -->
      <ellipse cx="127" cy="115" rx="50" ry="5.5" fill="url(#ao-${uid})"/>
      <ellipse class="sc-strip-wash" cx="127" cy="114.5" rx="48" ry="8" fill="url(#stripglow-${uid})"/>
      <rect x="82" y="86" width="90" height="26" rx="5.5" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <rect x="86" y="78" width="26" height="12" rx="4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <line x1="88" y1="88" x2="166" y2="88" class="sc-spec-line"/>
      <line x1="85" y1="112.4" x2="169" y2="112.4" class="sc-ledstrip sc-zone-strip"/>
      <!-- Portable Accent Lamp (Hue Go) Beside the Bed -->
      <g class="sc-accent-lamp sc-huego">
        <circle class="sc-zone-accent" cx="182" cy="107" r="16" fill="url(#accentglow-${uid})"/>
        <path class="sc-panthella-dome" d="M177,111 Q177,104 182,104 Q187,104 187,111 Z" fill="url(#matHi-${uid})"/>
        <ellipse cx="182" cy="111.3" rx="5" ry="1.1" fill="url(#metal-${uid})"/>
      </g>
      <g class="sc-tv">
        <ellipse class="sc-tv-ambi" cx="247" cy="80" rx="64" ry="28" fill="url(#tvambi-${uid})"/>
        <rect x="192" y="56" width="110" height="48" rx="4.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <rect x="195" y="59" width="104" height="42" rx="2.5" class="sc-tv-screen"/>
        <polygon points="195,59 244,59 220,101 195,101" fill="url(#glare-${uid})" pointer-events="none"/>
        <circle class="sc-tv-dot" cx="202" cy="68" r="2.4"/>
        <text class="sc-tv-app" x="208" y="70.5"></text>
        <text class="sc-tv-title" x="200" y="83"></text>
        <text class="sc-tv-sub" x="200" y="93"></text>
        <rect x="202" y="106" width="90" height="8" rx="2.5" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      </g>
    `;
  } else if (kind === "bath") {
    body = `
      <!-- Corner Spa Bathtub (Left Corner) with Curved Front, Water Glow & Zone-Reactive Tub LED -->
      <g class="sc-spa">
        <ellipse cx="58" cy="115" rx="42" ry="5.5" fill="url(#ao-${uid})"/>
        <!-- Corner Chrome Mixer Tap -->
        <path d="M31,80 L31,73 Q31,70 35,70 L39,70" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round"/>
        <!-- Outer Corner Spa Shell (curved corner apron) -->
        <path d="M20,84 L82,80 Q98,81 98,90 L96,109 Q95,113 88,113 L24,113 Q20,113 20,109 Z" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <!-- Top Spa Rim + Curved Inner Water Basin -->
        <path d="M20,84 L82,80 Q98,81 98,89 Q92,94 64,95 L20,94 Z" fill="url(#mat-${uid})" stroke="rgba(255,255,255,0.22)" stroke-width="0.7"/>
        <path class="sc-spa-water" d="M25,85.5 L78,82.4 Q91,83.2 91,88.2 Q85,91.8 62,92.4 L25,91.6 Z"/>
        <!-- Subtle Spa Hydro-Jet Ripples -->
        <ellipse class="sc-spa-jet j1" cx="44" cy="87.8" rx="6" ry="1.4"/>
        <ellipse class="sc-spa-jet j2" cx="68" cy="87.2" rx="7" ry="1.5"/>
        <!-- Soft Bath-Tub Light Glow + Under-Spa Floor Wash & LED Strip (strip zone -> --z-strip & --z-strip-rgb) -->
        <ellipse class="sc-spa-light sc-zone-strip" cx="58" cy="88" rx="34" ry="11" fill="url(#spaglow-${uid})"/>
        <ellipse class="sc-spa-under sc-zone-strip" cx="56" cy="114.5" rx="40" ry="7" fill="url(#spaglow-${uid})"/>
        <path class="sc-ledstrip sc-zone-strip" d="M23,112.5 L90,112.5" fill="none"/>
        <!-- Front Apron Specular Highlight -->
        <path d="M24,95.5 Q62,96.5 93,92.5" fill="none" class="sc-spec-line"/>
        <!-- Gentle Spa Steam when Humid -->
        <g class="sc-steam">
          <path class="st1" d="M40,81 Q36,70 42,60"/>
          <path class="st2" d="M62,79 Q58,67 64,56"/>
        </g>
      </g>

      <!-- Architectural Mirror Flanked by Twin Up/Down Wall Sconces, Basin & Floating Vanity (Center-Left) -->
      <g class="sc-vanity">
        <!-- Left & Right Up/Down Wall Sconces (mirror zone -> --z-mirror & --z-mirror-rgb) -->
        ${[114, 186].map((cx, i) => `
        <g class="sc-sconce ${i === 0 ? "left" : "right"}">
          <ellipse class="sc-sconce-halo" cx="${cx}" cy="51" rx="14" ry="26" fill="url(#sconce-halo-${uid})"/>
          <polygon class="sc-sconce-up" points="${cx - 2.4},45.2 ${cx + 2.4},45.2 ${cx + 12.5},14.5 ${cx - 12.5},14.5" fill="url(#sconce-up-${uid})"/>
          <polygon class="sc-sconce-up core" points="${cx - 1.5},45.2 ${cx + 1.5},45.2 ${cx + 6.2},20.5 ${cx - 6.2},20.5" fill="url(#sconce-up-${uid})"/>
          <polygon class="sc-sconce-dn" points="${cx - 2.4},56.8 ${cx + 2.4},56.8 ${cx + 12.5},84 ${cx - 12.5},84" fill="url(#sconce-dn-${uid})"/>
          <polygon class="sc-sconce-dn core" points="${cx - 1.5},56.8 ${cx + 1.5},56.8 ${cx + 6.2},78.5 ${cx - 6.2},78.5" fill="url(#sconce-dn-${uid})"/>
          <rect x="${cx - 2.7}" y="45" width="5.4" height="12" rx="1.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
          <line x1="${cx - 2.1}" y1="51" x2="${cx + 2.1}" y2="51" stroke="rgba(226,232,240,0.22)" stroke-width="0.65"/>
          <ellipse class="sc-sconce-bulb top" cx="${cx}" cy="45.2" rx="2.2" ry="0.95"/>
          <ellipse class="sc-sconce-bulb bot" cx="${cx}" cy="56.8" rx="2.2" ry="0.95"/>
        </g>`).join("")}
        <!-- Unlit Clean Architectural Mirror -->
        <rect x="124" y="33" width="52" height="36" rx="6.5" fill="url(#glass-${uid})" class="sc-mirror-plain"/>
        <polygon points="126.5,34.5 151,34.5 138,67.5 126.5,67.5" fill="url(#glare-${uid})"/>
        <!-- Chrome Basin Faucet & Countertop Sink -->
        <path d="M150,79 L150,73.5 Q150,71.5 153,71.5 L155,71.5" fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/>
        <rect x="137" y="77.5" width="26" height="3.2" rx="1.5" fill="#cbd5e1" opacity="0.82"/>
        <!-- Floating Vanity Cabinet -->
        <ellipse cx="150" cy="112" rx="38" ry="4.5" fill="url(#ao-${uid})"/>
        <rect x="115" y="80" width="70" height="24" rx="3.8" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
        <line x1="118" y1="81.2" x2="182" y2="81.2" class="sc-spec-line"/>
        <line x1="117" y1="92" x2="183" y2="92" stroke="rgba(255,255,255,0.08)" stroke-width="0.7"/>
        <line x1="143" y1="86" x2="157" y2="86" stroke="rgba(226,232,240,0.28)" stroke-width="1" stroke-linecap="round"/>
        <line x1="143" y1="98" x2="157" y2="98" stroke="rgba(226,232,240,0.28)" stroke-width="1" stroke-linecap="round"/>
      </g>

      <!-- Wall-Hung Modern Toilet with Concealed Flush Plate (Center-Right) -->
      <g class="sc-toilet">
        <!-- Recessed Dual-Flush Wall Plate -->
        <rect x="204" y="68" width="14" height="8" rx="1.4" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="206.5" y="70.2" width="3.5" height="3.6" rx="0.7" fill="rgba(226,232,240,0.34)"/>
        <rect x="211.2" y="70.2" width="4.4" height="3.6" rx="0.7" fill="rgba(226,232,240,0.26)"/>
        <!-- Wall-Hung Ceramic Bowl & Soft Seat Lid -->
        <ellipse cx="211" cy="112.5" rx="13" ry="3.4" fill="url(#ao-${uid})"/>
        <path d="M199,86 L223,86 L221.5,99 Q220.5,105.5 211,105.5 Q201.5,105.5 200.5,99 Z" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <rect x="198" y="83.5" width="26" height="3.2" rx="1.6" fill="#cbd5e1" opacity="0.78"/>
        <line x1="200.5" y1="84.4" x2="221.5" y2="84.4" class="sc-spec-line"/>
      </g>

      <!-- Walk-In Glass Shower Niche with Overhead Rain Shower & Steam (Right) -->
      <g class="sc-shower">
        <!-- Shower Floor Tray & Linear Drain -->
        <rect x="237" y="109.5" width="58" height="3.8" rx="1.2" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <line x1="254" y1="111.2" x2="282" y2="111.2" stroke="rgba(226,232,240,0.34)" stroke-width="1" stroke-linecap="round"/>
        <!-- Overhead Rain Showerhead & Wall Mixer Bar -->
        <line x1="266" y1="38" x2="266" y2="43.5" stroke="#94a3b8" stroke-width="1.4"/>
        <rect x="256" y="43.5" width="20" height="2.4" rx="1.2" fill="#cbd5e1" opacity="0.82"/>
        <line x1="284" y1="54" x2="284" y2="84" stroke="rgba(148,163,184,0.52)" stroke-width="1.1"/>
        <rect x="280.5" y="75" width="7" height="3.2" rx="1.1" fill="#94a3b8"/>
        <!-- Rain Shower Water Streams (active when humid) -->
        <g class="sc-shower-rain">
          <line class="sr1" x1="259" y1="48" x2="259" y2="106"/>
          <line class="sr2" x1="264" y1="48" x2="264" y2="106"/>
          <line class="sr3" x1="269" y1="48" x2="269" y2="106"/>
          <line class="sr4" x1="274" y1="48" x2="274" y2="106"/>
        </g>
        <!-- Framed Smoked-Glass Shower Screen -->
        <rect x="237" y="38" width="58" height="72" rx="2" fill="rgba(125, 211, 252, 0.05)" stroke="rgba(226,232,240,0.22)" stroke-width="0.9"/>
        <line x1="237" y1="38" x2="237" y2="113" stroke="#475569" stroke-width="1.8"/>
        <polygon points="238,39 264,39 248,109 238,109" fill="url(#glare-${uid})" pointer-events="none"/>
        <!-- Shower Steam when Humid -->
        <g class="sc-steam">
          <path class="st1" d="M252,96 Q247,80 254,64"/>
          <path class="st2" d="M266,98 Q261,78 268,60"/>
          <path class="st3" d="M280,94 Q275,80 282,66"/>
        </g>
      </g>
    `;
  } else if (kind === "utility") {
    body = `
      <!-- Wall-Mounted Network Patch Rack / Krydsfelt Above Washer -->
      ${networkRack(90, 16)}

      <!-- Live Miniature Studio Washer & Dryer (each animates independently when running!) -->
      <ellipse cx="146" cy="118" rx="64" ry="5.8" fill="url(#ao-${uid})"/>
      <g class="sc-mini-slot" data-ap-slot="washer" data-x="86" data-y="48" data-w="58" data-h="70" data-uid="${uid}-w"></g>
      <g class="sc-mini-slot" data-ap-slot="dryer" data-x="148" data-y="48" data-w="58" data-h="70" data-uid="${uid}-d"></g>

      <!-- Utility Countertop with Anova Precision Combi Steam Oven Above & Robot Vacuum Underneath -->
      <g class="sc-oven">
        <!-- Countertop Workbench -->
        <rect x="218" y="84" width="3.2" height="30" rx="1.2" fill="url(#metal-${uid})"/>
        <rect x="286.8" y="84" width="3.2" height="30" rx="1.2" fill="url(#metal-${uid})"/>
        <rect x="215" y="81" width="78" height="3.8" rx="1.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
        <line x1="217" y1="82" x2="291" y2="82" class="sc-spec-line"/>
        <!-- Soft Ambient Heat Aura Around Oven when Cooking -->
        <ellipse class="sc-oven-aura" cx="254" cy="65" rx="36" ry="20" fill="url(#fireglow-${uid})"/>
        <!-- Anova Precision Oven Matte Obsidian Chassis (x=224..284, y=48..81) -->
        <rect x="224" y="48" width="60" height="33" rx="3.4" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
        <line x1="227" y1="49.2" x2="281" y2="49.2" class="sc-spec-line"/>
        <!-- Top Steam Vent Slot -->
        <rect x="235" y="47.4" width="18" height="1.2" rx="0.6" fill="#0d111a"/>
        <!-- Signature Right-Side Transparent Water Tank with Blue Water Level -->
        <rect x="275.5" y="51.5" width="6.2" height="26.5" rx="1.5" fill="rgba(56,189,248,0.12)" stroke="rgba(125,211,252,0.34)" stroke-width="0.65"/>
        <rect x="276.4" y="59" width="4.4" height="18.2" rx="0.9" fill="rgba(56,189,248,0.44)"/>
        <circle class="sc-oven-bub b1" cx="278.2" cy="72" r="0.7"/>
        <circle class="sc-oven-bub b2" cx="279.3" cy="66" r="0.65"/>
        <!-- Brushed-Steel Touch-Control Door Handle Bar & Micro Display -->
        <rect x="228.5" y="51.5" width="43.5" height="2.8" rx="1.2" fill="url(#sonos-bezel-${uid})"/>
        <circle class="sc-oven-led" cx="268.2" cy="52.9" r="0.8"/>
        <rect x="256" y="52.3" width="9.5" height="1.2" rx="0.5" fill="rgba(226,232,240,0.38)"/>
        <!-- Wide Glass Oven Door & Interior Cavity -->
        <rect x="228.5" y="55.5" width="43.5" height="22.5" rx="2.2" class="sc-oven-glass"/>
        <ellipse class="sc-oven-glow" cx="250" cy="66.5" rx="19" ry="9.5" fill="url(#fireglow-${uid})"/>
        <!-- Upper Heating Element Coil -->
        <line class="sc-oven-coil" x1="232.5" y1="58" x2="268" y2="58"/>
        <!-- Rear Convection Fan Turbine (spins when active) -->
        <g class="sc-oven-fan" transform="translate(250.2 66.8)">
          <circle r="5" fill="none" stroke="rgba(226,232,240,0.18)" stroke-width="0.65"/>
          <line x1="-4.1" y1="0" x2="4.1" y2="0" stroke="rgba(226,232,240,0.42)" stroke-width="1" stroke-linecap="round"/>
          <line x1="0" y1="-4.1" x2="0" y2="4.1" stroke="rgba(226,232,240,0.42)" stroke-width="1" stroke-linecap="round"/>
        </g>
        <!-- Interior Wire Racks -->
        <line x1="231" y1="64.5" x2="269.5" y2="64.5" stroke="rgba(226,232,240,0.22)" stroke-width="0.7"/>
        <line x1="231" y1="71.8" x2="269.5" y2="71.8" stroke="rgba(226,232,240,0.22)" stroke-width="0.7"/>
        <!-- Steam Wisps Inside Cavity & Vent (active when steaming) -->
        <g class="sc-oven-steam">
          <path class="os1" d="M239,74 Q236,66 240,59"/>
          <path class="os2" d="M250,74 Q247,65 251,58"/>
          <path class="os3" d="M261,74 Q258,66 262,59"/>
          <path class="os4" d="M244,47 Q241,41 245,36"/>
        </g>
        <polygon points="229,56 248,56 239,77.5 229,77.5" fill="url(#glare-${uid})" pointer-events="none"/>
      </g>
      ${robotVacuum(254, true)}
    `;
  } else if (kind === "office") {
    body = `
      <!-- Architect Desk + Ultrawide Monitor + Desk Lamp (accent zone, ceiling stays OFF in ambient mode!) -->
      <ellipse cx="163" cy="118" rx="64" ry="5.5" fill="url(#ao-${uid})"/>
      <rect x="104" y="84" width="118" height="7.5" rx="2.5" fill="url(#matHi-${uid})" class="sc-arch-stroke"/>
      <line x1="108" y1="85.2" x2="218" y2="85.2" class="sc-spec-line"/>
      <line x1="112" y1="91.5" x2="112" y2="116" class="sc-furn-stroke"/>
      <line x1="214" y1="91.5" x2="214" y2="116" class="sc-furn-stroke"/>
      <rect x="130" y="46" width="64" height="34" rx="3.5" fill="url(#metal-${uid})" class="sc-arch-stroke"/>
      <rect x="133" y="49" width="58" height="28" rx="2" class="sc-tv-screen"/>
      <polygon points="133,49 162,49 148,77 133,77" fill="url(#glare-${uid})"/>
      <line x1="162" y1="80" x2="162" y2="84" class="sc-furn-stroke"/>
      <g class="sc-accent-lamp sc-desk-lamp">
        <circle class="sc-zone-accent" cx="114" cy="70" r="24" fill="url(#accentglow-${uid})"/>
        <polygon class="sc-desk-cone" points="108.5,72 119.5,72 130,84.5 98,84.5" fill="url(#deskcone-${uid})"/>
        <line x1="114" y1="72" x2="114" y2="84" class="sc-furn-stroke"/>
        <ellipse cx="114" cy="83.8" rx="5.5" ry="1.2" fill="url(#metal-${uid})"/>
        <path class="sc-panthella-dome" d="M107,72 Q114,62.5 121,72 Z" fill="url(#matHi-${uid})"/>
        <ellipse class="sc-panthella-under" cx="114" cy="72.4" rx="5.6" ry="1.3"/>
      </g>
    `;
  } else {
    // WC
    body = `
      <rect x="132" y="30" width="56" height="44" rx="12" fill="url(#glass-${uid})" class="sc-mirror"/>
      <polygon points="136,32 162,32 148,72 136,72" fill="url(#glare-${uid})"/>
      <ellipse cx="160" cy="115" rx="28" ry="4.5" fill="url(#ao-${uid})"/>
      <rect x="138" y="84" width="44" height="28" rx="6" fill="url(#mat-${uid})" class="sc-arch-stroke"/>
      <line x1="143" y1="85.5" x2="177" y2="85.5" class="sc-spec-line"/>
    `;
  }

  return roomFrame(uid, body, { hasAc, hasRad, hasFloorHeat, hasWindow: kind !== "bath" && kind !== "wc", hasMusicAmbient: kind !== "dining" && kind !== "living", hasBathLights: kind === "bath", hasCeilingFixture: kind !== "dining", fit });
}

/**
 * Animated Thermal Energy Flow Diagram for the Popup Climate Lab
 * Shows live animated energy particles flowing from Heat Pump + Radiator into the Room.
 */
export function buildThermalFlowSvg(ev) {
  const acW = ev.ac?.active && Number.isFinite(ev.ac.outputW) ? Math.round(ev.ac.outputW) : 0;
  const acIn = ev.ac?.active && Number.isFinite(ev.ac.inputW) ? Math.round(ev.ac.inputW) : 0;
  const radW = ev.opt?.outputW || 0;
  const totalW = acW + radW;
  const acActive = Boolean(ev.ac?.active);
  const radActive = radW > 0 || (ev.opt?.valve != null && ev.opt.valve >= 5);

  return `<svg class="tflow-svg" viewBox="0 0 560 116" aria-hidden="true">
    <!-- Source 1: Heat Pump -->
    <g class="tf-node ${acActive ? "on" : ""}">
      <rect x="8" y="10" width="144" height="40" rx="12" class="tf-box"/>
      <text x="22" y="27" class="tf-lbl">VARMEPUMPE</text>
      <text x="22" y="43" class="tf-val">${esc(ev.ac ? (acActive ? `${formatWatts(acW)} (${formatWatts(acIn)} el)` : "Standby") : "Ikke monteret")}</text>
    </g>
    <!-- Source 2: Radiator -->
    <g class="tf-node ${radActive ? "on" : ""}">
      <rect x="8" y="66" width="144" height="40" rx="12" class="tf-box"/>
      <text x="22" y="83" class="tf-lbl">RADIATOR</text>
      <text x="22" y="99" class="tf-val">${esc(ev.opt ? `${ev.opt.valve ?? 0}% · ${formatWatts(radW)}` : "Ingen måler")}</text>
    </g>

    <!-- Animated Flow Conduits -->
    <path class="tf-pipe ${acActive ? "active" : ""}" d="M152,30 C235,30 250,58 340,58"/>
    <path class="tf-pipe ${radActive ? "active" : ""}" d="M152,86 C235,86 250,58 340,58"/>
    ${acActive ? `<path class="tf-pulse ${ev.ac.tone === "cool" ? "cool" : "heat"}" d="M152,30 C235,30 250,58 340,58"/>` : ""}
    ${radActive ? `<path class="tf-pulse heat" d="M152,86 C235,86 250,58 340,58"/>` : ""}

    <!-- Destination: Room Climate Core -->
    <g class="tf-node core ${totalW > 0 ? "on" : ""}">
      <rect x="340" y="22" width="212" height="72" rx="16" class="tf-box"/>
      <text x="358" y="42" class="tf-lbl">RUMKLIMA · ${esc(ev.name.toUpperCase())}</text>
      <text x="358" y="66" class="tf-big">${esc(formatTemp(ev.temp))}°C</text>
      <text x="448" y="64" class="tf-val">${esc(totalW > 0 ? `+${formatWatts(totalW)}` : "I balance")}</text>
      <text x="358" y="83" class="tf-sub">${esc(Number.isFinite(ev.comfortTemp) ? `Føles ${formatTemp(ev.comfortTemp)}° · ` : "")}${esc(Number.isFinite(ev.humidity) ? `Fugt ${Math.round(ev.humidity)}%` : "")}</text>
    </g>
  </svg>`;
}

/**
 * Over-engineered AC Wind-Tunnel Unit Visualization with multi-layer particle airflow.
 */
export function buildAcWindTunnelSvg(ac) {
  const disp = ac.active && Number.isFinite(ac.target)
    ? `${formatTemp(ac.target, 0)}°`
    : (ac.online ? "OFF" : "—");
  const speed = ac.fanMode === "Turbo" || ac.fanMode === "high"
    ? "fast"
    : (ac.fanMode === "Silent" || ac.fanMode === "low" ? "slow" : "med");

  return `<div class="ac-tunnel ${ac.active ? "active" : "off"} tone-${esc(ac.tone)} ${speed}" aria-hidden="true">
    <div class="ac-unit">
      <div class="ac-unit-gloss"></div>
      <div class="ac-unit-tag">VARMEPUMPE</div>
      <div class="ac-unit-led">${esc(disp)}</div>
      <div class="ac-unit-slats"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="ac-unit-flap"></div>
    </div>
    <div class="ac-jets">
      <span class="j1"></span><span class="j2"></span><span class="j3"></span>
      <span class="j4"></span><span class="j5"></span><span class="j6"></span><span class="j7"></span>
    </div>
  </div>`;
}

/**
 * Precision Orbital Thermostat Dial with tick marks, target arc, current needle & comfort dot.
 */
export function buildOrbitalThermostatSvg(currentTemp, targetTemp, isHeating, { min = 14, max = 28 } = {}) {
  const r = 68;
  const cx = 86;
  const cy = 86;
  const circ = 2 * Math.PI * r;
  const sweep = circ * 0.72;
  const curRatio = Number.isFinite(currentTemp) ? clamp((currentTemp - min) / (max - min), 0, 1) : 0;
  const tgtRatio = Number.isFinite(targetTemp) ? clamp((targetTemp - min) / (max - min), 0, 1) : curRatio;
  const fillLen = sweep * tgtRatio;

  const startDeg = 140;
  const curDeg = startDeg + curRatio * 260;
  const rad = (curDeg * Math.PI) / 180;
  const mx = cx + r * Math.cos(rad);
  const my = cy + r * Math.sin(rad);

  const ticks = [];
  for (let i = 0; i <= 28; i += 1) {
    const a = ((startDeg + (i / 28) * 260) * Math.PI) / 180;
    const maj = i % 7 === 0;
    const r1 = maj ? 76 : 79;
    const r2 = 83;
    ticks.push(`<line class="dial-tick ${maj ? "maj" : ""}" x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}"/>`);
  }

  return `<svg class="dial-svg ${isHeating ? "heating" : ""}" viewBox="0 0 172 162" aria-hidden="true">
    <defs>
      <linearGradient id="dial-g" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#7cb8d9"/>
        <stop offset="52%" stop-color="#d8b77a"/>
        <stop offset="100%" stop-color="#e59555"/>
      </linearGradient>
    </defs>
    ${ticks.join("")}
    <circle class="dial-ring-inner" cx="${cx}" cy="${cy}" r="55"/>
    <circle class="dial-track" cx="${cx}" cy="${cy}" r="${r}"
      stroke-dasharray="${sweep.toFixed(1)} ${circ.toFixed(1)}"
      transform="rotate(140 ${cx} ${cy})"/>
    <circle class="dial-fill" cx="${cx}" cy="${cy}" r="${r}"
      stroke="url(#dial-g)"
      stroke-dasharray="${fillLen.toFixed(1)} ${circ.toFixed(1)}"
      transform="rotate(140 ${cx} ${cy})"/>
    ${Number.isFinite(currentTemp) ? `<circle class="dial-needle" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4.8"/>` : ""}
  </svg>`;
}

export function buildMiniGaugeSvg(value, maxVal, color) {
  const r = 23;
  const circ = 2 * Math.PI * r;
  const ratio = Number.isFinite(value) ? clamp(value / maxVal, 0.04, 1) : 0;
  return `<svg class="aq-ring" viewBox="0 0 56 56" aria-hidden="true">
    <circle class="aq-track" cx="28" cy="28" r="${r}"/>
    <circle class="aq-fill" cx="28" cy="28" r="${r}" style="stroke:${esc(color)}"
      stroke-dasharray="${(circ * ratio).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 28 28)"/>
  </svg>`;
}

export function buildChartSvg(points, uid, { width = 620, height = 112, padY = 12 } = {}) {
  if (!Array.isArray(points) || points.length < 2) return "";
  const vals = points.map((p) => p.v);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (max - min < 0.6) { const mid = (min + max) / 2; min = mid - 0.35; max = mid + 0.35; }
  const t0 = points[0].t;
  const spanT = Math.max(1, points[points.length - 1].t - t0);
  const usableH = height - padY * 2;
  const coords = points.map((p) => [
    ((p.t - t0) / spanT) * width,
    padY + usableH - ((p.v - min) / (max - min)) * usableH,
  ]);
  let d = `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const [x0, y0] = coords[i - 1];
    const [x1, y1] = coords[i];
    const mx = ((x0 + x1) / 2).toFixed(1);
    d += ` C${mx},${y0.toFixed(1)} ${mx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  const area = `${d} L${last[0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
  const minPt = coords[vals.indexOf(Math.min(...vals))];
  const maxPt = coords[vals.indexOf(Math.max(...vals))];
  return `<svg class="pop-chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="cg-${esc(uid)}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" class="s0"/><stop offset="100%" class="s1"/>
      </linearGradient>
    </defs>
    <line class="gridline" x1="0" y1="${padY}" x2="${width}" y2="${padY}"/>
    <line class="gridline" x1="0" y1="${(height / 2).toFixed(1)}" x2="${width}" y2="${(height / 2).toFixed(1)}"/>
    <line class="gridline" x1="0" y1="${height - padY}" x2="${width}" y2="${height - padY}"/>
    <path class="area" d="${area}" fill="url(#cg-${esc(uid)})"/>
    <path class="stroke" d="${d}"/>
    <circle class="dot-min" cx="${minPt[0].toFixed(1)}" cy="${minPt[1].toFixed(1)}" r="3.5"/>
    <circle class="dot-max" cx="${maxPt[0].toFixed(1)}" cy="${maxPt[1].toFixed(1)}" r="3.5"/>
    <circle class="tip" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4.5"/>
  </svg>`;
}

export function co2Zone(ppm) {
  if (!Number.isFinite(ppm)) return { key: "none", label: "Ukendt", color: "#94a3b8" };
  if (ppm >= 1000) return { key: "high", label: "For højt", color: "#e06c75" };
  if (ppm >= 800) return { key: "mod", label: "Moderat", color: "#e2a94b" };
  return { key: "good", label: "Frisk", color: "#5ec299" };
}

export function summarizeCo2History(points) {
  if (!Array.isArray(points) || points.length < 2) return null;
  let min = Infinity;
  let max = -Infinity;
  let weightedSum = 0;
  let totalMs = 0;
  let modMs = 0;
  let highMs = 0;
  for (let i = 0; i < points.length; i += 1) {
    const v = points[i].v;
    if (v < min) min = v;
    if (v > max) max = v;
    if (i > 0) {
      const dt = Math.max(0, points[i].t - points[i - 1].t);
      const mid = (points[i - 1].v + v) / 2;
      weightedSum += mid * dt;
      totalMs += dt;
      if (mid >= 1000) highMs += dt;
      else if (mid >= 800) modMs += dt;
    }
  }
  const avg = totalMs > 0 ? Math.round(weightedSum / totalMs) : Math.round(points.reduce((a, p) => a + p.v, 0) / points.length);
  const highMin = Math.round(highMs / 60000);
  const modMin = Math.round(modMs / 60000);
  const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)}t ${m % 60 ? `${m % 60}m` : ""}`.trim() : `${m} min`);
  let verdict = "God luftkvalitet hele døgnet";
  let tone = "good";
  if (highMin >= 30) { verdict = `${fmtMin(highMin)} for højt · Luft ud`; tone = "high"; }
  else if (highMin > 0) { verdict = `${fmtMin(highMin)} kortvarigt højt`; tone = "mod"; }
  else if (modMin >= 60) { verdict = `${fmtMin(modMin)} moderat · OK`; tone = "mod"; }
  return {
    min: Math.round(min),
    max: Math.round(max),
    avg,
    highMin,
    modMin,
    highText: highMin > 0 ? fmtMin(highMin) : "0 min",
    modText: modMin > 0 ? fmtMin(modMin) : "0 min",
    verdict,
    tone,
  };
}

/**
 * 24-hour color-zoned CO2 chart with exact threshold bands (<800 Frisk, 800-1000 Moderat, >1000 For højt).
 */
export function buildCo2ChartSvg(points, uid, { width = 620, height = 128, padY = 12 } = {}) {
  if (!Array.isArray(points) || points.length < 2) return "";
  const vals = points.map((p) => p.v);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const min = Math.min(400, Math.floor(minVal / 50) * 50);
  const max = Math.max(1200, Math.ceil((maxVal + 90) / 100) * 100);
  const t0 = points[0].t;
  const spanT = Math.max(1, points[points.length - 1].t - t0);
  const usableH = height - padY * 2;
  const yOf = (v) => padY + usableH - ((clamp(v, min, max) - min) / (max - min)) * usableH;

  const y1000 = yOf(1000);
  const y800 = yOf(800);
  const p1000 = clamp(((y1000 - padY) / usableH) * 100, 0, 100);
  const p800 = clamp(((y800 - padY) / usableH) * 100, 0, 100);

  const coords = points.map((p) => [((p.t - t0) / spanT) * width, yOf(p.v)]);
  let d = `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const [x0, y0] = coords[i - 1];
    const [x1, y1] = coords[i];
    const mx = ((x0 + x1) / 2).toFixed(1);
    d += ` C${mx},${y0.toFixed(1)} ${mx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  const area = `${d} L${last[0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
  const maxIdx = vals.indexOf(maxVal);
  const maxPt = coords[maxIdx];
  const maxZone = co2Zone(maxVal);
  const lastZone = co2Zone(vals[vals.length - 1]);

  return `<svg class="pop-chart-svg co2-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="co2s-${esc(uid)}" gradientUnits="userSpaceOnUse" x1="0" y1="${padY}" x2="0" y2="${height - padY}">
        <stop offset="0%" stop-color="#e06c75"/>
        <stop offset="${p1000.toFixed(1)}%" stop-color="#e06c75"/>
        <stop offset="${Math.min(100, p1000 + 2).toFixed(1)}%" stop-color="#e2a94b"/>
        <stop offset="${p800.toFixed(1)}%" stop-color="#e2a94b"/>
        <stop offset="${Math.min(100, p800 + 2).toFixed(1)}%" stop-color="#5ec299"/>
        <stop offset="100%" stop-color="#5ec299"/>
      </linearGradient>
      <linearGradient id="co2a-${esc(uid)}" gradientUnits="userSpaceOnUse" x1="0" y1="${padY}" x2="0" y2="${height}">
        <stop offset="0%" stop-color="#e06c75" stop-opacity="0.34"/>
        <stop offset="${p1000.toFixed(1)}%" stop-color="#e06c75" stop-opacity="0.22"/>
        <stop offset="${p800.toFixed(1)}%" stop-color="#e2a94b" stop-opacity="0.18"/>
        <stop offset="86%" stop-color="#5ec299" stop-opacity="0.10"/>
        <stop offset="100%" stop-color="#5ec299" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <!-- Color-coded air-quality background zones -->
    <rect x="0" y="0" width="${width}" height="${Math.max(0, y1000).toFixed(1)}" fill="rgba(224,108,117,0.10)"/>
    <rect x="0" y="${y1000.toFixed(1)}" width="${width}" height="${Math.max(0, y800 - y1000).toFixed(1)}" fill="rgba(226,169,75,0.08)"/>
    <rect x="0" y="${y800.toFixed(1)}" width="${width}" height="${Math.max(0, height - y800).toFixed(1)}" fill="rgba(94,194,153,0.04)"/>
    <!-- Threshold guide lines -->
    <line class="co2-thresh high" x1="0" y1="${y1000.toFixed(1)}" x2="${width}" y2="${y1000.toFixed(1)}"/>
    <line class="co2-thresh mod" x1="0" y1="${y800.toFixed(1)}" x2="${width}" y2="${y800.toFixed(1)}"/>
    <text class="co2-tlabel high" x="${width - 6}" y="${Math.max(10, y1000 - 3).toFixed(1)}" text-anchor="end">1000 ppm</text>
    <text class="co2-tlabel mod" x="${width - 6}" y="${Math.max(10, y800 - 3).toFixed(1)}" text-anchor="end">800 ppm</text>
    <!-- Multi-zone area & curve -->
    <path d="${area}" fill="url(#co2a-${esc(uid)})"/>
    <path class="co2-stroke" d="${d}" stroke="url(#co2s-${esc(uid)})"/>
    <circle cx="${maxPt[0].toFixed(1)}" cy="${maxPt[1].toFixed(1)}" r="3.8" fill="${maxZone.color}"/>
    <circle class="co2-tip" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4.8" stroke="${lastZone.color}"/>
  </svg>`;
}
