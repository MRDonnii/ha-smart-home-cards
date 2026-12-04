// HA EV Simple Card – enkelt og flot elbilskort til telefonen i samme stil som energisiden (th-energy-card):
// stor batteriring med bilen, felter med strøm og pris, "Klar til"-tid (morgen eller eftermiddag), tre store knapper
// (Billigst / Lad nu / Stop) og Lad op til X %. Bruger EV Ledger-enheder, intet er fastlagt.
// 0.1.0 – første version (Claude AI).
// 0.2.0 – nyt design som energisiden: batteriring, felter, "Klar til" med morgen/eftermiddag og et valg, der lader
//         laderens egen app styre (EV Ledger "manual") (Claude AI).

const VERSION = "0.2.0";
void VERSION;
const DEAD = new Set(["unavailable", "unknown", "none", ""]);

const DEFAULTS = {
  name: "Min elbil",
  paint: "#ffffff",
  battery: "",
  range: "",
  plugged: "",
  charger_power: "",
  session_energy: "",
  next_charge_start: "",
  charge_status: "",
  charge_mode: "",
  target_soc: "",
  today_energy: "",
  today_cost: "",
  ready_by: "",
  manual_app: "",
};

const MODES = [
  { key: "smart", option: "smart", label: "Billigst", icon: "coin", c: "var(--emer)", hint: "når strømmen er billig" },
  { key: "now", option: "now", label: "Lad nu", icon: "bolt", c: "var(--gold)", hint: "med det samme" },
  { key: "stop", option: "off", label: "Stop", icon: "stop", c: "var(--red)", hint: "lader ikke" },
];

