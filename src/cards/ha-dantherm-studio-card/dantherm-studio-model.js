// dantherm-studio-model.js — Pure data model, frost-lock safety, bypass travel,
// valve/learning telemetry, control summary and economics for HA Dantherm Studio Card (V2).

export const AFTERHEAT_MIN = 10;
export const AFTERHEAT_MAX = 35;
export const BYPASS_TRAVEL_SECONDS = 180;
export const FROST_LOCK_NOTE = "Frostsikring: eftervarmen kan ikke slukkes i frostvejr";
export const FROST_LOCK_BLOCKED = "Spærret af frostsikring";

export const MONTHS_DA = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

export const BONFIRE_CHOICES = [
  ["30 min", "30m"],
  ["1 time", "1t"],
  ["2 timer", "2t"],
  ["3 timer", "3t"],
  ["4 timer", "4t"],
];

export const STANDBY_CHOICES = [
  ["1 time", "1 time", "Tænder selv igen om 1 time"],
  ["4 timer", "4 timer", "Tænder selv igen om 4 timer"],
  ["8 timer", "8 timer", "Tænder selv igen om 8 timer"],
  ["Til i morgen kl. 07", "Til kl. 07", "Slukket natten over til kl. 07:00"],
  ["Permanent", "Permanent", "Forbliver slukket til du tænder igen"],
];

export const COOL_CHOICES = [
  ["cool_30", "30 min"],
  ["cool_60", "1 time"],
  ["cool_120", "2 timer"],
];

export const MODE_LABELS = {
  local_auto: "Local Auto",
  smart_auto: "Smart Auto",
  manual: "Manuel",
  demand: "Behov",
  program: "Program",
  away: "Ferie",
  summer: "Sommer",
  night: "Nat",
};

const SOURCE_TITLES = {
  local_auto: "Local Auto",
  local_fallback: "Local Auto · HA offline",
  ha_smart: "Smart Auto",
  manual: "Manuel",
  night: "Natsænkning",
  night_air_quality: "Nat · luftkvalitet",
  vacation: "Ferie",
  quick_boost: "Hurtig Boost",
  free_cooling: "Frikøling",
  dry_protection: "Tør luft-beskyttelse",
};

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const fmt = (n, d = 0) =>
  Number.isFinite(n)
    ? (Number(n.toFixed(d)) || 0).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d })
    : "—";

