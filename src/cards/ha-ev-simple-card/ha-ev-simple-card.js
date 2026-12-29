// HA EV Simple Card – enkelt og flot elbilskort til telefonen i samme stil som energisiden (th-energy-card):
// stor batteriring med bilen, felter med strøm og pris, "Klar til"-tid (morgen eller eftermiddag), tre store knapper
// (Smart / Lad nu / Stop) og Lad op til X %. Bruger EV Ledger-enheder, intet er fastlagt.
// 0.1.0 – første version (Claude AI).
// 0.2.0 – nyt design som energisiden: batteriring, felter, "Klar til" med morgen/eftermiddag og et valg, der lader
//         laderens egen app styre (EV Ledger "manual") (Claude AI).
// EV Ledger 0.17 (Claude AI): "Lad nu"/"Stop" gælder til bilen tages fra – et andet valg spørger først i et stort
//         vindue; batteriet vises som "ca." med "anslået" når EV Ledger regner det frem mellem bilens sene målinger.

import { onEnter, paint } from "../../shared/entry-anim.js";
import { evDoubleTap, evErrorText, evLit, evMode, evOption, evSmartMode, evStatusText } from "../../shared/ev-words.js";

const VERSION = "0.3.0";
void VERSION;
const DEAD = new Set(["unavailable", "unknown", "none", ""]);

const DEFAULTS = {
  name: "Min elbil",
  image: "",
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
  price: "",
  price_forecast: "",
  month_energy: "",
  month_cost: "",
  last_session_energy: "",
  last_session_cost: "",
  last_session_end: "",
  charger_status: "",
  charger_temperature: "",
  charger_max_current: "",
  charger_total: "",
  charger_phase_currents: [],
  planned_energy: "",
  planned_cost: "",
  week_plan: "",
  car_info: [], // rows for the "Bilen" block: entity ids or {entity, name}
};