const IC = {
  bolt: '<path d="M13 2.5 5.5 13.5H11L9.8 21.5 18.5 9.5H13l1-7Z"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-1-1.5-1.5-2.8-1.5-1.7 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.4 0 1.2-1.2 2.1-3 2.1-1.4 0-2.5-.6-3-1.6M12 6v1.7M12 16.3V18"/>',
  stop: '<circle cx="12" cy="12" r="8.5"/><rect x="9" y="9" width="6" height="6" rx="1.2"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2.6"/><path d="M21 10.5v3M7 12h6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  plug: '<path d="M9 3.5v4M15 3.5v4M7 7.5h10v3.5a5 5 0 0 1-10 0Z"/><path d="M12 16v4.5"/>',
  sunrise: '<path d="M3.5 18.5h17M7 18.5a5 5 0 0 1 10 0M12 5.5v3M5.2 10.4l1.8 1.3M18.8 10.4 17 11.7"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  minus: '<path d="M5.5 12h13"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.4"/><path d="M10.5 18h3"/>',
  spark: '<path d="M12 3.5c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/>',
};
const ico = (k, s = 18, sw = 1.7) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ""}</svg>`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const live = (st) => !!st && !DEAD.has(String(st.state).toLowerCase());
const num = (st) => { if (!live(st)) return null; const n = Number(String(st.state).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const dk = (n, d = 0) => Number(n).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Power in kW from a sensor that may report W or kW. */
export function powerKw(st) {
  const n = num(st);
  if (n === null) return null;
  const unit = String(st.attributes?.unit_of_measurement || "").toLowerCase();
  return unit === "w" || (unit !== "kw" && n > 100) ? n / 1000 : n;
}

/** Start of the plan: the sensor state, else the first block. Returns a Date or null. */
export function planStart(st) {
  if (!st) return null;
  let t = live(st) ? Date.parse(st.state) : NaN;
  if (!Number.isFinite(t)) {
    const b = Array.isArray(st.attributes?.blocks) ? st.attributes.blocks.map((x) => Date.parse(x?.start)).filter(Number.isFinite) : [];
    t = b.length ? Math.min(...b) : NaN;
  }
  return Number.isFinite(t) ? new Date(t) : null;
}

/** End of the plan (the last block's end) when it is still ahead. Returns a Date or null. */
export function planEnd(st, now = new Date()) {
  const b = Array.isArray(st?.attributes?.blocks) ? st.attributes.blocks.map((x) => Date.parse(x?.end)).filter(Number.isFinite) : [];
  const t = b.length ? Math.max(...b) : NaN;
  return Number.isFinite(t) && t > now.getTime() ? new Date(t) : null;
}

function startText(d, now) {
  if (sameDay(d, now)) return `kl. ${hhmm(d)}`;
  const tomorrow = new Date(now.getTime() + 86400000);
  if (sameDay(d, tomorrow)) return `i morgen kl. ${hhmm(d)}`;
  return `${d.getDate()}/${d.getMonth() + 1} kl. ${hhmm(d)}`;
}

function dayWord(d, now) {
  if (sameDay(d, now)) return "i dag";
  if (sameDay(d, new Date(now.getTime() + 86400000))) return "i morgen";
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** The status line in plain Danish. Returns { text, tone } (tone: go | wait | idle | done). */
export function statusInfo(hass, cfg, now = new Date()) {
  const S = (k) => (cfg[k] ? hass?.states?.[cfg[k]] : undefined);
  const plugged = S("plugged");
  const pluggedOn = live(plugged) ? ["on", "true", "connected", "plugged"].includes(String(plugged.state).toLowerCase()) : null;
  const status = live(S("charge_status")) ? String(S("charge_status").state).toLowerCase() : "";
  const kw = powerKw(S("charger_power"));
  const mode = live(S("charge_mode")) ? String(S("charge_mode").state) : "";
  const soc = num(S("battery"));
  const target = num(S("target_soc"));
  if (status === "charging" || (kw !== null && kw >= 0.1)) {
    return { text: kw !== null && kw >= 0.1 ? `Lader nu · ${dk(kw, 1)} kW` : "Lader nu", tone: "go" };
  }
  if (pluggedOn === false || status === "disconnected") return { text: "Ikke sat til", tone: "idle" };
  if (status === "done" || (pluggedOn && soc !== null && target !== null && soc >= target)) return { text: "Færdig", tone: "done" };
  if (pluggedOn === null && !status) return { text: "", tone: "idle" };
  if (mode === "off" || status === "manual") return { text: "Sat til – lader ikke (stoppet)", tone: "idle" };
  const start = planStart(S("next_charge_start"));
  if (start && start.getTime() > now.getTime() - 60000) {
    return { text: `Sat til – venter på billig strøm (starter ${startText(start, now)})`, tone: "wait" };
  }
  if (status === "starting") return { text: "Sat til – starter om lidt", tone: "wait" };
  return { text: "Sat til", tone: "wait" };
}

/** The name of the charger's own app (config `manual_app`), e.g. "FusionSolar". */
function appName(cfg) {
  return String(cfg?.manual_app || "").trim() || "Laderens app";
}

/** The card's top line and status pill. Returns { text, chip: { label, c, pulse } | null }. */
export function headline(hass, cfg, now = new Date()) {
  const info = statusInfo(hass, cfg, now);
  const S = (k) => (cfg[k] ? hass?.states?.[cfg[k]] : undefined);
  const soc = num(S("battery"));
  if (info.tone === "go") {
    const end = planEnd(S("next_charge_start"), now);
    return { text: end ? `Bilen lader – fuld ca. kl. ${hhmm(end)}` : "Bilen lader nu", chip: { label: "Lader", c: "var(--emer)", pulse: true } };
  }
  const mode = live(S("charge_mode")) ? String(S("charge_mode").state) : "";
  if (mode === "manual" && info.text !== "Ikke sat til") {
    const text = info.text ? "Sat til – lader ikke lige nu" : soc === null ? "Bilen er ikke forbundet endnu" : `Batteriet er på ${dk(soc)} %`;
    return { text, chip: { label: "Manuel", c: "var(--vio)" } };
  }
  if (info.text === "Ikke sat til") return { text: "Ikke sat til", chip: { label: "Stik ude", c: "#c9c3b8" } };
  if (info.tone === "done") return { text: "Færdig – bilen er ladet op", chip: { label: "Klar", c: "var(--emer)" } };
  if (!info.text) return { text: soc === null ? "Bilen er ikke forbundet endnu" : `Batteriet er på ${dk(soc)} %`, chip: null };
  if (info.text.includes("stoppet")) return { text: "Sat til – opladning er stoppet", chip: { label: "Stoppet", c: "var(--red)" } };
  if (info.text.startsWith("Sat til – venter")) return { text: "Sat til – venter på billig strøm", chip: { label: "Venter", c: "var(--gold)", pulse: true } };
  return { text: info.text, chip: { label: "Sat til", c: "var(--ice)" } };
}

/* ---------- Klar til ---------- */
const PART_OM = { nat: "om natten", morgen: "om morgenen", formiddag: "om formiddagen", eftermiddag: "om eftermiddagen", aften: "om aftenen" };
/** Minutes after midnight from "HH:MM" or "HH:MM:SS", else null. */
export function parseHM(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
export const fmtHM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
/** The part of the day in one plain word. */
export function dayPart(hour) {
  if (hour < 5) return "nat";
  if (hour < 9) return "morgen";
  if (hour < 12) return "formiddag";
  if (hour < 18) return "eftermiddag";
  return "aften";
}
/** 30 minutes earlier or later, snapped to whole and half hours, round the clock. */
export function stepReady(min, dir) {
  const s = dir > 0 ? Math.floor(min / 30) * 30 + 30 : Math.ceil(min / 30) * 30 - 30;
  return ((s % 1440) + 1440) % 1440;
}
/** The same clock time in the morning ("am") or the afternoon ("pm"): 05:00 <-> 17:00. */
export function flipHalf(min, half) {
  if (half === "pm" && min < 720) return min + 720;
  if (half === "am" && min >= 720) return min - 720;
  return min;
}

const CAR_SVG = (paint) => `<svg viewBox="0 0 400 170" role="img" aria-label="Elbil" xmlns="http://www.w3.org/2000/svg">
<defs><clipPath id="ar"><rect x="0" y="70" width="400" height="62"/></clipPath><linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient></defs>
<ellipse cx="200" cy="159" rx="176" ry="6" fill="#000" opacity=".22"/>
<path d="M60 35 L226 27" stroke="#59616b" stroke-width="3" stroke-linecap="round"/><path d="M80 35 L80 31 M206 29 L206 25" stroke="#59616b" stroke-width="3"/>
<path d="M26 126 L24 66 Q24 42 46 38 L232 30 Q250 30 262 46 L292 72 L350 82 Q378 88 378 106 L378 126 Z" fill="${esc(paint)}" stroke="#9aa3ad" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M26 96 L378 96 L378 126 L26 126 Z" fill="url(#sh)"/>
<path d="M48 50 L194 45 L194 72 L42 72 Q42 52 48 50 Z M204 45 L238 43 Q250 44 258 54 L282 72 L204 72 Z" fill="#2c3744" stroke="#9aa3ad" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M199 44 L199 100" stroke="#9aa3ad" stroke-width="2"/><path d="M166 82 L184 82 M212 82 L230 82" stroke="#9aa3ad" stroke-width="3" stroke-linecap="round"/>
<path d="M352 84 Q378 90 378 106 L378 120 L360 120 L355 90 Z" fill="#15181c"/><path d="M357 93 L377 98" stroke="#e6f0f8" stroke-width="2.5" stroke-linecap="round"/>
<path d="M24 56 L31 56 L31 92 L25 92 Z" fill="#d93b3b"/>
<g clip-path="url(#ar)"><circle cx="96" cy="124" r="40" fill="#1c1f24"/><circle cx="306" cy="124" r="40" fill="#1c1f24"/></g>
<path d="M26 120 L378 120 L378 130 L26 130 Z" fill="#1c1f24"/>
<g><circle cx="96" cy="124" r="34" fill="#14171b"/><circle cx="96" cy="124" r="26" fill="#c9d0d8"/><circle cx="96" cy="124" r="21" fill="#454c56"/><path d="M96 124 L96.0 105.0" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M96 124 L114.1 118.1" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M96 124 L107.2 139.4" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M96 124 L84.8 139.4" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M96 124 L77.9 118.1" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><circle cx="96" cy="124" r="5" fill="#c9d0d8"/><circle cx="306" cy="124" r="34" fill="#14171b"/><circle cx="306" cy="124" r="26" fill="#c9d0d8"/><circle cx="306" cy="124" r="21" fill="#454c56"/><path d="M306 124 L306.0 105.0" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M306 124 L324.1 118.1" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M306 124 L317.2 139.4" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M306 124 L294.8 139.4" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><path d="M306 124 L287.9 118.1" stroke="#c9d0d8" stroke-width="4" stroke-linecap="round"/><circle cx="306" cy="124" r="5" fill="#c9d0d8"/></g>
</svg>`;

// Urskive-tikker inde i ringen (samme som energisiden).
let TICKS = "";
for (let i = 0; i < 72; i++) {
  const a = (i / 72) * Math.PI * 2, r1 = i % 6 ? 124 : 119, r2 = 129;
  TICKS += `<line x1="${(200 + Math.sin(a) * r1).toFixed(1)}" y1="${(200 - Math.cos(a) * r1).toFixed(1)}" x2="${(200 + Math.sin(a) * r2).toFixed(1)}" y2="${(200 - Math.cos(a) * r2).toFixed(1)}" stroke="rgba(244,241,234,${i % 6 ? 0.13 : 0.3})" stroke-width="${i % 6 ? 1 : 1.6}"/>`;
}

/** The battery ring. Returns { svg, keyframes }. */
function ringSvg(soc, target, charging) {
  const R = 150, C = 2 * Math.PI * R, len = soc === null ? 0 : clamp(soc / 100, 0, 1) * C;
  const low = soc !== null && soc <= 20;
  const [g1, g2] = low ? ["#ffc6a8", "#ff7f6b"] : ["#c4f8dc", "#3fc98b"];
  let arc = "", keyframes = "";
  if (len > 0.5) {
    const dash = `stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}"`;
    if (charging) arc += `<circle class="halo" cx="200" cy="200" r="${R}" fill="none" stroke="url(#evG)" stroke-width="18" stroke-linecap="round" ${dash} filter="url(#evB)"/>`;
    arc += `<circle cx="200" cy="200" r="${R}" fill="none" stroke="url(#evG)" stroke-width="16" stroke-linecap="round" ${dash}/>`;
    if (charging && len > 70) {
      arc += `<circle class="comet" cx="200" cy="200" r="${R}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-dasharray="30 ${C.toFixed(1)}"/>`;
      keyframes = `@keyframes evrun{0%{stroke-dashoffset:0;opacity:0}12%{opacity:.75}88%{opacity:.75}100%{stroke-dashoffset:${(-(len - 30)).toFixed(1)};opacity:0}}`;
    }
  }
  let mark = "";
  if (target !== null) {
    const a = clamp(target / 100, 0, 1) * Math.PI * 2;
    const p = (r) => `${(200 + Math.sin(a) * r).toFixed(1)}`;
    const q = (r) => `${(200 - Math.cos(a) * r).toFixed(1)}`;
    mark = `<line x1="${p(137)}" y1="${q(137)}" x2="${p(163)}" y2="${q(163)}" stroke="var(--gold)" stroke-width="3.5" stroke-linecap="round"/><circle cx="${p(178)}" cy="${q(178)}" r="5" fill="var(--gold)" filter="url(#evS)"/><circle cx="${p(178)}" cy="${q(178)}" r="3.4" fill="#fff4d8"/>`;
  }
  const svg = `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>
<linearGradient id="evG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>
<radialGradient id="evC"><stop offset="0" stop-color="rgba(255,255,255,.07)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient>
<filter id="evB" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="evS" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<circle cx="200" cy="200" r="118" fill="url(#evC)"/>${TICKS}
<circle cx="200" cy="200" r="178" fill="none" stroke="rgba(244,241,234,.06)" stroke-width="2"/>
<circle cx="200" cy="200" r="${R}" fill="none" stroke="rgba(244,241,234,.07)" stroke-width="16"/>
<g transform="rotate(-90 200 200)">${arc}</g>${mark}</svg>`;
  return { svg, keyframes };
}

