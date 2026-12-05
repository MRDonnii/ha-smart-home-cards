// Pure helpers for the person card (Claude AI, 2026-12-05; user: "person kortet … mere premium og med flere
// funktioner"): presence kind and "on the way home", the ring that fills as someone gets closer, time since the last
// arrival/departure from the recorder history, and today's timeline for the popup. No DOM here, so it is unit-tested.

const BAD = ["unknown", "unavailable", "none", ""];
export const valid = (v) => v != null && !BAD.includes(String(v).trim().toLowerCase());

/** Distance in km whatever the unit (the watches report metres). */
export function kmOf(s) {
  const v = Number(s?.state); if (!s || !Number.isFinite(v)) return NaN;
  const u = String(s.attributes?.unit_of_measurement || "km").toLowerCase();
  return u === "m" ? v / 1000 : u === "mi" ? v * 1.609344 : u === "ft" ? v * 0.0003048 : v;
}

/** The proximity integration's direction sensor next to the distance sensor, or `direction` from the config. */
export function directionId(p) {
  if (p?.direction) return p.direction;
  const d = String(p?.distance || "");
  return /_distance$/.test(d) ? d.replace(/_distance$/, "_direction_of_travel") : "";
}

/**
 * kind: home | away | zone | unknown. onWay: out and the direction sensor says "towards". ring: 0–100, full at home,
 * filling as the distance home shrinks (log scale up to ringKm, so the last few km still move it).
 */
export function presence({ state, km, dir, ringKm = 100 }) {
  const kind = state === "home" ? "home" : state === "not_home" ? "away" : valid(state) ? "zone" : "unknown";
  const onWay = kind !== "home" && kind !== "unknown" && String(dir || "").toLowerCase() === "towards" && !(km < 0.15);
  let ring = 100;
  if (kind === "unknown") ring = 0;
  else if (kind !== "home") ring = Number.isFinite(km) ? Math.round(Math.max(6, Math.min(94, 100 * (1 - Math.log10(1 + Math.max(0, km)) / Math.log10(1 + ringKm))))) : 100;
  return { kind, onWay, ring };
}

/** "12 min", "1 t 5 min" */
export function fmtMin(m) {
  if (!Number.isFinite(m)) return "";
  const r = Math.max(0, Math.round(m)); if (r < 60) return `${r} min`;
  const h = Math.floor(r / 60), mm = r % 60; return mm ? `${h} t ${mm} min` : `${h} t`;
}
/** "600 m", "4,2 km", "48 km" */
export function fmtKm(km) {
  if (!Number.isFinite(km)) return "";
  if (km < 1) return `${Math.round(km * 1000 / 10) * 10} m`;
  return km < 20 ? `${km.toFixed(1).replace(".", ",")} km` : `${Math.round(km)} km`;
}
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
const DAYS = ["søn.", "man.", "tirs.", "ons.", "tors.", "fre.", "lør."];
/** "siden 14.32", "siden i går 18.05", "siden fre. 18.05", "over en uge" */
export function fmtSince(t, now = Date.now()) {
  if (!Number.isFinite(t)) return "";
  const d = new Date(t), n = new Date(now);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(n) - day(d)) / 864e5);
  if (days <= 0) return `siden ${hhmm(d)}`;
  if (days === 1) return `siden i går ${hhmm(d)}`;
  if (days < 7) return `siden ${DAYS[d.getDay()]} ${hhmm(d)}`;
  return "i over en uge";
}

/** Recorder rows ({s, lu} minimal response, or full states) as [{s, t}] in time order, repeats dropped. */
export function rows(list) {
  const out = [];
  for (const r of list || []) {
    const s = r.s ?? r.state; const t = r.lu != null ? r.lu * 1000 : Date.parse(r.last_changed || r.last_updated);
    if (!valid(s) || !Number.isFinite(t)) continue;
    if (out.length && out[out.length - 1].s === s) continue;
    out.push({ s, t });
  }
  return out;
}
/** When the current state began (ms), or NaN when the history window starts in it. */
export function since(list, current) {
  const r = rows(list); if (!r.length) return NaN;
  const last = r[r.length - 1]; if (last.s !== current) return NaN;
  return r.length > 1 ? last.t : NaN;
}
/** Today's stretches from midnight to now: [{s, from, to}] as 0–1 fractions of the day so far. */
export function timeline(list, now = Date.now()) {
  const d = new Date(now), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), span = Math.max(1, now - start);
  const r = rows(list); const out = [];
  for (let i = 0; i < r.length; i++) {
    const from = Math.max(start, r[i].t), to = Math.min(now, i + 1 < r.length ? r[i + 1].t : now);
    if (to <= start || to <= from) continue;
    out.push({ s: r[i].s, from: (from - start) / span, to: (to - start) / span, t: from });
  }
  return out;
}
/** Today's arrivals and departures, newest first: [{t, text}] */
export function events(list, now = Date.now(), name = (s) => s) {
  const d = new Date(now), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const r = rows(list); const out = [];
  for (let i = 1; i < r.length; i++) {
    if (r[i].t < start) continue;
    const a = r[i - 1].s, b = r[i].s;
    const text = b === "home" ? "Kom hjem" : a === "home" ? (b === "not_home" ? "Tog hjemmefra" : `Tog hjemmefra · ${name(b)}`) : b === "not_home" ? `Forlod ${name(a)}` : `Kom til ${name(b)}`;
    out.push({ t: r[i].t, time: hhmm(new Date(r[i].t)), text });
  }
  return out.reverse();
}
