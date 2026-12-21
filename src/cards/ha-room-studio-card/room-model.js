import { AIR_COLORS, airQuality, co2Rank, pm25Rank } from "../shared/air-quality.js";
import { resolveApplianceState } from "../ha-appliances-card/appliances-model.js";
import { nameOf as playingName, HOME as PS_HOME, UNKNOWN_GAME as PS_UNKNOWN } from "../ha-playstation-card/sessions.js";

export const OPEN_STATES = new Set(["on", "open", "opening"]);
export const PRESENT_STATES = new Set(["on", "home", "detected"]);
export const MEDIA_PLAYING = new Set(["playing", "buffering"]);
export const MEDIA_ACTIVE = MEDIA_PLAYING;
export const DEAD_STATES = new Set(["unavailable", "unknown"]);

const TONE_RANK = { critical: 0, danger: 1, warn: 2, active: 3, info: 4 };

const WEATHER_MAP = {
  "clear-night": ["Klar nat", "mdi:weather-night"],
  cloudy: ["Overskyet", "mdi:weather-cloudy"],
  exceptional: ["Usædvanligt", "mdi:alert-circle-outline"],
  fog: ["Tåge", "mdi:weather-fog"],
  hail: ["Hagl", "mdi:weather-hail"],
  lightning: ["Torden", "mdi:weather-lightning"],
  "lightning-rainy": ["Torden & regn", "mdi:weather-lightning-rainy"],
  partlycloudy: ["Let skyet", "mdi:weather-partly-cloudy"],
  pouring: ["Skybrud", "mdi:weather-pouring"],
  rainy: ["Regn", "mdi:weather-rainy"],
  snowy: ["Sne", "mdi:weather-snowy"],
  "snowy-rainy": ["Slud", "mdi:weather-snowy-rainy"],
  sunny: ["Sol", "mdi:weather-sunny"],
  windy: ["Blæsende", "mdi:weather-windy"],
  "windy-variant": ["Blæsende", "mdi:weather-windy-variant"],
};

export const AC_MODE_LABELS = {
  off: "Slukket",
  heat: "Varme",
  cool: "Køl",
  heat_cool: "Auto",
  auto: "Auto",
  dry: "Affugt",
  fan_only: "Blæser",
};

export const AC_MODE_ICONS = {
  off: "mdi:power",
  heat: "mdi:fire",
  cool: "mdi:snowflake",
  heat_cool: "mdi:autorenew",
  auto: "mdi:autorenew",
  dry: "mdi:water-percent",
  fan_only: "mdi:fan",
};

export const AC_FAN_LABELS = {
  auto: "Auto",
  low: "Lav",
  medium: "Mellem",
  high: "Høj",
  Silent: "Stille",
  silent: "Stille",
  Turbo: "Turbo",
  turbo: "Turbo",
};

export const DOMAIN_ICONS = {
  light: "mdi:lightbulb-outline",
  switch: "mdi:power-socket-eu",
  fan: "mdi:fan",
  media_player: "mdi:television",
  lock: "mdi:lock",
  valve: "mdi:valve",
  cover: "mdi:blinds",
  script: "mdi:script-text-play-outline",
  scene: "mdi:palette-outline",
  input_boolean: "mdi:toggle-switch-outline",
  automation: "mdi:motion-sensor",
  vacuum: "mdi:robot-vacuum",
  climate: "mdi:thermostat",
  binary_sensor: "mdi:radiobox-marked",
  sensor: "mdi:gauge",
};

export const PROFILE_ICONS = {
  automatisk: "mdi:theme-light-dark",
  adaptiv: "mdi:theme-light-dark",
  normal: "mdi:theme-light-dark",
  klar: "mdi:white-balance-sunny",
  arbejde: "mdi:briefcase-outline",
  energi: "mdi:lightning-bolt",
  "dæmpet": "mdi:brightness-4",
  aften: "mdi:weather-sunset",
  natlys: "mdi:weather-night",
  nat: "mdi:weather-night",
  bad: "mdi:shower-head",
  ambient: "mdi:lightbulb-night-outline",
  pc: "mdi:monitor",
  gaming: "mdi:gamepad-variant-outline",
  "rengøring": "mdi:broom",
};

export const arr = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);

export function num(stateObj, attr = null) {
  if (!stateObj) return NaN;
  const raw = attr ? stateObj.attributes?.[attr] : stateObj.state;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

export function kelvinToRgb(kelvin) {
  const t = clamp(kelvin, 1800, 7500) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((v) => clamp(Math.round(v), 0, 255));
}

export function hsToRgb(h, s) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return 255 * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)].map((v) => clamp(Math.round(v), 0, 255));
}

export function lightRgb(stateObj) {
  const a = stateObj?.attributes || {};
  if (Array.isArray(a.rgb_color) && a.rgb_color.length >= 3) {
    return a.rgb_color.slice(0, 3).map((v) => clamp(Math.round(Number(v) || 0), 0, 255));
  }
  if (Array.isArray(a.hs_color) && a.hs_color.length >= 2) {
    return hsToRgb(Number(a.hs_color[0]) || 0, Number(a.hs_color[1]) || 0);
  }
  const k = Number(a.color_temp_kelvin) || (Number(a.color_temp) ? Math.round(1000000 / Number(a.color_temp)) : 0);
  if (k > 0) return kelvinToRgb(k);
  return [238, 198, 132];
}

export function lightBrightnessPct(stateObj) {
  if (!stateObj || stateObj.state !== "on") return 0;
  const b = Number(stateObj.attributes?.brightness);
  if (Number.isFinite(b) && b > 0) return clamp(Math.round((b / 255) * 100), 1, 100);
  return 100;
}

export function niceName(entityId, hass, fallback = "") {
  if (fallback) return fallback;
  const fn = hass?.states?.[entityId]?.attributes?.friendly_name;
  if (fn) return fn;
  return String(entityId || "").split(".").pop().replaceAll("_", " ");
}

export function formatAgo(iso, now = Date.now()) {
  if (!iso) return "";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const mins = Math.max(0, Math.floor((now - ts) / 60000));
  if (mins < 1) return "lige nu";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return m ? `${h} t ${m} m` : `${h} t`;
  return `${Math.floor(h / 24)} d`;
}

export function formatTemp(v, decimals = 1) {
  if (!Number.isFinite(v)) return "—";
  return v.toFixed(decimals).replace(".", ",");
}