const CSS = `
:host{display:block;--ink:#f4f1ea;--mut:rgba(244,241,234,.66);--faint:rgba(244,241,234,.4);--hair:rgba(244,241,234,.1);
  --gold:#e8c37e;--ice:#8ed1ff;--emer:#6be3a8;--vio:#b7a4ff;--coral:#ff9e7a;--red:#ff6b7d}
*{box-sizing:border-box}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;max-width:560px;margin:0 auto;border:0;border-radius:28px;
  background:linear-gradient(180deg,rgba(255,255,255,.058),rgba(255,255,255,.018)),rgba(13,15,21,.9);
  -webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2);
  box-shadow:0 30px 60px -40px rgba(0,0,0,.9),inset 0 1px 0 rgba(255,255,255,.06);
  color:var(--ink);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
ha-card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:3;
  background:linear-gradient(150deg,rgba(255,255,255,.2),rgba(255,255,255,.03) 32%,rgba(255,255,255,.02) 70%,rgba(107,227,168,.22));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
button{font:inherit;color:inherit;appearance:none;-webkit-appearance:none;border:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:3px solid var(--ice);outline-offset:3px}
.ico{display:block;flex:none}
.aur{position:absolute;inset:-20%;z-index:-1;filter:blur(60px);opacity:.7;pointer-events:none}
.aur i{position:absolute;width:50%;height:42%;border-radius:50%;mix-blend-mode:screen;animation:float 22s ease-in-out infinite;animation-delay:var(--t,0s)}
.aur i:nth-child(1){left:6%;top:4%;background:radial-gradient(circle,var(--a1),transparent 65%)}
.aur i:nth-child(2){right:4%;top:16%;background:radial-gradient(circle,var(--a2),transparent 65%);animation-duration:30s;animation-delay:calc(var(--t,0s) - 7s)}
.aur i:nth-child(3){left:26%;bottom:6%;background:radial-gradient(circle,var(--a3),transparent 65%);animation-duration:18s;animation-delay:calc(var(--t,0s) - 11s)}
@keyframes float{33%{transform:translate(8%,6%) scale(1.1)}66%{transform:translate(-6%,-4%) scale(.92)}}
.w{position:relative;padding:22px 18px 20px}
.k{font-size:12px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.say{font-size:22px;font-weight:400;letter-spacing:-.015em;line-height:1.25;margin-top:8px}
.chip{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border-radius:99px;font-size:13px;font-weight:600;white-space:nowrap;flex:none;
  color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}
.chip .dot{width:7px;height:7px;border-radius:50%;background:currentColor}
.chip .dot.p{animation:breath 2.2s ease-in-out infinite;animation-delay:var(--t,0s)}
@keyframes breath{50%{opacity:.25;transform:scale(.7)}}
.hero{display:grid;justify-items:center;margin-top:12px}
.ring{position:relative;width:min(300px,78%);aspect-ratio:1}
.ring svg{display:block;width:100%;height:100%;overflow:visible}
.ring .halo{opacity:.55;animation:halo 3s ease-in-out infinite;animation-delay:var(--t,0s)}
@keyframes halo{50%{opacity:.25}}
.ring .comet{opacity:0;animation:evrun 3s cubic-bezier(.45,0,.4,1) infinite;animation-delay:var(--t,0s)}
.ctr{position:absolute;inset:0;display:grid;place-items:center;text-align:center;pointer-events:none}
.ctr .k{font-size:11.5px;letter-spacing:.24em;margin-bottom:8px}
.pct{font-size:clamp(58px,17vw,80px);font-weight:300;letter-spacing:-.045em;line-height:.95}
.u{font-size:.42em;font-weight:500;letter-spacing:0;color:var(--mut);margin-left:.14em}
.rg{font-size:21px;font-weight:400;margin-top:10px;letter-spacing:-.01em}
.mk{display:inline-flex;align-items:center;gap:7px;font-size:13.5px;color:var(--mut);margin-top:9px}
.mk i{width:8px;height:8px;border-radius:50%;background:var(--gold);box-shadow:0 0 8px var(--gold)}
.none{font-size:16px;line-height:1.3;color:var(--mut);max-width:150px;margin:10px auto 0}
.car{position:relative;width:min(370px,94%);margin-top:-2px}
.car svg{display:block;width:100%;height:auto}
.car.dim svg{opacity:.72}
.floor{position:absolute;left:6%;right:6%;bottom:-10px;height:40px;border-radius:50%;opacity:0;pointer-events:none;
  background:radial-gradient(closest-side,rgba(107,227,168,.6),rgba(107,227,168,0))}
.car.on .floor{opacity:1;animation:pool 3s ease-in-out infinite;animation-delay:var(--t,0s)}
@keyframes pool{50%{opacity:.45;transform:scaleX(.9)}}
.badge{position:absolute;left:50%;top:-14px;transform:translateX(-50%);width:38px;height:38px;border-radius:50%;display:grid;place-items:center;
  color:#0d2a1c;background:linear-gradient(135deg,#c4f8dc,#3fc98b);box-shadow:0 0 0 5px rgba(107,227,168,.16),0 8px 22px -6px rgba(107,227,168,.8);animation:bob 3s ease-in-out infinite;animation-delay:var(--t,0s)}
@keyframes bob{50%{transform:translate(-50%,-4px)}}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:22px}
.tile{position:relative;min-width:0;padding:16px 16px 15px;border-radius:22px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
.tile:last-child:nth-child(odd){grid-column:span 2}
.tile .t{display:flex;align-items:center;gap:8px;color:var(--c)}
.tile .t .k{color:var(--mut);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tile .v{font-size:34px;font-weight:300;letter-spacing:-.04em;line-height:1;margin-top:13px;white-space:nowrap}
.tile .sub{font-size:14px;color:var(--mut);margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.viz{margin-top:12px;height:6px;border-radius:6px;background:rgba(255,255,255,.07);overflow:hidden;position:relative}
.viz b{position:absolute;inset:0 auto 0 0;border-radius:6px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 40%,transparent),var(--c))}
.viz.on b::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:shine 2.4s ease-in-out infinite;animation-delay:var(--t,0s)}
@keyframes shine{to{transform:translateX(100%)}}
.blk{position:relative;margin-top:12px;padding:18px 16px 16px;border-radius:22px;background:rgba(0,0,0,.24);box-shadow:inset 0 0 0 1px var(--hair);transition:box-shadow .3s,background .3s}
.blk.dirty{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 60%,transparent);background:color-mix(in srgb,var(--c) 6%,rgba(0,0,0,.24))}
.bh{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:30px}
.bh .chips{display:flex;gap:6px}
.stp{display:grid;grid-template-columns:72px minmax(0,1fr) 72px;align-items:center;gap:10px;margin-top:10px}
.rb{width:72px;height:72px;border-radius:22px;display:grid;place-items:center;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px var(--hair);transition:transform .2s,background .25s}
.rb:hover{background:rgba(255,255,255,.11)}.rb:active{transform:scale(.95)}
.rb:disabled{opacity:.3;cursor:default}
.tv{text-align:center;min-width:0}
.tv .big{font-size:clamp(52px,15vw,66px);font-weight:300;letter-spacing:-.045em;line-height:1;white-space:nowrap}
.tv .big small{font-size:.42em;font-weight:500;letter-spacing:0;color:var(--mut);margin-left:.14em}
.tv .part{font-size:18px;font-weight:500;color:var(--c);margin-top:7px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:16px;padding:5px;border-radius:20px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px var(--hair)}
.seg button{min-height:70px;border-radius:15px;background:transparent;color:var(--mut);display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 10px;text-align:left;transition:background .3s,color .3s,box-shadow .3s}
.seg button b{display:block;font-size:18px;font-weight:600;color:inherit}
.seg button small{display:block;font-size:14px;font-weight:500;margin-top:2px;opacity:.85}
.seg button.on{color:var(--c);background:color-mix(in srgb,var(--c) 18%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 55%,transparent)}
.seg button.on b{color:var(--ink)}
.help{font-size:15px;line-height:1.45;color:var(--mut);margin:13px 2px 0}
.help b{color:var(--ink);font-weight:500}
.note{display:flex;align-items:center;gap:12px;margin-top:14px;padding:13px 15px;border-radius:18px;font-size:15.5px;line-height:1.35;color:var(--ink);
  background:color-mix(in srgb,var(--vio) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--vio) 32%,transparent)}
.note .ico{color:var(--vio)}.note b{font-weight:600}
.help.top{margin:8px 2px 0}
.modes.dim .b{opacity:.5}
.who{margin-top:16px;padding-top:16px;border-top:1px solid var(--hair)}
.who .seg{margin-top:10px}
.modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
.b{position:relative;min-height:112px;min-width:0;padding:14px 6px 12px;border-radius:20px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;transition:transform .25s,box-shadow .3s,background .3s}
.b:active{transform:scale(.97)}
.b .ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 12%,transparent)}
.b .bl{font-size:19px;font-weight:600;line-height:1.1}
.b .s{font-size:13px;color:var(--mut);line-height:1.25}
.b.on{background:linear-gradient(160deg,color-mix(in srgb,var(--c) 26%,transparent),color-mix(in srgb,var(--c) 9%,transparent));
  box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--c) 75%,transparent),0 18px 34px -20px var(--c)}
.b.on .ic{color:#15130d;background:var(--c)}
.b.on .s{color:var(--ink)}
.bar{position:relative;height:10px;border-radius:10px;background:rgba(255,255,255,.07);margin:18px 4px 0}
.bar b{position:absolute;inset:0 auto 0 0;border-radius:10px;background:linear-gradient(90deg,rgba(63,201,139,.45),#6be3a8)}
.bar i{position:absolute;top:-6px;bottom:-6px;width:4px;margin-left:-2px;border-radius:4px;background:var(--gold);box-shadow:0 0 10px var(--gold)}
@media(max-width:420px){.w{padding:20px 14px 16px}.say{font-size:20px}.tile{padding:14px 12px 13px}.tile .t{gap:7px}.tile .t .k{letter-spacing:.1em}.tile .v{font-size:30px}
  .stp{grid-template-columns:66px minmax(0,1fr) 66px}.rb{width:66px;height:66px;border-radius:20px}.b .bl{font-size:17px}.b .s{font-size:12px}.seg button{gap:7px;padding:8px 6px}.seg .ico{display:none}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

const HOLD_MS = 8000; // keep showing a sent value until Home Assistant reports it (or this long)

class HAEvSimpleCard extends HTMLElement {
  static getStubConfig() { return { ...DEFAULTS }; }

  static getConfigForm() {
    const e = (name, domain) => ({ name, selector: { entity: domain ? { domain } : {} } });
    return { schema: [
      { name: "name", selector: { text: {} } }, { name: "paint", selector: { text: {} } },
      e("battery", "sensor"), e("range", "sensor"), e("plugged", "binary_sensor"), e("charger_power", "sensor"),
      e("session_energy", "sensor"), e("next_charge_start", "sensor"), e("charge_status", "sensor"),
      e("charge_mode", "select"), e("target_soc", "number"), e("ready_by", "time"), e("today_energy", "sensor"), e("today_cost", "sensor"),
      { name: "manual_app", selector: { text: {} } },
    ] };
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Ugyldig opsætning");
    this._cfg = { ...DEFAULTS, ...config };
    this._last = "";
    this._flash = {};
    this._render();
  }

  getCardSize() { return 14; }

  set hass(hass) { this._hass = hass; this._render(); }
  get hass() { return this._hass; }

  disconnectedCallback() {
    clearTimeout(this._tTimer); clearTimeout(this._rTimer);
    for (const t of Object.values(this._flashT || {})) clearTimeout(t);
  }

  _st(k) { return this._cfg?.[k] ? this._hass?.states?.[this._cfg[k]] : undefined; }

  _flashOn(key) {
    this._flash = { ...this._flash, [key]: true };
    this._flashT = this._flashT || {};
    clearTimeout(this._flashT[key]);
    this._flashT[key] = setTimeout(() => { this._flash = { ...this._flash, [key]: false }; if (key === "mode") this._pendingMode = ""; this._render(true); }, 2500);
  }

  /** A value just sent stays on screen until the entity reports it, so the number does not jump back. */
  _held(sent, matches) {
    if (!sent) return null;
    if (matches(sent.v) || Date.now() - sent.at > HOLD_MS) return null;
    return sent.v;
  }

  _targetInfo() {
    const st = this._st("target_soc");
    const cur = num(st);
    if (cur === null) return null;
    const a = st.attributes || {};
    const min = Number.isFinite(Number(a.min)) ? Number(a.min) : 10;
    const max = Number.isFinite(Number(a.max)) ? Number(a.max) : 100;
    const held = this._held(this._sentTarget, (v) => v === cur);
    return { value: this._pendingTarget ?? held ?? cur, min, max };
  }

  /** Change the charge target by `dir` x 10 %, clamped to the entity's range; sent after 1 s without more taps. */
  _stepTarget(dir) {
    const t = this._targetInfo();
    if (!t) return;
    const next = Math.min(t.max, Math.max(t.min, Math.round((t.value + dir * 10) / 10) * 10));
    if (next === t.value) return;
    this._pendingTarget = next;
    clearTimeout(this._tTimer);
    this._tTimer = setTimeout(() => {
      const v = this._pendingTarget;
      this._pendingTarget = null;
      this._sentTarget = { v, at: Date.now() };
      this._hass?.callService("number", "set_value", { entity_id: this._cfg.target_soc, value: v });
      this._flashOn("target"); this._render(true);
    }, 1000);
    this._render(true);
  }

  _pickMode(option) {
    if (!this._cfg.charge_mode) return;
    this._pendingMode = option;
    this._hass?.callService("select", "select_option", { entity_id: this._cfg.charge_mode, option });
    this._flashOn("mode"); this._flashMode = option; this._render(true);
  }

  /** Who controls the charger: "app" hands it to the charger's own app (EV Ledger mode "manual"), "ev" takes it back (Billigst). */
  _pickControl(who) {
    const st = this._st("charge_mode");
    const manual = (this._pendingMode || (live(st) ? String(st.state) : "")) === "manual";
    if (who === "app" && !manual) this._pickMode("manual");
    else if (who === "ev" && manual) this._pickMode("smart");
  }

  /** Ready-by time in minutes after midnight (what the card shows), or null when unknown. */
  _readyMin() {
    const cur = live(this._st("ready_by")) ? parseHM(this._st("ready_by").state) : null;
    if (this._pendingReady !== null && this._pendingReady !== undefined) return this._pendingReady;
    const held = this._held(this._sentReady, (v) => v === cur);
    return held ?? cur;
  }

  _setReady(next) {
    if (!this._cfg.ready_by || next === null || next === this._readyMin()) return;
    this._pendingReady = next;
    clearTimeout(this._rTimer);
    this._rTimer = setTimeout(() => {
      const v = this._pendingReady;
      this._pendingReady = null;
      this._sentReady = { v, at: Date.now() };
      this._hass?.callService("time", "set_value", { entity_id: this._cfg.ready_by, time: `${fmtHM(v)}:00` });
      this._flashOn("ready"); this._render(true);
    }, 1000);
    this._render(true);
  }

  /** −/+ on the ready-by time: 30 minutes per tap. */
  _stepReady(dir) { const m = this._readyMin(); if (m !== null) this._setReady(stepReady(m, dir)); }

  /** Morning / afternoon toggle: the same clock time 12 hours apart. */
  _pickHalf(half) { const m = this._readyMin(); if (m !== null) this._setReady(flipHalf(m, half)); }

  _tiles(info, now) {
    const c = this._cfg, out = [];
    const tile = (col, icon, label, value, unit, sub, viz) => `<div class="tile" style="--c:${col}"><div class="t">${ico(icon, 18)}<span class="k">${label}</span></div><div class="v">${value}${unit ? `<span class="u">${unit}</span>` : ""}</div><div class="sub">${sub}</div>${viz || ""}</div>`;
    if (c.charger_power) {
      const kw = powerKw(this._st("charger_power"));
      const on = kw !== null && kw >= 0.1;
      out.push(tile("var(--emer)", "bolt", "Lader nu", kw === null ? "—" : dk(kw, 1), kw === null ? "" : "kW", kw === null ? "ingen måling" : on ? "strøm til bilen" : "lader ikke lige nu",
        `<div class="viz${on ? " on" : ""}"><b style="width:${kw === null ? 0 : Math.round(clamp(kw / 11, 0, 1) * 100)}%"></b></div>`));
    }
    if (c.session_energy) {
      const e = num(this._st("session_energy"));
      out.push(tile("var(--ice)", "battery", "Denne ladning", e === null ? "—" : dk(e, 1), e === null ? "" : "kWh", e === null ? "ingen ladning endnu" : "ladet denne gang"));
    }
    if (c.next_charge_start) {
      const st = this._st("next_charge_start");
      const start = planStart(st);
      if (info.tone === "go") {
        const end = planEnd(st, now);
        out.push(tile("var(--gold)", "clock", "Næste start", "Nu", "", end ? `til ca. kl. ${hhmm(end)}` : "bilen lader nu"));
      } else if (start && start.getTime() > now.getTime() - 60000) {
        out.push(tile("var(--gold)", "clock", "Næste start", hhmm(start), "", dayWord(start, now)));
      } else out.push(tile("var(--gold)", "clock", "Næste start", "—", "", "ingen plan lige nu"));
    }
    if (c.today_energy || c.today_cost) {
      const kwh = c.today_energy ? num(this._st("today_energy")) : null;
      const kr = c.today_cost ? num(this._st("today_cost")) : null;
      if (kwh !== null) out.push(tile("var(--vio)", "cal", "I dag", dk(kwh, 1), "kWh", kr !== null ? `pris ${dk(kr, 2)} kr` : "ladet i dag"));
      else if (kr !== null) out.push(tile("var(--vio)", "cal", "I dag", dk(kr, 2), "kr", "pris i dag"));
      else out.push(tile("var(--vio)", "cal", "I dag", "—", "", "intet ladet endnu"));
    }
    return out.length ? `<div class="tiles">${out.join("")}</div>` : "";
  }

  _ready(now) {
    if (!this._cfg.ready_by) return "";
    const m = this._readyMin();
    const pending = this._pendingReady !== null && this._pendingReady !== undefined;
    const saved = this._flash.ready ? `<span class="chip" style="--c:var(--emer)">✓ Gemt</span>` : "";
    const dis = m === null ? " disabled" : "";
    let mid, seg = "", help;
    if (m === null) {
      mid = `<div class="big">—</div><div class="part">tiden kan ikke ses lige nu</div>`;
      help = "Prøv igen om lidt.";
    } else {
      const part = dayPart(Math.floor(m / 60));
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const day = m > nowMin ? "I dag" : "I morgen";
      mid = `<div class="big">${fmtHM(m)}</div><div class="part">${part}</div>`;
      const am = flipHalf(m, "am"), pm = flipHalf(m, "pm"), isPm = m >= 720;
      seg = `<div class="seg"><button data-half="am" class="${isPm ? "" : "on"}" aria-pressed="${!isPm}">${ico("sunrise", 26)}<span><b>Morgen</b><small>kl. ${fmtHM(am)}</small></span></button><button data-half="pm" class="${isPm ? "on" : ""}" aria-pressed="${isPm}">${ico("sun", 26)}<span><b>Eftermiddag</b><small>kl. ${fmtHM(pm)}</small></span></button></div>`;
      help = `Bilen er opladet til <b>kl. ${fmtHM(m)} ${PART_OM[part]}</b>`;
      return `<section class="blk${pending ? " dirty" : ""}" style="--c:var(--ice)"><div class="bh"><div class="k">Klar til</div><div class="chips">${saved}<span class="chip" style="--c:var(--ice)">${day}</span></div></div>
