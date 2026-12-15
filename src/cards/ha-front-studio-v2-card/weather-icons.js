// Bespoke animated SVG weather icons for Hero V2 and its 6-hour forecast strip.
// Pure inline SVG + CSS classes so there are zero external network/file dependencies.

export const WEATHER_ICON_CSS = `
  .wx-svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .wx-spin { transform-origin: 32px 32px; animation: wxSpin 26s linear infinite; }
  .wx-spin-sm { transform-origin: 24px 24px; animation: wxSpin 22s linear infinite; }
  .wx-pulse { transform-origin: 32px 32px; animation: wxPulse 4.5s ease-in-out infinite; }
  .wx-float { animation: wxFloat 5.2s ease-in-out infinite; }
  .wx-float-alt { animation: wxFloatAlt 6.4s ease-in-out infinite; }
  .wx-drop-1 { animation: wxDrop 1.35s linear infinite; }
  .wx-drop-2 { animation: wxDrop 1.35s linear .45s infinite; }
  .wx-drop-3 { animation: wxDrop 1.35s linear .9s infinite; }
  .wx-flake-1 { animation: wxFlake 2.6s ease-in-out infinite; }
  .wx-flake-2 { animation: wxFlake 2.6s ease-in-out .85s infinite; }
  .wx-flake-3 { animation: wxFlake 2.6s ease-in-out 1.7s infinite; }
  .wx-bolt { animation: wxBolt 3.8s ease-in-out infinite; }
  .wx-fog-1 { animation: wxFog 4.8s ease-in-out infinite; }
  .wx-fog-2 { animation: wxFog 5.6s ease-in-out .7s infinite reverse; }
  .wx-fog-3 { animation: wxFog 6.2s ease-in-out 1.2s infinite; }
  .wx-wind-1 { stroke-dasharray: 28 24; animation: wxWind 2.6s linear infinite; }
  .wx-wind-2 { stroke-dasharray: 24 22; animation: wxWind 3.1s linear .6s infinite; }
  .wx-star-1 { animation: wxTwinkle 2.8s ease-in-out infinite; }
  .wx-star-2 { animation: wxTwinkle 3.4s ease-in-out .9s infinite; }
  .wx-star-3 { animation: wxTwinkle 2.4s ease-in-out 1.5s infinite; }

  @keyframes wxSpin { to { transform: rotate(360deg); } }
  @keyframes wxPulse { 0%,100% { transform: scale(.96); opacity: .92; } 50% { transform: scale(1.06); opacity: 1; } }
  @keyframes wxFloat { 0%,100% { transform: translateX(-1.5px); } 50% { transform: translateX(2px); } }
  @keyframes wxFloatAlt { 0%,100% { transform: translateX(2px); } 50% { transform: translateX(-2px); } }
  @keyframes wxDrop {
    0% { transform: translate(0, -3px); opacity: 0; }
    20% { opacity: 1; }
    85% { opacity: .9; }
    100% { transform: translate(-4px, 11px); opacity: 0; }
  }
  @keyframes wxFlake {
    0% { transform: translate(0, -3px); opacity: 0; }
    20% { opacity: 1; }
    50% { transform: translate(2.5px, 4px); opacity: .95; }
    100% { transform: translate(-2px, 11px); opacity: 0; }
  }
  @keyframes wxBolt {
    0%,42%,48%,78%,100% { opacity: .28; transform: scale(.96); }
    45%,80% { opacity: 1; transform: scale(1.04); filter: drop-shadow(0 0 6px #fde047); }
  }
  @keyframes wxFog { 0%,100% { transform: translateX(-3px); opacity: .55; } 50% { transform: translateX(3.5px); opacity: .95; } }
  @keyframes wxWind { from { stroke-dashoffset: 52; } to { stroke-dashoffset: 0; } }
  @keyframes wxTwinkle { 0%,100% { opacity: .25; transform: scale(.85); } 50% { opacity: 1; transform: scale(1.15); } }
`;

