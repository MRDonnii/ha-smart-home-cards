// th-tesla-front-card: the car and its charge plan as one front page card (Claude AI, 2026-12-05).
//
// One glass surface no taller than ha-tesla-glance-card (130 px on a phone, 138 px on a PC): the battery ring, what the
// car does and when it is done, a small photo of the car with the animated cable, and below it two faces in the same
// space: "Plan" (a mini timeline over tonight's prices with the planned blocks, a now marker and the Klar kl. line, the
// savings hint and Lad nu / Stop / Følg planen / Plan) and "Bil" (lock, sentry, inside temperature and the consumption
// numbers). Swipe, the dots or the wheel switch faces; the card picks the face that matters in each state.
//
// Idle info (Claude AI, 2026-12-05; user: without a plan and not charging, show the car itself): unplugged, away, or plugged
// in without a plan or with a finished one, the "Bil" face comes first: Lås / Lås op and Klima as two-tap chips (the
// car_controls lists of th-tesla-premium-card: the first reachable entity, e.g. Bluetooth, then Tesla Fleet; a failed
// command goes the next way), Sentry, a tyre pressure warning only when there is one, the odometer, the consumption
// numbers, where the car is and when it was last seen, inside and outside temperature, and the next "Klar kl.".
//
// Lad nu, Stop and Følg planen take a second tap within a few seconds, and while EV Ledger holds Lad nu / Pause until
// the car is unplugged another plan asks first, in the charge sheet's words (shared/ev-charge-sheet.js). Following the
// plan is always the default: the card never turns "Vent med resten" or "Vent på billigere dag" on; it points to the
// sheet, where those choices live. A tap on the card always opens the sheet; it also holds the quick car buttons (climate,
// lock, Sentry, charge port) and a link to the car's page (car_page, else navigation_path).
//
// Calm idle face (Claude AI, 2026-12-05): parked and not charging, the battery ring is big with range and kWh, and only
// what is out of the ordinary shows as a small flag (unlocked, climate on, Sentry, a plan); no buttons on the card.
//
// Built once and updated in place (no innerHTML redraws). The timeline's bars, blocks and ticks are keyed elements, so a
// new plan morphs into place. Entry: count-up, ring and bars drawn in (shared/entry-anim.js). Endless motion only while
// it charges or waits for a plan, never when idle, and none for prefers-reduced-motion or the entry-anim kill switch.
import { openChargeSheet, sheetConfig, sheetHoldAsk, sheetHoldInfo, sheetHoldLine, sheetIds, sheetLimit, sheetModeLabel, sheetSaving, sheetWhen, SHEET_ARM_MS } from "../../shared/ev-charge-sheet.js";
import { animOn, EASE, onEnter, paint, popIn, reveal, waveDelay } from "../../shared/entry-anim.js";
import { rsEpoch, rsNext } from "../../shared/ready-schedule.js";
import { evDoubleTap, evErrorText, evMode, evOption } from "../../shared/ev-words.js";

const TF_TAG = "th-tesla-front-card";
const TF_VERSION = "0.2.0";
const TF_PENDING_MS = 8000;
const TF_HOLD_MS = 550;
const H = 3600000;
const DEAD = new Set(["unavailable", "unknown", "none", ""]);
const RING_R = 20;
const RING_C = 2 * Math.PI * RING_R;
const TF_CC_BUSY_MS = 90000;
const TF_PRESSURE_TO_BAR = { bar: 1, psi: 0.0689476, kpa: 0.01, pa: 0.00001, hpa: 0.001, mbar: 0.001 };
const TF_TYRES = [["front_left", "VF"], ["front_right", "HF"], ["rear_left", "VB"], ["rear_right", "HB"]];
// Twins in the car's other integration, by entity id (th-tesla-dashboard-card's TTD_CC_TWINS).
const TF_CC_TWINS = { lock: (id) => /_(doors|lock)$/.test(id) && !id.includes("charge"), climate: () => true, sentry: (id) => id.includes("sentry"), charge_port: (id) => id.includes("charge_port") };