const MODES = [
  { key: "smart", option: "smart", label: "Smart", icon: "coin", c: "var(--emer)", hint: "når strømmen er billig" },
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
  tag: '<path d="M3.5 12.2V4.8c0-.7.6-1.3 1.3-1.3h7.4l8.3 8.3a1.3 1.3 0 0 1 0 1.8l-7.4 7.4a1.3 1.3 0 0 1-1.8 0Z"/><circle cx="8.2" cy="8.2" r="1.4"/>',
  chart: '<path d="M4 20h16M7 16.5v-5M12 16.5V7M17 16.5v-8"/>',
  history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9M12 8v4.2l2.8 1.8"/>',
  charger: '<rect x="5" y="3" width="10" height="18" rx="2.2"/><path d="M8 7h4M15 11h2.2a1.8 1.8 0 0 1 1.8 1.8v3.7a1.5 1.5 0 0 0 3 0V9l-2-2.5"/><path d="M10.8 10.5 9 13.6h2.4l-1.6 3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.4"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5"/>',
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
/** Kroner in plain form: "512 kr", "61 kr", "38,90 kr". */
const kr = (n) => `${dk(n, n >= 100 || Number.isInteger(n) ? 0 : 2)} kr`;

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
  const mode = live(S("charge_mode")) ? evMode(String(S("charge_mode").state)) : "";
  const soc = num(S("battery"));
  const target = num(S("target_soc"));
  if (status === "charging" || (kw !== null && kw >= 0.1)) {
    return { text: kw !== null && kw >= 0.1 ? `Lader nu · ${dk(kw, 1)} kW` : "Lader nu", tone: "go" };
  }
  if (pluggedOn === false || status === "disconnected" || status === "not_plugged") return { text: "Ikke sat til", tone: "idle" };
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

/** EV Ledger 0.17: "Lad nu" or "Stop" chosen while plugged in holds until the car is unplugged (attributes on the charge
 * status). Returns { mode: "now" | "off", label, unplug, back } or null (no hold, or an older EV Ledger). */
export function holdInfo(hass, cfg) {
  const st = cfg?.charge_status ? hass?.states?.[cfg.charge_status] : undefined;
  const a = st?.attributes || {};
  const held = evMode(a.manual_hold);
  if (held !== "now" && held !== "off") return null;
  return { mode: held, label: held === "now" ? "Lad nu" : "Stop", unplug: a.hold_until === "unplug", back: a.hold_return_mode ? String(a.hold_return_mode) : "" };
}

/** The hold as one short line, e.g. "Lad nu gælder, til bilen tages fra". */
export function holdLine(hold) {
  if (!hold) return "";
  return hold.unplug ? `${hold.label} gælder, til bilen tages fra` : `${hold.label} er valgt af dig`;
}

/** The plain-Danish question before another plan ends the hold: { why, ask, yes, no, c }. */
export function holdAsk(hold, option, cfg) {
  const app = appName(cfg);
  const name = { smart: "Smart", now: "Lad nu", off: "Stop", manual: app }[option] || String(option);
  const c = { smart: "var(--emer)", now: "var(--gold)", off: "var(--red)", manual: "var(--vio)" }[option] || "var(--ice)";
  const charging = hold.mode === "now";
  const why = charging ? "Bilen lader nu, fordi du trykkede Lad nu." : "Laderen er stoppet, fordi du trykkede Stop.";
  let ask; let yes;
  if (option === "smart") { ask = charging ? "Vil du stoppe og lade EV Ledger styre efter Smart?" : "Vil du lade EV Ledger styre efter Smart i stedet?"; yes = "Ja, skift til Smart"; }
  else if (option === "now") { ask = "Vil du starte ladningen nu?"; yes = "Ja, lad nu"; }
  else if (option === "off") { ask = "Vil du stoppe ladningen?"; yes = "Ja, stop ladningen"; }
  else if (option === "manual") { ask = charging ? `Vil du stoppe og lade ${app} styre laderen?` : `Vil du lade ${app} styre laderen i stedet?`; yes = `Ja, lad ${app} styre`; }
  else { ask = `Vil du skifte til ${name}?`; yes = `Ja, skift til ${name}`; }
  const no = charging ? "Nej, fortsæt ladningen" : "Nej, lad den være stoppet";
  const note = hold.unplug ? `Trykker du nej, gælder ${hold.label} stadig, til bilen tages fra.` : "";
  return { why, ask, yes, no, note, c };
}

/** EV Ledger 0.17's battery level moved forward between late car readings: { value, age } (age in minutes or null), or null. */
export function socEstimate(hass, cfg) {
  const a = (cfg?.charge_status ? hass?.states?.[cfg.charge_status] : undefined)?.attributes;
  if (!a || a.battery_level_estimated !== true) return null;
  const v = Number(a.battery_level);
  if (a.battery_level === null || a.battery_level === undefined || !Number.isFinite(v)) return null;
  const age = Number(a.battery_level_age_minutes);
  return { value: v, age: a.battery_level_age_minutes != null && Number.isFinite(age) ? age : null };
}

/** "sidst målt for 12 min siden" from minutes. */
export function measuredText(age) {
  if (age === null || age === undefined || !Number.isFinite(Number(age))) return "";
  const m = Math.max(0, Math.round(Number(age)));
  if (m < 1) return "sidst målt for under 1 min siden";
  if (m < 60) return `sidst målt for ${m} min siden`;
  const h = Math.floor(m / 60), r = m % 60;
  return `sidst målt for ${h} t${r ? ` ${r} min` : ""} siden`;
}

/** The name of the charger's own app (config `manual_app`), e.g. "FusionSolar". */
function appName(cfg) {
  return String(cfg?.manual_app || "").trim() || "Laderens app";
}

/** The card's top line and status pill. Returns { text, chip: { label, c, pulse } | null }. */
export function headline(hass, cfg, now = new Date()) {
  const head = cardHeadline(hass, cfg, now);
  // The server's own sentence replaces the card's.
  const said = cfg.charge_status ? evStatusText(hass?.states?.[cfg.charge_status]) : "";
  return said ? { ...head, text: said } : head;
}

function cardHeadline(hass, cfg, now) {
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
    return { text, chip: { label: "Styr selv", c: "var(--vio)" } };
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

/* ---------- Strømpris ---------- */
/** Price points from a sensor's `prices` attribute: [{ t, p }] sorted by start (ms). Bad entries are skipped. */
export function parsePrices(st) {
  const list = Array.isArray(st?.attributes?.prices) ? st.attributes.prices : [];
  const out = [];
  for (const x of list) {
    const t = Date.parse(x?.start);
    const p = Number(x?.price ?? x?.value);
    if (Number.isFinite(t) && Number.isFinite(p)) out.push({ t, p });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Quarter-hour (or hourly) points averaged per clock hour: [{ t, p }] with t at the start of the hour. */
export function hourlyPrices(points) {
  const m = new Map();
  for (const { t, p } of points) {
    const d = new Date(t); d.setMinutes(0, 0, 0);
    const k = d.getTime();
    const e = m.get(k) || { s: 0, n: 0 };
    e.s += p; e.n++; m.set(k, e);
  }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([t, e]) => ({ t, p: e.s / e.n }));
}

/** "billig" | "normal" | "dyr" for a price compared with the day's lowest and highest price, or "" when unknown. */
export function priceLevel(p, dayPrices) {
  if (p === null || !dayPrices.length) return "";
  const lo = Math.min(...dayPrices), hi = Math.max(...dayPrices);
  if (hi - lo < 0.05) return "normal";
  const x = (p - lo) / (hi - lo);
  return x <= 1 / 3 ? "billig" : x >= 2 / 3 ? "dyr" : "normal";
}

/** Everything the price block shows: current price, its level, the next `span` hours (24; the wide chart asks for 48)
 *  and the cheapest stretch among them. */
export function priceView(st, fc, now = new Date(), span = 24) {
  const today = parsePrices(st);
  const byT = new Map();
  for (const x of [...parsePrices(fc), ...today]) byT.set(x.t, x); // today's sensor wins on overlap
  const all = [...byT.values()].sort((a, b) => a.t - b.t);
  const nowMs = now.getTime();
  let cur = num(st);
  if (cur === null) {
    const hit = all.filter((x) => x.t <= nowMs).pop();
    cur = hit && nowMs - hit.t < 3600000 ? hit.p : null;
  }
  const hour = new Date(now); hour.setMinutes(0, 0, 0);
  const hours = hourlyPrices(all).filter((h) => h.t >= hour.getTime()).slice(0, span);
  const dayP = today.filter((x) => sameDay(new Date(x.t), now)).map((x) => x.p);
  const level = priceLevel(cur, dayP.length ? dayP : hours.map((h) => h.p));
  let cheap = null;
  if (hours.length >= 2) {
    const len = hours.length >= 6 ? 3 : 1;
    for (let i = 0; i + len <= hours.length; i++) {
      let s = 0;
      for (let j = i; j < i + len; j++) s += hours[j].p;
      // the window must be whole hours in a row (no gaps)
      if (hours[i + len - 1].t - hours[i].t !== (len - 1) * 3600000) continue;
      if (!cheap || s / len < cheap.avg - 1e-9) cheap = { i, len, avg: s / len };
    }
  }
  let cheapest = null;
  for (const h of hours) if (!cheapest || h.p < cheapest.p) cheapest = h;
  return { now: cur, level, hours, cheap, cheapest };
}

/* ---------- Ladeplan ---------- */
/** EV Ledger's plan blocks still ahead (or running), with touching blocks joined: [{ s, e, kwh, cost, est, now }]. */
export function planBlocks(st, now = new Date()) {
  const raw = Array.isArray(st?.attributes?.blocks) ? st.attributes.blocks : [];
  const list = raw.map((b) => ({ s: Date.parse(b?.start), e: Date.parse(b?.end), kwh: Number(b?.kwh), cost: Number(b?.cost), est: b?.estimated === true }))
    .filter((b) => Number.isFinite(b.s) && Number.isFinite(b.e) && b.e > now.getTime()).sort((a, b) => a.s - b.s);
  const out = [];
  for (const b of list) {
    const last = out[out.length - 1];
    if (last && b.s - last.e <= 60000) {
      last.e = Math.max(last.e, b.e);
      last.kwh = (Number.isFinite(last.kwh) ? last.kwh : 0) + (Number.isFinite(b.kwh) ? b.kwh : 0);
      last.cost = (Number.isFinite(last.cost) ? last.cost : 0) + (Number.isFinite(b.cost) ? b.cost : 0);
      last.est = last.est || b.est;
    } else out.push({ ...b });
  }
  for (const b of out) b.now = b.s <= now.getTime() && b.e > now.getTime();
  return out;
}
/** "I nat", "I aften", "I dag", "I morgen" or "5/12" for when a plan block starts. */
export function planDay(d, now = new Date()) {
  const tom = new Date(now); tom.setDate(tom.getDate() + 1);
  if (sameDay(d, now)) return d.getHours() < 6 ? "I nat" : d.getHours() >= 18 ? "I aften" : "I dag";
  if (sameDay(d, tom)) return d.getHours() < 6 ? "I nat" : "I morgen";
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/* ---------- Ugeplan / engangstid (EV Ledger's week_plan switch, same attributes as the Tesla page) ---------- */
const SOURCE = { once: "kun denne gang", week: "fra ugeplanen", learned: "som bilen plejer at køre", time: "samme tid hver dag" };
/** The next ready-by time from EV Ledger's week plan: { at, source, target, once: { at, target } | null }, or null. */
export function nextReady(st, now = new Date()) {
  if (!st) return null;
  const a = st.attributes || {};
  const t = Date.parse(a.next_ready_by);
  const target = Number.isFinite(Number(a.next_target)) && a.next_target !== null && a.next_target !== "" ? Number(a.next_target) : null;
  const normal = Number.isFinite(Number(a.normal_target)) && a.normal_target !== null && a.normal_target !== "" ? Number(a.normal_target) : null;
  const ot = Date.parse(a.once?.at);
  return {
    at: Number.isFinite(t) && t > now.getTime() - 60000 ? new Date(t) : null,
    source: SOURCE[a.next_source] || "",
    target: target !== null && (normal === null || Math.round(target) !== Math.round(normal)) ? target : null,
    once: Number.isFinite(ot) && ot > now.getTime() ? { at: new Date(ot) } : null,
    on: String(st.state) === "on",
  };
}
/** "i dag kl. 07:00", "i morgen kl. 07:00" or "fredag kl. 07:00" (further ahead: "12/12 kl. 07:00"). */
export function aheadText(d, now = new Date()) {
  if (sameDay(d, now)) return `i dag kl. ${hhmm(d)}`;
  const tom = new Date(now); tom.setDate(tom.getDate() + 1);
  if (sameDay(d, tom)) return `i morgen kl. ${hhmm(d)}`;
  const days = (d.getTime() - now.getTime()) / 86400000;
  return days < 6.5 ? `${WEEKDAY[d.getDay()]} kl. ${hhmm(d)}` : `${d.getDate()}/${d.getMonth() + 1} kl. ${hhmm(d)}`;
}

/* ---------- Laderen ---------- */
const CHARGER = {
  0: ["Klar", "var(--ice)"], 1: ["Bilen er sat til", "var(--ice)"], 2: ["Venter på start", "var(--gold)"], 3: ["Lader", "var(--emer)"],
  4: ["Færdig", "var(--emer)"], 5: ["Fejl", "var(--red)"], 6: ["Venter", "var(--gold)"], 7: ["Opdaterer", "var(--vio)"], 8: ["Starter", "var(--gold)"],
  9: ["Alarm", "var(--red)"], 10: ["Venter på solstrøm", "var(--gold)"], 11: ["Lader på solstrøm", "var(--emer)"],
};
/** The charger's numeric status code in plain Danish: { text, c } or null when unknown. */
export function chargerStatus(st) {
  const n = num(st);
  const e = n === null ? null : CHARGER[Math.round(n)];
  return e ? { text: e[0], c: e[1], charging: n === 3 || n === 11 } : null;
}

const WEEKDAY = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
const MONTH = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
/** "i dag kl. 18:30", "i går kl. 07:10", "mandag kl. 07:10" or "4. december" in plain words. */
export function whenText(d, now = new Date()) {
  if (sameDay(d, now)) return `i dag kl. ${hhmm(d)}`;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return `i går kl. ${hhmm(d)}`;
  const days = (now.getTime() - d.getTime()) / 86400000;
  if (days > 0 && days < 6.5) return `${WEEKDAY[d.getDay()]} kl. ${hhmm(d)}`;
  return `${d.getDate()}. ${MONTH[d.getMonth()]}`;
}
/** A date from an input_datetime state ("2026-12-04 18:30:00") or an ISO string, else null. */
export function parseWhen(st) {
  if (!live(st)) return null;
  const t = Date.parse(String(st.state).trim().replace(" ", "T"));
  return Number.isFinite(t) ? new Date(t) : null;
}

// Ingen tegnet bil: kun et rigtigt foto via "image:" (fx /local/bil.png), ellers vises ringen alene.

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
    if (charging) arc += `<circle class="halo" data-ring="h" cx="200" cy="200" r="${R}" fill="none" stroke="url(#evG)" stroke-width="18" stroke-linecap="round" ${dash} filter="url(#evB)"/>`;
    arc += `<circle data-ring="a" cx="200" cy="200" r="${R}" fill="none" stroke="url(#evG)" stroke-width="16" stroke-linecap="round" ${dash}/>`;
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
.car img{display:block;width:100%;height:auto}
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
.stp{display:grid;grid-template-columns:84px minmax(0,1fr) 84px;align-items:center;gap:10px;margin-top:10px}
.rb{width:84px;height:84px;border-radius:24px;display:grid;place-items:center;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px var(--hair);transition:transform .2s,background .25s}
.rb:hover{background:rgba(255,255,255,.11)}.rb:active{transform:scale(.95)}
.rb:disabled{opacity:.3;cursor:default}
.tv{text-align:center;min-width:0}
.tv .big{font-size:clamp(52px,15vw,66px);font-weight:300;letter-spacing:-.045em;line-height:1;white-space:nowrap}
.tv .big small{font-size:.42em;font-weight:500;letter-spacing:0;color:var(--mut);margin-left:.14em}
.tv .part{font-size:18px;font-weight:500;color:var(--c);margin-top:7px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:16px;padding:5px;border-radius:20px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px var(--hair)}
.seg button{min-height:80px;border-radius:15px;background:transparent;color:var(--mut);display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 10px;text-align:left;transition:background .3s,color .3s,box-shadow .3s}
.seg button b{display:block;font-size:18px;font-weight:600;color:inherit}
.seg button small{display:block;font-size:14px;font-weight:500;margin-top:2px;opacity:.85}
.seg button.on{color:var(--c);background:color-mix(in srgb,var(--c) 18%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 55%,transparent)}
.seg button.on b{color:var(--ink)}
.help{font-size:16px;line-height:1.45;color:var(--mut);margin:13px 2px 0}
.help b{color:var(--ink);font-weight:500}
.note{display:flex;align-items:center;gap:12px;margin-top:14px;padding:13px 15px;border-radius:18px;font-size:15.5px;line-height:1.35;color:var(--ink);
  background:color-mix(in srgb,var(--vio) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--vio) 32%,transparent)}
.note .ico{color:var(--vio)}.note b{font-weight:600}
.help.top{margin:8px 2px 0}
.modes.dim .b{opacity:.5}
.who{margin-top:16px;padding-top:16px;border-top:1px solid var(--hair)}
.who .seg{margin-top:10px}
.modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
.b{position:relative;min-height:128px;min-width:0;padding:14px 6px 12px;border-radius:20px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;transition:transform .25s,box-shadow .3s,background .3s}
.b:active{transform:scale(.97)}
.b .ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 12%,transparent)}
.b .bl{font-size:21px;font-weight:600;line-height:1.1}
.b .s{font-size:13px;color:var(--mut);line-height:1.25}
.b.on{background:linear-gradient(160deg,color-mix(in srgb,var(--c) 26%,transparent),color-mix(in srgb,var(--c) 9%,transparent));
  box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--c) 75%,transparent),0 18px 34px -20px var(--c)}
