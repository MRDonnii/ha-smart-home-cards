// appliances-model.js — Pure data model, entity resolver, phase/curve parser and WashData WebSocket bridge.
// Shared across ha-appliances-card, ha-appliance-machine-card and ha-appliances-overview-card.

const DEAD = new Set(["", "unknown", "unavailable", "none", "null", "ikke tilgængelig", "nan"]);
const ACTIVE_STATES = new Set([
  "running", "on", "washing", "drying", "cleaning", "in_progress",
  "heating", "rinsing", "spinning", "starting", "cooling", "anti_wrinkle",
]);
const DONE_STATES = new Set(["finished", "done", "complete", "completed", "færdig", "ready_to_unload", "unloaded_pending"]);
const PAUSED_STATES = new Set(["paused", "pause"]);
const DELAY_STATES = new Set(["delayed", "delay", "scheduled", "waiting"]);
const ERROR_TOKENS = ["error", "fejl", "fault", "alarm", "stuck"];

export const DEFAULT_ACCENTS = {
  washer: "#4ea1ff",
  dryer: "#f29d4b",
  dishwasher: "#2fd1b5",
  generic: "#e8c37e",
};

export const DEFAULT_ICONS = {
  washer: "mdi:washing-machine",
  dryer: "mdi:tumble-dryer",
  dishwasher: "mdi:dishwasher",
  generic: "mdi:power-plug-outline",
};

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function parseNum(v) {
  if (v === null || v === undefined || v === "") return NaN;
  const n = Number.parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function cleanText(v, fallback = "—") {
  if (v === null || v === undefined) return fallback;
  const s = String(v).trim();
  const low = s.toLowerCase();
  if (!s || DEAD.has(low) || low === "off") return fallback;
  return s;
}

export function isAvailable(hass, entityId) {
  if (!entityId) return false;
  const st = hass?.states?.[entityId];
  if (!st) return false;
  const low = String(st.state ?? "").trim().toLowerCase();
  return low !== "unavailable" && low !== "unknown";
}

export function formatPower(w) {
  if (!Number.isFinite(w) || w <= 0) return "0 W";
  if (w < 10) return `${w.toLocaleString("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} W`;
  return `${Math.round(w).toLocaleString("da-DK")} W`;
}

export function formatKwh(kwh) {
  if (!Number.isFinite(kwh)) return "—";
  const d = kwh >= 100 ? 0 : kwh >= 10 ? 1 : 2;
  return `${kwh.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d })} kWh`;
}

export function formatKr(kr) {
  if (!Number.isFinite(kr)) return "—";
  return `${kr.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr`;
}

export function formatDurationSeconds(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  return formatDurationMinutes(Math.round(sec / 60));
}

export function formatDurationMinutes(raw) {
  if (raw === null || raw === undefined) return "—";
  const s = String(raw).trim();
  if (!s || DEAD.has(s.toLowerCase())) return "—";
  if (/[:a-z]/i.test(s) && !/^\d+([.,]\d+)?$/.test(s)) return s;
  const mins = Math.round(parseNum(s));
  if (!Number.isFinite(mins) || mins <= 0) return "—";
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} t ${m} min` : `${h} t`;
  }
  return `${mins} min`;
}

export function formatClockShort(raw) {
  const s = cleanText(raw, "");
  if (!s) return "";
  const m = s.match(/(\d{1,2}:\d{2})/);
  return m ? m[1] : s;
}

export function formatRelativeTime(isoOrDate, now = Date.now()) {
  if (!isoOrDate) return "";
  const s = String(isoOrDate).trim();
  if (!s || DEAD.has(s.toLowerCase())) return "";
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? s.replace(" ", "T") : s;
  const ts = Date.parse(normalized);
  if (!Number.isFinite(ts)) return "";
  const diff = now - ts;
  if (diff < 0) return "";
  const mins = Math.round(diff / 60000);
  if (mins < 2) return "lige nu";
  if (mins < 60) return `for ${mins} min siden`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `for ${hours} t siden`;
  const days = Math.round(hours / 24);
  return days === 1 ? "i går" : `for ${days} dage siden`;
}

export function formatShortDate(iso) {
  if (!iso) return "—";
  const ts = Date.parse(String(iso));
  if (!Number.isFinite(ts)) return String(iso).slice(0, 16);
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm} ${hh}:${mi}`;
}