const CLOUD_PATH =
  "M18 44h28a10 10 0 0 0 1.4-19.9A13.5 13.5 0 0 0 21.8 21a11 11 0 0 0-3.8 23Z";
const CLOUD_BACK_PATH =
  "M24 38h24a8 8 0 0 0 1-15.9A10.5 10.5 0 0 0 29 20a8.5 8.5 0 0 0-5 18Z";

let uidSeq = 0;

export function animatedWeatherSvg(condition, { isNight = false, mini = false } = {}) {
  const cond = String(condition || "cloudy").toLowerCase();
  const id = `wx${++uidSeq}`;
  const anim = mini ? "" : " ";

  if (cond === "sunny" && !isNight) {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="${id}s" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#fff9c4"/>
          <stop offset="55%" stop-color="#facc15"/>
          <stop offset="100%" stop-color="#f97316"/>
        </radialGradient>
      </defs>
      <g class="${mini ? "" : "wx-spin"}">
        <g stroke="#fde047" stroke-width="3" stroke-linecap="round" opacity=".9">
          <line x1="32" y1="6" x2="32" y2="12"/>
          <line x1="32" y1="52" x2="32" y2="58"/>
          <line x1="6" y1="32" x2="12" y2="32"/>
          <line x1="52" y1="32" x2="58" y2="32"/>
          <line x1="13.6" y1="13.6" x2="17.9" y2="17.9"/>
          <line x1="46.1" y1="46.1" x2="50.4" y2="50.4"/>
          <line x1="50.4" y1="13.6" x2="46.1" y2="17.9"/>
          <line x1="17.9" y1="46.1" x2="13.6" y2="50.4"/>
        </g>
      </g>
      <circle class="${mini ? "" : "wx-pulse"}" cx="32" cy="32" r="14" fill="url(#${id}s)"/>
    </svg>`;
  }

  if (cond === "clear-night" || (cond === "sunny" && isNight)) {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}m" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef9c3"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      <path class="${mini ? "" : "wx-pulse"}" d="M39.5 14.5A17.5 17.5 0 1 0 49.5 41.5A13.5 13.5 0 1 1 39.5 14.5Z" fill="url(#${id}m)"/>
      <circle class="${mini ? "" : "wx-star-1"}" cx="47" cy="18" r="2.1" fill="#fef08a"/>
      <circle class="${mini ? "" : "wx-star-2"}" cx="53" cy="28" r="1.4" fill="#e0f2fe"/>
      <circle class="${mini ? "" : "wx-star-3"}" cx="43" cy="11" r="1.3" fill="#ffffff"/>
    </svg>`;
  }

  if (cond === "partlycloudy") {
    const orb = isNight
      ? `<path d="M44 13A11 11 0 1 0 51 29A8.5 8.5 0 1 1 44 13Z" fill="#fde68a"/>`
      : `<g class="${mini ? "" : "wx-spin-sm"}" style="transform-origin:42px 22px">
          <g stroke="#fde047" stroke-width="2.4" stroke-linecap="round">
            <line x1="42" y1="8" x2="42" y2="11.5"/>
            <line x1="56" y1="22" x2="52.5" y2="22"/>
            <line x1="51.9" y1="12.1" x2="49.4" y2="14.6"/>
            <line x1="32.1" y1="12.1" x2="34.6" y2="14.6"/>
            <line x1="51.9" y1="31.9" x2="49.4" y2="29.4"/>
          </g>
        </g>
        <circle cx="42" cy="22" r="9.5" fill="url(#${id}ps)"/>`;
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="${id}ps" cx="35%" cy="35%" r="70%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f97316"/>
        </radialGradient>
        <linearGradient id="${id}pc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      ${orb}
      <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}pc)" transform="translate(-3 4) scale(.92)"/>
    </svg>`;
  }

  if (cond === "rainy" || cond === "pouring") {
    const heavy = cond === "pouring";
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}rc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
      </defs>
      <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}rc)" transform="translate(0 -4)"/>
      <g stroke="#38bdf8" stroke-width="${heavy ? 3.2 : 2.6}" stroke-linecap="round">
        <line class="${mini ? "" : "wx-drop-1"}" x1="23" y1="44" x2="20" y2="53"/>
        <line class="${mini ? "" : "wx-drop-2"}" x1="33" y1="45" x2="30" y2="55"/>
        <line class="${mini ? "" : "wx-drop-3"}" x1="43" y1="44" x2="40" y2="53"/>
        ${heavy ? `<line class="${mini ? "" : "wx-drop-2"}" x1="28" y1="43" x2="25" y2="52"/>` : ""}
      </g>
    </svg>`;
  }

  if (cond === "lightning" || cond === "lightning-rainy" || cond === "exceptional") {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}lc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
      </defs>
      <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}lc)" transform="translate(0 -4)"/>
      <polygon class="${mini ? "" : "wx-bolt"}" points="34,37 26,49 32,49 29,59 41,45 34,45" fill="#fde047"/>
      ${
        cond === "lightning-rainy"
          ? `<g stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round">
              <line class="${mini ? "" : "wx-drop-1"}" x1="21" y1="44" x2="18" y2="52"/>
              <line class="${mini ? "" : "wx-drop-3"}" x1="45" y1="44" x2="42" y2="52"/>
            </g>`
          : ""
      }
    </svg>`;
  }

  if (cond === "snowy" || cond === "snowy-rainy" || cond === "hail") {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}sc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#f8fafc"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}sc)" transform="translate(0 -4)"/>
      <g fill="#e0f2fe">
        <circle class="${mini ? "" : "wx-flake-1"}" cx="23" cy="48" r="2.6"/>
        <circle class="${mini ? "" : "wx-flake-2"}" cx="33" cy="51" r="2.9"/>
        <circle class="${mini ? "" : "wx-flake-3"}" cx="43" cy="48" r="2.5"/>
      </g>
      ${
        cond === "snowy-rainy"
          ? `<line class="${mini ? "" : "wx-drop-2"}" x1="28" y1="44" x2="25" y2="53" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>`
          : ""
      }
    </svg>`;
  }

  if (cond === "fog") {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}fc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#f1f5f9"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
      </defs>
      <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}fc)" transform="translate(0 -7) scale(.95)"/>
      <g stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round">
        <line class="${mini ? "" : "wx-fog-1"}" x1="14" y1="44" x2="50" y2="44"/>
        <line class="${mini ? "" : "wx-fog-2"}" x1="18" y1="51" x2="46" y2="51" opacity=".82"/>
        <line class="${mini ? "" : "wx-fog-3"}" x1="22" y1="57" x2="42" y2="57" opacity=".62"/>
      </g>
    </svg>`;
  }

  if (cond === "windy" || cond === "windy-variant") {
    return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
      <g fill="none" stroke="#e0f2fe" stroke-width="3.2" stroke-linecap="round">
        <path class="${mini ? "" : "wx-wind-1"}" d="M10 26h30a6 6 0 1 0-6-6"/>
        <path class="${mini ? "" : "wx-wind-2"}" d="M8 36h40a5.5 5.5 0 1 1-5.5 5.5"/>
        <path class="${mini ? "" : "wx-wind-1"}" d="M16 46h18a4.5 4.5 0 1 1-4.5 4.5" opacity=".78"/>
      </g>
    </svg>`;
  }

  // Default: cloudy
  return `<svg class="wx-svg" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="${id}c1" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#cbd5e1"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
      <linearGradient id="${id}c2" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#cbd5e1"/>
      </linearGradient>
    </defs>
    <path class="${mini ? "" : "wx-float-alt"}" d="${CLOUD_BACK_PATH}" fill="url(#${id}c1)" transform="translate(5 -4)"/>
    <path class="${mini ? "" : "wx-float"}" d="${CLOUD_PATH}" fill="url(#${id}c2)" transform="translate(-3 4) scale(.94)"/>
  </svg>`;
}