export const fmtDeg = (n, d = 1) => (Number.isFinite(n) ? `${fmt(n, d)} °C` : "—");
export const fmtDegShort = (n, d = 1) => (Number.isFinite(n) ? `${fmt(n, d)}°` : "—");
export const fmtKr = (n) => (Number.isFinite(n) ? `${fmt(n, Math.abs(n) < 10 ? 1 : 0)} kr` : "");

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export function formatRemaining(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const whole = Math.max(0, Math.round(seconds));
  if (whole >= 3600) {
    const h = Math.floor(whole / 3600);
    const m = Math.floor((whole % 3600) / 60);
    return m > 0 ? `${h}t ${m}m` : `${h}t`;
  }
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function numOf(hass, entityId) {
  if (!entityId) return NaN;
  const raw = hass?.states?.[entityId]?.state;
  if (raw === undefined || raw === null) return NaN;
  const n = parseFloat(String(raw).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function txtOf(hass, entityId) {
  if (!entityId) return "";
  const s = hass?.states?.[entityId]?.state;
  if (!s || s === "unknown" || s === "unavailable") return "";
  return String(s);
}

export function stateObj(hass, entityId) {
  if (!entityId) return null;
  return hass?.states?.[entityId] || null;
}

export function hasEntity(hass, entityId) {
  return Boolean(entityId && hass?.states?.[entityId]);
}

/** Map a temperature (°C) to a crisp cartoon thermal color. */
export function tempColor(temp) {
  if (!Number.isFinite(temp)) return "#64748b";
  if (temp <= 0) return "#38bdf8";      // icy sky blue
  if (temp <= 8) return "#3b82f6";      // crisp winter blue
  if (temp <= 15) return "#14b8a6";     // cool teal
  if (temp <= 19.5) return "#22c55e";   // fresh emerald
  if (temp <= 23.5) return "#f59e0b";   // cozy amber
  if (temp <= 32) return "#f97316";     // warm orange
  return "#ef4444";                     // hot water red
}

// Relative thermal air palette (coldest air in scene = icy blue, warmest = vivid warm coral/orange)
const AIR_PALETTE = [
  [0.0, 56, 189, 248],
  [0.25, 14, 165, 233],
  [0.5, 45, 212, 191],
  [0.72, 245, 158, 11],
  [0.9, 249, 115, 22],
  [1.0, 244, 63, 94],
];

export function airRange(temps) {
  const valid = temps.filter((t) => Number.isFinite(t));
  if (!valid.length) return { lo: -5, hi: 30 };
  let lo = Math.min(...valid);
  let hi = Math.max(...valid);
  if (hi - lo < 5) {
    const mid = (lo + hi) / 2;
    lo = mid - 2.5;
    hi = mid + 2.5;
  }
  return { lo, hi };
}

export function airColour(temp, fallback, range) {
  if (!Number.isFinite(temp)) return fallback;
  const share = clamp((temp - range.lo) / (range.hi - range.lo || 1), 0, 1);
  const idx = AIR_PALETTE.findIndex(([at]) => share <= at);
  if (idx <= 0) return `rgb(${AIR_PALETTE[0].slice(1).join(",")})`;
  const [p0, ...a] = AIR_PALETTE[idx - 1];
  const [p1, ...b] = AIR_PALETTE[idx];
  const k = (share - p0) / (p1 - p0 || 1);
  return `rgb(${a.map((c, j) => Math.round(c + (b[j] - c) * k)).join(",")})`;
}

export function waterPath(flow, ret) {
  const fOk = Number.isFinite(flow);
  const rOk = Number.isFinite(ret);
  if (!fOk && !rOk) return { flow: "#64748b", mid: "#64748b", ret: "#64748b" };
  if (!fOk || !rOk || Math.abs(flow - ret) < 0.4) {
    const c = tempColor(fOk && rOk ? (flow + ret) / 2 : fOk ? flow : ret);
    return { flow: c, mid: c, ret: c };
  }
  return flow > ret
    ? { flow: "#ef4444", mid: "#f97316", ret: "#3b82f6" }
    : { flow: "#3b82f6", mid: "#f97316", ret: "#ef4444" };
}

/** Frost lock: when climate hvac_modes no longer include "off", floor is min_temp. */
export function frostLockOf(attributes) {
  const modes = attributes?.hvac_modes;
  if (!Array.isArray(modes) || modes.includes("off")) {
    return { locked: false, floor: AFTERHEAT_MIN, reason: "" };
  }
  const min = Number(attributes?.min_temp);
  const floor = Number.isFinite(min)
    ? clamp(Math.ceil(min), AFTERHEAT_MIN, AFTERHEAT_MAX)
    : AFTERHEAT_MIN;
  const reason = typeof attributes?.frost_lock_reason === "string" ? attributes.frost_lock_reason.trim() : "";
  return { locked: true, floor, reason };
}

export function stepOf(attributes) {
  const step = Number(attributes?.target_temp_step ?? attributes?.target_temperature_step);
  return step === 0.5 ? 0.5 : 1;
}

export function snap(value, step = 1) {
  return Math.round(value / step) * step;
}

export function stepDown(value, lock = { locked: false, floor: AFTERHEAT_MIN }, step = 1) {
  if (value === "off") return lock.locked ? lock.floor : "off";
  const next = snap(value - step, step);
  if (!lock.locked) return next < AFTERHEAT_MIN ? "off" : next;
  return next >= lock.floor ? next : value > lock.floor ? lock.floor : value;
}

export function canStepDown(value, lock = { locked: false, floor: AFTERHEAT_MIN }) {
  return value !== "off" && (!lock.locked || value > lock.floor);
}

export function stepUp(value, lock = { locked: false, floor: AFTERHEAT_MIN }, step = 1) {
  if (value === "off") return lock.locked ? lock.floor : AFTERHEAT_MIN;
  return Math.min(AFTERHEAT_MAX, Math.max(snap(value + step, step), lock.locked ? lock.floor : AFTERHEAT_MIN));
}

export function clampSetpoint(value, lock = { locked: false, floor: AFTERHEAT_MIN }) {
  return clamp(value, lock.locked ? lock.floor : AFTERHEAT_MIN, AFTERHEAT_MAX);
}

export function allowedWhileLocked(value, lock) {
  return !lock?.locked || (value !== "off" && Number.isFinite(value) && value >= lock.floor);
}

export function frostRefusal(value, lock) {
  if (allowedWhileLocked(value, lock)) return null;
  return value === "off"
    ? "Frostsikring: eftervarmen kan ikke slukkes, mens det fryser."
    : `Frostsikring: eftervarmen kan ikke sættes under ${lock.floor} °C, mens det fryser.`;
}

export function coolBlocked(lock, state) {
  return Boolean(lock?.locked) || state === "unavailable";
}

/** Bypass damper travel model (0 closed, 64 opening, 32 closing, 255 open). */
export function bypassTravel({ raw, requestOn, direction, seconds, total }) {
  if (!Number.isFinite(raw)) return null;
  const travelSeconds = Number.isFinite(total) && total > 0 ? total : BYPASS_TRAVEL_SECONDS;
  if (raw <= 0 || raw >= 255) {
    return requestOn && raw <= 0
      ? { direction: "opening", percent: 0, remainingSeconds: travelSeconds, awaitingEnd: false }
      : null;
  }
  const dir = direction === "opening" || direction === "closing"
    ? direction
    : raw === 64 ? "opening" : raw === 32 ? "closing" : null;
  const elapsed = Number.isFinite(seconds) ? Math.max(0, seconds) : null;
  if (elapsed === null) {
    return { direction: dir, percent: null, remainingSeconds: null, awaitingEnd: false };
  }
  const awaitingEnd = elapsed >= travelSeconds;
  return {
    direction: dir,
    percent: Math.min(99, Math.round((elapsed / travelSeconds) * 100)),
    remainingSeconds: awaitingEnd ? null : Math.max(0, Math.round(travelSeconds - elapsed)),
    awaitingEnd,
  };
}

export function bypassOpenShare(travel, settledOpen) {
  if (!travel) return settledOpen ? 1 : 0;
  if (travel.percent === null || travel.direction === null) return 0.5;
  return travel.direction === "opening" ? travel.percent / 100 : 1 - travel.percent / 100;
}

/** Economics: recovered heat kWh * heatPrice minus unit electrical kWh * elPrice. */
export function ventilationValue(row, heatPrice, elPrice) {
  const rec = Number.isFinite(row?.rec) ? row.rec : 0;
  const el = Number.isFinite(row?.el) ? row.el : 0;
  const aft = Number.isFinite(row?.aft) ? row.aft : 0;
  const saved = Number.isFinite(heatPrice) ? rec * heatPrice : NaN;
  const cost = Number.isFinite(elPrice) ? el * elPrice : NaN;
  const aftCost = Number.isFinite(heatPrice) ? aft * heatPrice : NaN;
  const net = Number.isFinite(saved) && Number.isFinite(cost) ? saved - cost : NaN;
  const factor = el > 0 && rec > 0 ? rec / el : NaN;
  return { rec, el, aft, saved, cost, aftCost, net, factor };
}

export const airLevel = (v, limit, span) =>
  !Number.isFinite(v) ? "" : v <= limit ? "good" : v <= limit + span ? "warn" : "bad";

/** Plain Danish explanation of current control decision. */
const PHRASES = [
  [/RH rise (.+?) \+([\d.]+)%\/10m(?: \(\w+\))?/g, (r, v) => `Fugten stiger ${v.replace(".", ",")} % på 10 min i ${r.trim()}`],
  [/(?:Badeværelse )?RH (.+?) ([\d.]+)% \/ ([\d.]+)%(?: \(\w+\))?/g, (r, v, l) => `Fugt ${v.replace(".", ",")} % i ${r.trim()} (grænse ${l} %)`],
  [/CO2 (.+?) (\d+)(?: \(\w+\))?(?=;|$)/g, (r, v) => `CO₂ ${v} ppm i ${r.trim()}`],
];
const HOLD_WORDS = [
  [/Downshift delay/g, "venter før nedgang"],
  [/Boost hold/g, "holder boost"],
  [/Hysteresis/g, "hysterese"],
  [/RH\/CO2 normal/g, "fugt og CO₂ normal"],
  [/HA offline/g, "HA offline"],
  [/\(auto\)|\(low\)|\(normal\)|\(high\)|\(critical\)/g, ""],
];

export function tidyReason(raw) {
  let text = String(raw ?? "");
  for (const [pattern, fn] of PHRASES) text = text.replace(pattern, (_m, ...g) => fn(...g));
  for (const [pattern, rep] of HOLD_WORDS) text = text.replace(pattern, rep);
  return text.replace(/\s+;/g, ";").replace(/\s{2,}/g, " ").trim();
}

export function describeControl({ activeMaster, effectiveLevel, effectiveSource, effectiveReason, fireplace, fireplaceAuto, bonfire, standby, cool }) {
  const masterText = activeMaster === "pi" ? "Pi styrer" : activeMaster === "hcp4" ? "HCP4 styrer" : "Afventer master";
  const level = Number.isFinite(effectiveLevel) && effectiveLevel > 0 ? Math.round(effectiveLevel) : null;
  if (activeMaster === "hcp4") {
    return {
      title: "HCP4-panelet styrer",
      level: null,
      reason: "Pi'en venter og skriver ikke til anlægget, så længe HCP4 er aktivt på bussen.",
      footer: masterText,
      tone: "paused",
    };
  }
  if (standby) {
    return {
      title: "Anlæg sat på pause",
      level: 0,
      reason: "Ventilationen er midlertidigt slukket. Tryk på et trin for at tænde igen.",
      footer: masterText,
      tone: "paused",
    };
  }
  if (fireplace) {
    return {
      title: "Pejsefunktion",
      level,
      reason: fireplaceAuto
        ? "Overtryk mens der fyres (holdt af pejse-automatik). Bypass er lukket."
        : "Overtryk i pejsetid så røgen trækker op i skorstenen. Bypass er lukket.",
      footer: masterText,
      tone: "fireplace",
    };
  }
  if (bonfire) {
    return {
      title: "Bål i haven",
      level,
      reason: "Ventilatorer på minimum for at undgå røglugt i huset.",
      footer: masterText,
      tone: "reduced",
    };
  }
  if (cool) {
    return {
      title: "Aktiv Køl",
      level,
      reason: "Bypass åben og ekstra luftskifte for hurtig nedkøling.",
      footer: masterText,
      tone: "cool",
    };
  }
  const title = SOURCE_TITLES[effectiveSource] || (effectiveSource ? effectiveSource.replaceAll("_", " ") : "Aktiv drift");
  const reason = tidyReason(effectiveReason) || "Styrer ventilationen efter husets klima";
  const tone = effectiveSource === "quick_boost" || (level !== null && level >= 5)
    ? "boost"
    : ["night", "night_air_quality", "vacation", "dry_protection"].includes(effectiveSource)
      ? "reduced"
      : "normal";
  return { title, level, reason, footer: masterText, tone };
}

/** Extract valve opening, Shelly pulse info, HAC1 level and learning model from afterheat climate + optional sensors. */
export function resolveAfterheatInfo(hass, entities) {
  const clim = stateObj(hass, entities.afterheat_climate);
  const attrs = clim?.attributes || {};
  const lock = frostLockOf(attrs);
  const step = stepOf(attrs);
  const hvacMode = clim?.state || "";
  const isOff = hvacMode === "off";
  const target = Number(attrs.temperature);
  const current = Number(attrs.current_temperature);

  // Auto-discover companion valve sensor if not explicitly configured (same prefix as afterheat_frost)
  let valveEntity = entities.afterheat_valve || "";
  if (!valveEntity && entities.afterheat_frost) {
    const guess = entities.afterheat_frost.replace(/_eftervarme_frostfoler$/, "_eftervarme_ventil");
    if (guess !== entities.afterheat_frost && hasEntity(hass, guess)) valveEntity = guess;
  }

  const valveObj = stateObj(hass, valveEntity);
  const valveAttrs = valveObj?.attributes || {};
  const valveSensorNum = numOf(hass, valveEntity);
  const attrValve = Number(attrs.valve_percent);
  const attrEffValve = Number(
    attrs.valve_effective_percent ?? attrs.valve_equivalent_percent ?? valveAttrs.effective_percent
  );
  const hac1Level = Number.isFinite(Number(attrs.hac1_level)) && attrs.hac1_level !== null ? Number(attrs.hac1_level) : null;
  const levelWanted = Number.isFinite(Number(attrs.level_wanted)) && attrs.level_wanted !== null ? Number(attrs.level_wanted) : null;

  const valvePercent = Number.isFinite(valveSensorNum)
    ? valveSensorNum
    : Number.isFinite(attrValve)
      ? attrValve
      : hac1Level !== null
        ? hac1Level * 10
        : NaN;

  const valveEffective = Number.isFinite(attrEffValve) ? attrEffValve : valvePercent;
  const pulseActive = Boolean(attrs.valve_pulse_active ?? valveAttrs.pulse_active);
  const rawPulseLow = Number(attrs.valve_pulse_low_percent ?? valveAttrs.pulse_low_percent);
  const rawPulseHigh = Number(attrs.valve_pulse_high_percent ?? valveAttrs.pulse_high_percent);
  const pulseLow = Number.isFinite(rawPulseLow) ? clamp(rawPulseLow, 0, 100) : NaN;
  const pulseHigh = Number.isFinite(rawPulseHigh) ? clamp(rawPulseHigh, 0, 100) : NaN;
  const rawPulseDuty = Number(attrs.valve_pulse_duty ?? valveAttrs.pulse_duty);
  const pulseDuty = Number.isFinite(rawPulseDuty) ? clamp(rawPulseDuty, 0, 100) : NaN;
  const rawPulsePeriod = Number(attrs.valve_pulse_period_s ?? valveAttrs.pulse_period_s);
  const pulsePeriodS = Number.isFinite(rawPulsePeriod) && rawPulsePeriod > 0 ? rawPulsePeriod : NaN;
  const hasPulseBand = pulseActive && Number.isFinite(pulseLow) && Number.isFinite(pulseHigh) && pulseHigh > pulseLow;
  const valveZTop = hasPulseBand
    ? Math.min(100, Math.max(30, Math.ceil((Math.max(Number.isFinite(valveEffective) ? valveEffective : 0, pulseHigh) + 5) / 10) * 10))
    : 100;
  const valveReason = typeof attrs.valve_reason === "string" ? attrs.valve_reason : "";
  const controlReason = typeof attrs.control_reason === "string" ? attrs.control_reason : "";
  const valveController = typeof (attrs.valve_controller || valveAttrs.controller) === "string"
    ? String(attrs.valve_controller || valveAttrs.controller)
    : "";

  // Learning model
  const fb = stateObj(hass, entities.afterheat_learning);
  const rawState = String(attrs.model_state || fb?.attributes?.model_state || "").trim().toLowerCase();
  let model = null;
  if (rawState === "learning" || rawState === "uncertain" || rawState === "ready") {
    const words = { learning: "Lærer", uncertain: "Usikker", ready: "Klar" };
    const prog = Number(attrs.learning_progress ?? fb?.state);
    const txt = String(attrs.learning_text || fb?.attributes?.text || fb?.attributes?.learning_text || "").trim();
    model = {
      state: rawState,
      word: words[rawState],
      progress: rawState === "learning" && Number.isFinite(prog) ? clamp(Math.round(prog), 0, 100) : null,
      text: txt || (rawState === "ready" ? "Styringen kender anlægget" : rawState === "learning" ? "Lærer anlægget at kende" : "Styringen er usikker lige nu"),
    };
  }

  const active = txtOf(hass, entities.afterheat_active) === "on" || attrs.hvac_action === "heating" || (Number.isFinite(valvePercent) && valvePercent > 1);
  const lockout = ["true", "on", "1", "yes"].includes(txtOf(hass, entities.afterheat_lockout).toLowerCase());

  return {
    configured: Boolean(
      hasEntity(hass, entities.afterheat_climate) ||
      hasEntity(hass, entities.afterheat_active) ||
      hasEntity(hass, entities.water_flow) ||
      hasEntity(hass, entities.afterheat_before)
    ),
    climateEntity: entities.afterheat_climate || "",
    valveEntity,
    hvacMode,
    isOff,
    target: Number.isFinite(target) ? target : null,
    current: Number.isFinite(current) ? current : null,
    lock,
    step,
    active,
    lockout,
    valvePercent,
    valveEffective,
    pulseActive,
    pulseLow,
    pulseHigh,
    pulseDuty,
    pulsePeriodS,
    hasPulseBand,
    valveZTop,
    valveReason,
    controlReason,
    valveController,
    hac1Level,
    levelWanted,
    model,
    before: numOf(hass, entities.afterheat_before),
    after: numOf(hass, entities.afterheat_after),
    frostSensor: numOf(hass, entities.afterheat_frost),
    waterFlow: numOf(hass, entities.water_flow),
    waterReturn: numOf(hass, entities.water_return),
    waterDelta:
      Number.isFinite(numOf(hass, entities.water_flow)) && Number.isFinite(numOf(hass, entities.water_return))
        ? numOf(hass, entities.water_flow) - numOf(hass, entities.water_return)
        : NaN,
    lift: numOf(hass, entities.afterheat_lift),
    powerW: numOf(hass, entities.afterheat_power),
    selection: txtOf(hass, entities.afterheat_selection),
  };
}

/** Merge flat insight-style keys with nested `entities: {...}` so users can drop in V1 configs effortlessly. */
export function normalizeEntities(config) {
  const e = { ...(config?.entities || {}) };
  const map = {
    outdoor: "outdoor_temperature",
    before: "afterheat_before",
    supply: "supply_temperature",
    extract: "extract_temperature",
    exhaust: "exhaust_temperature",
    efficiency: "supply_recovery",
    airflow: "supply_airflow",
    extract_percent: "extract_fan_percent",
    supply_percent: "supply_fan_percent",
    power: "power",
    level: "effective_level",
    reason: "effective_reason",
    co2: "highest_co2",
    co2_room: "highest_co2_room",
    co2_limit_entity: "co2_limit_entity",
    humidity: "highest_humidity",
    humidity_room: "highest_humidity_room",
    humidity_limit_entity: "humidity_limit_entity",
    pm25: "outdoor_pm25",
    filter: "filter_life",
    filter_hours: "filter_hours",
    diagnostics: "diagnostics_status",
    diagnostics_text: "diagnostics_alarm_text",
    frost: "frost_state",
    bypass: "bypass",
    balance: "air_balance",
    sfp: "sfp",
    recovered_energy: "recovered_energy",
    afterheat_energy: "afterheat_energy",
    unit_energy: "unit_energy",
    heat_price: "heat_price",
    electricity_price: "electricity_price",
  };
  for (const [flat, nested] of Object.entries(map)) {
    if (config?.[flat] && !e[nested]) e[nested] = config[flat];
  }
  return e;
}

/** Build the complete live snapshot from Home Assistant state. */
export function buildSnapshot(hass, config) {
  const e = normalizeEntities(config);
  const outdoor = numOf(hass, e.outdoor_temperature);
  const supply = numOf(hass, e.supply_temperature);
  const extract = numOf(hass, e.extract_temperature);
  const exhaust = numOf(hass, e.exhaust_temperature);
  const before = numOf(hass, e.afterheat_before);
  const room = numOf(hass, e.room_temperature);
  const attic = numOf(hass, e.attic_temperature);

  const supplyPct = numOf(hass, e.supply_fan_percent);
  const extractPct = numOf(hass, e.extract_fan_percent);
  const supplyRpm = numOf(hass, e.supply_fan_rpm);
  const extractRpm = numOf(hass, e.extract_fan_rpm);
  const airflow = numOf(hass, e.supply_airflow);
  const power = numOf(hass, e.power);
  const efficiency = numOf(hass, e.supply_recovery || e.heat_recovery);
  const recoveredW = numOf(hass, e.recovered_heat);

  const bypassOn = txtOf(hass, e.bypass) === "on";
  const bypassRaw = numOf(hass, e.bypass_raw);
  const bypassReq = txtOf(hass, e.bypass_request).toUpperCase() === "ON";
  const travel = bypassTravel({
    raw: bypassRaw,
    requestOn: bypassReq,
    direction: txtOf(hass, e.bypass_travel_direction),
    seconds: numOf(hass, e.bypass_travel_seconds),
    total: numOf(hass, e.bypass_travel_total),
  });
  const bypassShare = bypassOpenShare(travel, bypassOn);

  const afterheat = resolveAfterheatInfo(hass, e);

  const modeSelected = txtOf(hass, e.mode_control);
  const modeOptions = stateObj(hass, e.mode_control)?.attributes?.options || ["local_auto", "smart_auto", "manual"];
  const levelOptionsRaw = stateObj(hass, e.level_control)?.attributes?.options || ["1", "2", "3", "4", "5", "6"];
  const fanLevels = levelOptionsRaw.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 6);
  const effectiveLevel = numOf(hass, e.effective_level);
  const autoNormal = numOf(hass, e.auto_normal);
  const levelSelected = numOf(hass, e.level_control);

  const boostRemaining = numOf(hass, e.boost_remaining);
  const fireplaceSelected = txtOf(hass, e.fireplace_control);
  const fireplaceRemaining = numOf(hass, e.fireplace_remaining);
  const fireplaceAuto = txtOf(hass, e.fireplace_auto_signal) === "on";
  const fireplaceActive =
    (fireplaceSelected && fireplaceSelected !== "Slukket" && fireplaceSelected !== "off") ||
    (Number.isFinite(fireplaceRemaining) && fireplaceRemaining > 0) ||
    fireplaceAuto;

  const bonfireSelected = txtOf(hass, e.bonfire_control);
  const bonfireRemaining = numOf(hass, e.bonfire_remaining);
  const bonfireActive =
    (bonfireSelected && bonfireSelected !== "Slukket" && bonfireSelected !== "off") ||
    (Number.isFinite(bonfireRemaining) && bonfireRemaining > 0);

  const standbySelected = txtOf(hass, e.standby_control);
  const standbyRemaining = numOf(hass, e.standby_remaining);
  const standbyActive =
    (standbySelected && standbySelected !== "Tændt" && standbySelected !== "off") ||
    (Number.isFinite(standbyRemaining) && standbyRemaining > 0);

  const coolRemaining = numOf(hass, e.cool_remaining);
  const coolActive = Number.isFinite(coolRemaining) && coolRemaining > 0;
  const coolingEnabled = txtOf(hass, e.cooling_control) === "on";
  const coolingState = txtOf(hass, e.cooling_state);

  const activeMaster = txtOf(hass, e.active_master);
  const rs485Healthy = txtOf(hass, e.rs485_healthy) === "on";

  const control = describeControl({
    activeMaster,
    effectiveLevel,
    effectiveSource: txtOf(hass, e.effective_source),
    effectiveReason: txtOf(hass, e.effective_reason),
    fireplace: fireplaceActive,
    fireplaceAuto,
    bonfire: bonfireActive,
    standby: standbyActive,
    cool: coolActive,
  });

  // Air quality (highest room sensors preferred for house overview, fallback to unit sensors)
  const co2 = Number.isFinite(numOf(hass, e.highest_co2)) ? numOf(hass, e.highest_co2) : numOf(hass, e.co2);
  const co2Room = txtOf(hass, e.highest_co2_room);
  const co2Limit = Number.isFinite(numOf(hass, e.co2_limit_entity)) ? numOf(hass, e.co2_limit_entity) : (config?.co2_limit ?? 800);

  const rh = Number.isFinite(numOf(hass, e.highest_humidity)) ? numOf(hass, e.highest_humidity) : numOf(hass, e.humidity);
  const rhRoom = txtOf(hass, e.highest_humidity_room);
  const rhLimit = Number.isFinite(numOf(hass, e.humidity_limit_entity)) ? numOf(hass, e.humidity_limit_entity) : (config?.humidity_limit ?? 55);

  const pm25 = numOf(hass, e.outdoor_pm25);
  const pm10 = numOf(hass, e.outdoor_pm10);
  const eaqi = txtOf(hass, e.outdoor_air_quality);

  const filter = numOf(hass, e.filter_life);
  const filterHours = numOf(hass, e.filter_hours);
  const filterPower = numOf(hass, e.filter_power);

  const diagStatus = txtOf(hass, e.diagnostics_status);
  const diagText = txtOf(hass, e.diagnostics_alarm_text);
  const frostState = txtOf(hass, e.frost_state);
  const airBalance = numOf(hass, e.air_balance);
  const sfp = numOf(hass, e.sfp);

  const heatPrice = numOf(hass, e.heat_price);
  const elPrice = numOf(hass, e.electricity_price);
  const recoveredToday = numOf(hass, e.recovered_today);
  const measuredEnergyToday = numOf(hass, e.measured_energy_today);
  const unitEnergyToday = Number.isFinite(measuredEnergyToday) ? measuredEnergyToday : numOf(hass, e.unit_energy_today);
  const afterheatToday = numOf(hass, e.afterheat_today);
  const recoveryFactor = numOf(hass, e.recovery_factor);

  const running = !standbyActive && ((Number.isFinite(supplyPct) && supplyPct > 0) || (Number.isFinite(extractPct) && extractPct > 0) || (Number.isFinite(power) && power > 4));

  // Scene mood for cartoon hero & unit backdrop
  let sceneMood = "mild";
  if (standbyActive) sceneMood = "standby";
  else if (fireplaceActive) sceneMood = "fireplace";
  else if (bonfireActive) sceneMood = "bonfire";
  else if (coolActive || bypassOn) sceneMood = "cooling";
  else if (Number.isFinite(boostRemaining) && boostRemaining > 0) sceneMood = "boost";
  else if (Number.isFinite(outdoor) && outdoor <= 3) sceneMood = "frost";
  else if (Number.isFinite(outdoor) && outdoor >= 21) sceneMood = "summer";

  return {
    entities: e,
    running,
    sceneMood,
    temps: { outdoor, before, supply, extract, exhaust, room, attic },
    fans: { supplyPct, extractPct, supplyRpm, extractRpm, airflow, power, sfp, airBalance },
    recovery: { efficiency, recoveredW, recoveredToday, unitEnergyToday, afterheatToday, recoveryFactor, heatPrice, elPrice },
    bypass: { open: bypassOn, raw: bypassRaw, requestOn: bypassReq, travel, share: bypassShare, control: txtOf(hass, e.bypass_control) },
    afterheat,
    controls: {
      modeSelected,
      modeOptions,
      fanLevels: fanLevels.length ? fanLevels : [1, 2, 3, 4, 5, 6],
      effectiveLevel,
      autoNormal,
      levelSelected,
      boostRemaining,
      fireplaceSelected,
      fireplaceRemaining,
      fireplaceAuto,
      fireplaceActive,
      bonfireSelected,
      bonfireRemaining,
      bonfireActive,
      standbySelected,
      standbyRemaining,
      standbyActive,
      coolRemaining,
      coolActive,
      coolingEnabled,
      coolingState,
      activeMaster,
      rs485Healthy,
      summary: control,
    },
    air: {
      co2,
      co2Room,
      co2Limit,
      co2Level: airLevel(co2, co2Limit, 300),
      rh,
      rhRoom,
      rhLimit,
      rhLevel: airLevel(rh, rhLimit, 8),
      pm25,
      pm10,
      pmLevel: airLevel(pm25, 15, 10),
      eaqi,
    },
    health: {
      filter,
      filterHours,
      filterPower,
      diagStatus,
      diagText,
      frostState,
    },
  };
}