<div class="stp"><button class="rb" data-rstep="-1" aria-label="30 minutter tidligere">${ico("minus", 30, 2.2)}</button><div class="tv">${mid}</div><button class="rb" data-rstep="1" aria-label="30 minutter senere">${ico("plus", 30, 2.2)}</button></div>${seg}<p class="help">${help}</p></section>`;
    }
    return `<section class="blk" style="--c:var(--ice)"><div class="bh"><div class="k">Klar til</div></div>
<div class="stp"><button class="rb" data-rstep="-1" aria-label="30 minutter tidligere"${dis}>${ico("minus", 30, 2.2)}</button><div class="tv">${mid}</div><button class="rb" data-rstep="1" aria-label="30 minutter senere"${dis}>${ico("plus", 30, 2.2)}</button></div><p class="help">${help}</p></section>`;
  }

  _html() {
    const c = this._cfg, now = new Date();
    const bat = num(this._st("battery"));
    const rng = num(this._st("range"));
    const info = statusInfo(this._hass, c, now);
    const head = headline(this._hass, c, now);
    const charging = info.tone === "go";
    const t = this._targetInfo();
    const ring = ringSvg(bat, t ? t.value : null, charging);
    const center = bat === null
      ? `<div><div class="k">Batteri</div><div class="pct">—</div><div class="none">Bilen er ikke forbundet endnu</div></div>`
      : `<div><div class="k">Batteri</div><div class="pct">${dk(bat)}<span class="u">%</span></div>${rng !== null ? `<div class="rg">${dk(rng)} km</div>` : ""}${t ? `<div class="mk"><i></i>Lader op til ${dk(t.value)} %</div>` : ""}</div>`;
    const chip = head.chip ? `<span class="chip" style="--c:${head.chip.c}"><span class="dot${head.chip.pulse ? " p" : ""}"></span>${esc(head.chip.label)}</span>` : "";
    const aur = charging ? ["rgba(107,227,168,.55)", "rgba(142,209,255,.38)", "rgba(107,227,168,.32)"]
      : info.tone === "wait" ? ["rgba(232,195,126,.36)", "rgba(142,209,255,.34)", "rgba(107,227,168,.2)"]
        : ["rgba(142,209,255,.26)", "rgba(183,164,255,.3)", "rgba(107,227,168,.14)"];

    const modeSt = this._st("charge_mode");
    const cur = this._pendingMode || (live(modeSt) ? String(modeSt.state) : "");
    const opts = modeSt?.attributes?.options;
    const canManual = !Array.isArray(opts) || opts.includes("manual");
    const manual = cur === "manual";
    const app = esc(appName(c));
    const who = c.charge_mode && canManual ? `<div class="who"><div class="k">Hvem styrer laderen?</div><div class="seg" style="--c:var(--vio)"><button data-ctl="ev" class="${manual ? "" : "on"}" aria-pressed="${!manual}">${ico("spark", 26)}<span><b>EV Ledger</b><small>vælger tiden</small></span></button><button data-ctl="app" class="${manual ? "on" : ""}" aria-pressed="${manual}">${ico("phone", 26)}<span><b>${app}</b><small>styrer selv</small></span></button></div></div>` : "";
    const banner = manual ? `<div class="note">${ico("phone", 22)}<span><b>${app} styrer laderen</b> – EV Ledger er slået fra</span></div>` : "";
    const modes = c.charge_mode ? `<section class="blk"><div class="bh"><div class="k">Opladning</div></div>${manual ? `<p class="help top">Tryk på en knap for at lade EV Ledger styre igen</p>` : ""}<div class="modes${manual ? " dim" : ""}">${MODES.map((m) => {
      const on = cur === m.option;
      const sub = this._flash.mode && this._flashMode === m.option ? "✓ Valgt" : m.hint;
      return `<button class="b ${m.key}${on ? " on" : ""}" style="--c:${m.c}" data-mode="${m.option}" aria-pressed="${on}"><span class="ic">${ico(m.icon, 24, 1.9)}</span><span class="bl">${m.label}</span><span class="s">${sub}</span></button>`;
    }).join("")}</div>${who}</section>` : "";

    const target = t ? `<section class="blk${this._pendingTarget != null ? " dirty" : ""}" style="--c:var(--gold)"><div class="bh"><div class="k">Lad op til</div>${this._flash.target ? `<span class="chip" style="--c:var(--emer)">✓ Gemt</span>` : ""}</div>