export function formatNum(v, decimals = 0) {
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("da-DK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);
}

export function formatWatts(w) {
  if (!Number.isFinite(w)) return "—";
  if (Math.abs(w) >= 1000) return `${(w / 1000).toFixed(1).replace(".", ",")} kW`;
  return `${Math.round(w)} W`;
}

export function normalizeItem(entry) {
  if (!entry) return null;
  if (typeof entry === "string") return { entity: entry };
  const entity = entry.entity || entry.id;
  return entity ? { ...entry, entity } : null;
}

function isEntityActive(st) {
  if (!st) return false;
  return ["on", "playing", "buffering", "heat", "heating", "cool", "cooling", "open", "opening", "cleaning", "running", "printing"].includes(String(st.state || "").toLowerCase());
}

export function weatherInfo(hass, entityId = "weather.dmi_vejr") {
  const st = (entityId ? hass?.states?.[entityId] : null) || hass?.states?.["weather.forecast_home"];
  if (!st || DEAD_STATES.has(st.state)) return null;
  const [label, icon] = WEATHER_MAP[st.state] || [st.state, "mdi:weather-partly-cloudy"];
  return {
    state: st.state,
    label,
    icon,
    temp: num(st, "temperature"),
    humidity: num(st, "humidity"),
    wind: num(st, "wind_speed"),
  };
}

function evaluateAc(acCfg, s) {
  if (!acCfg || !acCfg.climate) return null;
  const st = s(acCfg.climate);
  const mode = st?.state || "off";
  const unavailable = !st || DEAD_STATES.has(mode);
  const active = !unavailable && mode !== "off";
  const attrs = st?.attributes || {};
  const target = num(st, "temperature");
  const current = num(st, "current_temperature");
  const fanMode = attrs.fan_mode || "";
  const modes = arr(attrs.hvac_modes);
  const fanModes = arr(attrs.fan_modes);
  const minTemp = Number(attrs.min_temp) || 16;
  const maxTemp = Number(attrs.max_temp) || 30;
  const inputW = num(s(acCfg.input));
  const outputW = num(s(acCfg.output));
  const cop = num(s(acCfg.cop));
  const dailyEnergy = num(s(acCfg.daily_energy));
  const dailyCost = num(s(acCfg.daily_cost));
  const heatPrice = num(s(acCfg.heat_price));
  const hourCost = num(s(acCfg.hour_cost));
  const filterHours = num(s(acCfg.filter_hours));
  const filterAlarm = Number(acCfg.filter_alarm) || 500;
  const filterPct = Number.isFinite(filterHours) ? clamp(Math.round((filterHours / filterAlarm) * 100), 0, 100) : null;
  const progSt = s(acCfg.program);
  const program = progSt && !DEAD_STATES.has(progSt.state) ? progSt.state : "";
  const programOptions = arr(progSt?.attributes?.options);
  const statusRaw = s(acCfg.status)?.state || "";
  const statusText = statusRaw && !DEAD_STATES.has(statusRaw) ? statusRaw : (AC_MODE_LABELS[mode] || mode);
  const priceLevelRaw = s(acCfg.price_level)?.state || "";
  const priceLevel = priceLevelRaw && !DEAD_STATES.has(priceLevelRaw) && priceLevelRaw !== "off" ? priceLevelRaw : "";
  const nextChangeRaw = s(acCfg.next_change)?.state || "";
  const nextChange = nextChangeRaw && !DEAD_STATES.has(nextChangeRaw) && nextChangeRaw !== "none" ? nextChangeRaw : "";
  const espRaw = s(acCfg.esp_status)?.state || "";
  const onlineSt = s(acCfg.online);
  const online = onlineSt ? onlineSt.state === "on" : (espRaw ? espRaw === "online" : !unavailable);

  return {
    cfg: acCfg,
    name: acCfg.name || "Varmepumpe",
    climate: acCfg.climate,
    mode,
    modeLabel: AC_MODE_LABELS[mode] || mode,
    active,
    unavailable,
    tone: mode === "cool" ? "cool" : (mode === "heat" || mode === "heat_cool" || mode === "auto" ? "heat" : (active ? "neutral" : "off")),
    target,
    current,
    fanMode,
    fanLabel: AC_FAN_LABELS[fanMode] || fanMode,
    modes,
    fanModes,
    minTemp,
    maxTemp,
    inputW,
    outputW,
    cop,
    dailyEnergy,
    dailyCost,
    heatPrice,
    hourCost,
    filterHours,
    filterAlarm,
    filterPct,
    filterDue: filterPct != null && filterPct >= 90,
    program,
    programOptions,
    statusText,
    priceLevel,
    nextChange,
    online,
    espStatus: espRaw,
    turboOn: Boolean(acCfg.turbo && s(acCfg.turbo)?.state === "on"),
    priceControlOn: Boolean(acCfg.price_control && s(acCfg.price_control)?.state === "on"),
    followMeOn: Boolean(acCfg.follow_me && s(acCfg.follow_me)?.state === "on"),
    beepOn: Boolean(acCfg.beep && s(acCfg.beep)?.state === "on"),
    supplyOn: !acCfg.supply || s(acCfg.supply)?.state !== "off",
    openingsOn: Boolean(acCfg.openings && s(acCfg.openings)?.state === "on"),
    autoWakeOn: Boolean(acCfg.auto_wake && s(acCfg.auto_wake)?.state === "on"),
  };
}

function evaluateOptimization(optCfg, s) {
  if (!optCfg) return null;
  const valve = num(s(optCfg.valve));
  const outputW = num(s(optCfg.output));
  const heatingRate = num(s(optCfg.heating_power));
  const heatLoss = num(s(optCfg.loss));
  const utilisation = num(s(optCfg.utilisation));
  const share = num(s(optCfg.share));
  const cost = num(s(optCfg.cost));
  const area = num(s(optCfg.area));
  const rated = num(s(optCfg.rated));
  const hours = num(s(optCfg.hours));
  const stressed = Boolean(optCfg.stressed && s(optCfg.stressed)?.state === "on");
  const demandRaw = s(optCfg.demand_status)?.state || "";
  const demandStatus = demandRaw && !DEAD_STATES.has(demandRaw) ? demandRaw : "";

  if (!Number.isFinite(valve) && !Number.isFinite(outputW) && !Number.isFinite(cost)) return null;
  return {
    valve: Number.isFinite(valve) ? clamp(Math.round(valve), 0, 100) : null,
    outputW: Number.isFinite(outputW) ? Math.max(0, Math.round(outputW)) : null,
    heatingRate: Number.isFinite(heatingRate) ? heatingRate : null,
    heatLoss: Number.isFinite(heatLoss) ? heatLoss : null,
    utilisation: Number.isFinite(utilisation) ? clamp(Math.round(utilisation), 0, 100) : null,
    share: Number.isFinite(share) ? share : null,
    cost: Number.isFinite(cost) ? cost : null,
    area: Number.isFinite(area) ? area : null,
    rated: Number.isFinite(rated) ? Math.round(rated) : null,
    hours: Number.isFinite(hours) ? hours : null,
    stressed,
    demandStatus,
    loopNote: optCfg.loop_note || "",
  };
}

function evaluateFloorHeating(fhCfg, roomTemp, s) {
  if (!fhCfg) return null;
  const cfg = typeof fhCfg === "string" ? { temperature: fhCfg } : fhCfg;
  const entity = cfg.temperature || cfg.entity || "";
  const activeEntity = cfg.active || "";
  const label = cfg.label || "Gulvvarme";
  const tempSt = s(entity);
  const activeSt = s(activeEntity);
  const temp = num(tempSt);
  const threshold = Number.isFinite(Number(cfg.active_threshold)) ? Number(cfg.active_threshold) : 28;
  const activeKnown = Boolean(activeEntity && activeSt && !DEAD_STATES.has(activeSt.state));
  const active = activeKnown
    ? isEntityActive(activeSt)
    : (Number.isFinite(temp) && temp >= threshold);
  const unavailable = Boolean(entity && (!tempSt || DEAD_STATES.has(tempSt.state))) && !activeKnown;
  const delta = Number.isFinite(temp) && Number.isFinite(roomTemp) ? temp - roomTemp : null;
  const power = active ? (Number.isFinite(temp) ? clamp((temp - 24) / 14, 0.35, 1) : 0.65) : 0;
  return { entity, activeEntity, label, temp, delta, active, unavailable, power };
}

function evaluateMould(entityId, s) {
  if (!entityId) return null;
  const st = s(entityId);
  if (!st || DEAD_STATES.has(st.state)) return null;
  const raw = String(st.state).trim();
  const n = Number(raw);
  const lower = raw.toLowerCase();
  if (Number.isFinite(n)) {
    const tone = n >= 70 ? "danger" : n >= 40 ? "warn" : "ok";
    return { value: `${Math.round(n)}%`, num: n, tone, label: tone === "danger" ? "Høj risiko" : tone === "warn" ? "Moderat" : "Lav" };
  }
  const tone = lower.includes("høj") || lower.includes("high") || lower.includes("krit")
    ? "danger"
    : (lower.includes("moderat") || lower.includes("middel") || lower.includes("medium") ? "warn" : "ok");
  return { value: raw, num: NaN, tone, label: raw };
}

export function evaluateEnvironment(hass, now = Date.now(), weatherEntity = null) {
  const states = hass?.states || {};
  const sun = states["sun.sun"];
  const elev = num(sun, "elevation");
  const azim = num(sun, "azimuth");
  const rising = sun?.attributes?.rising;

  let phase = "day";
  let daylight = 0.7;
  let sunSkew = 6;
  if (Number.isFinite(elev)) {
    if (elev <= -4) {
      phase = "night";
      daylight = 0;
    } else if (elev <= 11) {
      phase = rising === false ? "golden" : "dawn";
      daylight = clamp((elev + 4) / 15, 0.15, 0.72);
    } else {
      phase = "day";
      daylight = clamp(0.55 + (elev - 11) / 45, 0.55, 1);
    }
    if (Number.isFinite(azim)) {
      sunSkew = clamp(((azim - 180) / 180) * 18, -16, 16);
    }
  } else {
    const h = new Date(now).getHours();
    if (h < 6 || h >= 21) { phase = "night"; daylight = 0; sunSkew = 0; }
    else if (h < 9) { phase = "dawn"; daylight = 0.45; sunSkew = -12; }
    else if (h >= 18) { phase = "golden"; daylight = 0.45; sunSkew = 12; }
    else { phase = "day"; daylight = 0.85; sunSkew = ((h - 13) / 6) * 10; }
  }

  const wObj = (weatherEntity && states[weatherEntity])
    || states["weather.dmi_vejr"]
    || states["weather.forecast_home"]
    || Object.values(states).find((st) => st?.entity_id?.startsWith("weather."));
  const wState = String(wObj?.state || "").toLowerCase();
  const isRaining = ["rainy", "pouring", "lightning-rainy", "snowy-rainy"].includes(wState);
  const outdoorTemp = num(wObj, "temperature");

  return { phase, daylight, sunSkew, isRaining, weatherState: wState, outdoorTemp };
}

function inferLightZone(entry, name) {
  const hay = `${entry.entity || ""} ${name || ""} ${entry.icon || ""}`.toLowerCase();
  if (/under.?seng|seng|bed/.test(hay)) return "underbed";
  if (/spejl|mirror/.test(hay)) return "mirror";
  if (/spisebord|dining.?table|pendel|pendant/.test(hay)) return "pendant";
  if (/led|strip|badekar|tub|sofa|couch|bag.?bord|arbejdsbord|behind.?desk|ambient/.test(hay)) return "strip";
  if (/pantella|panthella|bordlampe|desk.?lamp|table.?lamp|floor.?lamp|hue_go|hue go|mr_p|mr\.?\s*p|mrp|natlampe|bedside/.test(hay)) return "accent";
  return "ceiling";
}

function thermalColorForTemp(temp, isHeating, isCooling) {
  if (!Number.isFinite(temp)) return { rgb: [148, 163, 184], label: "Ukendt", tone: "neutral" };
  if (isCooling || temp < 18.5) return { rgb: [104, 168, 214], label: "Køligt", tone: "cool" };
  if (temp < 20.2) return { rgb: [122, 186, 198], label: "Friskt", tone: "cool" };
  if (temp < 21.8) return { rgb: isHeating ? [224, 174, 108] : [132, 190, 164], label: isHeating ? "Varmer" : "Komfort", tone: isHeating ? "heat" : "ok" };
  if (temp < 23.2) return { rgb: [226, 158, 96], label: "Lunt", tone: "heat" };
  return { rgb: [228, 118, 82], label: "Varmt", tone: "hot" };
}

export function evaluateRoom(room, hass, now = Date.now()) {
  const states = hass?.states || {};
  const s = (id) => (id ? states[id] : undefined);
  const isOn = (id) => s(id)?.state === "on";

  // Climate & Temperature
  const tempState = s(room.temperature);
  const humState = s(room.humidity);
  const climState = s(room.climate);
  const temp = Number.isFinite(num(tempState)) ? num(tempState) : num(climState, "current_temperature");
  const humidity = Number.isFinite(num(humState)) ? num(humState) : num(climState, "current_humidity");
  const comfortTemp = num(s(room.comfort));
  const targetTemp = num(climState, "temperature");
  const hvacAction = climState?.attributes?.hvac_action || "";
  const hvacMode = climState?.state || "";

  // Heat pump, Radiator optimization & Floor heating
  const ac = evaluateAc(room.ac, s);
  const opt = evaluateOptimization(room.optimization, s);
  const floorHeating = evaluateFloorHeating(room.floor_heating, temp, s);
  const mould = evaluateMould(room.mould, s);

  const isHeating = hvacAction === "heating"
    || (opt?.valve != null && opt.valve >= 10)
    || Boolean(floorHeating?.active)
    || (ac?.active && ac.tone === "heat")
    || (hvacMode === "heat" && Number.isFinite(targetTemp) && Number.isFinite(temp) && targetTemp > temp + 0.3);
  const isCooling = hvacAction === "cooling" || Boolean(ac?.active && ac.tone === "cool");

  // Lights
  const primaryLightId = room.light || "";
  const lightEntries = arr(room.lights).map(normalizeItem).filter(Boolean);
  const lightIds = lightEntries.length ? lightEntries.map((x) => x.entity) : (primaryLightId ? [primaryLightId] : []);
  const individualLights = lightEntries.map((entry) => {
    const st = s(entry.entity);
    const on = st?.state === "on";
    const pct = lightBrightnessPct(st);
    const rgb = lightRgb(st);
    const modes = st?.attributes?.supported_color_modes || [];
    const supportsBrightness = !modes.length || modes.some((m) => m !== "onoff");
    const supportsTemp = modes.includes("color_temp") || Number.isFinite(Number(st?.attributes?.color_temp_kelvin));
    const supportsColor = modes.some((m) => ["rgb", "rgbw", "rgbww", "hs", "xy"].includes(m));
    const displayName = niceName(entry.entity, hass, entry.name);
    return {
      entity: entry.entity,
      name: displayName,
      icon: entry.icon || st?.attributes?.icon || "mdi:lightbulb-outline",
      zone: inferLightZone(entry, displayName),
      on,
      pct,
      rgb,
      kelvin: Number(st?.attributes?.color_temp_kelvin) || null,
      minKelvin: Number(st?.attributes?.min_color_temp_kelvin) || 2000,
      maxKelvin: Number(st?.attributes?.max_color_temp_kelvin) || 6500,
      supportsBrightness,
      supportsTemp,
      supportsColor,
      unavailable: !st || DEAD_STATES.has(st.state),
    };
  });

  const primaryLightState = s(primaryLightId);
  const litIndividual = individualLights.filter((l) => l.on);
  const anyLightOn = primaryLightState?.state === "on" || litIndividual.length > 0;
  const litCount = litIndividual.length || (primaryLightState?.state === "on" ? 1 : 0);
  const totalLights = individualLights.length || (primaryLightId ? 1 : 0);

  let masterBrightness = 0;
  let masterRgb = [232, 195, 126];
  if (primaryLightState?.state === "on") {
    masterBrightness = lightBrightnessPct(primaryLightState);
    masterRgb = lightRgb(primaryLightState);
  } else if (litIndividual.length) {
    masterBrightness = Math.round(litIndividual.reduce((sum, l) => sum + l.pct, 0) / litIndividual.length);
    const r = Math.round(litIndividual.reduce((sum, l) => sum + l.rgb[0], 0) / litIndividual.length);
    const g = Math.round(litIndividual.reduce((sum, l) => sum + l.rgb[1], 0) / litIndividual.length);
    const b = Math.round(litIndividual.reduce((sum, l) => sum + l.rgb[2], 0) / litIndividual.length);
    masterRgb = [r, g, b];
  }

  // Per-zone brightness & RGB color for zone-reactive diorama lighting
  const zones = { ceiling: 0, pendant: 0, accent: 0, underbed: 0, mirror: 0, strip: 0 };
  const zoneRgbAccum = {};
  if (individualLights.length) {
    for (const l of individualLights) {
      if (!l.on) continue;
      const lvl = clamp(l.pct / 100, 0.12, 1);
      zones[l.zone] = Math.max(zones[l.zone] || 0, lvl);
      if (!zoneRgbAccum[l.zone]) zoneRgbAccum[l.zone] = [0, 0, 0, 0];
      zoneRgbAccum[l.zone][0] += l.rgb[0];
      zoneRgbAccum[l.zone][1] += l.rgb[1];
      zoneRgbAccum[l.zone][2] += l.rgb[2];
      zoneRgbAccum[l.zone][3] += 1;
    }
  } else if (anyLightOn) {
    zones.ceiling = clamp(masterBrightness / 100, 0.2, 1);
  }
  const avgZoneRgb = (key) => {
    const acc = zoneRgbAccum[key];
    if (!acc || !acc[3]) return masterRgb;
    return [Math.round(acc[0] / acc[3]), Math.round(acc[1] / acc[3]), Math.round(acc[2] / acc[3])];
  };
  const zoneRgb = {
    ceiling: avgZoneRgb("ceiling"),
    pendant: avgZoneRgb("pendant"),
    accent: avgZoneRgb("accent"),
    underbed: avgZoneRgb("underbed"),
    mirror: avgZoneRgb("mirror"),
    strip: avgZoneRgb("strip"),
  };

  // Thermal profile for live radiator waves, AC flow speed & Varmekort overlay
  const valvePct = opt?.valve ?? (isHeating ? 40 : 0);
  const radPower = clamp((opt?.valve != null ? opt.valve : (isHeating ? 35 : 0)) / 100, 0, 1);
  const heatW = Math.round((opt?.outputW || 0) + (ac?.active && ac.tone === "heat" ? (ac.outputW || ac.inputW || 0) : 0));
  const tempDelta = Number.isFinite(temp) && Number.isFinite(targetTemp) ? temp - targetTemp : null;
  const tCol = thermalColorForTemp(temp, isHeating, isCooling);
  const acSpeed = ac?.fanMode === "Turbo" || ac?.fanMode === "high" ? "fast" : (ac?.fanMode === "Silent" || ac?.fanMode === "low" ? "slow" : "med");
  const thermal = {
    rgb: tCol.rgb,
    label: tCol.label,
    tone: tCol.tone,
    valvePct,
    radPower,
    heatW,
    delta: tempDelta,
    acSpeed,
  };

  // Presence
  const presState = s(room.presence);
  const occupied = Boolean(presState && PRESENT_STATES.has(presState.state));
  const presenceAgo = presState ? formatAgo(presState.last_changed, now) : "";

  // Openings & Locks
  const openingEntities = arr(room.openings).map(normalizeItem).filter(Boolean);
  const openItems = openingEntities.filter((o) => {
    const st = s(o.entity);
    return st && OPEN_STATES.has(st.state);
  });
  const groupOpen = room.opening ? OPEN_STATES.has(s(room.opening)?.state) : false;
  const isOpen = openItems.length > 0 || groupOpen;

  const lockItems = arr(room.locks).map(normalizeItem).filter(Boolean).map((l) => {
    const st = s(l.entity);
    return {
      entity: l.entity,
      name: niceName(l.entity, hass, l.label || l.name),
      state: st?.state || "unknown",
      unlocked: st?.state === "unlocked" || st?.state === "jammed",
      jammed: st?.state === "jammed",
    };
  });
  const unlockedLocks = lockItems.filter((l) => l.unlocked);
  const criticalItems = arr(room.criticals).map(normalizeItem).filter(Boolean).filter((c) => isEntityActive(s(c.entity)));

  // Air quality
  const aq = (room.co2 || room.pm25 || room.air_quality)
    ? airQuality(hass, { co2: room.co2, pm25: room.pm25, air_quality: room.air_quality })
    : null;
  const co2Val = num(s(room.co2));
  const pm25Val = num(s(room.pm25));
  const co2Level = Number.isFinite(co2Val) ? co2Rank(co2Val) : -1;
  const pm25Level = Number.isFinite(pm25Val) ? pm25Rank(pm25Val) : -1;
  const airWarn = (Number.isFinite(humidity) && humidity > 75)
    || (Number.isFinite(co2Val) && co2Val > 1000)
    || (aq && aq.rank >= 3)
    || mould?.tone === "danger";

  // Lux & automation
  const luxVal = num(s(room.lux));
  const luxThreshold = num(s(room.lux_threshold));
  const luxReqActive = room.lux_requirement ? isOn(room.lux_requirement) : true;
  let luxStatus = null;
  if (Number.isFinite(luxVal)) {
    if (!luxReqActive) {
      luxStatus = { value: Math.round(luxVal), tone: "muted", note: "Intet lux-krav" };
    } else if (Number.isFinite(luxThreshold) && luxVal < luxThreshold) {
      luxStatus = { value: Math.round(luxVal), threshold: Math.round(luxThreshold), tone: "dark", note: "Mørkt – tænder ved bevægelse" };
    } else {
      luxStatus = { value: Math.round(luxVal), threshold: Number.isFinite(luxThreshold) ? Math.round(luxThreshold) : null, tone: "bright", note: "Lyst nok – forbliver slukket" };
    }
  }

  let offCountdownSec = null;
  if (room.presence_timeout && room.presence && !occupied && anyLightOn && presState?.last_changed) {
    const timeoutMin = num(s(room.presence_timeout)) || 3;
    const elapsed = (now - new Date(presState.last_changed).getTime()) / 1000;
    const rem = Math.max(0, Math.round(timeoutMin * 60 - elapsed));
    if (rem > 0 && rem <= timeoutMin * 60) offCountdownSec = rem;
  }

  const alEntities = arr(room.adaptive_lighting);
  const activeAl = alEntities.map((id) => s(id)).find((st) => st?.state === "on");
  const alBrightness = activeAl?.attributes?.brightness_pct != null ? Math.round(Number(activeAl.attributes.brightness_pct)) : null;
  const profileState = s(room.profile);
  const profileCurrent = profileState?.state || "";
  const rawProfileOptions = arr(room.profile_options).length ? arr(room.profile_options) : arr(profileState?.attributes?.options);
  const profileOptions = rawProfileOptions
    .map((item) => {
      if (typeof item === "string") return { option: item, label: item };
      if (item && typeof item === "object") {
        const option = String(item.option ?? item.value ?? item.label ?? "").trim();
        const label = String(item.label ?? item.name ?? option).trim();
        return option ? { option, label } : null;
      }
      return null;
    })
    .filter(Boolean);
  const profileCurrentObj = profileOptions.find((p) => p.option === profileCurrent);
  const profileCurrentLabel = profileCurrentObj ? profileCurrentObj.label : profileCurrent;

  const normalizeAction = (raw, defaults) => {
    if (!raw) return null;
    if (typeof raw === "string") {
      return { ...defaults, service: raw.trim(), data: {} };
    }
    if (typeof raw === "object" && raw.service) {
      return {
        ...defaults,
        ...raw,
        service: String(raw.service).trim(),
        data: raw.data && typeof raw.data === "object" ? { ...raw.data } : {},
      };
    }
    return null;
  };
  const roomOffAction = normalizeAction(room.room_off_action, {
    label: "Sluk rummet",
    icon: "mdi:power",
    confirm: true,
  });
  const roomResetAction = normalizeAction(room.room_reset_action, {
    label: "Nulstil rum",
    icon: "mdi:restore",
    confirm: false,
  });
  const defaultProfile = String(
    room.default_profile ||
    roomResetAction?.default_profile ||
    profileOptions.find((p) => /^(automatisk|normal|adaptiv)$/i.test(p.option))?.option ||
    ""
  ).trim();
  const profileNonDefault = Boolean(
    profileCurrent &&
    !DEAD_STATES.has(profileCurrent) &&
    defaultProfile &&
    profileCurrent !== defaultProfile
  );
  const automationOff = Boolean(room.automation && s(room.automation)?.state === "off");
  const overrideOn = Boolean(room.override && isOn(room.override));
  const timerStates = arr(room.timer).map((id) => s(id)).filter(Boolean);
  const timerState = timerStates.find((st) => st.state === "active") || timerStates[0] || null;
  const timerActive = Boolean(timerState && timerState.state === "active");
  const resetWatchOn = arr(room.reset_watch).some((id) => isOn(id));
  const needsReset = Boolean(overrideOn || timerActive || profileNonDefault || automationOff || resetWatchOn);
  const ambientOn = Boolean(room.ambient && isOn(room.ambient));

  // Appliances (full Hvidevarer Studio model + backward-compatible summary)
  const appliances = arr(room.appliances).map(normalizeItem).filter(Boolean).map((ap) => {
    const labelStr = `${ap.kind || ""} ${ap.label || ""} ${ap.name || ""} ${ap.entity || ""}`.toLowerCase();
    const kind = ap.kind || (labelStr.includes("opvask") || labelStr.includes("dish")
      ? "dishwasher"
      : labelStr.includes("tørre") || labelStr.includes("torre") || labelStr.includes("dryer")
        ? "dryer"
        : "washer");
    const displayName = niceName(ap.entity, hass, ap.label || ap.name);
    const studioCfg = {
      ...ap,
      kind,
      name: displayName,
      entity: ap.state_entity || ap.entity,
      running_entity: ap.running_entity || (String(ap.entity || "").startsWith("binary_sensor.") ? ap.entity : undefined),
      progress_entity: ap.progress_entity || ap.progress,
      time_remaining_entity: ap.time_remaining_entity || ap.remaining,
    };
    const studio = resolveApplianceState(hass, studioCfg);
    const st = s(ap.entity);
    const running = studio.mode === "running" || st?.state === "on";
    const done = studio.mode === "done";
    const remSt = s(ap.remaining);
    const progSt = s(ap.progress);
    const progNum = Number.isFinite(studio.progress) && studio.progress > 0 ? studio.progress : num(progSt);
    const remText = studio.remainingText && studio.remainingText !== "—"
      ? studio.remainingText
      : (remSt && !DEAD_STATES.has(remSt.state)
        ? `${remSt.state}${remSt.attributes?.unit_of_measurement ? ` ${remSt.attributes.unit_of_measurement}` : ""}`
        : "");
    return {
      entity: ap.entity,
      kind,
      name: displayName,
      subtitle: ap.subtitle || "",
      running,
      done,
      progress: Number.isFinite(progNum) ? clamp(Math.round(progNum), 0, 100) : null,
      remaining: remText,
      icon: ap.icon || (kind === "dishwasher" ? "mdi:dishwasher" : kind === "dryer" ? "mdi:tumble-dryer" : "mdi:washing-machine"),
      studio,
      cfg: studioCfg,
    };
  });
  const activeAppliances = appliances.filter((a) => a.running || a.done);

  // Media (only genuinely playing/buffering devices count as active — never paused/idle/standby)
  const mediaDevices = arr(room.media).map(normalizeItem).filter(Boolean).map((m) => {
    const st = s(m.entity);
    const state = String(st?.state || "off").toLowerCase();
    const playing = MEDIA_PLAYING.has(state);
    const active = playing;
    const attrs = st?.attributes || {};
    const appName = attrs.app_name || attrs.source || "";
    const mediaTitle = attrs.media_title || "";
    const title = mediaTitle || appName || "";
    const artist = attrs.media_artist || attrs.media_series_title || "";
    const vol = Number.isFinite(Number(attrs.volume_level)) ? Math.round(Number(attrs.volume_level) * 100) : null;
    const isTv = attrs.device_class === "tv"
      || String(m.entity).includes("tv")
      || String(m.name || "").toLowerCase().includes("tv");
    const appLower = `${appName} ${mediaTitle}`.toLowerCase();
    let appColor = isTv ? "#38bdf8" : "#d8b77a";
    if (appLower.includes("youtube")) appColor = "#ef4444";
    else if (appLower.includes("netflix")) appColor = "#e50914";
    else if (appLower.includes("disney")) appColor = "#3b82f6";
    else if (appLower.includes("plex")) appColor = "#f59e0b";
    else if (appLower.includes("tv 2") || appLower.includes("tv2")) appColor = "#a855f7";
    else if (appLower.includes("spotify")) appColor = "#22c55e";
    else if (appLower.includes("apple music")) appColor = "#fb7185";
    else if (appLower.includes("drtv") || appLower.includes("dr ")) appColor = "#06b6d4";
    return {
      entity: m.entity,
      name: niceName(m.entity, hass, m.label || m.name),
      state,
      active,
      playing,
      isTv,
      appName,
      mediaTitle,
      title,
      artist,
      appColor,
      volume: vol,
      muted: Boolean(attrs.is_volume_muted),
      icon: m.icon || (isTv ? "mdi:television" : "mdi:speaker"),
      supportsVolume: vol != null,
    };
  });
  const activeMedia = mediaDevices.filter((m) => m.playing);
  const activeTv = activeMedia.find((m) => m.isTv) || null;
  const activeMusic = activeMedia.find((m) => !m.isTv) || null;
  const isMusicPlaying = Boolean(activeMusic);

  // Gaming (prefers real power draw / active sensor over always-on smartplug switch)
  const gaming = room.gaming && (room.gaming.power || room.gaming.power_sensor || room.gaming.active || room.gaming.game || room.gaming.console) ? (() => {
    const powerSensor = room.gaming.power_sensor || "";
    const activeEntity = room.gaming.active || "";
    const plugEntity = room.gaming.power || "";
    const watts = powerSensor ? num(s(powerSensor)) : NaN;
    const threshold = Number.isFinite(Number(room.gaming.power_threshold)) ? Number(room.gaming.power_threshold) : 20;
    const plugOn = Boolean(plugEntity && isOn(plugEntity));
    // A sensor with the running game (or the console's own switch) knows better than the plug's power draw.
    const playing = room.gaming.game ? playingName(s(room.gaming.game)?.state) : undefined;
    const consoleState = s(room.gaming.console)?.state;
    const gameName = playing && playing !== PS_HOME && playing !== PS_UNKNOWN ? playing : "";
    let on = false;
    if (playing !== undefined) {
      on = Boolean(playing);
    } else if (consoleState === "on" || consoleState === "off") {
      on = consoleState === "on";
    } else if (powerSensor && Number.isFinite(watts)) {
      on = watts >= threshold;
    } else if (activeEntity) {
      on = isOn(activeEntity);
    } else if (plugEntity) {
      on = plugOn;
    }
    return {
      power: plugEntity,
      powerSensor,
      activeEntity,
      watts: Number.isFinite(watts) ? Math.round(watts) : null,
      threshold,
      plugOn,
      game: room.gaming.game || "",
      console: room.gaming.console || "",
      gameName,
      lock: room.gaming.lock || "",
      countdown: room.gaming.countdown || "",
      on,
      locked: Boolean(room.gaming.lock && isOn(room.gaming.lock)),
      countdownVal: room.gaming.countdown ? num(s(room.gaming.countdown)) : NaN,
    };
  })() : null;

  // Workstation / Desktop PC (lights up multi-monitor desk diorama when online or drawing power)
  const wsCfg = room.workstation || room.pc;
  const workstation = wsCfg ? (() => {
    const entity = typeof wsCfg === "string" ? wsCfg : (wsCfg.entity || "");
    const powerSensor = typeof wsCfg === "object" ? (wsCfg.power_sensor || "") : "";
    const threshold = typeof wsCfg === "object" && Number.isFinite(Number(wsCfg.power_threshold)) ? Number(wsCfg.power_threshold) : 50;
    const watts = powerSensor ? num(s(powerSensor)) : NaN;
    const online = Boolean(entity && isOn(entity));
    const byPower = Boolean(powerSensor && Number.isFinite(watts) && watts >= threshold);
    return {
      entity,
      powerSensor,
      watts: Number.isFinite(watts) ? Math.round(watts) : null,
      label: (typeof wsCfg === "object" && (wsCfg.label || wsCfg.name)) || "PC",
      on: online || byPower,
    };
  })() : null;

  // Ceiling / Room Fan (ignores fireplace stove fans)
  const fanItem = [...arr(room.fan), ...arr(room.controls), ...arr(room.devices), ...arr(room.actions)]
    .map(normalizeItem)
    .find((it) => it && it.entity.startsWith("fan.") && !/braendeovn|stove/i.test(it.entity));
  const fan = fanItem ? (() => {
    const st = s(fanItem.entity);
    const on = Boolean(st && st.state === "on");
    const pct = Number.isFinite(Number(st?.attributes?.percentage)) ? Math.round(Number(st.attributes.percentage)) : null;
    const preset = String(st?.attributes?.preset_mode || "").trim();
    const speed = !on
      ? "off"
      : (pct != null && pct >= 75) || /høj|high|turbo|max/i.test(preset)
        ? "fast"
        : "slow";
    return {
      entity: fanItem.entity,
      name: niceName(fanItem.entity, hass, fanItem.name || fanItem.label || "Blæser"),
      on,
      pct,
      preset,
      speed,
    };
  })() : null;

  // Robot Vacuum (explicit room.vacuum or any vacuum.* in devices/controls/specials)
  const vacItem = [...arr(room.vacuum), ...arr(room.devices), ...arr(room.controls), ...arr(room.specials)]
    .map(normalizeItem)
    .find((it) => it && it.entity.startsWith("vacuum."));
  const vacuum = vacItem ? (() => {
    const st = s(vacItem.entity);
    const state = String(st?.state || "docked").toLowerCase();
    const cleaning = state === "cleaning";
    const returning = state === "returning";
    const error = state === "error";
    const docked = state === "docked";
    const active = cleaning || returning;
    const labelMap = {
      cleaning: "Støvsuger",
      returning: "Vender hjem",
      docked: "I dock",
      paused: "Sat på pause",
      idle: "Standby",
      error: "Fejl",
    };
    return {
      entity: vacItem.entity,
      name: niceName(vacItem.entity, hass, vacItem.name || vacItem.label || "Robotstøvsuger"),
      state,
      cleaning,
      returning,
      docked,
      error,
      active,
      label: labelMap[state] || state,
    };
  })() : null;

  // Specials & Fireplace
  const specials = arr(room.specials).map(normalizeItem).filter(Boolean).map((sp) => {
    const st = s(sp.entity);
    const activeStates = arr(sp.active_states).map((x) => String(x).toLowerCase()).filter(Boolean);
    const active = sp.entity === gaming?.power
      ? Boolean(gaming?.on)
      : (activeStates.length > 0
        ? Boolean(st && activeStates.includes(String(st.state || "").toLowerCase()))
        : isEntityActive(st));
    return {
      entity: sp.entity,
      kind: sp.kind || "",
      label: niceName(sp.entity, hass, sp.label || sp.name),
      active,
      icon: sp.icon || DOMAIN_ICONS[sp.entity.split(".")[0]] || "mdi:star-four-points",
      animation: sp.animation || "",
    };
  });
  const activeSpecials = specials.filter((sp) => sp.active && sp.entity !== gaming?.power);

  const hasFire = [...arr(room.status), ...arr(room.actions), ...arr(room.controls), ...arr(room.specials)]
    .map(normalizeItem)
    .filter(Boolean)
    .some((x) => x.animation === "flame" && isEntityActive(s(x.entity)));

  // Batteries & unavailable
  const batteries = arr(room.batteries).map((id) => {
    const st = s(id);
    const pct = num(st);
    return { entity: id, name: niceName(id, hass), pct: Number.isFinite(pct) ? Math.round(pct) : null };
  });
  const lowBatteries = batteries.filter((b) => b.pct != null && b.pct <= 20);
  const deadImportant = arr(room.important).filter((id) => {
    const st = s(id);
    return !st || DEAD_STATES.has(st.state);
  });

  // Combi Steam / Countertop Oven (e.g., Anova Precision Oven in utility room)
  const ovenCfg = room.oven;
  const oven = ovenCfg ? (() => {
    const climSt = ovenCfg.climate ? s(ovenCfg.climate) : null;
    const modeSt = ovenCfg.mode ? s(ovenCfg.mode) : null;
    const rawMode = String(modeSt?.state || climSt?.state || "idle").toLowerCase();
    const climOn = Boolean(climSt && !DEAD_STATES.has(climSt.state) && climSt.state !== "off");
    const modeActive = !["idle", "off", "standby", "unknown", "unavailable", "none", ""].includes(rawMode);
    const tempVal = Number.isFinite(num(s(ovenCfg.temperature))) ? num(s(ovenCfg.temperature)) : num(climSt, "current_temperature");
    const targetVal = Number.isFinite(num(s(ovenCfg.target_temperature))) ? num(s(ovenCfg.target_temperature)) : num(climSt, "temperature");
    const humVal = Number.isFinite(num(s(ovenCfg.humidity))) ? num(s(ovenCfg.humidity)) : num(climSt, "humidity");
    const humTarget = num(s(ovenCfg.humidity_setpoint));
    const timerSec = num(s(ovenCfg.timer));
    const watts = ovenCfg.power ? num(s(ovenCfg.power)) : NaN;
    const doorOpen = Boolean(ovenCfg.door && isOn(ovenCfg.door));
    const lampOn = Boolean(ovenCfg.lamp && isOn(ovenCfg.lamp));
    const preheated = Boolean(ovenCfg.preheated && isOn(ovenCfg.preheated));
    const recipeRaw = ovenCfg.recipe ? s(ovenCfg.recipe)?.state : "";
    const recipe = recipeRaw && !DEAD_STATES.has(recipeRaw) ? recipeRaw : "";
    const active = Boolean(modeActive || climOn || (Number.isFinite(watts) && watts >= 50));
    const hot = Boolean(Number.isFinite(tempVal) && tempVal >= 50);
    const steaming = Boolean(active && (
      (Number.isFinite(humTarget) && humTarget > 0)
      || String(climSt?.attributes?.temperature_mode || modeSt?.attributes?.temperature_mode || "").toLowerCase() === "wet"
      || /steam|damp|sous/i.test(rawMode)
    ));
    let timerText = "";
    if (Number.isFinite(timerSec) && timerSec > 0) {
      const m = Math.floor(timerSec / 60);
      const h = Math.floor(m / 60);
      timerText = h > 0 ? `${h} t ${m % 60} m` : `${Math.max(1, m)} min`;
    }
    const modeLabel = active
      ? (preheated ? "Klar / Tilbereder" : (rawMode.includes("preheat") ? "Forvarmer" : "Tilbereder"))
      : (hot ? "Varm" : "Standby");
    return {
      name: ovenCfg.name || "Ovn",
      subtitle: ovenCfg.subtitle || "Precision Oven",
      entity: ovenCfg.climate || ovenCfg.mode || "",
      lampEntity: ovenCfg.lamp || "",
      stopEntity: ovenCfg.stop_button || "",
      mode: rawMode,
      modeLabel,
      active,
      hot,
      steaming,
      doorOpen,
      lampOn,
      preheated,
      temp: Number.isFinite(tempVal) ? tempVal : null,
      targetTemp: Number.isFinite(targetVal) ? targetVal : null,
      humidity: Number.isFinite(humVal) ? Math.round(humVal) : null,
      humidityTarget: Number.isFinite(humTarget) ? Math.round(humTarget) : null,
      watts: Number.isFinite(watts) ? Math.round(watts) : null,
      timerSec: Number.isFinite(timerSec) ? Math.round(timerSec) : 0,
      timerText,
      recipe,
    };
  })() : null;

  // Outdoor extras: Christmas lights, Facade dimmer level, EV (Tesla), and Pool
  const xmasItem = [
    ...arr(room.christmas_lights),
    ...arr(room.controls),
    ...arr(room.lights),
    ...arr(room.actions),
  ]
    .map(normalizeItem)
    .find((it) => it && /jule|christmas|xmas/i.test(`${it.entity} ${it.name || ""} ${it.label || ""}`));
  const christmasLightsOn = Boolean(xmasItem && isOn(xmasItem.entity));

  const facadeLightState = primaryLightState || (individualLights[0] ? s(individualLights[0].entity) : null);
  const facadeLevel = facadeLightState?.state === "on"
    ? clamp(lightBrightnessPct(facadeLightState) / 100, 0.08, 1)
    : (anyLightOn ? clamp(masterBrightness / 100, 0.08, 1) : 0);

  const evCfg = room.ev;
  const ev = evCfg ? (() => {
    const trackerSt = evCfg.tracker ? s(evCfg.tracker) : null;
    const charging = Boolean(evCfg.charging && isOn(evCfg.charging));
    const pluggedIn = Boolean((evCfg.plugged_in && isOn(evCfg.plugged_in)) || charging);
    const home = trackerSt ? trackerSt.state === "home" || pluggedIn : true;
    const battery = evCfg.battery ? num(s(evCfg.battery)) : NaN;
    const climateSt = evCfg.climate ? s(evCfg.climate) : null;
    const climateOn = Boolean(climateSt && !DEAD_STATES.has(climateSt.state) && climateSt.state !== "off");
    return {
      name: evCfg.name || "Elbil",
      home,
      charging,
      pluggedIn,
      climateOn,
      battery: Number.isFinite(battery) ? clamp(Math.round(battery), 0, 100) : null,
    };
  })() : null;

  const poolCfg = room.pool;
  const pool = poolCfg ? (() => {
    const pump = Boolean(poolCfg.pump && isOn(poolCfg.pump));
    const heating = Boolean(poolCfg.heating && isOn(poolCfg.heating));
    const winter = Boolean(poolCfg.winter_lock && isOn(poolCfg.winter_lock));
    return { pump, heating, winter, active: pump || heating };
  })() : null;

  // Outdoor weather + rain
  const outdoorWeather = room.outdoor ? weatherInfo(hass, room.weather || "weather.dmi_vejr") : null;
  const rainToday = room.rain_today ? num(s(room.rain_today)) : NaN;
  const observedWeather = room.observed ? (s(room.observed)?.state || "") : "";

  // Compact, curated telemetry items for the architectural Room Card (no visual clutter!)
  const telemetry = [];
  if (ac) {
    if (ac.active) {
      const pwr = Number.isFinite(ac.inputW) && ac.inputW > 0 ? ` · ${formatWatts(ac.inputW)}` : "";
      const cop = Number.isFinite(ac.cop) && ac.cop > 0 ? ` · COP ${ac.cop.toFixed(1).replace(".", ",")}` : "";
      telemetry.push({
        id: "ac",
        label: `Varmepumpe · ${ac.modeLabel}`,
        value: `${Number.isFinite(ac.target) ? `${formatTemp(ac.target, 0)}°` : ac.modeLabel}${pwr}${cop}`,
        icon: AC_MODE_ICONS[ac.mode] || "mdi:air-conditioner",
        tone: ac.tone === "cool" ? "cool" : "gold",
        anim: "ac",
      });
    } else {
      telemetry.push({
        id: "ac",
        label: "Varmepumpe",
        value: ac.priceControlOn ? "Standby · Prisstyret" : (ac.online ? "Standby" : "Offline"),
        icon: "mdi:air-conditioner",
        tone: ac.online ? "muted" : "warn",
      });
    }
  }
  if (opt && (opt.valve != null || opt.outputW != null)) {
    const activeRad = (opt.valve != null && opt.valve > 0) || (opt.outputW != null && opt.outputW > 0);
    const parts = [];
    if (opt.valve != null) parts.push(`${opt.valve}%`);
    if (opt.outputW != null && opt.outputW > 0) parts.push(formatWatts(opt.outputW));
    telemetry.push({
      id: "rad",
      label: "Radiator",
      value: activeRad ? parts.join(" · ") : "Lukket",
      icon: "mdi:radiator",
      tone: opt.stressed ? "warn" : (activeRad ? "heat" : "muted"),
      pct: opt.valve,
    });
  }
  if (floorHeating) {
    const tStr = Number.isFinite(floorHeating.temp) ? `${formatTemp(floorHeating.temp)}°` : "";
    telemetry.push({
      id: "floor_heat",
      label: floorHeating.label,
      value: tStr ? `${tStr} · ${floorHeating.active ? "Varmer" : "Slukket"}` : (floorHeating.active ? "Varmer" : "Slukket"),
      icon: "mdi:heating-coil",
      tone: floorHeating.active ? "heat" : "muted",
    });
  }
  if (Number.isFinite(co2Val)) {
    const tone = co2Val >= 1200 ? "danger" : co2Val >= 950 ? "warn" : "ok";
    telemetry.push({
      id: "co2",
      label: "CO₂",
      value: `${Math.round(co2Val)} ppm`,
      icon: "mdi:molecule-co2",
      tone,
    });
  } else if (mould && mould.tone !== "ok") {
    telemetry.push({
      id: "mould",
      label: "Skimmel",
      value: mould.label,
      icon: "mdi:water-alert-outline",
      tone: mould.tone,
    });
  }
  if (room.outdoor && Number.isFinite(rainToday)) {
    telemetry.push({
      id: "rain",
      label: "Regn i dag",
      value: `${formatTemp(rainToday)} mm`,
      icon: "mdi:weather-rainy",
      tone: rainToday > 0 ? "cool" : "muted",
    });
  }

  // Curated live activity/alert badges (max 2-3 high-signal pills on the card)
  const badges = [];
  const seenEnt = new Set();
  const pushBadge = (id, text, icon, tone, anim = "", entity = "") => {
    if (badges.some((b) => b.id === id)) return;
    if (entity && seenEnt.has(entity)) return;
    if (entity) seenEnt.add(entity);
    badges.push({ id, text, icon, tone, anim, entity });
  };

  for (const c of criticalItems) {
    pushBadge(`crit:${c.entity}`, c.label || niceName(c.entity, hass), c.icon || "mdi:alert-octagon", "critical", "pulse", c.entity);
  }
  for (const l of unlockedLocks) {
    pushBadge(`lock:${l.entity}`, `${l.name} ulåst`, "mdi:lock-open-alert-outline", "danger", "pulse", l.entity);
  }
  if (isOpen) {
    const label = openItems.length === 1
      ? `${niceName(openItems[0].entity, hass, openItems[0].label || openItems[0].name)} åben`
      : openItems.length > 1 ? `${openItems.length} åbninger` : "Åbning åben";
    pushBadge("opening", label, "mdi:window-open-variant", "warn", "pulse");
  }
  if (hasFire) pushBadge("fire", "Brændeovn", "mdi:fire", "heat", "flame");
  if (oven?.active) {
    const tStr = oven.temp != null ? ` · ${Math.round(oven.temp)}°` : "";
    pushBadge("oven", `${oven.name}${tStr}`, "mdi:stove", "heat", "flame", oven.entity);
  }
  if (vacuum?.active) {
    pushBadge("vacuum", `${vacuum.name} · ${vacuum.label}`, "mdi:robot-vacuum", "active", "spin", vacuum.entity);
  } else if (vacuum?.error) {
    pushBadge("vacuum", `${vacuum.name} · Fejl`, "mdi:robot-vacuum-alert", "danger", "pulse", vacuum.entity);
  }
  for (const ap of activeAppliances) {
    const suffix = ap.remaining ? ` · ${ap.remaining}` : (ap.progress != null ? ` · ${ap.progress}%` : "");
    pushBadge(`ap:${ap.entity}`, `${ap.name}${suffix}`, ap.icon, "active", "spin", ap.entity);
  }
  if (gaming?.on) {
    pushBadge("gaming", gaming.locked ? "PlayStation · låst" : gaming.gameName || "PlayStation", "mdi:sony-playstation", "active", "eq", gaming.power);
  }
  for (const m of activeMedia) {
    pushBadge(`media:${m.entity}`, m.title ? `${m.name}: ${m.title}` : m.name, m.icon, "active", m.playing ? "eq" : "", m.entity);
  }
  for (const sp of activeSpecials) {
    if (sp.entity === gaming?.power || activeAppliances.some((a) => a.entity === sp.entity)) continue;
    pushBadge(`sp:${sp.entity}`, sp.label, sp.icon, "active", sp.animation || "", sp.entity);
  }
  if (deadImportant.length) {
    pushBadge("dead", `${deadImportant.length} offline`, "mdi:wifi-alert", "danger");
  }
  if (lowBatteries.length) {
    pushBadge("bat", `Batteri ${lowBatteries[0].pct}%`, "mdi:battery-alert-variant-outline", "warn");
  }
  badges.sort((a, b) => (TONE_RANK[a.tone] ?? 9) - (TONE_RANK[b.tone] ?? 9));

  // Smart Danish room insight
  let insight = "Rummet er i balance og automatikken står klar.";
  let insightTone = "calm";
  if (criticalItems.length) {
    insight = `Kritisk advarsel: ${criticalItems.map((x) => x.label || niceName(x.entity, hass)).join(", ")}.`;
    insightTone = "critical";
  } else if (unlockedLocks.length) {
    insight = `${unlockedLocks.map((l) => l.name).join(" og ")} er ulåst.`;
    insightTone = "danger";
  } else if (deadImportant.length) {
    insight = `${deadImportant.length} vigtig${deadImportant.length > 1 ? "e" : ""} sensor${deadImportant.length > 1 ? "er" : ""} svarer ikke.`;
    insightTone = "danger";
  } else if (automationOff) {
    insight = "Rummets automatiske lysstyring er sat på pause.";
    insightTone = "warn";
  } else if (airWarn) {
    insight = Number.isFinite(co2Val) && co2Val > 1000
      ? `CO₂ er på ${Math.round(co2Val)} ppm — anbefaler kort udluftning.`
      : mould?.tone === "danger"
        ? "Forhøjet skimmelrisiko registreret over de seneste 3 døgn."
        : `Høj luftfugtighed (${Math.round(humidity)} %) — kræver udluftning.`;
    insightTone = "warn";
  } else if (ac?.active) {
    const pwr = Number.isFinite(ac.inputW) && ac.inputW > 0 ? ` · bruger ${formatWatts(ac.inputW)}` : "";
    const cop = Number.isFinite(ac.cop) && ac.cop > 0 ? ` (COP ${ac.cop.toFixed(1).replace(".", ",")})` : "";
    insight = `Varmepumpen kører ${ac.modeLabel.toLowerCase()} mod ${formatTemp(ac.target, 0)}°${pwr}${cop}.`;
    insightTone = ac.tone === "cool" ? "cool" : "heat";
  } else if (oven?.active) {
    const tPart = oven.temp != null && oven.targetTemp != null
      ? ` (${Math.round(oven.temp)}° / ${Math.round(oven.targetTemp)}°)`
      : (oven.temp != null ? ` (${Math.round(oven.temp)}°)` : "");
    insight = `${oven.name} ${oven.modeLabel.toLowerCase()}${tPart}${oven.timerText ? ` · ${oven.timerText} tilbage` : ""}.`;
    insightTone = "heat";
  } else if (vacuum?.active) {
    insight = vacuum.returning
      ? `${vacuum.name} vender tilbage til ladestationen.`
      : `${vacuum.name} er i gang med at støvsuge.`;
    insightTone = "active";
  } else if (activeAppliances.length) {
    const a = activeAppliances[0];
    insight = `${a.name} kører${a.progress != null ? ` (${a.progress} %)` : ""}${a.remaining ? ` · ${a.remaining} tilbage` : ""}.`;
    insightTone = "active";
  } else if (overrideOn || timerActive) {
    const rem = timerState?.attributes?.remaining;
    insight = rem ? `Manuel lysstyring aktiv (${rem} tilbage).` : "Manuel lysstyring er aktiv — automatikken afventer.";
    insightTone = "info";
  } else if (activeSpecials.length) {
    insight = `${activeSpecials.map((x) => x.label).join(" og ")} er aktiv.`;
    insightTone = "active";
  } else if (gaming?.on) {
    insight = gaming.gameName ? `PlayStation spiller ${gaming.gameName}${gaming.locked ? " · børnelås aktiv" : ""}.` : `PlayStation er aktiv${gaming.watts != null ? ` (${gaming.watts} W)` : ""}${gaming.locked ? " · børnelås aktiv" : ""}.`;
    insightTone = "active";
  } else if (activeMedia.length) {
    const m = activeTv || activeMusic || activeMedia[0];
    const track = m.artist && m.mediaTitle ? `${m.artist} – ${m.mediaTitle}` : m.title;
    insight = track ? `${m.name} afspiller ${track}.` : `${m.name} spiller nu.`;
    insightTone = "active";
  } else if (occupied && activeAl) {
    insight = `Tilstedeværelse · Adaptive Lighting styrer lyset${alBrightness != null ? ` ved ${alBrightness} %` : ""}.`;
    insightTone = "live";
  } else if (occupied) {
    insight = anyLightOn ? "Tilstedeværelse i rummet og lyset er tændt." : "Tilstedeværelse i rummet — nok dagslys lige nu.";
    insightTone = "live";
  } else if (anyLightOn && offCountdownSec != null) {
    const mm = Math.floor(offCountdownSec / 60);
    const ss = offCountdownSec % 60;
    insight = `Ingen bevægelse — lyset slukker automatisk om ${mm}m ${String(ss).padStart(2, "0")}s.`;
    insightTone = "lit";
  } else if (opt?.outputW > 0) {
    insight = `Radiatoren varmer med ca. ${formatWatts(opt.outputW)} (${opt.valve ?? 0} % ventilåbning).`;
    insightTone = "heat";
  } else if (floorHeating?.active) {
    insight = `${floorHeating.label} varmer aktivt${Number.isFinite(floorHeating.temp) ? ` (retur ${formatTemp(floorHeating.temp)}°)` : ""}.`;
    insightTone = "heat";
  } else if (outdoorWeather) {
    insight = `${observedWeather && !DEAD_STATES.has(observedWeather) ? observedWeather : outdoorWeather.label}${Number.isFinite(outdoorWeather.wind) ? ` · vind ${Math.round(outdoorWeather.wind)} km/t` : ""}.`;
    insightTone = "info";
  } else if (presenceAgo) {
    insight = `Stille i rummet · sidst aktivitet for ${presenceAgo} siden.`;
    insightTone = "calm";
  }

  // Concise, non-redundant subtitle on card (never duplicates dimmer % or VP nerd-row!)
  let subtitle = "Roligt";
  let subtitleTone = "calm";
  if (criticalItems.length) {
    subtitle = criticalItems[0].label || "Alarm";
    subtitleTone = "danger";
  } else if (unlockedLocks.length) {
    subtitle = `${unlockedLocks[0].name} ulåst`;
    subtitleTone = "danger";
  } else if (isOpen) {
    const oName = openItems.length === 1
      ? niceName(openItems[0].entity, hass, openItems[0].label || openItems[0].name)
      : `${openItems.length} åbninger`;
    subtitle = openItems.length === 1 ? `${oName} åben` : oName;
    subtitleTone = "warn";
  } else if (oven?.active) {
    const tPart = oven.temp != null ? ` · ${Math.round(oven.temp)}°` : "";
    subtitle = `${oven.name}${tPart}${oven.timerText ? ` · ${oven.timerText}` : ""}`;
    subtitleTone = "heat";
  } else if (vacuum?.active) {
    subtitle = `${vacuum.name} · ${vacuum.label}`;
    subtitleTone = "live";
  } else if (activeAppliances.length) {
    const a = activeAppliances[0];
    subtitle = a.done ? `${a.name} · Færdig` : (a.remaining ? `${a.name} · ${a.remaining}` : `${a.name} kører`);
    subtitleTone = "live";
  } else if (hasFire) {
    subtitle = "Brændeovn tændt";
    subtitleTone = "heat";
  } else if (fan?.on) {
    subtitle = fan.preset ? `Blæser · ${fan.preset}` : (fan.pct != null ? `Blæser · ${fan.pct}%` : "Blæser kører");
    subtitleTone = "live";
  } else if (occupied) {
    subtitle = "I rummet";
    subtitleTone = "live";
  } else if (outdoorWeather) {
    subtitle = observedWeather && !DEAD_STATES.has(observedWeather) ? observedWeather : outdoorWeather.label;
    subtitleTone = "weather";
  } else if (presenceAgo) {
    subtitle = `Sidst for ${presenceAgo}`;
    subtitleTone = "calm";
  }

  const hasAlarm = criticalItems.length > 0 || unlockedLocks.length > 0 || deadImportant.length > 0 || Boolean(vacuum?.error);
  const isRunning = activeAppliances.length > 0 || activeMedia.length > 0 || Boolean(gaming?.on) || Boolean(fan?.on) || Boolean(vacuum?.active) || Boolean(oven?.active) || hasFire || activeSpecials.length > 0 || Boolean(ac?.active);

  return {
    id: room.key || room.popup || room.name,
    name: room.name || "Rum",
    icon: room.icon || "mdi:home-outline",
    popup: room.popup || "",
    outdoor: Boolean(room.outdoor),
    temp,
    humidity,
    comfortTemp,
    targetTemp,
    hvacAction,
    hvacMode,
    isHeating,
    isCooling,
    ac,
    opt,
    floorHeating,
    mould,
    primaryLightId: primaryLightId || lightIds[0] || "",
    individualLights,
    anyLightOn,
    litCount,
    totalLights,
    masterBrightness,
    masterRgb,
    zones,
    zoneRgb,
    thermal,
    occupied,
    presenceAgo,
    isOpen,
    openItems,
    lockItems,
    unlockedLocks,
    aq,
    co2Val,
    pm25Val,
    co2Level,
    pm25Level,
    airWarn,
    luxStatus,
    offCountdownSec,
    alBrightness,
    profileCurrent,
    profileCurrentLabel,
    profileOptions,
    defaultProfile,
    profileNonDefault,
    roomOffAction,
    roomResetAction,
    needsReset,
    automationOff,
    overrideOn,
    timerActive,
    ambientOn,
    appliances,
    activeAppliances,
    mediaDevices,
    activeMedia,
    activeTv,
    activeMusic,
    isMusicPlaying,
    gaming,
    workstation,
    fan,
    vacuum,
    oven,
    specials,
    activeSpecials,
    batteries,
    lowBatteries,
    deadImportant,
    outdoorWeather,
    rainToday,
    christmasLightsOn,
    facadeLevel,
    ev,
    pool,
    telemetry,
    badges,
    chips: badges, // alias for backward test compatibility
    insight,
    insightTone,
    subtitle,
    subtitleTone,
    hasAlarm,
    isRunning,
    hasFire,
  };
}

export function summarizeHouse(evaluatedRooms) {
  const indoorTemps = evaluatedRooms.filter((r) => !r.outdoor && Number.isFinite(r.temp)).map((r) => r.temp);
  const avgTemp = indoorTemps.length ? indoorTemps.reduce((a, b) => a + b, 0) / indoorTemps.length : NaN;
  const occupiedCount = evaluatedRooms.filter((r) => r.occupied).length;
  const litCount = evaluatedRooms.filter((r) => r.anyLightOn).length;
  const openCount = evaluatedRooms.filter((r) => r.isOpen || r.unlockedLocks.length > 0).length;
  const runningCount = evaluatedRooms.filter((r) => r.isRunning).length;
  const alarmCount = evaluatedRooms.filter((r) => r.hasAlarm).length;

  // Deduplicate shared heat pumps (e.g. Stuen + Spisestuen share climate.varmepumpe_stuen)
  const seenAc = new Set();
  let acActiveCount = 0;
  let acPowerW = 0;
  let totalHeatW = 0;
  for (const r of evaluatedRooms) {
    if (r.opt?.outputW > 0) totalHeatW += r.opt.outputW;
    if (r.ac && !seenAc.has(r.ac.climate)) {
      seenAc.add(r.ac.climate);
      if (r.ac.active) acActiveCount += 1;
      if (Number.isFinite(r.ac.inputW) && r.ac.inputW > 0) acPowerW += r.ac.inputW;
      if (r.ac.active && Number.isFinite(r.ac.outputW) && r.ac.outputW > 0) totalHeatW += r.ac.outputW;
    }
  }

  return { avgTemp, occupiedCount, litCount, openCount, runningCount, alarmCount, acActiveCount, acPowerW, totalHeatW };
}

export { AIR_COLORS };