export function inferKind(item) {
  const explicit = String(item?.kind || item?.type || "").toLowerCase();
  if (["washer", "dryer", "dishwasher", "generic"].includes(explicit)) return explicit;
  const hint = `${item?.icon || ""} ${item?.name || ""} ${item?.entity || ""}`.toLowerCase();
  if (hint.includes("dryer") || hint.includes("tumbl") || hint.includes("torre") || hint.includes("tørre")) return "dryer";
  if (hint.includes("dish") || hint.includes("opvask")) return "dishwasher";
  if (hint.includes("wash") || hint.includes("vask")) return "washer";
  return "generic";
}

export function translatePhaseLabel(raw) {
  const s = cleanText(raw, "");
  if (!s) return "";
  const low = s.toLowerCase();
  const map = {
    off: "Standby",
    idle: "Standby",
    starting: "Starter",
    running: "Kører",
    manual: "Manuelt valg",
    detecting: "Analyserer",
    "detecting...": "Analyserer…",
    heating: "Opvarmning",
    washing: "Hovedvask",
    "main wash": "Hovedvask",
    prewash: "Forvask",
    "pre-wash": "Forvask",
    rinsing: "Skylning",
    rinse: "Skylning",
    spinning: "Centrifugering",
    spin: "Centrifugering",
    draining: "Tømning",
    drain: "Tømning",
    drying: "Tørring",
    cooling: "Nedkøling",
    "anti-wrinkle": "Anti-krøl",
    anti_wrinkle: "Anti-krøl",
    paused: "Sat på pause",
    finished: "Færdig",
    completed: "Færdig",
  };
  return map[low] || s;
}

export function inferAnimationPhase(kind, mode, powerW, phaseText, progress) {
  if (mode === "done") return "done";
  if (mode === "paused") return "paused";
  if (mode === "delay") return "delay";
  if (mode === "error") return "error";
  if (mode !== "running") return "idle";

  const p = String(phaseText || "").toLowerCase();
  if (kind === "washer") {
    if (p.includes("spin") || p.includes("centrifug") || (progress >= 84 && powerW >= 90 && powerW < 700)) return "spin";
    if (p.includes("heat") || p.includes("varm") || powerW >= 1100) return "heating";
    if (p.includes("rinse") || p.includes("skyl")) return "rinse";
    if (p.includes("drain") || p.includes("tøm")) return "drain";
    return "wash";
  }
  if (kind === "dryer") {
    if (p.includes("cool") || p.includes("køl") || p.includes("wrinkle") || p.includes("krøl") || (progress >= 86 && powerW < 240)) return "cool";
    if (powerW >= 320 || p.includes("heat") || p.includes("dry") || p.includes("tør")) return "drying";
    return "tumble";
  }
  if (kind === "dishwasher") {
    if (p.includes("dry") || p.includes("tør") || (progress >= 78 && powerW < 180)) return "steam";
    if (p.includes("heat") || p.includes("varm") || powerW >= 1100) return "heating";
    return "spray";
  }
  return "active";
}

function readEntity(hass, id) {
  return id ? hass?.states?.[id] : undefined;
}

function readState(hass, id) {
  return id ? hass?.states?.[id]?.state : undefined;
}

function parseReferenceProfile(raw) {
  if (!Array.isArray(raw) || raw.length < 2) return [];
  const pts = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const t = Number(row[0]);
    const w = Number(row[1]);
    if (Number.isFinite(t) && Number.isFinite(w) && t >= 0 && w >= 0) pts.push([t, w]);
  }
  return pts;
}

function parsePhaseRanges(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === "object")
    .map((r) => ({
      name: String(r.name || r.phase || r.label || "").trim(),
      start: Number(r.start_pct ?? r.start ?? r.start_s ?? 0),
      end: Number(r.end_pct ?? r.end ?? r.end_s ?? 100),
      description: String(r.description || ""),
    }))
    .filter((r) => r.name);
}