.b.on .ic{color:#15130d;background:var(--c)}
.b.on .s{color:var(--ink)}
.bar{position:relative;height:10px;border-radius:10px;background:rgba(255,255,255,.07);margin:18px 4px 0}
.bar b{position:absolute;inset:0 auto 0 0;border-radius:10px;background:linear-gradient(90deg,rgba(63,201,139,.45),#6be3a8)}
.bar i{position:absolute;top:-6px;bottom:-6px;width:4px;margin-left:-2px;border-radius:4px;background:var(--gold);box-shadow:0 0 10px var(--gold)}
.pv{font-size:clamp(44px,13vw,54px);font-weight:300;letter-spacing:-.045em;line-height:1;margin-top:10px;white-space:nowrap}
.pv .u{font-size:.36em}
.chart{position:relative;display:grid;gap:3px;align-items:end;height:92px;margin-top:18px;padding:0 1px}
.chart .band{position:absolute;--cw:calc((100% - 2px - (var(--n) - 1) * 3px) / var(--n));left:calc(1px + var(--i) * (var(--cw) + 3px) - 2px);width:calc(var(--l) * var(--cw) + (var(--l) - 1) * 3px + 4px);top:-6px;bottom:-4px;border-radius:10px;pointer-events:none;background:linear-gradient(180deg,rgba(107,227,168,0),rgba(107,227,168,.13));box-shadow:inset 0 -2px 0 rgba(107,227,168,.5)}
.chart i{position:relative;display:block;min-height:4px;border-radius:4px 4px 2px 2px;background:rgba(244,241,234,.15)}
.chart i.c{background:linear-gradient(180deg,#8ef0bd,rgba(63,201,139,.55));box-shadow:0 0 12px -2px rgba(107,227,168,.55)}
.chart i.n{background:linear-gradient(180deg,#ffe2a6,var(--gold));box-shadow:0 0 12px -2px var(--gold)}
.axis{display:grid;gap:3px;margin-top:7px;height:14px;padding:0 1px}
.axis span{font-size:11.5px;line-height:14px;color:var(--faint);white-space:nowrap;overflow:visible}
.axis span.n{color:var(--gold);font-weight:600}
.help.lg{display:flex;align-items:center;gap:9px}
.dot{display:inline-block;width:10px;height:10px;border-radius:3px;flex:none}
.dot.c{background:#6be3a8;box-shadow:0 0 8px rgba(107,227,168,.7)}
.chart i.p{background:linear-gradient(180deg,#bfe6ff,rgba(142,209,255,.55));box-shadow:0 0 12px -2px rgba(142,209,255,.6)}
.chart i.n.p{background:linear-gradient(180deg,#ffe2a6,var(--gold))}
.dot.pl{background:var(--ice);box-shadow:0 0 8px rgba(142,209,255,.7)}
.help.sm{margin-top:6px}
.plist{display:grid;gap:8px;margin-top:12px}
.pr{display:flex;align-items:center;gap:12px;padding:13px 14px;border-radius:18px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
.pr.on{background:color-mix(in srgb,var(--emer) 10%,rgba(10,12,18,.42));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--emer) 50%,transparent)}
.pw{flex:none;width:76px;font-size:15px;font-weight:600;color:var(--ice)}
.pr.on .pw{color:var(--emer)}
.pm{flex:1;min-width:0}
.pt{font-size:22px;font-weight:400;letter-spacing:-.02em;line-height:1.1;white-space:nowrap}
.ps{font-size:14.5px;color:var(--mut);margin-top:4px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.est{font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;color:var(--gold);background:color-mix(in srgb,var(--gold) 12%,transparent)}
.pnone{font-size:18px;color:var(--mut);margin:12px 2px 2px}
.note.warn{background:color-mix(in srgb,var(--coral) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--coral) 34%,transparent)}
.note.warn .ico{color:var(--coral)}
.nxt,.once{display:flex;align-items:center;gap:13px;margin-top:14px;padding:14px 15px;border-radius:18px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
.nxt .ico{color:var(--ice)}
.nl{font-size:14px;color:var(--mut)}
.nv{font-size:20px;font-weight:500;letter-spacing:-.01em;margin-top:2px}
.ns{font-size:14px;color:var(--ice);margin-top:2px}
.once{justify-content:space-between;background:color-mix(in srgb,var(--gold) 9%,rgba(10,12,18,.42));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gold) 30%,transparent)}
.big2{flex:none;min-width:96px;min-height:60px;padding:0 18px;border-radius:18px;font-size:18px;font-weight:600;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px var(--hair)}
.big2:active{transform:scale(.97)}.big2:disabled{opacity:.6;cursor:default}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.st{min-width:0;padding:15px 14px 14px;border-radius:18px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
.st .k{font-size:11.5px;letter-spacing:.14em}
.st .v{font-size:32px;font-weight:300;letter-spacing:-.04em;line-height:1;margin-top:11px;white-space:nowrap}
.st .v .u{font-size:.44em}
.st .sub{font-size:16px;color:var(--ink);opacity:.82;margin-top:7px;white-space:nowrap}
.last{display:flex;align-items:center;gap:13px;margin-top:12px}
.last.sep{margin-top:14px;padding-top:14px;border-top:1px solid var(--hair)}
.lic{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;flex:none;color:var(--vio);background:color-mix(in srgb,var(--vio) 13%,transparent)}
.lv{font-size:20px;font-weight:500;letter-spacing:-.01em;line-height:1.2}
.ls{font-size:15px;color:var(--mut);margin-top:3px}
.facts{margin-top:10px;padding:2px 14px;border-radius:18px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
.f{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:12px 0;font-size:16px;color:var(--mut)}
.f+.f{border-top:1px solid var(--hair)}
.fv{font-size:22px;font-weight:400;letter-spacing:-.02em;line-height:1;color:var(--ink);white-space:nowrap}
.fv .u{font-size:.62em}
.ph{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:14px}
.pb{height:8px;border-radius:8px;background:rgba(255,255,255,.07);overflow:hidden;position:relative}
.pb b{position:absolute;inset:0 auto 0 0;border-radius:8px;background:linear-gradient(90deg,rgba(63,201,139,.45),#6be3a8)}
.pl{font-size:13px;color:var(--mut);margin-top:7px;white-space:nowrap}
@media(max-width:1100px){:host{padding:calc(env(safe-area-inset-top,0px) + 14px) 0 112px}}
@media(max-width:420px){.w{padding:20px 14px 16px}.say{font-size:20px}.tile{padding:14px 12px 13px}.tile .t{gap:7px}.tile .t .k{letter-spacing:.1em}.tile .v{font-size:30px}
  .stp{grid-template-columns:74px minmax(0,1fr) 74px}.rb{width:74px;height:74px;border-radius:22px}.b .bl{font-size:19px}.b .s{font-size:12px}.seg button{gap:7px;padding:8px 6px}.seg .ico{display:none}
  .pr{gap:10px;padding:12px}.pw{width:52px}.pt{font-size:20px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

// Wider screens (tablet and PC). The phone layout above stays as it is: there the wrappers below do nothing
// (display:contents) and the blocks keep their phone order. The layout follows the card's own width (container
// queries), so the card also works in a narrow column on a big screen.
const WIDE = `
.cq{container-type:inline-size}
.lay,.hrow,.gl,.gr,.ga,.gb,.gc,.gd,.pxm{display:contents}
.cols{display:flex;flex-direction:column}
.s-plan{order:1}.s-ready{order:2}.s-modes{order:3}.s-target{order:4}.s-usage{order:5}.s-charger{order:6}.s-car{order:7}
.pxd{display:none}
@container (min-width:700px){
  ha-card{max-width:none}
  .w{padding:21px 24px 22px}
  .say{font-size:25px}
  .lay{display:block}
  .hrow{display:grid;grid-template-columns:minmax(250px,300px) minmax(0,1fr);gap:12px;margin-top:14px;align-items:center}
  .hero{align-self:center}
  .hero{margin-top:0}
  .ring{width:min(300px,100%)}
  .tiles{margin-top:0;grid-template-columns:1fr;grid-auto-rows:1fr;align-self:stretch}
  .tiles.t4{grid-template-columns:1fr 1fr}
  .tile:last-child:nth-child(odd){grid-column:auto}
  .tile{display:flex;flex-direction:column;justify-content:center}
  .hrow .s-price{grid-column:1/-1;margin-top:0;display:flex;flex-direction:column}
  .pxm{display:none}
  .pxd{display:flex;flex-direction:column;flex:1;min-height:0}
  .ptop{display:flex;align-items:flex-end;justify-content:space-between;gap:12px 20px;flex-wrap:wrap}
  .pf{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;flex:1 1 440px;max-width:640px}
  .pf>div{min-width:0;padding:11px 13px 10px;border-radius:16px;background:rgba(10,12,18,.42);box-shadow:inset 0 0 0 1px var(--hair)}
  .pf .k{font-size:11px;letter-spacing:.16em;color:var(--c)}
  .pfv{font-size:19px;font-weight:500;letter-spacing:-.01em;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pfs{font-size:13px;color:var(--mut);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .chart.wide{flex:1;height:auto;min-height:150px;margin-top:30px;
    background:linear-gradient(rgba(244,241,234,.05),rgba(244,241,234,.05)) 0 100%/100% 1px no-repeat,
      linear-gradient(rgba(244,241,234,.035),rgba(244,241,234,.035)) 0 50%/100% 1px no-repeat}
  .chart.wide i em{position:absolute;left:50%;bottom:calc(100% + 5px);transform:translateX(-50%);font-style:normal;font-size:12px;font-weight:600;white-space:nowrap;pointer-events:none}
  .chart.wide i em.lo{color:var(--emer)}.chart.wide i em.hi{color:var(--coral)}
  .chart .mid{position:absolute;--cw:calc((100% - 2px - (var(--n) - 1) * 3px) / var(--n));left:calc(1px + var(--i) * (var(--cw) + 3px) - 2px);top:-28px;bottom:-4px;
    border-left:1px dashed rgba(244,241,234,.3);pointer-events:none}
  .chart .mid b{position:absolute;top:0;left:7px;font-size:12px;font-weight:600;color:var(--mut);white-space:nowrap}
  .lgd{display:flex;flex-wrap:wrap;gap:6px 20px;margin-top:12px;font-size:14px;color:var(--mut)}
  .lgd span{display:inline-flex;align-items:center;gap:8px}
  .dot.nw{background:var(--gold);box-shadow:0 0 8px var(--gold)}
  .cols{flex-direction:row;align-items:stretch;gap:12px;margin-top:12px}
  .gl,.gr{display:flex;flex-direction:column;gap:12px;flex:1 1 0;min-width:0}
  .ga,.gb,.gc,.gd{display:flex;flex-direction:column;gap:12px;min-width:0}
  .ga:empty,.gb:empty,.gc:empty,.gd:empty,.gl:empty,.gr:empty{display:none}
  .cols .blk{margin-top:0;order:0}
  .cols .blk:last-child{flex:1 0 auto}
  .chart.wide i.o{opacity:.45}
}
@container (min-width:1060px){
  .hrow{grid-template-columns:300px minmax(260px,22%) minmax(0,1fr);align-items:stretch}
  .hrow .s-price{grid-column:auto}
  .hrow .hero+.s-price{grid-column:2/-1}
  .ring{width:min(280px,100%)}
  .chart.wide{min-height:104px}
  .pf>div{padding:9px 12px 8px}.pfv{font-size:18px;margin-top:5px}
  .lgd{margin-top:9px}
  .blk{padding:16px 16px 15px}
  .modes{margin-top:10px}.b{min-height:96px;padding:10px 6px 9px;gap:5px}.b .ic{width:38px;height:38px;border-radius:13px}
  .seg{margin-top:12px}.seg button{min-height:64px}
  .who{margin-top:12px;padding-top:12px}.who .seg{margin-top:9px}
  .stp{grid-template-columns:70px minmax(0,1fr) 70px;margin-top:6px}.rb{width:70px;height:70px;border-radius:22px}
  .tv .big{font-size:58px}.tv .part{font-size:17px;margin-top:5px}
  .help{margin-top:11px}
  .bar{margin-top:14px}
  .nxt,.once{margin-top:12px;padding:11px 14px}
  .facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:0}
  .f{flex-direction:column;align-items:flex-start;justify-content:space-between;gap:9px;padding:12px 14px;font-size:14px;min-width:0}
  .f+.f{border-top:0;border-left:1px solid var(--hair)}
  .fv{font-size:21px}
  .ph{margin-top:12px}
  .s-car .facts{grid-template-columns:repeat(2,minmax(0,1fr))}
  .s-car .f{flex-direction:row;align-items:baseline}
  .s-car .f:nth-child(odd){border-left:0}
  .s-car .f:nth-child(n+3){border-top:1px solid var(--hair)}
}
@container (min-width:1060px){
  /* PC: three columns (control, ready time, plan) with usage and charger side by side below them. */
  .cols{flex-wrap:wrap}
  .gl,.gr{display:contents}
  .ga,.gb,.gc{flex:1 1 calc((100% - 24px) / 3)}
  .gd{flex:1 1 100%;flex-direction:row}
  .cols .gd>.blk{flex:1 1 0;min-width:0}
}
@container (min-width:1600px){
  /* Big PC screen: four columns side by side, so everything fits on a 1920 x 1080 screen. */
  .cols{flex-wrap:nowrap}
  .ga,.gb,.gc,.gd{flex:1 1 0}
  .gd{flex-direction:column}
  .cols .gd>.blk{flex:0 0 auto}
  .cols .gd>.blk:last-child{flex:1 0 auto}
}
`;

/* EV Ledger 0.17: the hold line and the question before a hold is ended (a sheet over the page, outside the card). */
const ASK_CSS = `
.hold{display:flex;align-items:center;gap:9px;margin:10px 0 0;padding:9px 13px;border-radius:14px;font-size:15px;font-weight:500;line-height:1.3;
  color:var(--ink);background:color-mix(in srgb,var(--c) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 32%,transparent)}
.hold .ico{color:var(--c)}
.pct .ca{font-size:.3em;font-weight:500;letter-spacing:0;color:var(--mut);margin-right:.18em}
.ctr .k.ek{color:var(--gold);letter-spacing:.18em}
.ctr .ms{font-size:12.5px;line-height:1.2;color:var(--mut);margin-top:6px;white-space:nowrap}
.ms+.rg{margin-top:5px}
.ask{position:fixed;inset:0;z-index:999;display:flex;align-items:flex-end;justify-content:center;padding:14px 12px max(14px,env(safe-area-inset-bottom))}
.ask-bg{position:absolute;inset:0;background:rgba(3,5,9,.66);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.ask.new .ask-bg{animation:askIn .2s ease-out}.ask.new .sheet{animation:askUp .26s cubic-bezier(.2,.9,.3,1)}
.sheet{position:relative;width:min(520px,100%);padding:24px 18px 18px;border-radius:28px;text-align:center;color:var(--ink);
  background:linear-gradient(180deg,color-mix(in srgb,var(--c) 14%,rgba(22,25,33,.98)),rgba(16,18,25,.98) 55%);
  box-shadow:0 30px 80px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,255,255,.08)}
.sheet .si{display:grid;place-items:center;width:58px;height:58px;margin:0 auto 14px;border-radius:19px;color:var(--h);background:color-mix(in srgb,var(--h) 16%,transparent)}
.sheet .why{margin:0;font-size:17px;line-height:1.4;color:var(--mut)}
.sheet h2{margin:8px 0 0;font-size:23px;font-weight:600;line-height:1.3;letter-spacing:-.01em}
.sheet .nt{margin:10px 0 0;font-size:14.5px;line-height:1.4;color:var(--faint)}
.sheet .bt{display:grid;gap:10px;margin-top:20px}
.sheet .bt button{min-height:64px;padding:12px 16px;border-radius:20px;font-size:19px;font-weight:600;line-height:1.2}
.sheet .yes{color:#0d0f15;background:var(--c);box-shadow:0 10px 30px -12px var(--c)}
.sheet .no{color:var(--ink);background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
@keyframes askIn{from{opacity:0}}
@keyframes askUp{from{transform:translateY(40px);opacity:0}}
@media (min-width:700px){.ask{align-items:center}}
@media (prefers-reduced-motion:reduce){.ask.new .ask-bg,.ask.new .sheet{animation:none}}
`;

const HOLD_MS = 8000; // keep showing a sent value until Home Assistant reports it (or this long)

const CAR_WORDS = {
  lock: { locked: "Låst", unlocked: "Ikke låst", open: "Åben" },
  cover: { closed: "Lukket", open: "Åben", opening: "Åbner", closing: "Lukker" },
  device_tracker: { home: "Hjemme", not_home: "Ude" },
  binary_sensor: { on: "Til", off: "Fra" }, switch: { on: "Til", off: "Fra" },
};
/** One row of the "Bilen" block as [value, unit] in plain Danish; tyre pressure in kPa is shown in bar. */
function carValue(id, st) {
  if (!live(st)) return ["—", ""];
  const word = CAR_WORDS[String(id).split(".")[0]]?.[st.state];
  if (word) return [word, ""];
  const n = num(st), unit = String(st.attributes?.unit_of_measurement || "");
  if (n === null) return [String(st.state), ""];
  if (unit === "kPa") return [dk(n / 100, 1), "bar"];
  return [dk(n, Number.isInteger(n) || Math.abs(n) >= 1000 ? 0 : 1), unit];
}

class HAEvSimpleCard extends HTMLElement {
  static getStubConfig() { return { ...DEFAULTS }; }

  static getConfigForm() {
    const e = (name, domain) => ({ name, selector: { entity: domain ? { domain } : {} } });
    return { schema: [
      { name: "name", selector: { text: {} } }, { name: "image", selector: { text: {} } },
      e("battery", "sensor"), e("range", "sensor"), e("plugged", "binary_sensor"), e("charger_power", "sensor"),
      e("session_energy", "sensor"), e("next_charge_start", "sensor"), e("charge_status", "sensor"),
      e("charge_mode", "select"), e("target_soc", "number"), e("ready_by", "time"), e("today_energy", "sensor"), e("today_cost", "sensor"),
      { name: "manual_app", selector: { text: {} } },
      e("price", "sensor"), e("price_forecast", "sensor"), e("month_energy", "sensor"), e("month_cost", "sensor"),
      e("last_session_energy", "sensor"), e("last_session_cost", "sensor"), e("last_session_end", "input_datetime"),
      e("week_plan", "switch"), e("planned_energy", "sensor"), e("planned_cost", "sensor"),
      e("charger_status", "sensor"), e("charger_temperature", "sensor"), e("charger_max_current", "number"), e("charger_total", "sensor"),
      { name: "charger_phase_currents", selector: { entity: { domain: "sensor", multiple: true } } },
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

  connectedCallback() {
    // Entry animation: numbers count up, bars and the ring grow, blocks slide in (shared/entry-anim.js).
    this._ea = {}; this._en?.dispose();
    this._en = onEnter(this, () => paint(this.shadowRoot, this._ea, true, "section.blk"));
    this._en.poke();
  }

  disconnectedCallback() {
    this._en?.dispose();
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

  /** Remove EV Ledger's one-time ready-by time, so the normal time or the week plan is used again. */
  _clearOnce() {
    if (!this._cfg.week_plan) return;
    this._hass?.callService("evledger", "clear_ready_by_once", { entity_id: this._cfg.week_plan });
    this._flashOn("once"); this._render(true);
  }

  _pickMode(option, sure = false) {
    if (!this._cfg.charge_mode) return;
    // EV Ledger 0.17: during a "Lad nu"/"Stop" hold another plan ends it, so ask first in plain words.
    const hold = holdInfo(this._hass, this._cfg);
    const ending = this._pendingMode && hold && this._pendingMode !== hold.mode;
    if (!sure && hold && option !== hold.mode && !ending) { this._ask = option; this._render(true); return; }
    this._ask = ""; this._error = "";
    this._pendingMode = option;
    this._flash = { ...this._flash, mode: false };
    // Smart sends the car's normal mode (the price limit when it is on).
    const wanted = option === "smart" ? evSmartMode(this._st("charge_mode"), this._st("charge_status")) : option;
    const send = evOption(wanted, this._st("charge_mode")?.attributes?.options);
    const sent = `${this._cfg.charge_mode}:${send}`;
    if (evDoubleTap(this._sent, sent)) { this._render(true); return; }
    this._sent = { key: sent, at: Date.now() };
    let call;
    try { call = Promise.resolve(this._hass?.callService("select", "select_option", { entity_id: this._cfg.charge_mode, option: send })); }
    catch (err) { call = Promise.reject(err); }
    this._render(true);
    // "✓ Valgt" only once Home Assistant has taken the choice; a refusal is shown.
    return call.then(() => {
      if (this._pendingMode !== option) return;
      this._flashMode = option; this._flashOn("mode"); this._render(true);
    }, (err) => {
      if (this._pendingMode !== option) return;
      this._pendingMode = ""; this._sent = null; this._error = evErrorText(err); this._render(true);
    });
  }

  /** The answer in the question sheet: "yes" sends the plan, "no" sends nothing. */
  _answer(yes) {
    const option = this._ask;
    this._ask = "";
    if (yes && option) this._pickMode(option, true);
    else this._render(true);
  }

  /** The question sheet while a hold would be ended (gone again when the hold ends by itself). */
  _askHtml() {
    if (!this._ask) { this._askDrawn = ""; return ""; }
    const hold = holdInfo(this._hass, this._cfg);
    if (!hold) { this._ask = ""; this._askDrawn = ""; return ""; }
    // Slide in once: a redraw while it is open (a new state from Home Assistant) does not play it again.
    const fresh = this._askDrawn !== this._ask;
    this._askDrawn = this._ask;
    const q = holdAsk(hold, this._ask, this._cfg);
    const hc = hold.mode === "now" ? "var(--gold)" : "var(--red)";
    return `<div class="ask${fresh ? " new" : ""}" role="dialog" aria-modal="true" aria-labelledby="askq"><div class="ask-bg" data-ask="no"></div><div class="sheet" style="--c:${q.c};--h:${hc}">
<span class="si">${ico(hold.mode === "now" ? "bolt" : "stop", 30, 1.9)}</span><p class="why">${esc(q.why)}</p><h2 id="askq">${esc(q.ask)}</h2>${q.note ? `<p class="nt">${esc(q.note)}</p>` : ""}
<div class="bt"><button class="yes" data-ask="yes">${esc(q.yes)}</button><button class="no" data-ask="no">${esc(q.no)}</button></div></div></div>`;
  }

  /** Who controls the charger: "app" hands it to the charger's own app (EV Ledger mode "manual"), "ev" takes it back (Smart). */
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
    const tile = (col, icon, label, value, unit, sub, viz, n) => `<div class="tile" style="--c:${col}"><div class="t">${ico(icon, 18)}<span class="k">${label}</span></div><div class="v"${n ? ` data-ct="tile:${label}" data-v="${n[0]}" data-d="${n[1]}"` : ""}>${value}${unit ? `<span class="u">${unit}</span>` : ""}</div><div class="sub">${sub}</div>${viz || ""}</div>`;
    if (c.charger_power) {
      const kw = powerKw(this._st("charger_power"));
      const on = kw !== null && kw >= 0.1;
      out.push(tile("var(--emer)", "bolt", "Lader nu", kw === null ? "—" : dk(kw, 1), kw === null ? "" : "kW", kw === null ? "ingen måling" : on ? "strøm til bilen" : "lader ikke lige nu",
        `<div class="viz${on ? " on" : ""}"><b data-gr="x" data-k="viz:kw" style="width:${kw === null ? 0 : Math.round(clamp(kw / 11, 0, 1) * 100)}%"></b></div>`, kw === null ? null : [kw, 1]));
    }
    if (c.session_energy) {
      const e = num(this._st("session_energy"));
      out.push(tile("var(--ice)", "battery", "Denne ladning", e === null ? "—" : dk(e, 1), e === null ? "" : "kWh", e === null ? "ingen ladning endnu" : "ladet denne gang", "", e === null ? null : [e, 1]));
    }
    if (c.next_charge_start && !this._planShown) {
      const st = this._st("next_charge_start");
      const start = planStart(st);
      if (info.tone === "go") {
        const end = planEnd(st, now);
        out.push(tile("var(--gold)", "clock", "Næste start", "Nu", "", end ? `til ca. kl. ${hhmm(end)}` : "bilen lader nu"));
      } else if (start && start.getTime() > now.getTime() - 60000) {
        out.push(tile("var(--gold)", "clock", "Næste start", hhmm(start), "", dayWord(start, now)));
      } else out.push(tile("var(--gold)", "clock", "Næste start", "—", "", "ingen plan lige nu"));
    }
    // "I dag" moves into the Forbrug block when the month is shown there too.
    if ((c.today_energy || c.today_cost) && !(this._st("month_energy") || this._st("month_cost"))) {
      const kwh = c.today_energy ? num(this._st("today_energy")) : null;
      const kr = c.today_cost ? num(this._st("today_cost")) : null;
      if (kwh !== null) out.push(tile("var(--vio)", "cal", "I dag", dk(kwh, 1), "kWh", kr !== null ? `pris ${dk(kr, 2)} kr` : "ladet i dag", "", [kwh, 1]));
      else if (kr !== null) out.push(tile("var(--vio)", "cal", "I dag", dk(kr, 2), "kr", "pris i dag", "", [kr, 2]));
      else out.push(tile("var(--vio)", "cal", "I dag", "—", "", "intet ladet endnu"));
    }
    return out.length ? `<div class="tiles t${out.length}">${out.join("")}</div>` : "";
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
      const nx = nextReady(this._st("week_plan"), now);
      let extra = "";
      if (nx && nx.at && !nx.once) {
        const differs = nx.once || (nx.on && hhmm(nx.at) !== fmtHM(m));
        if (differs) help = `Normal tid er <b>kl. ${fmtHM(m)}</b>`;
        extra = `<div class="nxt">${ico("cal", 24)}<div><div class="nl">Næste gang klar</div><div class="nv">${aheadText(nx.at, now)}</div>${nx.source || nx.target !== null ? `<div class="ns">${[nx.source, nx.target !== null ? `op til ${dk(nx.target)} %` : ""].filter(Boolean).join(" · ")}</div>` : ""}</div></div>`;
      }
      if (nx && nx.once) {
        const gone = this._flash.once;
        const tgt = nx.at && Math.abs(nx.at.getTime() - nx.once.at.getTime()) < 60000 && nx.target !== null ? `<div class="ns">op til ${dk(nx.target)} %</div>` : "";
        if (nx.once) help = `Normal tid er <b>kl. ${fmtHM(m)}</b>`;
        extra += `<div class="once"><div><div class="nl">Kun denne gang klar</div><div class="nv">${aheadText(nx.once.at, now)}</div>${tgt}</div><button class="big2" data-once="clear"${gone ? " disabled" : ""}>${gone ? "✓ Slettet" : "Slet"}</button></div>`;
      }
      return `<section class="blk s-ready${pending ? " dirty" : ""}" style="--c:var(--ice)"><div class="bh"><div class="k">Klar til</div><div class="chips">${saved}<span class="chip" style="--c:var(--ice)">${day}</span></div></div>
<div class="stp"><button class="rb" data-rstep="-1" aria-label="30 minutter tidligere">${ico("minus", 30, 2.2)}</button><div class="tv">${mid}</div><button class="rb" data-rstep="1" aria-label="30 minutter senere">${ico("plus", 30, 2.2)}</button></div>${seg}<p class="help">${help}</p>${extra}</section>`;
    }
    return `<section class="blk s-ready" style="--c:var(--ice)"><div class="bh"><div class="k">Klar til</div></div>
<div class="stp"><button class="rb" data-rstep="-1" aria-label="30 minutter tidligere"${dis}>${ico("minus", 30, 2.2)}</button><div class="tv">${mid}</div><button class="rb" data-rstep="1" aria-label="30 minutter senere"${dis}>${ico("plus", 30, 2.2)}</button></div><p class="help">${help}</p></section>`;
  }

  /** Strømpris: the price now, a word for it and the next 24 hours as small bars with the cheapest hours in green. */
  _price(now, plan) {
    const st = this._st("price");
    if (!st) return "";
    const v = priceView(st, this._st("price_forecast"), now);
    const planned = (t) => !!plan && plan.some((b) => b.s < t + 3600000 && b.e > t);
    const LV = { billig: ["Billig nu", "var(--emer)"], normal: ["Normal pris", "var(--ice)"], dyr: ["Dyr nu", "var(--coral)"] };
    const lv = LV[v.level];
    const chip = lv ? `<span class="chip" style="--c:${lv[1]}">${lv[0]}</span>` : "";
    const big = v.now === null ? `<div class="pv">—</div>` : `<div class="pv">${dk(v.now, 2)}<span class="u">kr/kWh</span></div>`;
    let chart = "", help = "";
    if (v.hours.length >= 2) {
      const ps = v.hours.map((h) => h.p);
      const lo = Math.min(...ps), hi = Math.max(...ps), span = hi - lo || 1;
      const inCheap = (i) => v.cheap && i >= v.cheap.i && i < v.cheap.i + v.cheap.len;
      const bars = v.hours.map((h, i) => {
        const pct = Math.round(16 + ((h.p - lo) / span) * 84);
        const cls = [i === 0 ? "n" : "", inCheap(i) ? "c" : "", planned(h.t) ? "p" : ""].filter(Boolean).join(" ");
        return `<i${cls ? ` class="${cls}"` : ""} data-gr="y" style="height:${pct}%" title="kl. ${hhmm(new Date(h.t))}: ${dk(h.p, 2)} kr"></i>`;
      }).join("");
      const axis = v.hours.map((h, i) => {
        const hr = new Date(h.t).getHours();
        const lab = i === 0 ? "nu" : hr % 6 === 0 && i > 1 && i < v.hours.length - 1 ? pad(hr) : "";
        return `<span${i === 0 ? ' class="n"' : ""}>${lab}</span>`;
      }).join("");
      const cols = `grid-template-columns:repeat(${v.hours.length},minmax(0,1fr))`;
      const band = v.cheap ? `<span class="band" style="--n:${v.hours.length};--i:${v.cheap.i};--l:${v.cheap.len}"></span>` : "";
      chart = `<div class="chart" style="${cols}">${band}${bars}</div><div class="axis" style="${cols}">${axis}</div>`;
      if (v.cheap) {
        const a = new Date(v.hours[v.cheap.i].t), b = new Date(v.hours[v.cheap.i].t + v.cheap.len * 3600000);
        const day = sameDay(a, now) ? "" : `${dayWord(a, now)} `;
        help = `<p class="help lg"><i class="dot c"></i><span>Billigst ${day}<b>kl. ${pad(a.getHours())}–${pad(b.getHours())}</b> · ca. ${dk(v.cheap.avg, 2)} kr</span></p>`;
      }
      if (v.hours.some((h) => planned(h.t))) help += `<p class="help lg sm"><i class="dot pl"></i><span>Bilen lader i de blå timer</span></p>`;
    } else help = `<p class="help">Priserne for de næste timer kan ikke ses lige nu.</p>`;
    // Phones get the 24-hour chart above; wider screens show the wide one below (CSS picks one).
    return `<section class="blk s-price" style="--c:var(--gold)"><div class="bh"><div class="k">Strømpris</div>${chip}</div><div class="pxm">${big}${chart}${help}</div>${this._priceWide(st, now, planned, big)}</section>`;
  }

  /** The wide price chart for tablets and PCs: up to 48 hours (tomorrow too when known), labels every 3 hours,
   *  a line at midnight, the lowest and highest price written on their bars, and a few plain facts. */
  _priceWide(st, now, planned, big) {
    const fc = this._st("price_forecast");
    // Today's hours that have passed are shown too (dimmed), so the chart always covers today and, once known, tomorrow.
    const hour0 = new Date(now); hour0.setMinutes(0, 0, 0);
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    const byT = new Map();
    for (const x of [...parsePrices(fc), ...parsePrices(st)]) byT.set(x.t, x);
    const past = hourlyPrices([...byT.values()]).filter((h) => h.t >= d0.getTime() && h.t < hour0.getTime());
    const k = past.length;
    const v = priceView(st, fc, now, Math.max(24, 48 - k));
    if (v.hours.length < 1) return `<div class="pxd">${big}<p class="help">Priserne for de næste timer kan ikke ses lige nu.</p></div>`;
    const all = [...past, ...v.hours], n = all.length;
    const ps = all.map((h) => h.p), fut = v.hours.map((h) => h.p);
    const lo = Math.min(...ps), hi = Math.max(...ps), span = hi - lo || 1;
    const fLo = Math.min(...fut), fHi = Math.max(...fut);
    const iLo = k + fut.indexOf(fLo), iHi = k + fut.indexOf(fHi);
    const inCheap = (i) => v.cheap && i >= k + v.cheap.i && i < k + v.cheap.i + v.cheap.len;
    const bars = all.map((h, i) => {
      const pct = Math.round(12 + ((h.p - lo) / span) * 88);
      const cls = [i < k ? "o" : "", i === k ? "n" : "", inCheap(i) ? "c" : "", i >= k && planned(h.t) ? "p" : ""].filter(Boolean).join(" ");
      const lab = fHi - fLo >= 0.05 && (i === iLo || i === iHi) ? `<em class="${i === iLo ? "lo" : "hi"}">${dk(h.p, 2)}</em>` : "";
      return `<i${cls ? ` class="${cls}"` : ""} data-gr="y" style="height:${pct}%" title="${dayWord(new Date(h.t), now)} kl. ${hhmm(new Date(h.t))}: ${dk(h.p, 2)} kr">${lab}</i>`;
    }).join("");
    const mid = all.findIndex((h, i) => i > 0 && new Date(h.t).getHours() === 0);
    const midMark = mid > 0 ? `<span class="mid" style="--n:${n};--i:${mid}"><b>I morgen</b></span>` : "";
    const band = v.cheap ? `<span class="band" style="--n:${n};--i:${k + v.cheap.i};--l:${v.cheap.len}"></span>` : "";
    const axis = all.map((h, i) => {
      const hr = new Date(h.t).getHours();
      const lab = i === k ? "nu" : hr % 3 === 0 && Math.abs(i - k) > 1 && i < n - 1 ? pad(hr) : "";
      return `<span${i === k ? ' class="n"' : ""}>${lab}</span>`;
    }).join("");
    const cols = `grid-template-columns:repeat(${n},minmax(0,1fr))`;
    const when = (h) => `${sameDay(new Date(h.t), now) ? "" : `${dayWord(new Date(h.t), now)} `}kl. ${pad(new Date(h.t).getHours())}`;
    const facts = [];
    if (v.cheap) {
      const a = new Date(v.hours[v.cheap.i].t), b = new Date(v.hours[v.cheap.i].t + v.cheap.len * 3600000);
      facts.push(["Billigst", `${sameDay(a, now) ? "" : `${dayWord(a, now)} `}kl. ${pad(a.getHours())}–${pad(b.getHours())}`, `ca. ${dk(v.cheap.avg, 2)} kr`, "var(--emer)"]);
    }
    facts.push(["Laveste", `${dk(fLo, 2)} kr`, when(all[iLo]), "var(--ice)"]);
    facts.push(["Højeste", `${dk(fHi, 2)} kr`, when(all[iHi]), "var(--coral)"]);
    const tom = v.hours.filter((h) => !sameDay(new Date(h.t), now));
    if (tom.length >= 12) facts.push(["I morgen", `${dk(tom.reduce((t, h) => t + h.p, 0) / tom.length, 2)} kr`, "i snit", "var(--gold)"]);
    else facts.push(["I morgen", "—", "kommer ca. kl. 13", "var(--gold)"]);
    const lg = [`<span><i class="dot c"></i>Billigste timer</span>`, `<span><i class="dot nw"></i>Nu</span>`];
    if (v.hours.some((h) => planned(h.t))) lg.push(`<span><i class="dot pl"></i>Bilen lader</span>`);
    return `<div class="pxd"><div class="ptop">${big}<div class="pf">${facts.map(([k, a, b, c]) => `<div style="--c:${c}"><div class="k">${k}</div><div class="pfv">${a}</div><div class="pfs">${b}</div></div>`).join("")}</div></div>
<div class="chart wide" style="${cols}">${band}${midMark}${bars}</div><div class="axis" style="${cols}">${axis}</div><div class="lgd">${lg.join("")}</div></div>`;
  }

  /** Ladeplan: EV Ledger's planned charging periods (shown only while EV Ledger runs the charger). Returns { html, blocks }. */
  _plan(now) {
    const st = this._st("next_charge_start");
    if (!st || !Array.isArray(st.attributes?.blocks)) return { html: "", blocks: null };
    const modeSt = this._st("charge_mode");
    const mode = live(modeSt) ? evMode(String(modeSt.state)) : "";
    if (mode === "manual") return { html: "", blocks: null };
    const a = st.attributes, blocks = planBlocks(st, now);
    const MAXR = 4;
    const rows = blocks.slice(0, MAXR).map((b) => {
      const s = new Date(b.s), e = new Date(b.e);
      const bits = [];
      if (Number.isFinite(b.kwh) && b.kwh > 0) bits.push(`${dk(b.kwh, b.kwh >= 10 ? 0 : 1)} kWh`);
      if (Number.isFinite(b.cost)) bits.push(`${b.est ? "ca. " : ""}${kr(b.cost)}`);
      const tag = b.now ? `<span class="chip" style="--c:var(--emer)"><span class="dot p"></span>Lader nu</span>` : "";
      return `<div class="pr${b.now ? " on" : ""}"><div class="pw">${b.now ? "Nu" : planDay(s, now)}</div><div class="pm"><div class="pt">${hhmm(s)}–${hhmm(e)}</div><div class="ps">${bits.join(" · ") || "&nbsp;"}${b.est ? `<span class="est">anslået pris</span>` : ""}</div></div>${tag}</div>`;
    }).join("");
    const more = blocks.length > MAXR ? `<p class="help">+ ${blocks.length - MAXR} tidsrum mere</p>` : "";
    let body;
    if (!blocks.length) body = `<p class="pnone">${a.charge_now === true ? "Bilen lader nu" : "Ingen ladning planlagt"}</p>`;
    else {
      let kwh = num(this._st("planned_energy")), cost = num(this._st("planned_cost"));
      if (kwh === null) { const k = blocks.reduce((t, b) => t + (Number.isFinite(b.kwh) ? b.kwh : 0), 0); kwh = k > 0 ? k : null; }
      if (cost === null && blocks.some((b) => Number.isFinite(b.cost))) cost = blocks.reduce((t, b) => t + (Number.isFinite(b.cost) ? b.cost : 0), 0);
      const tot = kwh !== null && cost !== null ? `I alt <b>${dk(kwh, kwh >= 10 ? 0 : 1)} kWh</b> for ca. <b>${kr(cost)}</b>`
        : kwh !== null ? `I alt <b>${dk(kwh, kwh >= 10 ? 0 : 1)} kWh</b>` : cost !== null ? `I alt ca. <b>${kr(cost)}</b>` : "";
      body = `<div class="plist">${rows}</div>${more}${tot ? `<p class="help">${tot}</p>` : ""}`;
    }
    const dl = Date.parse(a.deadline);
    const chip = Number.isFinite(dl) && dl > now.getTime() - 60000 ? `<span class="chip" style="--c:var(--ice)">Klar ${startText(new Date(dl), now)}</span>` : "";
    const short = Number(a.shortfall_kwh);
    const warn = Number.isFinite(short) && short > 0.05
      ? `<div class="note warn">${ico("clock", 22)}<span><b>Bilen når ikke helt op i tide.</b> Der mangler ca. ${dk(short, short >= 10 ? 0 : 1)} kWh.</span></div>` : "";
    return { html: `<section class="blk s-plan" style="--c:var(--ice)"><div class="bh"><div class="k">Ladeplan</div>${chip}</div>${body}${warn}</section>`, blocks };
  }

  /** Forbrug (today and this month) and the last finished charge. */
  _usage(now) {
    const c = this._cfg, out = [];
    const hasMonth = !!(this._st("month_energy") || this._st("month_cost"));
    if (hasMonth) {
      const col = (label, ek, ck) => {
        const kwh = c[ek] ? num(this._st(ek)) : null, k = c[ck] ? num(this._st(ck)) : null;
        return `<div class="st"><div class="k">${label}</div><div class="v"${kwh === null ? "" : ` data-ct="use:${ek}" data-v="${kwh}" data-d="${kwh >= 100 ? 0 : 1}"`}>${kwh === null ? "—" : `${dk(kwh, kwh >= 100 ? 0 : 1)}<span class="u">kWh</span>`}</div><div class="sub"${k === null ? "" : ` data-ct="use:${ck}" data-v="${k}" data-d="${k >= 100 || Number.isInteger(k) ? 0 : 2}" data-s=" kr"`}>${k === null ? "—" : kr(k)}</div></div>`;
      };
      out.push(`<div class="duo">${col("I dag", "today_energy", "today_cost")}${col("Denne måned", "month_energy", "month_cost")}</div>`);
    }
    const le = num(this._st("last_session_energy"));
    if (le !== null && le > 0) {
      const k = num(this._st("last_session_cost"));
      const end = parseWhen(this._st("last_session_end"));
      const parts = [`${dk(le, 1)} kWh`]; if (k !== null) parts.push(kr(k));
      const label = hasMonth ? "Sidste ladning" : "";
      out.push(`<div class="last${hasMonth ? " sep" : ""}"><span class="lic">${ico("history", 22)}</span><div><div class="lv">${parts.join(" · ")}</div><div class="ls">${label ? `${label} · ` : ""}${end ? esc(whenText(end, now)) : "tidspunkt ukendt"}</div></div></div>`);
    }
    if (!out.length) return "";
    return `<section class="blk s-usage" style="--c:var(--vio)"><div class="bh"><div class="k">${hasMonth ? "Forbrug" : "Sidste ladning"}</div></div>${out.join("")}</section>`;
  }

  /** Laderen: status in plain words, temperature, top current, lifetime energy and the current on each phase while charging. */
  _charger(info) {
    const keys = ["charger_status", "charger_temperature", "charger_max_current", "charger_total"];
    const phaseIds = (Array.isArray(this._cfg.charger_phase_currents) ? this._cfg.charger_phase_currents : String(this._cfg.charger_phase_currents || "").split(","))
      .map((x) => String(x || "").trim()).filter(Boolean).slice(0, 3);
    const phases = phaseIds.map((id) => this._hass?.states?.[id]).filter(Boolean);
    if (!keys.some((k) => this._st(k)) && !phases.length) return "";
    const status = chargerStatus(this._st("charger_status"));
    const chip = this._st("charger_status") ? `<span class="chip" style="--c:${status ? status.c : "#c9c3b8"}">${status ? status.text : "—"}</span>` : "";
    const facts = [];
    const fact = (label, value, unit, n) => `<div class="f"><span>${label}</span><div class="fv"${n === null || n === undefined ? "" : ` data-ct="fact:${label}" data-v="${n}" data-d="0"`}>${value}${value !== "—" && unit ? `<span class="u">${unit}</span>` : ""}</div></div>`;
    if (this._st("charger_temperature")) { const n = num(this._st("charger_temperature")); facts.push(fact("Temperatur", n === null ? "—" : dk(n), "°C", n)); }
    if (this._st("charger_max_current")) { const n = num(this._st("charger_max_current")); facts.push(fact("Største strøm", n === null ? "—" : dk(n), "A", n)); }
    if (this._st("charger_total")) {
      const st = this._st("charger_total");
      let n = num(st);
      if (n !== null && String(st.attributes?.unit_of_measurement || "").toLowerCase() === "mwh") n *= 1000;
      facts.push(fact("Ladet i alt", n === null ? "—" : dk(n), "kWh", n));
    }
    const charging = status ? status.charging : info.tone === "go";
    let ph = "";
    if (phases.length && charging) {
      const max = num(this._st("charger_max_current")) || 32;
      ph = `<div class="ph">${phases.map((p, i) => {
        const a = num(p);
        return `<div><div class="pb"><b data-gr="x" data-k="phase:${i}" style="width:${a === null ? 0 : Math.round(clamp(a / max, 0, 1) * 100)}%"></b></div><div class="pl"${a === null ? "" : ` data-ct="phase:${i}" data-v="${a}" data-d="1" data-p="Fase ${i + 1} · " data-s=" A"`}>Fase ${i + 1} · ${a === null ? "—" : `${dk(a, 1)} A`}</div></div>`;
      }).join("")}</div>`;
    }
    return `<section class="blk s-charger" style="--c:var(--ice)"><div class="bh"><div class="k">Laderen</div>${chip}</div>${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}${ph}</section>`;
  }

  /** Bilen: read-only facts about the car itself (lock, windows, odometer, tyres …) from `car_info`. */
  _car() {
    const rows = (Array.isArray(this._cfg.car_info) ? this._cfg.car_info : []).map((x) => (typeof x === "string" ? { entity: x } : x || {}))
      .map((x) => ({ ...x, st: this._hass?.states?.[x.entity] })).filter((x) => x.st);
    if (!rows.length) return "";
    return `<section class="blk s-car" style="--c:var(--ice)"><div class="bh"><div class="k">Bilen</div></div><div class="facts">${rows.map((x) => {
      const [v, u] = carValue(x.entity, x.st);
      return `<div class="f"><span>${esc(x.name || x.st.attributes?.friendly_name || x.entity)}</span><div class="fv">${esc(v)}${u && v !== "—" ? `<span class="u">${esc(u)}</span>` : ""}</div></div>`;
    }).join("")}</div></section>`;
  }

  _html() {
    const c = this._cfg, now = new Date();
    const plan = this._plan(now);
    this._planShown = !!plan.html;
    const est = socEstimate(this._hass, c);
    const bat = est ? est.value : num(this._st("battery"));
    const ca = est ? "ca. " : "";
    const rng = num(this._st("range"));
    const info = statusInfo(this._hass, c, now);
    const head = headline(this._hass, c, now);
    const charging = info.tone === "go";
    const t = this._targetInfo();
    const ring = ringSvg(bat, t ? t.value : null, charging);
    const center = bat === null
      ? `<div><div class="k">Batteri</div><div class="pct">—</div><div class="none">Bilen er ikke forbundet endnu</div></div>`
      : `<div>${est ? `<div class="k ek">Batteri · anslået</div>` : `<div class="k">Batteri</div>`}<div class="pct" data-ct="soc" data-v="${bat}" data-d="0">${est ? `<span class="ca">ca.</span>` : ""}${dk(bat)}<span class="u">%</span></div>${est && measuredText(est.age) ? `<div class="ms">${measuredText(est.age)}</div>` : ""}${rng !== null ? `<div class="rg">${dk(rng)} km</div>` : ""}${t ? `<div class="mk"><i></i>Lader op til ${dk(t.value)} %</div>` : ""}</div>`;
    const chip = head.chip ? `<span class="chip" style="--c:${head.chip.c}"><span class="dot${head.chip.pulse ? " p" : ""}"></span>${esc(head.chip.label)}</span>` : "";
    const aur = charging ? ["rgba(107,227,168,.55)", "rgba(142,209,255,.38)", "rgba(107,227,168,.32)"]
      : info.tone === "wait" ? ["rgba(232,195,126,.36)", "rgba(142,209,255,.34)", "rgba(107,227,168,.2)"]
        : ["rgba(142,209,255,.26)", "rgba(183,164,255,.3)", "rgba(107,227,168,.14)"];

    const modeSt = this._st("charge_mode");
    // The lit button follows the charge status and the select, never a choice still on its way.
    const cur = live(modeSt) ? evMode(String(modeSt.state)) : "";
    const lit = cur ? evLit(cur, this._st("charge_status")) : "";
    const opts = modeSt?.attributes?.options;
    const canManual = !Array.isArray(opts) || opts.includes("manual");
    const manual = cur === "manual";
    const app = esc(appName(c));
    const who = c.charge_mode && canManual ? `<div class="who"><div class="k">Hvem styrer laderen?</div><div class="seg" style="--c:var(--vio)"><button data-ctl="ev" class="${manual ? "" : "on"}" aria-pressed="${!manual}">${ico("spark", 26)}<span><b>EV Ledger</b><small>vælger tiden</small></span></button><button data-ctl="app" class="${manual ? "on" : ""}" aria-pressed="${manual}">${ico("phone", 26)}<span><b>${app}</b><small>styrer selv</small></span></button></div></div>` : "";
    const banner = manual ? `<div class="note">${ico("phone", 22)}<span><b>${app} styrer laderen</b> – EV Ledger er slået fra</span></div>` : "";
    const hold = holdInfo(this._hass, c);
    const holdShown = hold && (!this._pendingMode || this._pendingMode === hold.mode);
    const holdHtml = holdShown ? `<p class="hold" style="--c:${hold.mode === "now" ? "var(--gold)" : "var(--red)"}">${ico("lock", 20, 1.9)}<span>${esc(holdLine(hold))}</span></p>` : "";
    const modes = c.charge_mode ? `<section class="blk s-modes"><div class="bh"><div class="k">Opladning</div></div>${holdHtml}${manual ? `<p class="help top">Tryk på en knap for at lade EV Ledger styre igen</p>` : ""}<div class="modes${manual ? " dim" : ""}">${MODES.map((m) => {
      const on = lit === m.option;
      const sub = this._flash.mode && this._flashMode === m.option && on ? "✓ Valgt" : this._pendingMode === m.option && !on ? "Sender …" : m.hint;
      return `<button class="b ${m.key}${on ? " on" : ""}" style="--c:${m.c}" data-mode="${m.option}" aria-pressed="${on}"><span class="ic">${ico(m.icon, 24, 1.9)}</span><span class="bl">${m.label}</span><span class="s">${sub}</span></button>`;
    }).join("")}</div>${this._error ? `<p class="help" role="alert">${esc(this._error)}</p>` : ""}${who}</section>` : "";

    const target = t ? `<section class="blk s-target${this._pendingTarget != null ? " dirty" : ""}" style="--c:var(--gold)"><div class="bh"><div class="k">Lad op til</div>${this._flash.target ? `<span class="chip" style="--c:var(--emer)">✓ Gemt</span>` : ""}</div>
<div class="stp"><button class="rb" data-step="-1" aria-label="Mindre" ${t.value <= t.min ? "disabled" : ""}>${ico("minus", 30, 2.2)}</button><div class="tv"><div class="big">${dk(t.value)}<small>%</small></div></div><button class="rb" data-step="1" aria-label="Mere" ${t.value >= t.max ? "disabled" : ""}>${ico("plus", 30, 2.2)}</button></div>
<div class="bar"><b data-gr="x" data-k="bar:target" style="width:${bat === null ? 0 : Math.round(clamp(bat, 0, 100))}%"></b><i style="left:${Math.round(clamp(t.value, 0, 100))}%"></i></div>
<p class="help">${bat === null ? `Bilen stopper ved <b>${dk(t.value)} %</b>` : `Batteriet er på <b>${ca}${dk(bat)} %</b> – bilen stopper ved <b>${dk(t.value)} %</b>`}</p></section>` : "";

    return `<style>${CSS}${WIDE}${ASK_CSS}${ring.keyframes}</style><div class="cq"><ha-card><div class="aur" style="--a1:${aur[0]};--a2:${aur[1]};--a3:${aur[2]}"><i></i><i></i><i></i></div><div class="w">
<div class="top"><div><div class="k">Elbil · ${esc(c.name)}</div><div class="say">${esc(head.text)}</div></div>${chip}</div>${banner}
<div class="lay"><div class="hrow"><div class="hero"><div class="ring">${ring.svg}<div class="ctr">${center}</div></div>
${c.image ? `<div class="car${charging ? " on" : ""}"><div class="floor"></div><img src="${esc(c.image)}" alt="${esc(c.name)}">${charging ? `<span class="badge">${ico("bolt", 20, 2)}</span>` : ""}</div>` : ""}</div>
${this._tiles(info, now)}${this._price(now, plan.blocks)}</div>
<div class="cols"><div class="gl"><div class="ga">${modes}${target}${this._car()}</div><div class="gb">${this._ready(now)}</div></div><div class="gr"><div class="gc">${plan.html}</div><div class="gd">${this._usage(now)}${this._charger(info)}</div></div></div></div></div></ha-card></div>${this._askHtml()}`;
  }

  _render(force) {
    if (!this._cfg || !this._hass) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const el = ev.target?.closest?.("[data-mode],[data-step],[data-rstep],[data-half],[data-ctl],[data-once],[data-ask]");
        if (!el || el.disabled) return;
        const d = el.dataset;
        if (d.ask) this._answer(d.ask === "yes");
        else if (d.mode) this._pickMode(d.mode);
        else if (d.step) this._stepTarget(Number(d.step));
        else if (d.rstep) this._stepReady(Number(d.rstep));
        else if (d.half) this._pickHalf(d.half);
        else if (d.ctl) this._pickControl(d.ctl);
        else if (d.once) this._clearOnce();
      });
    }
    const html = this._html();
    if (!force && html === this._last) return;
    this._last = html;
    // Loops pick up where they were (same phase) after a redraw: every loop length divides 3960 s.
    const t = -((Date.now() / 1000) % 3960);
    this.shadowRoot.innerHTML = html.replace('<div class="w">', `<div class="w" style="--t:${t.toFixed(2)}s">`).replace('<div class="aur" style="', `<div class="aur" style="--t:${t.toFixed(2)}s;`);
    if (this._en) { if (!this._en.armed) paint(this.shadowRoot, this._ea, false); this._en.poke(); }
  }
}

if (!customElements.get("ha-ev-simple-card")) customElements.define("ha-ev-simple-card", HAEvSimpleCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-ev-simple-card", name: "HA EV Simple Card", description: "Enkelt elbilskort med batteriring, store knapper og Klar til-tid (EV Ledger)", preview: true });