const num = (v) => { const n = Number.parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
const hm = (t) => new Date(t).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** "5 t 49 min", "25 min" or "" for a span in ms. */
export function tfDuration(ms) {
  if (!(ms > 0)) return "";
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} t${m % 60 ? ` ${m % 60} min` : ""}` : `${Math.max(1, m)} min`;
}

/** "i nat", "i morgen", "fre" or "" (today), seen from `now`. */
function tfDay(t, now) {
  return sheetWhen(t, now).replace(/\s*kl\.\s*\d\d.\d\d$/, "");
}

/** "lige nu", "12 min siden", "3 t siden", "2 dage siden". */
export function tfAgo(ms) {
  if (!(ms >= 0)) return "";
  const m = Math.round(ms / 60000);
  if (m < 2) return "lige nu";
  if (m < 60) return `${m} min siden`;
  const h = Math.round(m / 60);
  return h < 36 ? `${h} t siden` : `${Math.round(h / 24)} dage siden`;
}

const ccList = (value) => (Array.isArray(value) ? value : [value]).filter((id) => typeof id === "string" && id.includes("."));

/** The same control in the car's other integration (a device with the same name), as th-tesla-dashboard-card finds it. */
function tfCcTwin(hass, ids, key) {
  const id = ids[ids.length - 1]; const registry = hass?.entities; const devices = hass?.devices;
  if (!id || !registry || !devices) return null;
  const own = registry[id];
  const name = (dev) => String(dev?.name_by_user || dev?.name || "").toLowerCase();
  const carName = own?.device_id ? name(devices[own.device_id]) : "";
  const domain = id.split(".")[0];
  const twin = carName ? Object.values(registry).find((e) => e.entity_id !== id && e.entity_id.startsWith(`${domain}.`) && e.device_id && e.device_id !== own.device_id
    && name(devices[e.device_id]) === carName && TF_CC_TWINS[key]?.(e.entity_id)) : null;
  return twin?.entity_id || null;
}

/**
 * A car control (car_controls, like th-tesla-premium-card): { ids, obj, targets }. The state is the first listed entity
 * that has one (Bluetooth first, then Tesla Fleet), else the twin's, else the last entity's own; commands go to the
 * reachable ones in that order, the last entity when none is (an unknown state still wakes the car).
 */
export function tfCc(hass, ids, key) {
  const states = hass?.states || {};
  if (!ids.length) return { ids, obj: null, targets: [] };
  const known = (o) => o && !["unknown", "unavailable"].includes(o.state);
  const twin = tfCcTwin(hass, ids, key);
  let obj = ids.map((id) => states[id]).find(known);
  if (!obj && twin && known(states[twin])) obj = states[twin];
  if (!obj) obj = states[ids[ids.length - 1]] || null;
  const up = (id) => !!id && !!states[id] && states[id].state !== "unavailable";
  const targets = ids.filter(up);
  if (up(twin) && !targets.includes(twin)) targets.push(twin);
  return { ids, obj, targets: targets.length ? targets : ids.slice(-1) };
}

/** The cable on the photo: "charge" (pulses run in), "wait" (standby breath), "done" (steady glow) or "idle". */
export function tfCableState(m) {
  if (m.charging) return "charge";
  if (m.state === "away_charging") return m.charging ? "charge" : "wait";
  if (!m.plugged) return "idle";
  if (m.state === "done") return "done";
  if (m.state === "waiting") return "wait";
  return "idle";
}

/** The tank's geometry and words: fill %, ghost % (where the plan takes it tonight), tick % (the target), kWh. */
export function tfTank(m, now = Date.now()) {
  if (!Number.isFinite(m.soc)) return null;
  const fill = clamp(m.soc, 0, 100);
  const cap = m.cap > 0 ? m.cap : NaN;
  const kwh = Number.isFinite(cap) ? (fill / 100) * cap : NaN;
  const reach = Number.isFinite(m.aim) && (m.charging || (m.plugged && m.blocks.length)) && m.aim > fill + 0.5 ? clamp(m.aim, 0, 100) : 0;
  const tick = Number.isFinite(m.target) && m.target < 99.5 && m.plugged ? clamp(m.target, 0, 100) : 0;
  const left = Number.isFinite(kwh) ? `${fmt(kwh)} af ${fmt(cap)} kWh${Number.isFinite(m.range) ? ` · ${fmt(m.range)} km` : ""}` : `${fmt(fill)} %${Number.isFinite(m.range) ? ` · ${fmt(m.range)} km` : ""}`;
  const right = reach ? `→ ${fmt(reach)} %${Number.isFinite(m.finishT) && m.finishT > now ? ` kl. ${hm(m.finishT)}` : ""}` : "";
  return { fill, ghost: reach, tick, cap, kwh, left, right };
}

/** The face after `cur` in `dir` (1 / -1), wrapping round like a carousel. */
export function tfNextFace(faces, cur, dir) {
  const n = faces.length; if (!n) return cur;
  const i = Math.max(0, faces.indexOf(cur));
  return faces[(((i + (dir < 0 ? -1 : 1)) % n) + n) % n];
}

/** The cheapest `hours` long run of price slots from now: { t, e, p } or null. */
export function tfCheapest(prices, minutes = 15, now = Date.now(), hours = 3) {
  const slot = minutes * 60000; const list = prices.filter((x) => x.t + slot > now);
  const n = Math.max(1, Math.round((hours * H) / slot));
  if (list.length < n) return null;
  let best = null;
  for (let i = 0; i + n <= list.length; i++) {
    if (list[i + n - 1].t - list[i].t > (n - 1) * slot + 60000) continue;
    let s = 0; for (let k = i; k < i + n; k++) s += list[k].p;
    if (!best || s / n < best.p - 1e-9) best = { t: list[i].t, e: list[i + n - 1].t + slot, p: s / n };
  }
  return best;
}

/** The config with the popup's photos and plan select filled in, and EV Ledger's ids. */
export function tfConfig(config = {}) {
  const p = config.popup || {}; const photos = p.vehicle?.photos || {}; const e = p.entities || {};
  const c = { name: "Bil", ...config };
  c.name = config.name || p.name || "Bil";
  c.smart_charge = config.smart_charge || p.smart_charge || config.charge_plan?.mode || "";
  c.image = config.image || photos.parked || "";
  c.image_charging = config.image_charging || photos.charging || "";
  c.cable = config.cable || photos.cable || null;
  c.charger_power = config.charger_power || e.charger_power || "";
  // the charger's current per phase (Zaptec: sensor.<name>_current_phase_1..3); found by itself when not given
  c.phase_currents = (Array.isArray(config.phase_currents) ? config.phase_currents : []).filter(Boolean).slice(0, 3);
  c.charger_mode = config.charger_mode || config.charge_plan?.charger_mode || e.charger_mode || "";
  c.navigation_path = config.navigation_path || p.navigation_path || "";
  c.inside_temperature = config.inside_temperature || e.temperature_inside || "";
  c.outside_temperature = config.outside_temperature || e.temperature_outside || "";
  c.odometer = config.odometer || e.odometer || "";
  c.last_update = config.last_update || e.last_update || "";
  c.ready_schedule = config.ready_schedule || p.ready_schedule || null;
  // asleep / online (Tesla Fleet): given, or next to the shift state (sensor.<car>_shift_state → binary_sensor.<car>_asleep)
  const carPre = /^sensor\.(.+)_shift_state$/.exec(c.shift_state || "")?.[1];
  c.asleep = config.asleep || e.asleep || (carPre ? `binary_sensor.${carPre}_asleep` : "");
  c.online = config.online || e.online || (carPre ? `binary_sensor.${carPre}_online` : "");
  c.speed = config.speed || ""; c.destination = config.destination || ""; c.arrival_time = config.arrival_time || ""; c.distance_to_arrival = config.distance_to_arrival || "";
  const cc = config.car_controls || p.car_controls || {};
  c.cc = { lock: ccList(cc.lock || config.lock), climate: ccList(cc.climate || config.climate), sentry: ccList(cc.sentry || config.sentry), charge_port: ccList(cc.charge_port || config.charge_port) };
  const pre = /^sensor\.(.+)_battery(_level)?$/.exec(String(config.battery || ""))?.[1];
  c.tpms = TF_TYRES.map(([k, short]) => [config.tpms?.[k] || (pre ? `sensor.${pre}_tpms_${k}` : ""), short]).filter(([id]) => id);
  c.tpmsLimits = { warning_low: 2.6, critical_low: 2.2, warning_high: 3.5, critical_high: 3.8, ...(config.tpms_limits || {}) };
  const evp = /^select\.(.+)_charge_mode$/.exec(c.smart_charge || "")?.[1];
  // Charging away (Claude AI, 2026-12-05): the car's charger attributes (fast_charger_present / _brand / _type, Tesla
  // Custom), EV Ledger's session (location, operator, station kW) and its public prices, and the charges waiting for a price.
  c.charger_info = config.charger_info || (pre ? `binary_sensor.${pre}_charger` : "");
  c.charging_session = config.charging_session || (evp ? `sensor.${evp}_charging_status` : "");
  c.public_price = config.public_price || (evp ? `number.${evp}_default_public_price_per_kwh` : "");
  c.needs_price = config.needs_price || (evp ? `sensor.${evp}_charges_needing_price` : "");
  c.ids = { ...(sheetIds(c.smart_charge) || {}), ...(config.plan_entities || {}) };
  return c;
}

/** Everything the card shows, read once per update. */
/**
 * The background lines, one per charging phase (Claude AI, 2026-12-05): [{ on, a }] for L1–L3. From the charger's current
 * per phase when the card has them (at home), else the car's charger_phases attribute on the charging power spread evenly.
 * A phase is "on" from 1 A, so the charger's standby trickle (about 0.3 A) stays still.
 */
export function tfPhases(hass, cfg, m) {
  const st = hass?.states || {};
  const amps = (cfg.phase_currents || []).map((id) => num(st[id]?.state));
  if (m.home && amps.some(Number.isFinite)) return [0, 1, 2].map((i) => { const a = amps[i]; return { on: m.charging && a >= 1, a: Number.isFinite(a) ? a : 0 }; });
  const n = Math.round(num(st[cfg.charger_power]?.attributes?.charger_phases));
  if (!m.charging) return [0, 1, 2].map(() => ({ on: false, a: 0 }));
  const k = Number.isFinite(n) && n >= 1 && n <= 3 ? n : Number.isFinite(m.kw) && m.kw > 7.4 ? 3 : 1;
  const a = Number.isFinite(m.kw) && m.kw > 0 ? (m.kw * 1000) / (230 * k) : 10;
  return [0, 1, 2].map((i) => ({ on: i < k, a: i < k ? a : 0 }));
}

export function tfModel(hass, cfg, now = Date.now()) {
  const S = (id) => (id ? hass?.states?.[id] : undefined);
  const V = (id) => { const s = S(id)?.state; return s == null || DEAD.has(String(s).toLowerCase()) ? "" : String(s); };
  const N = (id) => num(V(id));
  const ids = cfg.ids || {};
  const statusObj = S(ids.status); const sa = statusObj?.attributes || {};
  const status = V(ids.status);
  const mode = evMode(V(ids.mode));
  const modeAttrs = S(ids.mode)?.attributes || {};
  // EV Ledger's level whenever it has one (the car's reading while fresh, moved forward while charging), the range scaled
  // to it. A CSS dash pattern on the arc for "anslået" used to replace the arc's length: the ring looked full (Claude AI).
  const ledger = num(sa.battery_level); const car = N(cfg.battery); const carRange = N(cfg.range);
  const est = sa.battery_level_estimated === true && Number.isFinite(ledger);
  const soc = Number.isFinite(ledger) ? ledger : car;
  const range = Number.isFinite(carRange) && Number.isFinite(soc) && car > 0 && Math.abs(soc - car) >= 0.05 ? (carRange * soc) / car : carRange;
  const where = V(cfg.location);
  const home = where ? where === "home" : sa.car_at_home !== false;
  const placeName = where === "not_home" ? "Ude" : where && where !== "home" ? (S(`zone.${where.toLowerCase().replace(/\s+/g, "_")}`)?.attributes?.friendly_name || where) : "";
  const chMode = V(cfg.charger_mode);
  const plugged = ["on", "true", "connected"].includes(V(cfg.plugged || ids.plugged).toLowerCase()) || (home && (chMode.startsWith("connected_") || (statusObj && sa.car_plugged_in === true)));
  const kwOf = (id) => { const o = S(id); const v = num(o?.state); if (!Number.isFinite(v)) return NaN; return String(o.attributes?.unit_of_measurement || "").toLowerCase() === "w" || v > 400 ? v / 1000 : v; };
  const kw = home ? kwOf(cfg.charger_power) : kwOf(cfg.away_charger_power || cfg.charger_power);
  const ci = S(cfg.charger_info)?.attributes || {}; const ok = (v) => v != null && !/^<?invalid>?$|^none$|^unknown$/i.test(String(v)) && String(v) !== "";
  const awayPlug = !home && ((ok(ci.charging_state) && !/disconnected/i.test(ci.charging_state)) || V(cfg.charger_info) === "on");
  const chRaw = V(cfg.charging).toLowerCase();
  const charging = (home && status === "charging") || ["on", "charging", "true", "starting"].includes(chRaw) || (plugged && kw > 0.3 && status !== "paused");
  const session = S(cfg.charging_session)?.attributes || {};
  const added = N(home ? cfg.energy_added : (cfg.away_energy_added || cfg.energy_added));
  const plan = S(ids.start); const pa = plan?.attributes || {};
  const blocks = (Array.isArray(pa.blocks) ? pa.blocks : []).map((b) => ({ t: Date.parse(b.start), e: Date.parse(b.end), kwh: num(b.kwh), cost: num(b.cost) }))
    .filter((b) => Number.isFinite(b.t) && Number.isFinite(b.e) && b.e > now).sort((a, b) => a.t - b.t);
  const prices = (Array.isArray(pa.prices) ? pa.prices : []).map((x) => ({ t: Date.parse(x?.t ?? x?.start), p: num(x?.p ?? x?.price) }))
    .filter((x) => Number.isFinite(x.t) && Number.isFinite(x.p)).sort((a, b) => a.t - b.t);
  const minutes = num(pa.slot_minutes) || 15;
  let target = N(ids.target);
  if (!Number.isFinite(target)) target = Number.isFinite(num(cfg.target_soc)) ? num(cfg.target_soc) : N(cfg.target_soc);
  const hold = sheetHoldInfo(sa);
  const atHome = home && plugged;
  const limit = atHome && mode !== "off" && mode !== "manual" ? sheetLimit(pa, { soc, mode, wait: V(ids.wait), limit: V(ids.limit), now }) : null;
  const aim = limit?.waiting && Number.isFinite(limit.reach) && limit.reach > soc ? limit.reach : target;
  const ownNow = mode === "now" || hold?.mode === "now";
  const saving = !atHome || (charging && !ownNow) ? null
    : sheetSaving({ plan, costState: S(ids.cost), energy: V(ids.energy), now, kw: kw > 0.5 ? kw : (num(cfg.max_kw) || 11), mode, charging: charging && ownNow });
  const finishRaw = Date.parse(V(cfg.charge_finish)); const endT = Date.parse(V(ids.end));
  const lastEnd = blocks.length ? Math.max(...blocks.map((b) => b.e)) : NaN;
  const pauses = blocks.length > 1;
  const finishT = charging
    ? (home && pauses ? lastEnd : finishRaw > now ? finishRaw : endT > now ? endT : lastEnd)
    : (Number.isFinite(lastEnd) ? lastEnd : endT > now ? endT : NaN);
  const deadline = Date.parse(pa.deadline); const trip = Date.parse(V(ids.trip));
  const tripFirst = trip > now && (!(deadline > now) || trip <= deadline + 60000);
  const readyT = tripFirst ? trip : deadline > now ? deadline : NaN;
  const goal = Number.isFinite(num(pa.deadline_target)) ? num(pa.deadline_target) : target;
  const gear = V(cfg.shift_state).toUpperCase();
  const driving = !charging && ["D", "R", "N"].includes(gear);
  let state;
  if (driving) state = "driving";
  else if (!home) state = charging || plugged || awayPlug ? "away_charging" : "away";
  else if (!plugged) state = "unplugged";
  else if (charging) state = "charging";
  else if (mode === "off" || status === "paused") state = "paused";
  else if (status === "done" || (!blocks.length && !limit && Number.isFinite(soc) && Number.isFinite(target) && soc >= target - 0.5)) state = "done";
  else state = "waiting";
  const followTo = hold?.back || (modeAttrs.default_mode && !["now", "off", "pause"].includes(modeAttrs.default_mode) ? modeAttrs.default_mode : "") || (mode === "price_cap" ? "price_cap" : "smart");
  return {
    state, status, mode, hold, home, plugged, charging, driving, gear, soc, est, range, rangeUnit: S(cfg.range)?.attributes?.unit_of_measurement || "km",
    kw, added, target, aim, limit, saving, blocks, prices, minutes, priceLimit: num(pa.price_limit), cost: N(ids.cost), energy: N(ids.energy),
    next: blocks.find((b) => b.t > now) || null, running: blocks.find((b) => b.t <= now && b.e > now) || null, finishT, readyT,
    readyKind: tripFirst ? "Afgang" : "Klar", goal, placeName, followTo, hasPlan: !!ids.mode && !!S(ids.mode),
    lock: V(cfg.lock), sentry: V(cfg.sentry) === "on", inside: N(cfg.inside_temperature),
    today: N(cfg.energy_today), todayCost: N(cfg.cost_today), month: N(cfg.energy_month), costKm: N(cfg.cost_per_km), eff: N(cfg.efficiency),
    cheap: state === "unplugged" ? tfCheapest(prices, minutes, now) : null,
    planFirst: charging || (home && plugged && (blocks.length > 0 || !!limit)),
    cap: Number.isFinite(num(sa.battery_capacity_kwh)) ? num(sa.battery_capacity_kwh) : num(cfg.battery_capacity),
    speed: (() => { const v = Number.isFinite(N(cfg.speed)) ? N(cfg.speed) : num(S(cfg.location)?.attributes?.speed); return Number.isFinite(v) ? v : NaN; })(),
    away: !home ? tfAwayCharge({ ci, ok, session, kw, cfg, S, V }) : null, needsPrice: N(cfg.needs_price),
    destination: V(cfg.destination), arrival: Date.parse(V(cfg.arrival_time)), toGo: N(cfg.distance_to_arrival),
    outside: N(cfg.outside_temperature), odo: N(cfg.odometer), seen: Date.parse(V(cfg.last_update)),
    ...tfWhere(S(cfg.location), S("zone.home")),
    asleep: V(cfg.asleep) === "on" || V(cfg.online) === "off", doneT: status === "done" ? Date.parse(statusObj?.last_changed || "") : NaN,
    warm: tfWarm(V, N, cfg.ready_schedule, now), tyre: tfTyre(S, cfg),
    cc: Object.fromEntries(Object.entries(cfg.cc || {}).map(([k, ids]) => [k, tfCc(hass, ids, k)])),
  };
}

/** Where the car is (Claude AI, 2026-12-05): since when, km to home in a straight line and whether it heads home. No coordinates leave this. */
function tfWhere(loc, zone) {
  const a = loc?.attributes || {}; const z = zone?.attributes || {};
  const since = Date.parse(loc?.last_changed || "");
  const la1 = num(a.latitude), lo1 = num(a.longitude), la2 = num(z.latitude), lo2 = num(z.longitude);
  if (![la1, lo1, la2, lo2].every(Number.isFinite)) return { since, homeKm: NaN, toHome: false };
  const r = Math.PI / 180; const dLa = (la2 - la1) * r; const dLo = (lo2 - lo1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  const homeKm = 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  const brg = (Math.atan2(Math.sin(dLo) * Math.cos(la2 * r), Math.cos(la1 * r) * Math.sin(la2 * r) - Math.sin(la1 * r) * Math.cos(la2 * r) * Math.cos(dLo)) / r + 360) % 360;
  const hd = num(a.heading); const diff = Math.abs(((hd - brg + 540) % 360) - 180);
  return { since, homeKm, toHome: Number.isFinite(hd) && homeKm >= 0.5 && diff <= 45 };
}

/**
 * The calm face's footer line (Claude AI, 2026-12-05; user: it should follow the situation): driving → gear, speed, where
 * and the way home; parked away → where and since when; at home → the ready time, else whether the cable is in.
 */
export function tfFooter(m, tx, now = Date.now()) {
  const line = (...xs) => xs.filter(Boolean).join(" · ");
  const place = m.placeName && m.placeName !== "Ude" ? m.placeName : "";
  const km = Number.isFinite(m.homeKm) && m.homeKm >= 0.5 ? `${fmt(m.homeKm, m.homeKm < 10 ? 1 : 0)} km` : "";
  const pct = (v) => `${Math.round(v)} %`;
  const at = (t) => `${hm(t)}${tfDay(t, now) ? ` ${tfDay(t, now)}` : ""}`;
  const goal = Number.isFinite(m.aim) ? pct(m.aim) : Number.isFinite(m.target) ? pct(m.target) : "";
  if (m.state === "driving") {
    const way = m.destination ? `mod ${m.destination}` : m.toHome ? line("på vej hjem", km) : place || (km && `${km} fra hjem`);
    return { icon: "mdi:speedometer", label: m.gear === "R" ? "Bakker" : m.gear === "N" ? "Neutral" : "Kører",
      value: Number.isFinite(m.speed) && m.speed >= 1 ? `${fmt(m.speed)} km/t` : "", sub: line(way, m.arrival > now ? `fremme ${hm(m.arrival)}` : "") };
  }
  if (m.charging) return { icon: "mdi:battery-charging", label: "Lader", value: Number.isFinite(m.kw) && m.kw > 0.05 ? `${fmt(m.kw, 1)} kW` : "",
    sub: line(Number.isFinite(m.finishT) && m.finishT > now ? `færdig ${hm(m.finishT)}` : "", goal && `til ${goal}`) };
  if (m.home && m.plugged && m.next) return { icon: "mdi:timer-sand", label: "Lader kl.", value: hm(m.next.t), sub: line(tfDay(m.next.t, now), goal && `til ${goal}`) };
  if (m.home && m.plugged && m.state === "done") return { icon: "mdi:battery-check", label: "Færdig", value: Number.isFinite(m.doneT) && m.doneT <= now ? `kl. ${at(m.doneT)}` : "",
    sub: Number.isFinite(m.soc) ? pct(m.soc) : "" };
  if (m.home && tx?.time && tx.time.label !== "Ude") return { icon: "mdi:clock-check-outline", ...tx.time };
  if (m.asleep) { const t = Number.isFinite(m.seen) ? m.seen : m.since;
    return { icon: "mdi:sleep", label: "Sover", value: "", sub: line(m.home ? "" : place, Number.isFinite(t) && t <= now ? `sidst set ${at(t)}` : "") }; }
  if (!m.home) return { icon: "mdi:map-marker-outline", label: place.length > 12 ? "" : "Parkeret", value: place || (km ? `${km} fra hjem` : "ude"),
    sub: Number.isFinite(m.since) && m.since <= now ? `siden ${at(m.since)}` : "" };
  // Not plugged in, with a plan: only what happens IF it is plugged in.
  if (!m.plugged && m.next) return { icon: "mdi:power-plug-off-outline", label: "Hvis sat til", value: `${hm(m.next.t)}–${hm(m.next.e)}`,
    sub: line(tfDay(m.next.t, now), ["smart", "cheapest"].includes(m.mode) ? "billigst" : "") };
  return m.plugged ? { icon: "mdi:power-plug-outline", label: "Sat i", value: "", sub: m.state === "paused" ? "lader ikke" : "venter på planen" }
    : { icon: "mdi:car-outline", label: "Parkeret hjemme", value: "", sub: "ikke sat til" };
}

/** Not plugged in, with a plan: "Sæt den til – så lader den i nat kl. 04.15–05.53 (billigst)". */
export function tfIfPlugged(m, now = Date.now()) {
  const n = m.next; if (!n) return "Sæt den til for at lade";
  const cheap = ["smart", "cheapest"].includes(m.mode) ? " (billigst)" : "";
  return `Sæt den til – så lader den ${sheetWhen(n.t, now)}${Number.isFinite(n.e) && n.e > n.t ? `–${hm(n.e)}` : ""}${cheap}`;
}

/** Charging away: { dc, type, where, kw, perKwh } from the car's charger attributes and EV Ledger's session and prices. */
function tfAwayCharge({ ci, ok, session, kw, cfg, S, V }) {
  const brand = ok(ci.fast_charger_brand) ? String(ci.fast_charger_brand) : ok(session.operator) ? String(session.operator) : "";
  const stationKw = num(session.station_kw);
  const dc = ci.fast_charger_present === true || String(ci.fast_charger_present) === "True" || kw > 22 || stationKw > 22;
  const tesla = /tesla/i.test(brand) || /tesla|supercharg/i.test(String(ci.fast_charger_type || ""));
  const type = dc ? (tesla ? "Supercharger" : "DC-lynlader") : "AC-lader";
  const name = session.location_kind && session.location_kind !== "home" && ok(session.location_name) ? String(session.location_name) : "";
  const where = [name, brand && !name.toLowerCase().includes(brand.toLowerCase()) && !(tesla && dc) ? brand : ""].filter(Boolean).join(" · ");
  const pp = S(cfg.public_price); const ops = pp?.attributes?.operator_prices || {};
  const op = Object.entries(ops).find(([k]) => brand && k.toLowerCase() === brand.toLowerCase())?.[1];
  const perKwh = num(op ? (dc ? op.fast ?? op.price : op.price) : V(cfg.public_price));
  return { dc, type, where, kw: Number.isFinite(kw) ? kw : stationKw, perKwh: perKwh > 0 ? perKwh : NaN };
}

/** The next "Klar kl." of the car's ready schedule (ready-schedule.js): { t, temp } or null. */
function tfWarm(V, N, rs, now) {
  if (!rs || !V(rs.time)) return null;
  const nowS = Math.floor(now / 1000);
  const next = rsNext({ nowS, weeklyOn: V(rs.weekly) === "on", time: V(rs.time).slice(0, 5), days: V(rs.days), onceS: rsEpoch(V(rs.once)),
    lastS: rsEpoch(V(rs.last_goal)), leadMin: Number.isFinite(N(rs.lead)) ? N(rs.lead) : 20 });
  return next ? { t: next.goal * 1000, temp: N(rs.temperature) } : null;
}

/** The worst tyre outside the limits (bar, whatever unit the sensor has): { text, tone } or null. */
function tfTyre(S, cfg) {
  const L = cfg.tpmsLimits || {}; let worst = null;
  for (const [id, short] of cfg.tpms || []) {
    const o = S(id); const v = num(o?.state); const f = TF_PRESSURE_TO_BAR[String(o?.attributes?.unit_of_measurement || "bar").toLowerCase()];
    if (!Number.isFinite(v) || !f) continue;
    const bar = v * f;
    const tone = bar < L.critical_low || bar > L.critical_high ? "crit" : bar < L.warning_low || bar > L.warning_high ? "warn" : "";
    if (!tone || (worst && worst.tone === "crit" && tone === "warn")) continue;
    worst = { tone, text: `${bar < L.warning_low ? "Lavt" : "Højt"} dæktryk · ${short} ${fmt(bar, 1)} bar` };
    if (tone === "crit") break;
  }
  return worst;
}

/** The texts at the top: chip, tone, title, line under it and the time to the right. */
export function tfTexts(m, now = Date.now()) {
  const pct = (v) => `${Math.round(v)} %`;
  const range = Number.isFinite(m.range) ? `${fmt(m.range)} ${m.rangeUnit}` : "";
  const toAim = Number.isFinite(m.soc) && Number.isFinite(m.aim) && m.aim > m.soc + 0.5
    ? `${m.cap > 0 ? `${fmt((clamp(m.soc, 0, 100) / 100) * m.cap)}/${fmt(m.cap)} kWh` : pct(m.soc)} → ${pct(m.aim)}` : "";
  const goalNote = Number.isFinite(m.aim) && Number.isFinite(m.target) && Math.abs(m.aim - m.target) > 0.5 ? `mål ${pct(m.target)}` : "";
  const line = (...xs) => xs.filter(Boolean).join(" · ");
  const time = (label, t, sub) => (Number.isFinite(t) && t > now - 60000 ? { label, value: hm(t), sub: sub ?? (t > now ? `om ${tfDuration(t - now)}` : "") } : null);
  const seen = Number.isFinite(m.seen) ? `set ${tfAgo(now - m.seen)}` : "";
  const warm = m.warm && m.warm.t > now ? { label: "Klar kl.", value: hm(m.warm.t), sub: line(tfDay(m.warm.t, now) || "i dag", Number.isFinite(m.warm.temp) ? `${fmt(m.warm.temp)}°` : "", Number.isFinite(m.outside) ? `ude ${fmt(m.outside)}°` : "") } : null;
  const outside = Number.isFinite(m.outside) ? { label: "Ude", value: `${fmt(m.outside)}°`, sub: Number.isFinite(m.inside) ? `inde ${fmt(m.inside)}°` : "" } : null;
  const ready = time(`${m.readyKind} kl.`, m.readyT, Number.isFinite(m.goal) ? `${tfDay(m.readyT, now) || "i dag"} · ${pct(m.goal)}` : tfDay(m.readyT, now));
  let o;
  switch (m.state) {
    case "charging": {
      const full = !Number.isFinite(m.aim) || m.aim >= 99.5;
      o = { chip: "Lader", tone: "chg", title: "Lader nu", kw: m.kw, sub: line(toAim, range, goalNote),
        time: time(m.blocks.length > 1 ? "Færdig kl." : full ? "Fuld kl." : "Færdig kl.", m.finishT) || ready };
      break;
    }
    case "waiting": {
      const asks = m.status === "awaiting_confirmation"; const manual = m.mode === "manual";
      const title = asks ? "Planen venter på dig" : manual ? "Du styrer laderen selv" : m.next ? `Lader om ${tfDuration(m.next.t - now)}` : m.limit?.waiting ? "Venter med resten" : "Venter på planen";
      const n = m.blocks.length; const until = Number.isFinite(m.finishT) ? `til ${hm(m.finishT)}` : "";
      o = { chip: asks ? "Venter på dig" : manual ? "Styr selv" : "Venter på billig strøm", tone: asks ? "warn" : "info", title, sub: line(toAim, range, goalNote, m.next && m.cost > 0 ? `ca. ${fmt(m.cost)} kr` : ""),
        time: (m.next && time("Starter", m.next.t, line(tfDay(m.next.t, now), n > 1 ? `${n} perioder` : until))) || ready };
      break;
    }
    case "paused":
      o = { chip: "Stoppet", tone: "warn", title: "Ladningen er stoppet", sub: m.hold ? sheetHoldLine(m.hold) : line(range, m.next ? `planen ville starte ${sheetWhen(m.next.t, now)}` : "tryk Lad nu for at starte"),
        time: (m.next && time("Plan", m.next.t)) || ready };
      break;
    case "done":
      o = { chip: "Fyldt", tone: "good", title: "Klar til at køre", sub: range, time: warm || ready || outside };
      break;
    case "unplugged": {
      // Not plugged in: EV Ledger's plan is only what would happen IF the car is plugged in, never "lader i nat".
      const low = Number.isFinite(m.soc) && m.soc < 30;
      const plan = !!m.next;
      o = { chip: "Ikke sat til", tone: low || plan ? "warn" : "idle", title: low ? "Lavt batteri – sæt bilen til" : plan ? "Ikke sat til" : "Parkeret hjemme",
        sub: line(range, seen), time: warm || outside };
      break;
    }
    case "away_charging": {
      const a = m.away || {}; const kwh = Number.isFinite(m.added) && m.added > 0 ? m.added : NaN;
      const price = Number.isFinite(kwh) && a.perKwh > 0 ? `ca. ${fmt(kwh * a.perKwh)} kr` : "";
      o = { chip: a.type || "Lader ude", tone: "chg", title: m.charging ? "Lader ude" : "Sat i ude", kw: m.charging ? (Number.isFinite(m.kw) ? m.kw : a.kw) : NaN,
        sub: line(a.where || m.placeName, Number.isFinite(kwh) ? `+${fmt(kwh, 1)} kWh` : "", price),
        time: (m.charging && time(Number.isFinite(m.aim) && m.aim < 99.5 ? "Færdig kl." : "Fuld kl.", m.finishT)) || outside };
      break;
    }
    case "driving":
      o = { chip: m.gear === "R" ? "Bakker" : m.gear === "N" ? "Neutral" : "Kører", tone: "info", tone2: "drive",
        title: line(m.gear === "R" ? "Bakker" : m.gear === "N" ? "Står i neutral" : "Kører", Number.isFinite(m.speed) && m.speed >= 1 ? `${fmt(m.speed)} km/t` : "", m.destination ? `mod ${m.destination}` : ""),
        sub: range, time: m.arrival > now ? { label: "Fremme kl.", value: hm(m.arrival), sub: Number.isFinite(m.toGo) ? `${fmt(m.toGo)} km tilbage` : `om ${tfDuration(m.arrival - now)}` } : outside };
      break;
    default:
      o = { chip: "Ude", tone: "idle", title: m.placeName && m.placeName !== "Ude" ? m.placeName : "Parkeret ude", sub: line(range, seen), time: warm || outside };
  }
  if (Number.isFinite(m.soc) && m.soc < 20 && !["charging", "away_charging"].includes(m.state)) o.tone = "crit";
  return o;
}

/** The line under the timeline (one sentence, the most useful first) and its tone. */
export function tfInfo(m) {
  if (m.state === "unplugged") {
    // The plan's energy and cost are only what would happen if the car is plugged in: say that, not "x kWh i nat".
    if (m.next) return { tone: "warn", icon: "mdi:power-plug-off-outline", text: tfIfPlugged(m) };
    if (m.cheap) return { tone: "idle", icon: "mdi:power-plug-outline", text: `Sæt bilen til – billigst ${sheetWhen(m.cheap.t)} til ${hm(m.cheap.e)}` };
    return null;
  }
  if (m.limit) {
    const kwh = `${fmt(m.limit.above, m.limit.above < 10 ? 1 : 0)} kWh`; const save = Number.isFinite(m.limit.saving) && m.limit.saving >= 1 ? ` · spar ca. ${fmt(m.limit.saving)} kr` : "";
    return { tone: "warn", icon: "mdi:timer-sand", text: m.limit.waiting ? `Venter med ${kwh} til ${m.limit.when}${save}` : `Vent med de sidste ${kwh}?${save}`, full: m.limit.text, sheet: true };
  }
  if (m.hold) return { tone: "info", icon: m.hold.mode === "now" ? "mdi:lightning-bolt" : "mdi:stop", text: m.hold.unplug ? `${m.hold.label}, til bilen tages fra` : `${m.hold.label} er valgt af dig`, full: sheetHoldLine(m.hold), sheet: true };
  if (m.saving) return { tone: "good", icon: "mdi:piggy-bank-outline", text: m.saving.text, sheet: true };
  if (m.state === "charging" && Number.isFinite(m.added)) return { tone: "chg", icon: "mdi:battery-charging", text: [`+${fmt(m.added, 1)} kWh ladet`, Number.isFinite(m.cost) && m.cost > 0 ? `${fmt(m.cost)} kr i planen` : ""].filter(Boolean).join(" · ") };
  if (m.blocks.length && Number.isFinite(m.energy) && m.energy > 0) return { tone: "idle", icon: "mdi:calendar-clock", text: [`${fmt(m.energy, 1)} kWh`, Number.isFinite(m.cost) && m.cost > 0 ? `ca. ${fmt(m.cost)} kr` : "", m.cost > 0 ? `snit ${fmt(m.cost / m.energy, 2)} kr/kWh` : ""].filter(Boolean).join(" · ") };
  if (m.state === "done") return { tone: "good", icon: "mdi:check-circle-outline", text: "Batteriet er fyldt til målet" };
  return null;
}

/** The buttons in the plan face, primary first. */
/**
 * The calm idle face (Claude AI, 2026-12-05; user: no Lås / Klima / Plan buttons when nothing is going on): parked and not
 * charging, the card shows only what is out of the ordinary. Locked and climate off show nothing; unlocked, climate on,
 * Sentry on and a plan for tonight show as small status flags. The controls live on the car's page (a tap on the card).
 */
const planFaceOf = (m) => !!(m.hasPlan && m.home && (m.plugged || m.cheap));
export function tfCalm(m, face = "car") {
  return face === "car" && !m.charging && !["charging", "away_charging"].includes(m.state);
}
export function tfFlags(m) {
  const lock = m.cc?.lock?.obj?.state; const clim = m.cc?.climate?.obj?.state;
  return {
    lock: ["unlocked", "open", "locking", "unlocking"].includes(lock),
    climate: !!clim && !["off", "unknown", "unavailable"].includes(clim),
    sentry: m.cc?.sentry?.obj?.state === "on",
    plan: !!(m.hasPlan && m.home && (m.plugged || m.charging) && m.blocks?.length), // unplugged: the footer says "Hvis sat til"
  };
}

export function tfActions(m) {
  if (!m.hasPlan || !m.home || !m.plugged) return [];
  const out = [];
  if (m.charging) { out.push("off"); if (m.mode === "now") out.push("follow"); }
  else if (m.state === "paused") { out.push("now"); out.push("follow"); }
  else if (m.state === "waiting") { out.push("now"); }
  out.push("plan");
  return out;
}

/** The timeline's geometry in % of its width: bars, blocks, now, Klar kl., ticks and the cheapest window. */
export function tfTimeline(m, now = Date.now()) {
  const slot = m.minutes * 60000;
  const prices = m.prices.filter((x) => x.t + slot > now - H);
  if (!prices.length && !m.blocks.length) return null;
  let t0 = prices.length ? Math.min(prices.find((x) => x.t + slot > now)?.t ?? now, now) : now;
  t0 = Math.max(t0, now - H);
  const need = Math.max(t0 + 6 * H, ...m.blocks.map((b) => b.e), Number.isFinite(m.readyT) ? m.readyT + 20 * 60000 : 0, m.cheap ? m.cheap.e : 0);
  const lastPrice = prices.length ? prices[prices.length - 1].t + slot : 0;
  const t1 = Math.min(t0 + 16 * H, Math.max(need, Math.min(lastPrice, need + 2 * H)));
  const X = (t) => clamp(((t - t0) / (t1 - t0)) * 100, 0, 100);
  const inWin = prices.filter((x) => x.t + slot > t0 && x.t < t1);
  const ps = inWin.map((x) => x.p); const lo = Math.min(...ps); const hi = Math.max(...ps);
  const inBlock = (x) => m.blocks.some((b) => Math.min(b.e, x.t + slot) - Math.max(b.t, x.t) >= slot / 2);
  const bars = inWin.map((x) => {
    const on = inBlock(x); const past = x.t + slot <= now;
    const dear = on && Number.isFinite(m.priceLimit) && !!m.limit && !m.limit.waiting && x.p > m.priceLimit + 1e-6;
    const held = !on && !past && !!m.limit?.waiting && Number.isFinite(m.priceLimit) && x.p > m.priceLimit + 1e-6;
    return { key: String(x.t), x: X(x.t), w: X(x.t + slot) - X(x.t), h: hi > lo ? 0.22 + (0.78 * (x.p - lo)) / (hi - lo) : 0.6,
      cls: [on ? "on" : "", dear ? "dear" : "", held ? "held" : "", past ? "past" : "", on && x.t <= now && x.t + slot > now && m.charging ? "live" : ""].filter(Boolean).join(" "),
      tip: `${hm(x.t)} · ${fmt(x.p, 2)} kr/kWh${on ? (m.plugged || m.charging ? " · lader" : " · hvis sat til") : ""}` };
  });
  const blocks = m.blocks.map((b, i) => ({ key: String(i), x: X(Math.max(b.t, t0)), w: Math.max(0.8, X(b.e) - X(Math.max(b.t, t0))), run: b.t <= now && m.charging,
    tip: `${hm(b.t)}–${hm(b.e)}${Number.isFinite(b.kwh) ? ` · ${fmt(b.kwh, 1)} kWh` : ""}${Number.isFinite(b.cost) ? ` · ${fmt(b.cost)} kr` : ""}` }));
  const ready = Number.isFinite(m.readyT) && m.readyT <= t1 ? { x: X(m.readyT), label: `${m.readyKind.toLowerCase()} ${hm(m.readyT)}` } : null;
  const span = (t1 - t0) / H; const step = [1, 2, 3, 4, 6].find((s) => span / s <= 6) || 12;
  const ticks = []; const d = new Date(t0); d.setMinutes(0, 0, 0);
  for (let t = d.getTime() + H; t < t1; t += H) {
    const h = new Date(t).getHours(); const x = X(t);
    if (h % step || x < 7 || x > 95 || (ready && Math.abs(x - ready.x) < 11)) continue;
    ticks.push({ key: String(t), x, label: String(h).padStart(2, "0") });
  }
  const cheap = m.cheap ? { x: X(m.cheap.t), w: X(m.cheap.e) - X(m.cheap.t) } : null;
  return { t0, t1, bars, blocks, now: X(now), ready, ticks, cheap, sig: m.blocks.map((b) => `${b.t}-${b.e}`).join(",") };
}

const ICON = {
  now: "mdi:lightning-bolt", off: "mdi:stop", follow: "mdi:calendar-sync", plan: "mdi:tune-variant",
};
const LABEL = { now: "Lad nu", off: "Stop", follow: "Smart", plan: "Plan" };

const TF_CSS = `
:host{display:block;container-type:inline-size;--tf-h:130px;
  --chg:var(--dashboard-ev,#9b87f5);--good:var(--dashboard-success,var(--success-color,#22c55e));--info:var(--dashboard-accent,var(--primary-color,#3b82f6));
  --warn:var(--dashboard-warning,var(--warning-color,#f59e0b));--crit:var(--error-color,#ef4444);--idle:var(--secondary-text-color,#94a3b8);
  --tx:var(--primary-text-color,#16202c);--mu:var(--secondary-text-color,#64748b);--tone:var(--info);--bat:var(--good)}
*{box-sizing:border-box}
ha-card{display:block;position:relative;min-height:var(--tf-h);height:auto;box-sizing:border-box;
  background:var(--ha-card-background,var(--card-background-color,#fff));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,rgba(0,0,0,.08)));box-shadow:var(--ha-card-box-shadow,none);overflow:hidden;isolation:isolate;padding:10px 12px;border-radius:var(--ha-card-border-radius,22px);cursor:pointer;
  -webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums;color:var(--tx)}
.tf{position:relative;min-height:calc(var(--tf-h) - 20px);display:grid;grid-template-columns:minmax(0,1fr) var(--side,108px);grid-template-rows:minmax(0,1fr);column-gap:8px}
@container (min-width:700px){ha-card{height:var(--tf-h);--tf-h:138px;padding:11px 16px}.tf{height:100%;--side:312px;column-gap:16px}
  .side .when{position:absolute;left:0;top:2px;width:96px}.side .car{height:92px;bottom:6px;right:-4px}}
/* charging away: Tesla red for DC fast charging, gold for public AC, with denser, faster flow for DC */
.tf[data-away=dc]{--chg:#e82127}.tf[data-away=ac]{--chg:#f2a516}
.tf[data-away=dc] .cable .cf{stroke-dasharray:.022 .045;animation-duration:.42s}
.tf[data-away=dc] .tk-fill b{background-size:13px 100%;background-image:repeating-linear-gradient(90deg,transparent 0 6px,rgba(255,255,255,.7) 6px 8px,transparent 8px 13px);animation:tfTankDc .38s linear infinite}
@keyframes tfTankDc{to{background-position:13px 0}}
.tf[data-tone=chg]{--tone:var(--chg)}.tf[data-tone=good]{--tone:var(--good)}.tf[data-tone=info]{--tone:var(--info)}
.tf[data-tone=warn]{--tone:var(--warn)}.tf[data-tone=crit]{--tone:var(--crit)}.tf[data-tone=idle]{--tone:var(--idle)}
.tf[data-bat=crit]{--bat:var(--crit)}.tf[data-bat=warn]{--bat:var(--warn)}.tf[data-bat=chg]{--bat:var(--chg)}
/* the breathing aura behind everything, coloured by the state */
.aura{position:absolute;z-index:-1;inset:-40% -10% -40% 30%;pointer-events:none;opacity:.55;transition:background .9s ease,opacity .9s ease;
  background:radial-gradient(55% 60% at 72% 45%,color-mix(in srgb,var(--tone) 30%,transparent),transparent 70%)}
.tf[data-state=charging] .aura,.tf[data-state=away_charging] .aura{animation:tfBreath 3.4s ease-in-out infinite}
.tf[data-state=waiting] .aura{animation:tfBreath 7s ease-in-out infinite}
@keyframes tfBreath{0%,100%{opacity:.4;transform:scale(1)}50%{opacity:.85;transform:scale(1.06)}}
/* ---------- top: ring, title and line ---------- */
.main{min-width:0;min-height:0;display:grid;grid-template-rows:42px minmax(0,1fr);row-gap:4px}
.head{display:flex;align-items:center;gap:10px;min-width:0}
.ring{position:relative;flex:none;width:42px;height:42px}
.ring svg{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.ring circle{fill:none;stroke-width:4;stroke-linecap:round}
.ring .trk{stroke:color-mix(in srgb,var(--tx) 10%,transparent)}
.ring .arc{stroke:var(--bat);transition:stroke .6s ease,stroke-dasharray .9s cubic-bezier(.16,1,.3,1);filter:drop-shadow(0 0 3px color-mix(in srgb,var(--bat) 55%,transparent))}
.ring .aim{stroke:color-mix(in srgb,var(--tx) 55%,transparent);stroke-width:7;stroke-linecap:butt;transition:stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)}
.ring .halo{stroke:var(--chg);stroke-width:1.5;opacity:0;stroke-dasharray:3 9;transform-origin:center}
.tf[data-live] .ring .halo{opacity:.75;animation:tfSpin 6s linear infinite}
.tf[data-live] .ring .arc{animation:tfGlow 2.2s ease-in-out infinite}
@keyframes tfSpin{to{transform:rotate(360deg)}}
@keyframes tfGlow{0%,100%{filter:drop-shadow(0 0 2px var(--bat))}50%{filter:drop-shadow(0 0 7px var(--bat))}}
.soc{position:absolute;inset:0;display:grid;place-items:center;font-size:14px;font-weight:750;letter-spacing:-.03em;line-height:1}
.tf[data-full] .soc{font-size:12px;letter-spacing:-.05em}.tf[data-full] .soc small{display:none}
.soc small{font-size:8px;font-weight:700;margin-left:1px;opacity:.7}
.soc i{position:absolute;top:6px;left:50%;transform:translateX(-50%);font-size:7px;line-height:1;font-style:normal;font-weight:750;letter-spacing:.06em;color:var(--warn)}
.tf[data-est] .soc>span{margin-top:5px}
.txt{min-width:0;display:grid;gap:2px}
.t1{display:flex;align-items:center;gap:7px;min-width:0;font-size:15px;font-weight:700;letter-spacing:-.01em;line-height:1.2;white-space:nowrap}
.t1>span{overflow:hidden;text-overflow:ellipsis}
.kw{flex:none;color:var(--chg);font-weight:650}
.kw[hidden]{display:none}
.t2{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;color:var(--mu);white-space:nowrap}
.t2>span{overflow:hidden;text-overflow:ellipsis}
.chip{flex:none;display:inline-flex;align-items:center;gap:5px;padding:2px 8px 2px 6px;border-radius:999px;font-size:10.5px;font-weight:700;letter-spacing:.02em;
  color:color-mix(in srgb,var(--tone) 78%,var(--tx));background:color-mix(in srgb,var(--tone) 14%,transparent);transition:color .5s,background .5s}
.chip b{width:6px;height:6px;border-radius:50%;background:var(--tone);position:relative}
.tf[data-live] .chip b::after,.tf[data-state=waiting] .chip b::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:1.5px solid var(--tone);animation:tfPing 1.8s ease-out infinite}
.tf[data-state=waiting] .chip b::after{animation-duration:3.6s}
@keyframes tfPing{0%{transform:scale(.6);opacity:.9}100%{transform:scale(2.2);opacity:0}}
/* ---------- right: when, and the car ---------- */
.side{position:relative;min-width:0;min-height:0}
.when{position:relative;z-index:1;text-align:right;line-height:1.05;transition:opacity .4s}
.when[hidden]{display:block;visibility:hidden}
.when small{display:block;font-size:9.5px;font-weight:750;letter-spacing:.12em;text-transform:uppercase;color:var(--mu)}
.when b{display:block;font-size:22px;font-weight:300;letter-spacing:-.03em;color:color-mix(in srgb,var(--tone) 70%,var(--tx));margin-top:1px}
.when em{display:block;font-size:10.5px;font-style:normal;color:var(--mu);margin-top:1px;white-space:nowrap}
@container (min-width:700px){.when b{font-size:26px}.when em{font-size:11.5px}}
.car{position:absolute;right:-6px;bottom:0;height:56px;aspect-ratio:var(--ar,889/504)}
/* driving: road streaks under the car and a slight bob; faster with the speed, fading out when it stops */
.road{position:absolute;left:-10%;right:-4%;bottom:0;height:34%;z-index:-1;pointer-events:none;opacity:0;transition:opacity .9s ease;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);
  background:linear-gradient(90deg,color-mix(in srgb,var(--tx) 45%,transparent) 0 14px,transparent 14px) 0 100%/56px 2px repeat-x,
    linear-gradient(90deg,color-mix(in srgb,var(--info) 70%,transparent) 0 18px,transparent 18px) 0 10%/90px 1.5px repeat-x,
    linear-gradient(90deg,color-mix(in srgb,var(--tx) 25%,transparent) 0 10px,transparent 10px) 30px 55%/70px 1px repeat-x}
.tf[data-state=driving] .road{opacity:1;animation:tfRoad var(--road,.8s) linear infinite}
@keyframes tfRoad{to{background-position:-56px 100%,-90px 30%}}
.tf[data-state=driving] .car img{animation:tfBob 1.3s ease-in-out infinite}
@keyframes tfBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5%)}}
/* tonight's reach on the ring: a faint arc from the level to where the plan takes it (the tank bar is gone) */
.ring .gh{stroke:color-mix(in srgb,var(--chg) 22%,transparent);stroke-width:2;transition:stroke-dasharray .9s cubic-bezier(.16,1,.3,1)}
.car[hidden],.cable[hidden]{display:none}
.car img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 8px 8px rgba(0,0,0,.22));transition:opacity .45s ease}
.car img[data-swap]{opacity:0}
.car::after{content:"";position:absolute;left:12%;right:12%;bottom:4%;height:10%;border-radius:50%;z-index:-1;background:radial-gradient(closest-side,rgba(0,0,0,.25),transparent)}
.cable{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.cable path{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.cable{--cc:color-mix(in srgb,var(--tx) 35%,transparent)}
.tf[data-cable=charge] .cable{--cc:var(--chg)}.tf[data-cable=wait] .cable{--cc:var(--info)}.tf[data-cable=done] .cable{--cc:#a855f7}
.cable .cb{stroke:rgba(10,14,22,.92);stroke-width:3px}
.cable .cf{stroke:#a855f7;stroke-width:2.6px;stroke-dasharray:.045 .11;opacity:0;filter:drop-shadow(0 0 4px #a855f7) drop-shadow(0 0 8px rgba(168,85,247,.75))}
.cable .cp{fill:#a855f7}
/* charging: purple wave runs along the black cable into the car, the port glows */
.tf[data-cable=charge] .cable{filter:drop-shadow(0 0 3px rgba(168,85,247,.45))}
.tf[data-cable=charge] .cable .cf{opacity:1;animation:tfFlow 1.9s linear infinite}
.tf[data-away=dc] .cable .cf{stroke:#e82127;filter:drop-shadow(0 0 4px #e82127)}
.tf[data-away=ac] .cable .cf{stroke:#f2a516;filter:drop-shadow(0 0 4px #f2a516)}
/* plugged in and waiting: a slow standby breath, no flow */
.tf[data-cable=wait] .cable{animation:tfStandby 4.2s ease-in-out infinite}
.tf[data-cable=wait] .cable .cp{fill:#38bdf8}
@keyframes tfStandby{0%,100%{opacity:.55;filter:drop-shadow(0 0 1px var(--info))}50%{opacity:1;filter:drop-shadow(0 0 6px var(--info))}}
/* done / full: a steady gentle purple glow */
.tf[data-cable=done] .cable{filter:drop-shadow(0 0 4px rgba(168,85,247,.45))}
@keyframes tfFlow{to{stroke-dashoffset:.155}}
/* ---------- bottom: two faces in the same space ---------- */
.faces{position:relative;min-height:0;touch-action:pan-y}
.face{position:absolute;inset:0;display:grid;align-content:end;gap:3px}
.face:not([data-on]){opacity:0;pointer-events:none;visibility:hidden}
.dots{position:absolute;right:-7px;bottom:6px;display:grid;gap:4px;z-index:2}
.dots[hidden]{display:none}
.dots button{all:unset;cursor:pointer;width:5px;height:5px;border-radius:3px;background:color-mix(in srgb,var(--tx) 22%,transparent);transition:height .35s cubic-bezier(.16,1,.3,1),background .35s}
.dots button[data-on]{height:13px;background:var(--tone)}
/* the timeline over tonight's prices */
.tl{position:relative;height:18px;margin-right:6px}
@container (min-width:700px){.tl{height:23px}}
.tl[hidden]{display:none}
.bars,.blks{position:absolute;inset:0}
.bar{position:absolute;bottom:0;height:100%;border-radius:2px 2px 1px 1px;transform-origin:bottom;transform:scaleY(var(--h,.5));
  background:color-mix(in srgb,var(--tx) 13%,transparent);transition:left .7s cubic-bezier(.16,1,.3,1),width .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1),background-color .6s,opacity .6s}
.bar.on{background:linear-gradient(180deg,color-mix(in srgb,var(--chg) 95%,#fff),color-mix(in srgb,var(--chg) 55%,transparent));box-shadow:0 0 6px -1px color-mix(in srgb,var(--chg) 70%,transparent)}
.bar.dear{background:linear-gradient(180deg,var(--warn) 0 2px,color-mix(in srgb,var(--chg) 85%,#fff) 2px,color-mix(in srgb,var(--chg) 50%,transparent))}
.bar.held{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--warn) 38%,transparent) 0 2px,transparent 2px 4px)}
.bar.past{opacity:.35}
.bar.live{animation:tfLive 1.4s ease-in-out infinite}
@keyframes tfLive{0%,100%{filter:brightness(1)}50%{filter:brightness(1.45)}}
.blk{position:absolute;bottom:-5px;height:3px;border-radius:2px;background:var(--chg);opacity:.9;transition:left .7s cubic-bezier(.16,1,.3,1),width .7s cubic-bezier(.16,1,.3,1),opacity .5s;overflow:hidden}
.blk.run::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fff 50%,transparent);width:40%;animation:tfSweep 1.6s linear infinite}
@keyframes tfSweep{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
.cheap{position:absolute;top:-3px;bottom:-5px;border-radius:5px;border:1.5px dashed color-mix(in srgb,var(--good) 70%,transparent);background:color-mix(in srgb,var(--good) 8%,transparent);transition:left .7s,width .7s}
.cheap[hidden]{display:none}
.nowm{position:absolute;top:-4px;bottom:-6px;width:2px;margin-left:-1px;border-radius:1px;background:var(--tx);opacity:.85;transition:left .7s cubic-bezier(.16,1,.3,1)}
.nowm::before{content:"";position:absolute;top:-2px;left:-2px;width:6px;height:6px;border-radius:50%;background:var(--tx)}
.rdy{position:absolute;top:-4px;bottom:-6px;width:0;border-left:1.5px dashed color-mix(in srgb,var(--tone) 85%,var(--tx));transition:left .7s cubic-bezier(.16,1,.3,1)}
.rdy[hidden],.nowm[hidden]{display:none}
.rdy::before{content:"";position:absolute;top:-1px;left:-1px;width:7px;height:5px;background:color-mix(in srgb,var(--tone) 85%,var(--tx));clip-path:polygon(0 0,100% 50%,0 100%)}
.ticks{position:relative;height:9px;margin:3px 6px 0 0;font-size:9px;line-height:10px;color:var(--mu);font-weight:600}
.ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap;transition:left .7s cubic-bezier(.16,1,.3,1)}
.ticks span.n{transform:none;color:var(--tx)}
.ticks span.r{color:color-mix(in srgb,var(--tone) 80%,var(--tx));font-weight:750}
.row{display:flex;align-items:center;gap:6px;min-width:0;height:24px;margin-right:6px}
.info{all:unset;flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:5px;font-size:11.5px;color:color-mix(in srgb,var(--it,var(--mu)) 80%,var(--tx));cursor:default}
.info[data-sheet]{cursor:pointer}
.info[data-tone=warn]{--it:var(--warn)}.info[data-tone=good]{--it:var(--good)}.info[data-tone=info]{--it:var(--info)}.info[data-tone=chg]{--it:var(--chg)}
.info ha-icon{--mdc-icon-size:15px;flex:none;color:var(--it,var(--mu))}
.info span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.info[hidden]{visibility:hidden}
.acts{display:none!important}
.btn{all:unset;position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 10px 0 8px;border-radius:999px;cursor:pointer;
  font-size:11.5px;font-weight:700;white-space:nowrap;color:var(--tx);background:color-mix(in srgb,var(--tx) 7%,transparent);
  border:1px solid color-mix(in srgb,var(--tx) 10%,transparent);transition:background .25s,transform .2s cubic-bezier(.2,1.6,.4,1),color .25s,border-color .25s}
.btn ha-icon{--mdc-icon-size:14px}
.btn:active{transform:scale(.94)}
.btn[hidden]{display:none}
.btn[data-act=now]{color:#fff;border-color:transparent;background:linear-gradient(180deg,color-mix(in srgb,var(--chg) 95%,#fff),var(--chg));box-shadow:0 4px 12px -4px var(--chg)}
.btn[data-act=off]{color:var(--crit);border-color:color-mix(in srgb,var(--crit) 35%,transparent);background:color-mix(in srgb,var(--crit) 10%,transparent)}
.btn[data-act=follow]{color:color-mix(in srgb,var(--info) 80%,var(--tx));border-color:color-mix(in srgb,var(--info) 30%,transparent)}
.btn[data-armed]{animation:tfArmed .9s ease-in-out infinite}
.btn[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:2px;width:100%;background:currentColor;opacity:.8;transform-origin:left;animation:tfDrain ${SHEET_ARM_MS}ms linear forwards}
.btn[data-busy]{opacity:.65;pointer-events:none}
@keyframes tfArmed{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,currentColor 40%,transparent)}50%{box-shadow:0 0 0 4px color-mix(in srgb,currentColor 0%,transparent)}}
@keyframes tfDrain{to{transform:scaleX(0)}}
/* the car face */
.chips{display:flex;align-items:center;gap:5px;min-width:0;height:26px;overflow:hidden;margin-right:8px;-webkit-mask-image:linear-gradient(90deg,#000 92%,transparent);mask-image:linear-gradient(90deg,#000 92%,transparent)}
.c{flex:none;display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px 0 6px;border-radius:999px;font-size:11px;font-weight:650;
  background:color-mix(in srgb,var(--tx) 6%,transparent);color:var(--tx)}
.c[hidden]{display:none}
.c ha-icon{--mdc-icon-size:14px;color:var(--mu)}
.c.ok ha-icon{color:var(--good)}.c.bad{color:var(--warn);background:color-mix(in srgb,var(--warn) 14%,transparent)}.c.bad ha-icon{color:var(--warn)}
.c.crit{color:var(--crit);background:color-mix(in srgb,var(--crit) 14%,transparent)}.c.crit ha-icon{color:var(--crit)}
.cc{all:unset;flex:none;position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px 0 7px;border-radius:999px;font-size:11px;font-weight:700;
  cursor:pointer;color:var(--tx);background:color-mix(in srgb,var(--tx) 6%,transparent);border:1px solid color-mix(in srgb,var(--tx) 9%,transparent);
  transition:background .25s,color .25s,border-color .25s,transform .2s cubic-bezier(.2,1.6,.4,1)}
.cc[hidden]{display:none}
.cc:active{transform:scale(.94)}
.cc.ok{border-color:color-mix(in srgb,var(--good) 30%,transparent)}
.cc.bad{border-color:color-mix(in srgb,var(--warn) 40%,transparent)}
.cc.on{color:color-mix(in srgb,var(--info) 80%,var(--tx));background:color-mix(in srgb,var(--info) 14%,transparent);border-color:color-mix(in srgb,var(--info) 35%,transparent)}
.cc.on ha-icon{color:var(--info);animation:tfSpin 2.4s linear infinite}
.cc.pl ha-icon{color:var(--chg)}
.cc[data-armed]{animation:tfArmed .9s ease-in-out infinite}
.cc[data-armed]::after{content:"";position:absolute;left:0;bottom:0;height:2px;width:100%;background:currentColor;opacity:.8;transform-origin:left;animation:tfDrain ${SHEET_ARM_MS}ms linear forwards}
.cc[data-busy]{opacity:.75;pointer-events:none}
.cc[data-busy] ha-icon{animation:tfBusy 1.2s ease-in-out infinite}
@keyframes tfBusy{50%{transform:rotate(180deg)}}
/* narrow phones: the plan chip keeps only its icon so the chips fit on one line */
@container (max-width:420px){.cc.pl{padding:0 7px}.cc.pl span{display:none}}
.stats{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:4px;margin-right:8px}
.stats[hidden]{display:none}
.st{all:unset;box-sizing:border-box;cursor:pointer;min-width:0;padding:3px 7px;border-radius:9px;background:color-mix(in srgb,var(--tx) 4%,transparent);line-height:1.15}
.st[hidden]{display:none}
.st small{display:block;font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st b{font-size:13px;font-weight:700;white-space:nowrap}
.st b em{font-style:normal;font-size:10px;font-weight:600;color:var(--mu);margin-left:2px}
/* the calm idle face: the battery big, status flags only when something is on; the controls live in the car sheet */
.tf[data-calm] .faces,.tf[data-calm] .dots{display:none}
.tf[data-calm] .head{gap:14px}
.tf[data-calm] .ring{width:70px;height:70px}
.tf[data-calm] .ring circle.arc,.tf[data-calm] .ring circle.trk{stroke-width:3}
.tf[data-calm] .soc{font-size:23px}.tf[data-calm][data-full] .soc{font-size:20px}
.tf[data-calm] .soc small{font-size:12px}
.tf[data-calm] .txt{gap:4px}
.tf[data-calm] .t2{font-size:13px}
.tf[data-calm] .chips{height:20px;gap:4px;margin:0;-webkit-mask-image:none;mask-image:none}
.tf[data-calm] .chips:not(:has(>:not([hidden]))){display:none}
.tf[data-calm] .chips .c{height:20px;padding:0 7px 0 5px;font-size:10.5px;border-width:0}
.tf[data-calm] .chips .c ha-icon{--mdc-icon-size:13px}
.tf[data-calm] .chips .cc.on ha-icon{animation:none}
.tf[data-calm] .chips .c.flag{color:color-mix(in srgb,var(--info) 80%,var(--tx));background:color-mix(in srgb,var(--info) 13%,transparent)}
.tf[data-calm] .chips .c.flag ha-icon{color:var(--info)}
.tf[data-calm] .chips .c.bad{color:var(--warn);background:color-mix(in srgb,var(--warn) 15%,transparent)}
.tf[data-calm] .chips .c.bad ha-icon{color:var(--warn)}
@container (max-width:420px){.tf[data-calm] .head{gap:10px}.tf[data-calm] .ring{width:64px;height:64px}.tf[data-calm] .soc{font-size:20px}.tf[data-calm][data-full] .soc{font-size:18px}
  .tf[data-calm] .t2{font-size:12px}.tf[data-calm] .t2 .chip{display:none}.tf[data-calm] .chips .c:not(.bad) span{display:none}.tf[data-calm] .chips .c:not(.bad){padding:0 5px}}
/* faint lines behind, one per charging phase; a phase in use flows, faster and brighter with more current; idle = still and fainter;
   calm: faint energy lines behind the text and the car, the same family as the front tiles' background art
   (opacity .2, the tile colour, a slow dash flow; still when animations are off, paused off-screen) – Claude AI, 2026-12-05 */
.flow{position:absolute;z-index:-1;left:-12px;right:-12px;bottom:-10px;width:calc(100% + 24px);height:62%;pointer-events:none;opacity:.2}
.flow path{fill:none;stroke:var(--tone);stroke-width:1.7;stroke-linecap:round;stroke-dasharray:7 9;vector-effect:non-scaling-stroke;opacity:.3}
.flow path[data-on]{opacity:var(--o,1);animation:tfPhase var(--d,3s) linear infinite}
@keyframes tfPhase{to{stroke-dashoffset:-32}}
/* calm: a footer row under a thin line, like the front consumption tiles (.cost in ha-home-status-grid-card) */
.t3{display:flex;align-items:baseline;gap:5px;min-width:0;margin-top:7px;padding-top:7px;border-top:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--tone) 30%,color-mix(in srgb,#fff 10%,transparent)) 30%,color-mix(in srgb,#fff 9%,transparent) 70%,transparent) 0 0/100% 1px no-repeat;
  font-size:11px;line-height:14px;color:var(--secondary-text-color,var(--mu));white-space:nowrap}
.t3[hidden]{display:none}
.t3>span{overflow:hidden;text-overflow:ellipsis}
.t3 ha-icon{--mdc-icon-size:13px;flex:none;align-self:center;color:color-mix(in srgb,var(--tone) 80%,var(--tx))}
.t3 b{font-weight:600}
.t3 [data-r=t3V]{font-size:13px;font-weight:700;color:var(--primary-text-color,var(--tx))}
.tf[data-calm] .main{grid-template-rows:minmax(0,1fr) auto;row-gap:0}
.tf[data-calm]{--side:42%;column-gap:4px}
.tf[data-calm][data-t3] .when{display:none}
.tf[data-calm] .side{container-type:size}
/* centred with top/bottom 0 + auto margins, not a transform: the entry fade must not move it (WebKit/iOS showed it half above the card) */
.tf[data-calm] .car{height:min(100cqh,calc(100cqw * 504 / 889));right:-8px;top:0;bottom:0;margin:auto 0}
/* many flags: icons only, so the row never runs under the car */
.tf[data-calm] .chips:has(>:not([hidden])~:not([hidden])~:not([hidden])) .c:not(.bad) span{display:none}
.tf[data-calm] .chips:has(>:not([hidden])~:not([hidden])~:not([hidden])) .c:not(.bad){padding:0 5px}
@container (max-width:420px){.tf[data-calm]{--side:34%}.t3{gap:4px}}
@container (min-width:700px){.tf[data-calm]{--side:44%}.tf[data-calm] .side .car{height:min(100cqh,calc(100cqw * 504 / 889));top:0;bottom:0;right:-8px}}
/* the question during an EV Ledger hold, over the whole card */
.ask{position:absolute;inset:-10px -12px;z-index:5;display:grid;align-content:center;gap:4px;padding:8px 14px;cursor:default;
  background:color-mix(in srgb,var(--ha-card-background,var(--card-background-color,#fff)) 82%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.ask[hidden]{display:none}
.ask p{margin:0;font-size:11.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ask h3{outline:none;margin:0;font-size:14.5px;font-weight:750;line-height:1.2}
.ask .bt{display:flex;gap:6px;margin-top:4px;flex-wrap:wrap}
.ask .bt button{all:unset;cursor:pointer;height:28px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--tx) 8%,transparent)}
.ask .bt .yes{color:#fff;background:var(--tone)}
.ask .bt .no{border:1px solid color-mix(in srgb,var(--tx) 14%,transparent)}
.ask .nt{font-size:10.5px}
/* calm: no motion at all */
:host([calm]) *,:host([calm]) *::before,:host([calm]) *::after{animation:none!important;transition:none!important}
:host([offscreen]) *,:host([offscreen]) *::before,:host([offscreen]) *::after{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;

class ThTeslaFrontCard extends HTMLElement {
  static getStubConfig() {
    return { name: "Bil", battery: "sensor.car_battery", range: "sensor.car_range", plugged: "binary_sensor.car_plugged_in", smart_charge: "select.car_charge_mode" };
  }

  static getConfigForm() {
    const e = (name, domain) => ({ name, selector: { entity: domain ? { domain } : {} } });
    return {
      schema: [
        { name: "name", selector: { text: {} } }, { name: "navigation_path", selector: { text: {} } },
        { name: "image", selector: { text: {} } }, { name: "image_charging", selector: { text: {} } },
        e("smart_charge", "select"),
        { type: "expandable", name: "", title: "Bil", schema: [e("battery", "sensor"), e("range", "sensor"), e("location", "device_tracker"), e("lock", "lock"),
          e("sentry", "switch"), e("inside_temperature", "sensor"), e("shift_state", "sensor")] },
        { type: "expandable", name: "", title: "Opladning", schema: [e("charging"), e("charger_power", "sensor"), e("energy_added", "sensor"), e("charge_finish", "sensor"),
          e("plugged", "binary_sensor"), e("charger_mode", "sensor"), e("away_charger_power", "sensor"), e("away_energy_added", "sensor")] },
        { type: "expandable", name: "", title: "Forbrug", schema: [e("energy_today", "sensor"), e("cost_today", "sensor"), e("energy_month", "sensor"), e("cost_per_km", "sensor"), e("efficiency", "sensor")] },
      ],
      computeLabel: (s) => ({ name: "Navn", navigation_path: "Side ved tryk", image: "Billede (parkeret)", image_charging: "Billede (sat i)", smart_charge: "EV Ledger ladeplan (select)",
        battery: "Batteri", range: "Rækkevidde", location: "Placering", lock: "Lås", sentry: "Sentry", inside_temperature: "Indetemperatur", shift_state: "Gear",
        charging: "Ladestatus", charger_power: "Ladeeffekt hjemme", energy_added: "Ladet i denne ladning", charge_finish: "Færdig kl.", plugged: "Kabel",
        charger_mode: "Laderens tilstand", away_charger_power: "Ladeeffekt ude", away_energy_added: "Ladet ude", energy_today: "Energi i dag", cost_today: "Pris i dag",
        energy_month: "Energi denne måned", cost_per_km: "Kr pr. km", efficiency: "Wh pr. km" })[s.name] || s.title || s.name,
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sig = ""; this._ea = {}; this._face = null; this._keys = { bars: new Map(), blks: new Map(), ticks: new Map() };
  }

  setConfig(config) {
    if (!config || !config.battery) throw new Error("Mangler battery");
    this._cfg = tfConfig(config);
    const c = this._cfg; const ids = c.ids || {};
    this._watch = [...new Set([c.battery, c.range, c.charging, c.charger_power, c.energy_added, c.charge_finish, c.plugged, c.charger_mode, c.location, c.lock, c.sentry,
      c.inside_temperature, c.shift_state, c.away_charger_power, c.away_energy_added, c.energy_today, c.cost_today, c.energy_month, c.cost_per_km, c.efficiency,
      typeof c.target_soc === "string" ? c.target_soc : "", ...Object.values(ids),
      c.charger_info, c.charging_session, c.public_price, c.needs_price, c.outside_temperature, c.odometer, c.last_update, c.asleep, c.online, c.speed, c.destination, c.arrival_time,
      c.distance_to_arrival, ...(c.phase_currents || []), ...Object.values(c.cc || {}).flat(), ...(c.tpms || []).map(([id]) => id), ...Object.values(c.ready_schedule || {})].filter((x) => typeof x === "string" && x.includes(".")))];
    this._sig = "";
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._sheetCard) this._sheetCard.hass = hass;
    if (!this._cfg) return;
    if (!this._cfg.phase_currents.length && !this._phScan) { // Zaptec's per-phase current, found once (Claude AI, 2026-12-05)
      this._phScan = true;
      const pre = Object.keys(hass.states).map((id) => /^sensor\.(.+)_current_phase_1$/.exec(id)?.[1]).find((p) => p && hass.states[`sensor.${p}_allocated_charge_current`]);
      if (pre) { this._cfg.phase_currents = [1, 2, 3].map((i) => `sensor.${pre}_current_phase_${i}`); this._watch.push(...this._cfg.phase_currents); }
    }
    const sig = this._watch.map((id) => { const s = hass.states[id]; return s ? `${s.state}|${s.last_updated}` : "-"; }).join(";") + `|${hass.themes?.darkMode}`;
    if (sig === this._sig) return;
    this._sig = sig;
    this._update();
  }

  get hass() { return this._hass; }

  getCardSize() { return 3; }

  getGridOptions() { return { columns: 12, rows: 3, min_columns: 6, min_rows: 3 }; }

  connectedCallback() {
    this._en?.dispose();
    this._en = onEnter(this, () => this._enter());
    if (typeof IntersectionObserver !== "undefined" && !this._io) {
      this._io = new IntersectionObserver((en) => { for (const e of en) this.toggleAttribute("offscreen", !e.isIntersecting); });
      this._io.observe(this);
    }
    if (this._r) this._en.poke();
  }

  disconnectedCallback() {
    this._en?.dispose(); this._en = null; this._io?.disconnect(); this._io = null;
    clearTimeout(this._armTimer); clearTimeout(this._busyTimer); clearTimeout(this._holdTimer); clearTimeout(this._ccTimer);
    this._closeSheet();
  }

  /* ------------------------------------------------------------------ build once */
  _build() {
    const root = this.shadowRoot;
    const C = RING_C.toFixed(2);
    const btn = (k) => `<button type="button" class="btn" data-act="${k}" hidden><ha-icon icon="${ICON[k]}"></ha-icon><span>${LABEL[k]}</span></button>`;
    root.innerHTML = `<style>${TF_CSS}</style><ha-card><div class="tf" data-r="tf"><div class="aura"></div><svg class="flow" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true"><path data-r="ph0" d="M0 30 C30 19 50 19 80 30 S130 41 160 30 S210 19 240 30"/><path data-r="ph1" d="M0 39 C30 28 50 28 80 39 S130 50 160 39 S210 28 240 39"/><path data-r="ph2" d="M0 48 C30 37 50 37 80 48 S130 59 160 48 S210 37 240 48"/></svg>
      <div class="main" data-r="main">
        <div class="head" data-rv>
          <div class="ring" data-r="ring"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="trk" cx="24" cy="24" r="${RING_R}"/><circle class="halo" cx="24" cy="24" r="23"/>
            <circle class="gh" data-r="gh" cx="24" cy="24" r="${RING_R}" stroke-dasharray="0 ${C}"/><circle class="arc" data-r="arc" data-ring="soc" cx="24" cy="24" r="${RING_R}" stroke-dasharray="0 ${C}"/><circle class="aim" data-r="aim" cx="24" cy="24" r="${RING_R}" stroke-dasharray="1.2 ${C}"/></svg>
            <span class="soc"><span><span data-r="soc" data-ct="soc" data-v="0">–</span><small>%</small></span><i data-r="est" hidden>ca.</i></span></div>
          <div class="txt" data-r="txt"><div class="t1"><span data-r="title"></span><span class="kw" data-r="kwBox" hidden>· <span data-r="kw" data-ct="kw" data-d="1" data-v="0">0</span> kW</span></div>
            <div class="t2"><span class="chip" data-r="chip"><b></b><span data-r="chipT"></span></span><span data-r="sub"></span></div>
            <div class="t3" data-r="t3" hidden><ha-icon data-r="t3I" icon="mdi:clock-check-outline"></ha-icon><span><b data-r="t3L"></b> <span data-r="t3V"></span><span data-r="t3S"></span></span></div></div>
        </div>
        <div class="faces" data-r="faces" data-rv>
          <div class="face fp" data-face="plan" data-r="fp">
            <div class="tl" data-r="tl"><i class="cheap" data-r="cheap" hidden></i><div class="bars" data-r="bars"></div><div class="blks" data-r="blks"></div><i class="rdy" data-r="rdy" hidden></i><i class="nowm" data-r="nowm"></i></div>
            <div class="ticks" data-r="ticks"></div>
            <div class="row"><button type="button" class="info" data-r="info"><ha-icon data-r="infoI"></ha-icon><span data-r="infoT"></span></button>
              <div class="acts" data-r="acts">${["now", "off", "follow", "plan"].map(btn).join("")}</div></div>
          </div>
          <div class="face fc" data-face="car" data-r="fc">
            <div class="chips" data-r="chips">
              <span class="c bad" data-r="cTyre" hidden><ha-icon icon="mdi:car-tire-alert"></ha-icon><span data-r="cTyreT"></span></span>
              <button type="button" class="c cc" data-cc="lock" data-r="ccLock" hidden><ha-icon data-r="ccLockI"></ha-icon><span data-r="ccLockT"></span></button>
              <button type="button" class="c cc" data-cc="climate" data-r="ccClim" hidden><ha-icon data-r="ccClimI"></ha-icon><span data-r="ccClimT"></span></button>
              <span class="c" data-r="cSentry" hidden><ha-icon icon="mdi:shield-car"></ha-icon><span data-r="cSentryT"></span></span>
              <button type="button" class="c cc pl" data-plan-chip data-r="cPlan" hidden><ha-icon icon="mdi:tune-variant"></ha-icon><span>Plan</span></button>
              <span class="c" data-r="cPrice" hidden><ha-icon icon="mdi:cash"></ha-icon><span data-r="cPriceT"></span></span>
              <button type="button" class="c cc np" data-more-id data-r="cNeed" hidden><ha-icon icon="mdi:cash-edit"></ha-icon><span data-r="cNeedT"></span></button>
              <span class="c" data-r="cAdd" hidden><ha-icon icon="mdi:ev-station"></ha-icon><span data-r="cAddT"></span></span>
              
            </div>
            <div class="stats" data-r="stats">
              <button type="button" class="st" data-more-id data-r="sToday"><small>I dag</small><b data-r="sTodayV"></b></button>
              <button type="button" class="st" data-more-id data-r="sMonth"><small>Måned</small><b data-r="sMonthV"></b></button>
              <button type="button" class="st" data-more-id data-r="sKm"><small>Pr. km</small><b data-r="sKmV"></b></button>
            </div>
          </div>
          <div class="dots" data-r="dots"><button type="button" data-face-to="plan" aria-label="Ladeplan"></button><button type="button" data-face-to="car" aria-label="Bil"></button></div>
        </div>
      </div>
      <div class="side">
        <div class="when" data-r="when"><small data-r="whenL"></small><b data-r="whenV"></b><em data-r="whenS"></em></div>
        <div class="car" data-r="car"><i class="road" aria-hidden="true"></i><img data-r="img" alt="" decoding="async"><svg class="cable" data-r="cable" hidden aria-hidden="true"><path class="cb" pathLength="1"/><path class="cf" pathLength="1"/><circle class="cp" r="5"/></svg></div>
      </div>
      <div class="ask" data-r="ask" hidden role="dialog" aria-modal="true"><p data-r="askWhy"></p><h3 data-r="askQ" tabindex="-1"></h3><p class="nt" data-r="askNote"></p>
        <div class="bt"><button type="button" class="yes" data-ans="yes"></button><button type="button" class="no" data-ans="no"></button></div></div>
    </div></ha-card>`;
    this._r = {};
    for (const el of root.querySelectorAll("[data-r]")) this._r[el.dataset.r] = el;
    this._r.btns = Object.fromEntries([...root.querySelectorAll("[data-act]")].map((b) => [b.dataset.act, b]));
    const card = root.querySelector("ha-card");
    card.addEventListener("click", (e) => this._click(e));
    card.addEventListener("pointerdown", (e) => this._down(e));
    card.addEventListener("pointermove", (e) => this._move(e));
    card.addEventListener("pointerup", (e) => this._up(e));
    card.addEventListener("pointercancel", () => { clearTimeout(this._holdTimer); this._drag = null; });
    card.addEventListener("contextmenu", (e) => { if (this._held) e.preventDefault(); });
    this._r.faces.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY) || this._r.dots.hidden) return;
      e.preventDefault(); this._wacc = (this._wacc || 0) + e.deltaX;
      if (Math.abs(this._wacc) > 60) { const dir = this._wacc > 0 ? 1 : -1; this._wacc = 0; this.step(dir); }
    }, { passive: false });
    this._r.img.addEventListener("error", () => { this._r.car.hidden = true; });
    this._r.img.addEventListener("load", () => { this._r.img.removeAttribute("data-swap"); this._r.car.hidden = false; });
  }

  /* ------------------------------------------------------------------ update in place */
  _set(key, text) { const el = this._r[key]; if (el && el.textContent !== text) el.textContent = text; }
  _attr(el, name, value) { if (value == null || value === false) { if (el.hasAttribute(name)) el.removeAttribute(name); } else if (el.getAttribute(name) !== String(value)) el.setAttribute(name, String(value)); }
  _show(el, on) { if (el.hidden === !on) return false; el.hidden = !on; if (on && this._entered && el.isConnected) reveal([el], { step: 0, blur: false }); return true; }

  _update() {
    if (!this._hass || !this._cfg) return;
    if (!this._r) this._build();
    const now = Date.now();
    const r = this._r; const c = this._cfg;
    const m = tfModel(this._hass, c, now); this._m = m;
    const tx = tfTexts(m, now);
    this.toggleAttribute("calm", !animOn());
    this.toggleAttribute("dark", !!this._hass.themes?.darkMode);
    // A tapped choice arrived: done waiting.
    if (this._busy && !this._again && m.mode === this._busy) { clearTimeout(this._busyTimer); this._busy = null; }
    if (this._q && !m.hold) this._answer(false);
    const tf = r.tf;
    const prevState = tf.dataset.state;
    this._attr(tf, "data-state", m.state);
    this._attr(tf, "data-tone", tx.tone);
    this._attr(tf, "data-bat", !Number.isFinite(m.soc) ? "good" : m.soc < 20 ? "crit" : m.soc < 35 ? "warn" : m.charging ? "chg" : "good");
    this._attr(tf, "data-live", m.charging || null);
    this._attr(tf, "data-cable", tfCableState(m));
    this._attr(tf, "data-away", m.state === "away_charging" ? (m.away?.dc ? "dc" : "ac") : null);
    // Road streaks: faster with the speed (0.35–1.6 s a stretch); 0.8 s without a speed sensor.
    tf.style.setProperty("--road", `${Number.isFinite(m.speed) && m.speed > 0 ? clamp(48 / m.speed, 0.35, 1.6).toFixed(2) : "0.8"}s`);
    this._tank(m, now);
    this._attr(tf, "data-est", m.est || null);
    this._attr(tf, "data-full", Number.isFinite(m.soc) && m.soc >= 99.5 ? "" : null);
    // the ring
    const soc = Number.isFinite(m.soc) ? clamp(m.soc, 0, 100) : 0;
    r.arc.setAttribute("stroke-dasharray", `${((soc / 100) * RING_C).toFixed(2)} ${RING_C.toFixed(2)}`);
    const aimPct = Number.isFinite(m.aim) ? clamp(m.aim, 0, 100) : NaN;
    r.aim.style.display = Number.isFinite(aimPct) && aimPct < 99.5 ? "" : "none";
    if (Number.isFinite(aimPct)) r.aim.style.strokeDashoffset = String(-((aimPct / 100) * RING_C - 0.6));
    this._set("soc", Number.isFinite(m.soc) ? fmt(m.soc) : "–"); r.soc.dataset.v = Number.isFinite(m.soc) ? String(Math.round(m.soc)) : "";
    r.est.hidden = !m.est;
    r.ring.title = [Number.isFinite(m.soc) ? `Batteri ${Math.round(m.soc)} %` : "", Number.isFinite(m.target) ? `mål ${Math.round(m.target)} %` : "", m.est ? "anslået" : "", this._tankTip].filter(Boolean).join(" · ");
    // title and line
    this._set("title", tx.title);
    const showKw = Number.isFinite(tx.kw) && tx.kw > 0.05;
    r.kwBox.hidden = !showKw;
    if (showKw) { this._set("kw", fmt(tx.kw, 1)); r.kw.dataset.v = tx.kw.toFixed(1); }
    this._set("chipT", tx.chip);

    // when
    r.when.hidden = !tx.time;
    if (tx.time) { this._set("whenL", tx.time.label); this._set("whenV", tx.time.value); this._set("whenS", tx.time.sub || ""); }
    this._car(m);
    // faces
    // The plan first only when there is one to follow or the car charges; otherwise the car itself.
    const planFace = planFaceOf(m);
    const carFace = true;
    const auto = planFace && m.planFirst ? "plan" : "car";
    if (prevState !== m.state) this._face = null;
    this._faces = planFace ? ["plan", "car"] : ["car"];
    this._curFace = planFace ? (this._face || auto) : "car";
    r.dots.hidden = !(planFace && carFace);
    this._attr(r.fp, "data-on", this._curFace === "plan" || null);
    this._attr(r.fc, "data-on", this._curFace === "car" || null);
    for (const d of r.dots.children) this._attr(d, "data-on", d.dataset.faceTo === this._curFace || null);
    // The calm idle face: a bigger ring, and the stored energy next to the range.
    const calm = tfCalm(m, this._curFace);
    this._calm = calm;
    this._attr(tf, "data-calm", calm || null);
    const home = calm ? r.txt : r.fc;
    if (r.chips.parentNode !== home) home.insertBefore(r.chips, calm ? null : r.fc.firstChild);
    this._sheetCard?._render?.();
    const kwh = Number.isFinite(m.cap) && m.cap > 0 && Number.isFinite(m.soc) ? `${fmt((m.cap * m.soc) / 100)} kWh` : "";
    // calm: the "Klar kl." moves into the text block, so the side is the car's alone (Claude AI, 2026-12-05)
    // calm footer (Claude AI, 2026-12-05; user: same look as the front consumption tiles): a thin line under the battery,
    // then one quiet fact – the ready time, or else whether the cable is in.
    // The footer follows the situation: driving, parked away, at home (tfFooter).
    const t3 = calm ? tfFooter(m, tx, now) : null;
    const t3Home = calm ? r.main : r.txt;
    if (r.t3.parentNode !== t3Home) t3Home.appendChild(r.t3);
    r.t3.hidden = !t3; this._attr(tf, "data-t3", calm || null);
    if (t3) { this._attr(r.t3I, "icon", t3.icon); this._set("t3L", t3.label); this._set("t3V", t3.value); this._set("t3S", t3.sub ? ` · ${t3.sub}` : ""); }
    // calm: "set … siden" moves out of the line; the footer tells when (Claude AI, 2026-12-05)
    const sub = calm && tx.sub ? tx.sub.split(" · ").filter((x) => !x.startsWith("set ")).join(" · ") : tx.sub;
    this._set("sub", calm && kwh && sub ? sub.replace(/^([^·]*?km)/, `$1 · ${kwh}`) : sub);
    // one background line per charging phase (Claude AI, 2026-12-05)
    tfPhases(this._hass, c, m).forEach((ph, i) => { const el = r[`ph${i}`]; if (!el) return;
      const f = Math.max(0, Math.min(1, ph.a / 16));
      this._attr(el, "data-on", ph.on || null);
      el.style.setProperty("--d", `${(4.2 - 2.4 * f).toFixed(2)}s`); el.style.setProperty("--o", (0.55 + 0.45 * f).toFixed(2)); });
    this._plan(m, now);
    this._carFace(m, now);
    if (this._en && !this._en.armed) paint(this.shadowRoot, this._ea, false);
    this._en?.poke();
  }

  _car(m) {
    const r = this._r; const c = this._cfg;
    const wantPlug = m.plugged || m.charging;
    const src = m.driving && c.image_driving ? c.image_driving : wantPlug && c.image_charging ? c.image_charging : c.image || c.image_charging;
    r.car.hidden = !src;
    let cab = wantPlug && src === c.image_charging && c.cable && c.cable.path && Number(c.cable.width) > 0 ? c.cable : null;
    if (cab && typeof cab.path === "string" && cab.path.startsWith("M524.0 252.0")) {
      cab = { width: 1376, height: 768, path: "M812.6 391.6 L791.7 406.1 L775.3 429.6 L766.3 452.4 L759.4 475.4 L753.5 498.3 L748.1 521.1 L742.9 544.0 L738.3 566.6 L733.2 589.9 L728.2 612.4 L722.7 635.4 L715.6 658.3 L705.5 681.8 L691.9 698.4 L668.7 716.0 L645.4 726.1 L622.2 733.6 L599.0 739.4 L575.8 743.8 L552.6 746.7 L529.3 747.4 L506.1 745.1 L482.9 739.5 L459.7 729.0 L436.5 711.9 L420.8 695.9 L405.8 673.5 L395.0 651.0 L387.1 628.0 L381.7 605.1 L378.1 582.2 L376.3 559.2 L374.9 535.9 L374.6 513.5 L373.8 496.0" };
    }
    r.car.style.setProperty("--ar", cab ? `${cab.width}/${cab.height}` : "889/504");
    if (src && r.img.dataset.want !== src) {
      const first = !r.img.getAttribute("src"); r.img.dataset.want = src;
      if (first) r.img.setAttribute("src", src);
      else { r.img.setAttribute("data-swap", ""); clearTimeout(this._swapT); this._swapT = setTimeout(() => r.img.setAttribute("src", r.img.dataset.want), 260); }
    }
    r.cable.toggleAttribute("hidden", !cab);
    if (cab) {
      if (r.cable._p !== cab.path) {
        r.cable._p = cab.path;
        r.cable.setAttribute("viewBox", `0 0 ${cab.width} ${cab.height}`);
        for (const p of r.cable.querySelectorAll("path")) p.setAttribute("d", cab.path);
        const mm = /M\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(cab.path);
        if (mm) { const cp = r.cable.querySelector(".cp"); cp.setAttribute("cx", mm[1]); cp.setAttribute("cy", mm[2]); }
      }
      // The cable goes in: drawn from the charger to the car.
      if (this._entered && this._wasPlug === false) this._drawCable(0);
    }
    this._wasPlug = !!cab;
    r.img.alt = c.name;
  }

  /** Tonight's reach as a faint arc on the ring (the tank bar's ghost), kWh and reach in the ring's tooltip. */
  _tank(m, now) {
    const r = this._r; const t = tfTank(m, now);
    const reach = t && t.ghost ? t.ghost : 0;
    r.gh.setAttribute("stroke-dasharray", `${((reach / 100) * RING_C).toFixed(2)} ${RING_C.toFixed(2)}`);
    this._tankTip = t ? [t.left, t.right].filter(Boolean).join(" · ") : "";
  }

  _drawCable(delay) {
    if (!animOn()) return;
    const base = this._r.cable.querySelector(".cb");
    try { base.animate([{ strokeDasharray: "0 1", strokeDashoffset: "-1" }, { strokeDasharray: "1 0", strokeDashoffset: "0" }], { duration: 1200, delay, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ }
    try { this._r.cable.querySelector(".cp").animate([{ transform: "scale(0)" }, { transform: "scale(1.8)" }, { transform: "scale(1)" }], { duration: 700, delay: delay + 1000, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ }
  }

  /** The plan face: the timeline (keyed, so a new plan morphs), the info line and the buttons. */
  _plan(m, now) {
    const r = this._r;
    const g = tfTimeline(m, now);
    r.tl.hidden = !g; r.ticks.hidden = !g;
    if (g) {
      this._keyed(r.bars, this._keys.bars, g.bars, (el, b, isNew) => {
        el.className = `bar ${b.cls}`; el.style.left = `${b.x.toFixed(3)}%`; el.style.width = `calc(${b.w.toFixed(3)}% - 1.5px)`; el.style.setProperty("--h", b.h.toFixed(3)); el.title = b.tip;
        if (isNew && this._entered && animOn()) try { el.animate([{ transform: "scaleY(0)", opacity: 0 }, { transform: `scaleY(${b.h})`, opacity: 1 }], { duration: 700, easing: EASE }); } catch (e) { /* old browser */ }
      });
      this._keyed(r.blks, this._keys.blks, g.blocks, (el, b, isNew) => {
        el.className = `blk${b.run ? " run" : ""}`; el.style.left = `${b.x.toFixed(3)}%`; el.style.width = `${b.w.toFixed(3)}%`; el.title = b.tip;
        if (isNew && this._entered && animOn()) try { el.animate([{ transform: "scaleX(0)", transformOrigin: "left" }, { transform: "none", transformOrigin: "left" }], { duration: 700, easing: EASE }); } catch (e) { /* old browser */ }
      });
      r.nowm.style.left = `${g.now.toFixed(3)}%`;
      r.rdy.hidden = !g.ready; if (g.ready) { r.rdy.style.left = `${g.ready.x.toFixed(3)}%`; r.rdy.title = g.ready.label; }
      r.cheap.hidden = !g.cheap; if (g.cheap) { r.cheap.style.left = `${g.cheap.x.toFixed(3)}%`; r.cheap.style.width = `${g.cheap.w.toFixed(3)}%`; r.cheap.title = "Billigste tid"; }
      const ticks = [{ key: "n", x: 0, label: "nu", cls: "n" }, ...g.ticks, ...(g.ready ? [{ key: "r", x: g.ready.x, label: g.ready.label, cls: "r" }] : [])];
      this._keyed(r.ticks, this._keys.ticks, ticks, (el, t) => { el.className = t.cls || ""; el.style.left = `${t.x.toFixed(3)}%`; if (el.textContent !== t.label) el.textContent = t.label; }, "span");
      // A new plan: the timeline glows once as it morphs.
      if (this._entered && this._planSig != null && g.sig !== this._planSig && animOn()) {
        try { r.tl.animate([{ filter: "brightness(1.6) saturate(1.4)" }, { filter: "none" }], { duration: 1100, easing: "ease-out" }); } catch (e) { /* old browser */ }
      }
      this._planSig = g.sig;
    }
    const info = tfInfo(m) || (this._err ? { tone: "warn", icon: "mdi:alert-circle-outline", text: "" } : null);
    r.info.hidden = !info;
    if (info) {
      this._attr(r.info, "data-tone", info.tone); this._attr(r.info, "data-sheet", info.sheet ? "" : null);
      this._attr(r.infoI, "icon", info.icon);
      const text = this._err || info.text;
      this._set("infoT", text); r.info.title = info.full || text;
    }
    const acts = tfActions(m);
    for (const [k, b] of Object.entries(r.btns)) {
      const on = acts.includes(k); b.hidden = !on;
      if (!on) continue;
      const option = this._option(k);
      const armed = this._armed === k; const busy = !!this._busy && this._busy === option;
      this._attr(b, "data-armed", armed || null); this._attr(b, "data-busy", busy || null);
      const label = busy ? "Sender …" : armed ? "Tryk igen" : k === "follow" && this._option(k) !== "smart" ? "Følg planen" : LABEL[k];
      const span = b.lastElementChild; if (span.textContent !== label) span.textContent = label;
      b.title = k === "follow" ? `${sheetModeLabel(option)}: følg planen` : k === "plan" ? "Åbn ladeplanen" : label;
    }
  }

  /** Reuses one element per key: new keys get a new element, gone keys are removed. */
  _keyed(box, map, items, apply, tag = "i") {
    const seen = new Set();
    for (const it of items) {
      seen.add(it.key);
      let el = map.get(it.key); const isNew = !el;
      if (isNew) { el = document.createElement(tag); map.set(it.key, el); box.appendChild(el); }
      apply(el, it, isNew);
    }
    for (const [k, el] of map) if (!seen.has(k)) { map.delete(k); el.remove(); }
  }

  /** The Bil face: lock and climate as two-tap chips, sentry, a tyre warning only when there is one, and the numbers. */
  _carFace(m, now) {
    const r = this._r;
    this._ccSettle(m, now);
    const chip = (key, el, icon, text, cls) => {
      const busy = this._ccBusy?.[key]; const armed = this._armed === `cc:${key}`; const err = this._ccErr?.key === key && this._ccErr.until > now;
      el.className = `c cc ${cls}`;
      this._attr(el, "data-armed", armed || null); this._attr(el, "data-busy", busy ? "" : null);
      this._attr(icon.el, "icon", busy ? "mdi:timer-sand" : icon.name);
      const label = busy ? busy.text : err ? "Svarede ikke – prøv igen" : armed ? icon.again : text;
      const span = el.lastElementChild; if (span.textContent !== label) span.textContent = label;
      el.title = busy ? busy.text : armed ? icon.again : `${text} – tryk to gange for at ${icon.verb}`;
    };
    const lock = m.cc.lock?.obj; const lockState = lock?.state;
    r.ccLock.hidden = !lock || lockState === "unavailable";
    if (!r.ccLock.hidden) {
      const open = ["unlocked", "open"].includes(lockState); const unknown = !["locked", "unlocked", "open", "locking", "unlocking"].includes(lockState);
      chip("lock", r.ccLock, { el: r.ccLockI, name: open ? "mdi:lock-open-variant" : "mdi:lock", again: open ? "Tryk igen for at låse" : "Tryk igen for at låse op", verb: open ? "låse" : "låse op" },
        unknown ? "Lås" : { locked: "Låst", unlocked: "Ulåst", open: "Åben", locking: "Låser …", unlocking: "Låser op …" }[lockState], open ? "bad" : unknown ? "" : "ok");
    }
    const clim = m.cc.climate?.obj; const climOn = !!clim && !["off", "unknown", "unavailable"].includes(clim.state);
    r.ccClim.hidden = !clim || clim.state === "unavailable";
    if (!r.ccClim.hidden) {
      const inside = Number.isFinite(m.inside) ? m.inside : num(clim.attributes?.current_temperature);
      chip("climate", r.ccClim, { el: r.ccClimI, name: climOn ? "mdi:fan" : "mdi:fan-off", again: climOn ? "Tryk igen for at slukke" : "Tryk igen for at tænde", verb: climOn ? "slukke" : "tænde" },
        `Klima ${climOn ? "til" : "fra"}${Number.isFinite(inside) ? ` · ${fmt(inside)}°` : ""}`, climOn ? "on" : "");
    }
    const sentry = m.cc.sentry?.obj; const sentryOn = sentry?.state === "on";
    r.cSentry.hidden = !sentryOn;
    if (!r.cSentry.hidden) { r.cSentry.className = `c${sentryOn ? " ok" : ""}`; this._set("cSentryT", sentryOn ? "Sentry til" : "Sentry fra"); }
    r.cTyre.hidden = !m.tyre;
    if (m.tyre) { r.cTyre.className = `c bad${m.tyre.tone === "crit" ? " crit" : ""}`; this._set("cTyreT", m.tyre.text); }
    const ac = m.state === "away_charging" && m.away;
    r.cPrice.hidden = !(ac && m.away.perKwh > 0);
    if (!r.cPrice.hidden) this._set("cPriceT", `${fmt(m.away.perKwh, 2)} kr/kWh`);
    // After a public charge EV Ledger asks for its price (its own flow); the chip opens that list.
    r.cNeed.hidden = !(m.needsPrice > 0);
    if (!r.cNeed.hidden) { this._set("cNeedT", m.needsPrice === 1 ? "1 ladning mangler pris" : `${fmt(m.needsPrice)} ladninger mangler pris`); r.cNeed.dataset.moreId = this._cfg.needs_price; }
    const showAdd = m.charging && Number.isFinite(m.added) && m.added > 0;
    r.cAdd.hidden = !showAdd; if (showAdd) this._set("cAddT", `+${fmt(m.added, 1)} kWh`);
    r.cPlan.hidden = !(m.hasPlan && m.home);
    if (this._calm) {
      // Only what is out of the ordinary; a chip being pressed, sent or failing stays until it settles.
      const fl = tfFlags(m); const keep = (k) => this._armed === `cc:${k}` || !!this._ccBusy?.[k] || (this._ccErr?.key === k && this._ccErr.until > now);
      if (!fl.lock && !keep("lock")) r.ccLock.hidden = true;
      if (!fl.climate && !keep("climate")) r.ccClim.hidden = true;
      else if (!r.ccClim.hidden && fl.climate && !keep("climate")) {
        const t = num(clim.attributes?.temperature); this._set("ccClimT", Number.isFinite(t) ? `Klima ${fmt(t)}°` : "Klima til");
      }
      if (!r.ccLock.hidden && fl.lock && !keep("lock")) r.ccLock.classList.add("bad");
      if (!r.cSentry.hidden) { r.cSentry.className = "c flag"; this._set("cSentryT", "Sentry"); }
      r.cPlan.hidden = !fl.plan;
      if (!r.cPlan.hidden) { r.cPlan.classList.add("flag"); r.cPlan.lastElementChild.textContent = m.blocks?.[0]?.t > now ? `Plan ${hm(m.blocks[0].t)}` : "Plan"; }
    } else if (r.cPlan.lastElementChild.textContent !== "Plan") { r.cPlan.lastElementChild.textContent = "Plan"; r.cPlan.classList.remove("flag"); }
    // Three numbers only, each opens its own history; the odometer and Wh/km live on the car's page (a tap on the card).
    const c = this._cfg; const line = (...xs) => xs.filter(Boolean).join(" · ");
    const stat = (key, v, html, id, tip) => { r[key].hidden = !Number.isFinite(v); if (Number.isFinite(v)) { const el = r[`${key}V`]; if (el._h !== html) { el._h = html; el.innerHTML = html; } r[key].dataset.moreId = id || ""; r[key].title = tip || ""; } return Number.isFinite(v); };
    let n = 0;
    const costToday = Number.isFinite(m.todayCost) ? `${fmt(m.todayCost)} kr` : "";
    n += stat("sToday", m.today, `${fmt(m.today, 1)}<em>kWh</em>`, c.energy_today, line(`${fmt(m.today, 1)} kWh`, costToday));
    n += stat("sMonth", m.month, `${fmt(m.month)}<em>kWh</em>`, c.energy_month);
    n += stat("sKm", m.costKm, `${fmt(m.costKm, 2)}<em>kr/km</em>`, c.cost_per_km, line(Number.isFinite(m.eff) ? `${fmt(m.eff)} Wh/km` : "", Number.isFinite(m.odo) ? `kørt ${fmt(m.odo)} km` : ""));
    r.stats.hidden = !n; r.stats.style.setProperty("--n", String(Math.max(1, n)));
  }

  /** A command that reached the car: done when the state shows it; given up after a while. */
  _ccSettle(m, now) {
    for (const [key, item] of Object.entries(this._ccBusy || {})) {
      const o = m.cc[key]?.obj;
      if (o && item.done(o)) delete this._ccBusy[key];
      else if (now >= item.until) { delete this._ccBusy[key]; this._ccErr = { key, until: now + 6000 }; }
    }
  }

  /** Lås / Lås op and Klima til / fra: the first tap arms, the second sends (to Bluetooth first, then the next way). */
  pressCar(key) {
    const m = this._m || tfModel(this._hass, this._cfg); const cc = m.cc?.[key]; const o = cc?.obj;
    if (!o || o.state === "unavailable" || this._ccBusy?.[key]) return;
    if (this._armed !== `cc:${key}`) { this._arm(`cc:${key}`); return; }
    this._disarm();
    if (key === "lock") {
      const lock = ["unlocked", "open"].includes(o.state);
      this._ccCall(key, cc.targets, "lock", lock ? "lock" : "unlock", (s) => s.state === (lock ? "locked" : "unlocked"), lock ? "Låser …" : "Låser op …");
    } else if (key === "sentry" || key === "charge_port") {
      const id = cc.targets[0] || ""; const domain = id.split(".")[0]; const on = key === "sentry" ? o.state === "on" : ["open", "opening", "on"].includes(o.state);
      const svc = domain === "cover" ? (on ? "close_cover" : "open_cover") : on ? "turn_off" : "turn_on";
      const want = domain === "cover" ? (on ? "closed" : "open") : on ? "off" : "on";
      this._ccCall(key, cc.targets, domain, svc, (s) => s.state === want, key === "sentry" ? (on ? "Slukker Sentry …" : "Tænder Sentry …") : on ? "Lukker ladeport …" : "Åbner ladeport …");
    } else if (key === "climate") {
      const on = ["off", "unknown"].includes(o.state);
      this._ccCall(key, cc.targets, "climate", on ? "turn_on" : "turn_off", (s) => (on ? s.state !== "off" : s.state === "off"), on ? "Tænder klima …" : "Slukker klima …");
    }
  }

  _ccCall(key, targets, domain, service, done, text) {
    this._ccBusy = { ...(this._ccBusy || {}), [key]: { done, text, until: Date.now() + TF_CC_BUSY_MS } };
    this._ccErr = null;
    clearTimeout(this._ccTimer);
    this._ccTimer = setTimeout(() => this._update(), TF_CC_BUSY_MS + 100);
    this._update();
    const send = (list) => {
      let p;
      try { p = Promise.resolve(this._hass?.callService?.(domain, service, { entity_id: list[0] })); } catch (err) { p = Promise.reject(err); }
      return p.catch(() => {
        if (list.length > 1) return send(list.slice(1));
        if (this._ccBusy) delete this._ccBusy[key];
        this._ccErr = { key, until: Date.now() + 6000 };
        clearTimeout(this._ccTimer); this._ccTimer = setTimeout(() => this._update(), 6100);
        this._update();
        return null;
      });
    };
    return send(targets);
  }

  /* ------------------------------------------------------------------ entry */
  _enter() {
    if (!this._r || !this._hass) { if (this._en) this._en.armed = true; return; }
    this._entered = true;
    const root = this.shadowRoot;
    paint(root, this._ea, true);
    if (!animOn()) return;
    const base = waveDelay(this);
    const bars = [...this._r.bars.children];
    bars.forEach((el, i) => { const h = el.style.getPropertyValue("--h") || ".5"; try { el.animate([{ transform: "scaleY(0)", opacity: 0 }, { transform: `scaleY(${h})`, opacity: 1 }], { duration: 900, delay: base + 260 + i * 16, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ } });
    for (const el of this._r.blks.children) try { el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1100, delay: base + 420, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ }
    popIn([this._r.nowm, this._r.rdy, this._r.chip].filter((x) => !x.hidden), { base: base + 500, step: 90 });
    popIn([...this._r.chips.children].filter((x) => !x.hidden), { base: base + 300, step: 60 });
    // the side only fades in: no rise, so the car is in its final spot from the first frame (Claude AI, 2026-12-05)
    try { root.querySelector(".side").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: base, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ }
    try { this._r.car.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, delay: base + 120, easing: EASE, fill: "backwards" }); } catch (e) { /* old browser */ }
    if (!this._r.cable.hasAttribute("hidden")) this._drawCable(base + 500);
  }

  /* ------------------------------------------------------------------ taps */
  _click(e) {
    const t = e.target; const hit = (sel) => t?.closest?.(sel);
    if (this._swiped) { this._swiped = false; return; }
    if (this._held) { this._held = false; return; }
    const ans = hit("[data-ans]");
    if (ans) { this._answer(ans.dataset.ans === "yes"); return; }
    if (hit(".ask")) return;
    const f = hit("[data-face-to]");
    if (f) { if (f.dataset.faceTo !== this._curFace) this.step(1); return; }
    const act = hit("[data-act]");
    if (act) { this.press(act.dataset.act); return; }
    const cc = hit("[data-cc]");
    if (cc) { this.pressCar(cc.dataset.cc); return; }
    if (hit("[data-plan-chip]")) { this.openSheet(); return; }
    const more = hit("[data-more-id]");
    if (more?.dataset.moreId) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: more.dataset.moreId } })); return; }
    if (hit(".info[data-sheet]")) { this.openSheet(); return; }
    this._tap();
  }

  _down(e) {
    if (e.target?.closest?.("button,.ask")) return;
    this._drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    clearTimeout(this._holdTimer);
    this._holdTimer = setTimeout(() => { this._holdTimer = null; if (this._m?.hasPlan && this._m.home) { this._held = true; this.openSheet(); } }, TF_HOLD_MS);
  }

  _move(e) {
    const g = this._drag; if (!g || g.id !== e.pointerId) return;
    if (Math.abs(e.clientX - g.x) > 8 || Math.abs(e.clientY - g.y) > 8) clearTimeout(this._holdTimer);
  }

  _up(e) {
    clearTimeout(this._holdTimer);
    const g = this._drag; this._drag = null; if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - g.y) * 1.3 && !this._r.dots.hidden) { this._swiped = true; this.step(dx < 0 ? 1 : -1); }
  }

  /**
   * One face on, like a carousel that wraps (user, 2026-12-05): dir 1 = the next face (swipe left, wheel right), -1 = the
   * one before; from the last face the next is the first again. The new face always slides in from the side the swipe goes
   * to and the old one leaves the other way, so going round looks continuous, never a jump back across the faces.
   */
  step(dir) {
    const faces = this._faces || ["car"];
    if (faces.length < 2) return;
    const from = this._curFace || faces[0];
    this._face = tfNextFace(faces, from, dir);
    this._update();
    this._slide(from, this._curFace, dir);
  }

  _slide(from, to, dir) {
    const r = this._r; if (!r || from === to || !animOn()) return;
    const el = (f) => (f === "plan" ? r.fp : r.fc);
    const opt = { duration: 520, easing: EASE };
    try {
      el(to).animate([{ opacity: 0, visibility: "visible", transform: `translateX(${dir * 42}px)`, filter: "blur(4px)" }, { opacity: 1, visibility: "visible", transform: "none", filter: "none" }], opt);
      el(from).animate([{ opacity: 1, visibility: "visible", transform: "none", filter: "none" }, { opacity: 0, visibility: "visible", transform: `translateX(${-dir * 42}px)`, filter: "blur(4px)" }], opt);
    } catch (e) { /* old browser */ }
  }

  /** A tap on the card: the charge sheet while plugged in at home, else the car's page, else the battery's more-info. */
  _tap() {
    // Always the charge sheet (user, 2026-12-05): the charge controls when they matter, the quick car buttons, the car's page.
    this.openSheet();
  }

  _tapPage() {
    const path = this._cfg.navigation_path;
    if (path) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); return; }
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._cfg.battery } }));
  }

  /**
   * The quick car buttons in the charge sheet (Claude AI, 2026-12-05; user: no buttons on the calm card, the controls in
   * the popup): climate (preheat), lock, Sentry and the charge port, two taps each, Bluetooth first then Tesla Fleet.
   */
  carItems() {
    const m = this._m; if (!m) return [];
    const now = Date.now(); const out = [];
    const add = (k, icon, label, sub, tone, again) => {
      const o = m.cc[k]?.obj; if (!o || o.state === "unavailable") return;
      const busy = this._ccBusy?.[k]; const armed = this._armed === `cc:${k}`; const err = this._ccErr?.key === k && this._ccErr.until > now;
      out.push({ key: k, icon: busy ? "mdi:timer-sand" : icon, label, sub: busy ? busy.text : err ? "Svarede ikke" : armed ? "Tryk igen" : sub, tone, armed, busy: !!busy, title: armed ? again : `${label} – tryk to gange` });
    };
    const cl = m.cc.climate?.obj; const climOn = !!cl && !["off", "unknown", "unavailable"].includes(cl.state);
    const inside = Number.isFinite(m.inside) ? m.inside : num(cl?.attributes?.current_temperature); const tgt = num(cl?.attributes?.temperature);
    add("climate", climOn ? "mdi:fan" : "mdi:fan-off", climOn ? "Klima til" : "Forvarm", climOn && Number.isFinite(tgt) ? `mål ${fmt(tgt)}°` : Number.isFinite(inside) ? `inde ${fmt(inside)}°` : "", climOn ? "on" : "", climOn ? "Tryk igen for at slukke" : "Tryk igen for at tænde");
    const open = ["unlocked", "open"].includes(m.cc.lock?.obj?.state);
    add("lock", open ? "mdi:lock-open-variant" : "mdi:lock", open ? "Ulåst" : "Låst", open ? "tryk for at låse" : "lås op", open ? "bad" : "ok", open ? "Tryk igen for at låse" : "Tryk igen for at låse op");
    const se = m.cc.sentry?.obj?.state === "on";
    add("sentry", "mdi:shield-car", "Sentry", se ? "til" : "fra", se ? "on" : "", se ? "Tryk igen for at slukke" : "Tryk igen for at tænde");
    const po = ["open", "opening", "on"].includes(m.cc.charge_port?.obj?.state);
    add("charge_port", "mdi:ev-plug-type2", "Ladeport", po ? "åben" : "lukket", po ? "on" : "", po ? "Tryk igen for at lukke" : "Tryk igen for at åbne");
    return out;
  }

  openSheet() {
    if (this._sheetEl) return;
    if (!this._cfg.ids?.mode) { this._tapPage(); return; }
    const c = this._cfg; const p = c.popup || {}; const e = p.entities || {};
    const { card, el } = openChargeSheet({
      config: sheetConfig(p, { name: c.name, battery: c.battery, range: c.range, charging: c.charging, plugged: c.plugged, power: c.charger_power || e.charger_power,
        finish: c.charge_finish, smart_charge: c.smart_charge, navigation_path: c.navigation_path, image: c.image_charging,
        car: this, car_page: c.car_page || c.navigation_path }),
      hass: this._hass,
      onClose: () => { this._sheetEl = null; this._sheetCard = null; },
    });
    this._sheetEl = el; this._sheetCard = card;
  }

  _closeSheet() {
    if (this._sheetEl) this._sheetCard?.dispatchEvent?.(new CustomEvent("tesla-popup-close"));
    this._sheetEl?.remove?.(); this._sheetEl = null; this._sheetCard = null;
  }

  _option(key) { return key === "now" ? "now" : key === "off" ? "off" : key === "follow" ? (this._m?.followTo || "smart") : ""; }

  /** Lad nu / Stop / Følg planen: the first tap arms, the second within a few seconds sends; during a hold, a question. */
  press(key) {
    if (key === "plan") { this.openSheet(); return; }
    const id = this._cfg.ids?.mode; const option = this._option(key);
    if (!id || !option || this._busy) return;
    // Smart and Lad nu are sent also when the select already says so (that press clears a stop or a failed start).
    if (option === "off" && evMode(this._hass?.states?.[id]?.state) === "off") return;
    if (evDoubleTap(this._sent, `${id}:${evOption(option, this._hass?.states?.[id]?.attributes?.options)}`)) return;
    if (this._guard(option, () => this._select(option))) return;
    if (this._armed !== key) { this._arm(key); return; }
    this._disarm();
    this._select(option);
  }

  _arm(key) {
    clearTimeout(this._armTimer);
    this._armed = key;
    this._armTimer = setTimeout(() => { this._armed = null; this._update(); }, SHEET_ARM_MS);
    this._update();
  }

  _disarm() { clearTimeout(this._armTimer); this._armed = null; }

  _select(option) {
    const id = this._cfg.ids.mode;
    const send = evOption(option, this._hass?.states?.[id]?.attributes?.options);
    if (evDoubleTap(this._sent, `${id}:${send}`)) return Promise.resolve();
    this._sent = { key: `${id}:${send}`, at: Date.now() };
    // The same choice again: the select will not change, so the wait ends when Home Assistant has taken the call.
    const again = evMode(this._hass?.states?.[id]?.state) === option;
    this._busy = option; this._again = again; this._err = false;
    clearTimeout(this._busyTimer);
    this._busyTimer = setTimeout(() => { this._busy = null; this._update(); }, TF_PENDING_MS);
    this._update();
    let p;
    try { p = Promise.resolve(this._hass?.callService?.("select", "select_option", { entity_id: this._cfg.ids.mode, option: send })); } catch (err) { p = Promise.reject(err); }
    return p.then(() => {
      if (!again || this._busy !== option) return;
      clearTimeout(this._busyTimer); this._busy = null; this._update();
    }, (err) => { clearTimeout(this._busyTimer); this._busy = null; this._sent = null; this._err = evErrorText(err); this._update(); });
  }

  /** During an EV Ledger hold another plan asks first (the sheet's words). True when it asked. */
  _guard(option, run) {
    const hold = sheetHoldInfo(this._hass?.states?.[this._cfg.ids?.status]?.attributes);
    if (!hold || option === hold.mode) return false;
    this._disarm();
    const q = sheetHoldAsk(hold, option);
    this._q = { option, run };
    const r = this._r;
    if (r) {
      this._set("askWhy", q.why); this._set("askQ", q.ask); this._set("askNote", q.note || "");
      r.askNote.hidden = !q.note;
      r.ask.querySelector(".yes").textContent = q.yes; r.ask.querySelector(".no").textContent = q.no;
      r.ask.hidden = false;
      if (animOn()) try { r.ask.animate([{ opacity: 0, transform: "scale(1.03)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: EASE }); } catch (e) { /* old browser */ }
      r.askQ.focus?.({ preventScroll: true });
    }
    return true;
  }

  /** "Ja" sends what was tapped; "Nej" sends nothing. */
  _answer(yes) {
    const q = this._q; this._q = null;
    if (this._r?.ask) this._r.ask.hidden = true;
    if (yes && q) q.run();
  }
}

if (!customElements.get(TF_TAG)) customElements.define(TF_TAG, ThTeslaFrontCard);
if (typeof window !== "undefined") {
  window.customCards = window.customCards || [];
  window.customCards.push({ type: TF_TAG, name: "TH Tesla Front Card", description: "Bilen og ladeplanen på forsiden: batteri, opladning, tidslinje over priserne og Lad nu / Stop", preview: false });
  console.info(`%c TH TESLA FRONT %c v${TF_VERSION} `, "color:white;background:#7c5cff;font-weight:700", "color:#d9d0ff;background:#111827");
}