<div class="stp"><button class="rb" data-step="-1" aria-label="Mindre" ${t.value <= t.min ? "disabled" : ""}>${ico("minus", 30, 2.2)}</button><div class="tv"><div class="big">${dk(t.value)}<small>%</small></div></div><button class="rb" data-step="1" aria-label="Mere" ${t.value >= t.max ? "disabled" : ""}>${ico("plus", 30, 2.2)}</button></div>
<div class="bar"><b style="width:${bat === null ? 0 : Math.round(clamp(bat, 0, 100))}%"></b><i style="left:${Math.round(clamp(t.value, 0, 100))}%"></i></div>
<p class="help">${bat === null ? `Bilen stopper ved <b>${dk(t.value)} %</b>` : `Batteriet er på <b>${dk(bat)} %</b> – bilen stopper ved <b>${dk(t.value)} %</b>`}</p></section>` : "";

    return `<style>${CSS}${ring.keyframes}</style><ha-card><div class="aur" style="--a1:${aur[0]};--a2:${aur[1]};--a3:${aur[2]}"><i></i><i></i><i></i></div><div class="w">
<div class="top"><div><div class="k">Elbil · ${esc(c.name)}</div><div class="say">${esc(head.text)}</div></div>${chip}</div>${banner}
<div class="hero"><div class="ring">${ring.svg}<div class="ctr">${center}</div></div>
<div class="car${charging ? " on" : ""}${bat === null ? " dim" : ""}"><div class="floor"></div>${CAR_SVG(c.paint || "#ffffff")}${charging ? `<span class="badge">${ico("bolt", 20, 2)}</span>` : ""}</div></div>
${this._tiles(info, now)}${this._ready(now)}${modes}${target}</div></ha-card>`;
  }

  _render(force) {
    if (!this._cfg || !this._hass) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const el = ev.target?.closest?.("[data-mode],[data-step],[data-rstep],[data-half],[data-ctl]");
        if (!el || el.disabled) return;
        const d = el.dataset;
        if (d.mode) this._pickMode(d.mode);
        else if (d.step) this._stepTarget(Number(d.step));
        else if (d.rstep) this._stepReady(Number(d.rstep));
        else if (d.half) this._pickHalf(d.half);
        else if (d.ctl) this._pickControl(d.ctl);
      });
    }
    const html = this._html();
    if (!force && html === this._last) return;
    this._last = html;
    // Loops pick up where they were (same phase) after a redraw: every loop length divides 3960 s.
    const t = -((Date.now() / 1000) % 3960);
    this.shadowRoot.innerHTML = html.replace('<div class="w">', `<div class="w" style="--t:${t.toFixed(2)}s">`).replace('<div class="aur" style="', `<div class="aur" style="--t:${t.toFixed(2)}s;`);
  }
}

if (!customElements.get("ha-ev-simple-card")) customElements.define("ha-ev-simple-card", HAEvSimpleCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-ev-simple-card", name: "HA EV Simple Card", description: "Enkelt elbilskort med batteriring, store knapper og Klar til-tid (EV Ledger)", preview: true });