/** Resolve all live HA states + optional WashData WS snapshot into one clean UI view-model. */
export function resolveApplianceState(hass, item, wsSnap = null, now = Date.now()) {
  const kind = inferKind(item);
  const stateObj = readEntity(hass, item.entity);
  const stateAttrs = stateObj?.attributes || {};
  const progObj = readEntity(hass, item.program_entity);
  const progAttrs = progObj?.attributes || {};
  const statusObj = readEntity(hass, item.status_entity);
  const maintObj = readEntity(hass, item.maintenance_entity);
  const maintAttrs = maintObj?.attributes || {};

  const raw = String(stateObj?.state ?? "").trim().toLowerCase();
  const wsState = String(wsSnap?.device?.detector_state ?? "").trim().toLowerCase();
  const runningFlag = String(readState(hass, item.running_entity) ?? "").toLowerCase() === "on";
  const delayFlag = String(readState(hass, item.delay_entity) ?? "").toLowerCase() === "on";
  const maintFlag =
    String(maintObj?.state ?? "").toLowerCase() === "on" ||
    (Array.isArray(stateAttrs.maintenance_due) && stateAttrs.maintenance_due.length > 0);
  const statusTextRaw = cleanText(statusObj?.state, "");
  const statusLow = statusTextRaw.toLowerCase();

  const powerPrimary = parseNum(readState(hass, item.plug_power_entity));
  const powerSecondary = parseNum(readState(hass, item.power_entity));
  const wsPower = parseNum(wsSnap?.device?.current_power_w);
  const powerW = Number.isFinite(powerPrimary)
    ? powerPrimary
    : Number.isFinite(powerSecondary)
      ? powerSecondary
      : Number.isFinite(wsPower)
        ? wsPower
        : 0;

  let mode = "idle";
  const isActivelyRunning =
    runningFlag ||
    ACTIVE_STATES.has(raw) ||
    ACTIVE_STATES.has(wsState) ||
    statusLow.includes("i gang") ||
    statusLow.includes("kører") ||
    (powerW >= 15 && !DEAD.has(raw));

  if (ERROR_TOKENS.some((t) => raw.includes(t) || statusLow.includes(t))) {
    mode = "error";
  } else if (PAUSED_STATES.has(raw) || wsSnap?.device?.is_user_paused || statusLow.includes("pause")) {
    mode = "paused";
  } else if (DONE_STATES.has(raw) || statusLow.includes("færdig") || statusLow.includes("tøm")) {
    mode = "done";
  } else if (isActivelyRunning) {
    mode = "running";
  } else if (DELAY_STATES.has(raw) || statusLow.includes("udskudt") || statusLow.includes("forsink") || (delayFlag && powerW < 15 && !runningFlag && !ACTIVE_STATES.has(raw))) {
    // Only treat delay_entity as delayed start when the machine is NOT actively running
    // (some templates expose *_active_delay with device_class: running while a cycle runs).
    const delayDevClass = String(readEntity(hass, item.delay_entity)?.attributes?.device_class || "").toLowerCase();
    mode = delayFlag && delayDevClass === "running" && !DELAY_STATES.has(raw) && !statusLow.includes("udskudt") && !statusLow.includes("forsink")
      ? "idle"
      : "delay";
  }

  const programRaw = cleanText(progObj?.state, "") || cleanText(wsSnap?.device?.current_program, "") || cleanText(stateAttrs.current_program_guess, "");
  const isDetecting = programRaw.toLowerCase().includes("detect") || programRaw.toLowerCase() === "starting";
  const program = programRaw
    ? (isDetecting ? "Analyserer program…" : programRaw)
    : "";

  const phaseRaw =
    cleanText(readState(hass, item.phase_entity), "") ||
    cleanText(progAttrs.active_phase, "") ||
    cleanText(stateAttrs.sub_state, "") ||
    cleanText(wsSnap?.device?.sub_state, "");
  const phase = translatePhaseLabel(phaseRaw);

  const progressEntityNum = parseNum(readState(hass, item.progress_entity));
  const wsProgressNum = parseNum(wsSnap?.device?.cycle_progress_pct);
  const rawProgress = Number.isFinite(progressEntityNum) ? progressEntityNum : wsProgressNum;
  const progress =
    mode === "done"
      ? 100
      : Number.isFinite(rawProgress)
        ? Math.max(0, Math.min(100, rawProgress))
        : 0;

  const remainingRaw = readState(hass, item.time_remaining_entity);
  const wsRemS = parseNum(wsSnap?.device?.time_remaining_s);
  const remainingText = cleanText(remainingRaw, "")
    ? formatDurationMinutes(remainingRaw)
    : (Number.isFinite(wsRemS) && wsRemS > 0 ? formatDurationSeconds(wsRemS) : "—");

  const elapsedRaw = readState(hass, item.elapsed_entity);
  const wsElapsedS = parseNum(wsSnap?.powerHistory?.cycle_elapsed_s);
  const elapsedText = cleanText(elapsedRaw, "")
    ? formatDurationMinutes(elapsedRaw)
    : (Number.isFinite(wsElapsedS) && wsElapsedS > 0 ? formatDurationSeconds(wsElapsedS) : "—");

  const durationRaw = readState(hass, item.duration_entity);
  const wsDurS = parseNum(wsSnap?.device?.expected_duration_s ?? wsSnap?.device?.total_duration_s);
  const durationText = cleanText(durationRaw, "")
    ? formatDurationMinutes(durationRaw)
    : (Number.isFinite(wsDurS) && wsDurS > 0 ? formatDurationSeconds(wsDurS) : "—");

  const endTime = formatClockShort(readState(hass, item.end_time_entity));

  const liveCost = parseNum(readState(hass, item.live_cost_entity));
  const remainingCost = parseNum(readState(hass, item.remaining_cost_entity));
  const estimatedCost = parseNum(readState(hass, item.estimated_cost_entity));
  const lastEnergy = parseNum(readState(hass, item.last_energy_entity));
  const totalEnergy = parseNum(readState(hass, item.total_energy_entity));
  const cycleCount = parseNum(readState(hass, item.cycle_count_entity));
  const lastDurationText = formatDurationMinutes(readState(hass, item.last_duration_entity));
  const lastStartRaw = readState(hass, item.last_start_entity) || readState(hass, item.last_finished_entity);
  const lastStartRel = formatRelativeTime(lastStartRaw, now);

  const selectState = readEntity(hass, item.program_select_entity);
  const selectOptions = Array.isArray(selectState?.attributes?.options) ? selectState.attributes.options : [];
  const selectCurrent = cleanText(selectState?.state, "");

  // WashData rich intelligence (from HA attributes + WS)
  const confidenceRaw = parseNum(wsSnap?.matchDebug?.confidence ?? readState(hass, item.confidence_entity));
  const confidencePct = Number.isFinite(confidenceRaw)
    ? Math.round(confidenceRaw <= 1 ? confidenceRaw * 100 : confidenceRaw)
    : null;
  const isAmbiguous = Boolean(
    wsSnap?.matchDebug?.ambiguous ||
    wsSnap?.device?.match_uncertainty ||
    (Array.isArray(wsSnap?.device?.match_choices) && wsSnap.device.match_choices.length > 1)
  );
  const matchChoices = Array.isArray(wsSnap?.device?.match_choices) ? wsSnap.device.match_choices : [];
  const candidates = Array.isArray(wsSnap?.matchDebug?.candidates) ? wsSnap.matchDebug.candidates : [];
  const isManualProgram = Boolean(wsSnap?.device?.manual_program);

  const cycleAnomaly = cleanText(stateAttrs.cycle_anomaly, "");
  const overrunRatio = parseNum(stateAttrs.overrun_ratio);
  const programMismatch = Boolean(stateAttrs.program_mismatch || wsSnap?.device?.program_mismatch);
  const mismatchLooksLike = cleanText(
    stateAttrs.program_mismatch_looks_like || wsSnap?.device?.program_mismatch?.looks_like,
    ""
  );
  const standbyAboveStop = wsSnap?.device?.standby_above_stop || null;
  const envelopePosition = parseNum(stateAttrs.envelope_position ?? wsSnap?.device?.envelope_position);

  const dueTasks = Array.isArray(maintAttrs.due_tasks)
    ? maintAttrs.due_tasks
    : Array.isArray(stateAttrs.maintenance_due)
      ? stateAttrs.maintenance_due
      : [];

  const referenceCurve = parseReferenceProfile(progAttrs.reference_profile);
  const phaseRanges = parsePhaseRanges(progAttrs.phase_ranges);

  const liveCurve = Array.isArray(wsSnap?.powerHistory?.live) ? wsSnap.powerHistory.live : [];
  const suggestions = Array.isArray(wsSnap?.suggestions) ? wsSnap.suggestions : [];
  const suggestionsCount = wsSnap?.device?.suggestions_count ?? suggestions.length;
  const feedbackCount = wsSnap?.device?.feedback_count ?? (Array.isArray(wsSnap?.feedbacks) ? wsSnap.feedbacks.length : 0);
  const recentCycles = Array.isArray(wsSnap?.cycles) ? wsSnap.cycles : [];
  const profiles = Array.isArray(wsSnap?.profiles) ? wsSnap.profiles : [];
  const lastCycleFromWs = recentCycles[0] || null;

  // Estimate live energy in kWh from liveCurve if active
  let liveEnergyKwh = NaN;
  if (mode === "running" && liveCurve.length > 1) {
    let wh = 0;
    for (let i = 1; i < liveCurve.length; i += 1) {
      const dt = Number(liveCurve[i][0]) - Number(liveCurve[i - 1][0]);
      const pAvg = (Number(liveCurve[i][1]) + Number(liveCurve[i - 1][1])) / 2;
      if (dt > 0 && dt < 1800 && Number.isFinite(pAvg)) wh += (dt * pAvg) / 3600;
    }
    if (wh > 0) liveEnergyKwh = wh / 1000;
  }

  const modeLabels = {
    running: phase && phase !== "Kører" && phase !== "Manuelt valg" ? phase : "Kører",
    done: "Færdig · Klar til tømning",
    paused: "Sat på pause",
    delay: "Udskudt start",
    error: "Fejl / kræver opsyn",
    idle: "Standby",
  };

  const animPhase = inferAnimationPhase(kind, mode, powerW, phaseRaw || statusTextRaw, progress);

  return {
    name: item.name || stateAttrs.friendly_name || (kind === "washer" ? "Vaskemaskine" : kind === "dryer" ? "Tørretumbler" : kind === "dishwasher" ? "Opvaskemaskine" : "Hvidevare"),
    subtitle: item.subtitle || item.room || "",
    kind,
    accent: item.accent || DEFAULT_ACCENTS[kind] || DEFAULT_ACCENTS.generic,
    icon: item.icon || DEFAULT_ICONS[kind] || DEFAULT_ICONS.generic,
    mode,
    modeLabel: modeLabels[mode] || "Standby",
    animPhase,
    statusText: statusTextRaw,
    powerW,
    program,
    isDetecting,
    phase,
    progress,
    remainingText,
    elapsedText,
    durationText,
    endTime,
    liveCost,
    remainingCost,
    estimatedCost,
    liveEnergyKwh,
    lastEnergy,
    totalEnergy,
    cycleCount,
    lastDurationText,
    lastStartRel,
    maintenanceDue: maintFlag,
    dueTasks,
    selectOptions,
    selectCurrent,
    canPause: isAvailable(hass, item.pause_entity),
    canResume: isAvailable(hass, item.resume_entity),
    canForceEnd: Boolean(item.force_end_entity && hass?.states?.[item.force_end_entity]),
    canMarkUnloaded: Boolean(item.mark_unloaded_entity && hass?.states?.[item.mark_unloaded_entity]),
    // WashData rich fields
    entryId: wsSnap?.entryId || item.washdata_entry_id || null,
    confidencePct,
    isAmbiguous,
    isManualProgram,
    matchChoices,
    candidates,
    cycleAnomaly,
    overrunRatio,
    programMismatch,
    mismatchLooksLike,
    standbyAboveStop,
    envelopePosition,
    referenceCurve,
    phaseRanges,
    liveCurve,
    expectedDurationS: Number.isFinite(wsDurS) ? wsDurS : 0,
    elapsedS: Number.isFinite(wsElapsedS) ? wsElapsedS : 0,
    suggestions,
    suggestionsCount,
    feedbackCount,
    recentCycles,
    profiles,
    lastCycleFromWs,
    rawItem: item,
  };
}

/** Shared singleton WashData WebSocket bridge with gentle caching & safe fallback when WS is unavailable. */
class WashDataBridge {
  constructor() {
    this._devices = null;
    this._devicesTs = 0;
    this._devicesInFlight = null;
    this._details = new Map(); // entryId -> { ts, powerTs, data, inFlight }
    this._listeners = new Set();
    this._wsSupported = true;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _notify() {
    for (const fn of this._listeners) {
      try { fn(); } catch { /* ignore listener errors */ }
    }
  }

  async _call(hass, payload) {
    if (!hass?.callWS || !this._wsSupported) return null;
    try {
      return await hass.callWS(payload);
    } catch (err) {
      const code = String(err?.code || err?.message || "").toLowerCase();
      if (code.includes("unknown_command")) {
        this._wsSupported = false;
      }
      return null;
    }
  }

  async ensureDevices(hass, force = false) {
    if (!hass?.callWS || !this._wsSupported) return [];
    const now = Date.now();
    if (!force && this._devices && now - this._devicesTs < 20000) return this._devices;
    if (this._devicesInFlight) return this._devicesInFlight;
    this._devicesInFlight = (async () => {
      const res = await this._call(hass, { type: "ha_washdata/get_devices" });
      this._devicesInFlight = null;
      if (res && Array.isArray(res.devices)) {
        this._devices = res.devices;
        this._devicesTs = Date.now();
        this._notify();
      }
      return this._devices || [];
    })();
    return this._devicesInFlight;
  }

  matchEntryId(item) {
    if (item?.washdata_entry_id) return item.washdata_entry_id;
    if (!this._devices || !this._devices.length) return null;
    const plug = String(item?.plug_power_entity || "").toLowerCase();
    const power = String(item?.power_entity || "").toLowerCase();
    const name = String(item?.name || "").toLowerCase();
    const kind = inferKind(item);
    const kindMap = { washer: "washing_machine", dryer: "dryer", dishwasher: "dishwasher" };

    // 1. Exact power_sensor match in options
    for (const d of this._devices) {
      const ps = String(d?.options?.power_sensor || "").toLowerCase();
      if (ps && (ps === plug || ps === power)) return d.entry_id;
    }
    // 2. Title contains name or device_type match
    for (const d of this._devices) {
      const t = String(d?.title || "").toLowerCase();
      if (name && t.includes(name)) return d.entry_id;
    }
    const wantType = kindMap[kind];
    if (wantType) {
      const byType = this._devices.filter((d) => d?.options?.device_type === wantType);
      if (byType.length === 1) return byType[0].entry_id;
    }
    return null;
  }

  getSnapshot(item) {
    const entryId = this.matchEntryId(item);
    if (!entryId) return null;
    const device = (this._devices || []).find((d) => d.entry_id === entryId) || null;
    const det = this._details.get(entryId)?.data || {};
    return { entryId, device, ...det };
  }

  async ensureDetails(hass, item, { wantHeavy = false, force = false } = {}) {
    await this.ensureDevices(hass, force);
    const entryId = this.matchEntryId(item);
    if (!entryId) return null;

    const now = Date.now();
    const rec = this._details.get(entryId) || { ts: 0, heavyTs: 0, data: {}, inFlight: null };
    const device = (this._devices || []).find((d) => d.entry_id === entryId);
    const isRunning = ACTIVE_STATES.has(String(device?.detector_state || "").toLowerCase());
    const powerTtl = isRunning ? 15000 : 90000;
    const heavyTtl = 60000;

    const needLight = force || now - rec.ts > powerTtl;
    const needHeavy = wantHeavy && (force || now - rec.heavyTs > heavyTtl);
    if (!needLight && !needHeavy) return this.getSnapshot(item);
    if (rec.inFlight) return rec.inFlight;

    rec.inFlight = (async () => {
      const calls = [];
      if (needLight) {
        calls.push(
          this._call(hass, { type: "ha_washdata/get_power_history", entry_id: entryId }).then((r) => {
            if (r) rec.data.powerHistory = r;
          }),
          this._call(hass, { type: "ha_washdata/get_match_debug", entry_id: entryId }).then((r) => {
            if (r) rec.data.matchDebug = r;
          })
        );
      }
      if (needHeavy || (!rec.heavyTs && !isRunning)) {
        calls.push(
          this._call(hass, { type: "ha_washdata/get_device_cycles", entry_id: entryId, limit: 10, offset: 0 }).then((r) => {
            if (r && Array.isArray(r.cycles)) rec.data.cycles = r.cycles;
          }),
          this._call(hass, { type: "ha_washdata/get_profiles", entry_id: entryId }).then((r) => {
            if (r && Array.isArray(r.profiles)) rec.data.profiles = r.profiles;
          }),
          this._call(hass, { type: "ha_washdata/get_suggestions", entry_id: entryId }).then((r) => {
            if (r && Array.isArray(r.suggestions)) rec.data.suggestions = r.suggestions;
          }),
          this._call(hass, { type: "ha_washdata/get_feedbacks", entry_id: entryId }).then((r) => {
            if (r && Array.isArray(r.feedbacks)) rec.data.feedbacks = r.feedbacks;
          })
        );
        rec.heavyTs = Date.now();
      }
      await Promise.all(calls);
      rec.ts = Date.now();
      rec.inFlight = null;
      this._details.set(entryId, rec);
      this._notify();
      return this.getSnapshot(item);
    })();
    this._details.set(entryId, rec);
    return rec.inFlight;
  }

  async setProgram(hass, entryId, program) {
    const res = await this._call(hass, { type: "ha_washdata/set_program", entry_id: entryId, program });
    this._devicesTs = 0;
    const rec = this._details.get(entryId);
    if (rec) rec.ts = 0;
    await this.ensureDevices(hass, true);
    return res;
  }

  async labelCycle(hass, entryId, cycleId, profileName) {
    const res = await this._call(hass, {
      type: "ha_washdata/label_cycle",
      entry_id: entryId,
      cycle_id: cycleId,
      profile_name: profileName || null,
    });
    const rec = this._details.get(entryId);
    if (rec) { rec.ts = 0; rec.heavyTs = 0; }
    this._notify();
    return res;
  }

  async applySuggestions(hass, entryId, suggestions) {
    const keys = [];
    const values = {};
    for (const s of suggestions || []) {
      const k = s?.key || s?.option || s?.name;
      if (!k) continue;
      keys.push(k);
      if (s.value !== undefined) values[k] = s.value;
    }
    if (!keys.length) return null;
    const res = await this._call(hass, {
      type: "ha_washdata/apply_suggestions",
      entry_id: entryId,
      keys,
      values,
    });
    this._devicesTs = 0;
    const rec = this._details.get(entryId);
    if (rec) { rec.ts = 0; rec.heavyTs = 0; }
    await this.ensureDevices(hass, true);
    return res;
  }

  async dismissAllFeedbacks(hass, entryId) {
    const res = await this._call(hass, { type: "ha_washdata/dismiss_all_feedbacks", entry_id: entryId });
    this._devicesTs = 0;
    const rec = this._details.get(entryId);
    if (rec) { rec.ts = 0; rec.heavyTs = 0; }
    await this.ensureDevices(hass, true);
    return res;
  }
}

export const washDataBridge = new WashDataBridge();
