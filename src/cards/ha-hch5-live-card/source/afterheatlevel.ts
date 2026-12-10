// HAC1 afterheat output level ("Trin"). With the Pi controller (HCH5 Control
// gateway 1.9.0+) the afterheat climate entity carries the actual HAC1 level
// (0..10), the continuous level the Pi wants and a short Danish reason. Older
// integrations have none of these attributes, and the card then shows nothing.
export const AFTERHEAT_LEVEL_MAX = 10;

export interface AfterheatLevel {
  /** HAC1's actual output level, 0..10, or null when unknown. */
  level: number | null;
  /** The continuous level the controller wants, 0..10, or null. */
  wanted: number | null;
  /** Short Danish text from the controller, or null. */
  reason: string | null;
}

// Number(null) is 0, so only real numbers and numeric strings count.
function finite(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const clampLevel = (value: number) => Math.min(AFTERHEAT_LEVEL_MAX, Math.max(0, value));

/** The level block from the climate attributes, or null when there is nothing to show. */
export function afterheatLevelOf(attributes: Record<string, unknown> | undefined): AfterheatLevel | null {
  if (!attributes) return null;
  const level = finite(attributes.hac1_level);
  const wanted = finite(attributes.level_wanted);
  const rawReason = attributes.control_reason;
  const reason = typeof rawReason === "string" && rawReason.trim() !== "" ? rawReason.trim() : null;
  if (level === null && reason === null) return null;
  return {
    level: level === null ? null : clampLevel(Math.round(level)),
    wanted: wanted === null ? null : clampLevel(Math.round(wanted * 10) / 10),
    reason,
  };
}

/** "Trin 3/10", or "Trin —/10" when the level is unknown. */
export function levelLabel(info: AfterheatLevel): string {
  return `Trin ${info.level === null ? "—" : info.level}/${AFTERHEAT_LEVEL_MAX}`;
}

/** "mål 3,4" for the wanted level, or null. */
export function wantedLabel(info: AfterheatLevel): string | null {
  if (info.wanted === null) return null;
  return `mål ${info.wanted.toLocaleString("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}

/** Position on the bar in percent. */
export const levelPercent = (value: number) => (clampLevel(value) / AFTERHEAT_LEVEL_MAX) * 100;

/**
 * Afterheat valve opening in % (0..100, one decimal: the Pi publishes e.g. 14.6). HAC1 drives the valve actuator with
 * 0-10 V, one volt per level, so it is the HAC1 level × 10 (10 % per level).
 * Taken from the valve sensor (entities.afterheat_valve) when it has a value,
 * else the climate's `valve_percent` attribute, else `hac1_level` × 10. The
 * on/off flag "Eftervarme aktiv" says nothing about how far the valve is open.
 */
export function valvePercentOf(sensorValue: unknown, attributes?: Record<string, unknown>): number | null {
  const own = finite(sensorValue) ?? finite(attributes?.valve_percent);
  if (own !== null) return Math.round(Math.min(100, Math.max(0, own)) * 10) / 10;
  const level = finite(attributes?.hac1_level);
  return level === null ? null : Math.round(clampLevel(level)) * 10;
}

/**
 * Who drives the afterheat valve (integration 1.x with gateway 1.14+): the
 * HAC1 controller in whole levels, or a Shelly 0-10 V dimmer via a relay.
 * `controller` is null with older integrations; the card then looks as before.
 */
export type ValveController = "shelly" | "starting" | "hac1";

export interface ValvePulse {
  /** The valve alternates between these two openings, in %. */
  low: number;
  high: number;
  /** Share of the time at `high`, in % (0..100), or null when unknown. */
  duty: number | null;
  /** One pulse period (a short high, then low) in minutes (default 2). */
  periodMin: number;
  /** The same period in seconds (default 120). */
  periodS: number;
}

/**
 * HAC1 drives although a Shelly is set up: the Shelly gave the valve back after
 * a fault. `cooldown` retries soon, `latched` waits for the settings to be saved.
 */
export interface ValveTakeover {
  kind: "cooldown" | "latched" | "hac1";
  /** "HAC1 har overtaget: <why>". */
  text: string;
  /** What happens next, or null. */
  note: string | null;
}

export interface ValveView {
  controller: ValveController | null;
  /** The big number: the "works like" opening while pulsing, else the real opening; null while starting. */
  effective: number | null;
  /** The real opening right now, in %. */
  actual: number | null;
  pulse: ValvePulse | null;
  /** Danish reason from the Shelly controller (shelly/starting only). */
  reason: string | null;
  /** Top of the bar scale: zoomed to 30/40/.. % for the Shelly, 100 % for HAC1. */
  zTop: number;
  /** Set while HAC1 has taken over from a configured Shelly (a warning); null otherwise. */
  takeover: ValveTakeover | null;
  /** The Shelly's relay and link (true/false), null when not reported. */
  relayOk: boolean | null;
  online: boolean | null;
}

const pct = (value: number) => Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
const pctOrNull = (value: unknown) => { const n = finite(value); return n === null ? null : pct(n); };

/** Bar scale top: at least 30 %, room above the highest value, at most 100 %. */
export function zoomTop(effective: number | null, high: number | null = null): number {
  const top = Math.max(effective ?? 0, high ?? 0);
  return Math.min(100, Math.max(30, Math.ceil((top + 5) / 10) * 10));
}

/** Who drives the valve and what to show, from the valve sensor and the climate attributes. */
const textOf = (value: unknown) => typeof value === "string" && value.trim() !== "" ? value.trim() : null;
const boolOf = (value: unknown) => typeof value === "boolean" ? value : null;
/** The gateway's own idle text; says nothing about why HAC1 drives. */
const PLAIN_HAC1_REASON = "HAC1 styrer ventilen";

/** Why HAC1 took over from the Shelly, and what happens next; null when it did not. */
export function valveTakeoverOf(attributes?: Record<string, unknown>): ValveTakeover | null {
  if (attributes?.valve_shelly_configured !== true) return null;
  const rawState = textOf(attributes?.valve_state);
  if (rawState === "shelly" || rawState === "starting") return null;
  const kind: ValveTakeover["kind"] = rawState === "cooldown" || rawState === "latched" ? rawState : "hac1";
  let why = textOf(attributes?.valve_handback_reason);
  if (!why) {
    const reason = textOf(attributes?.valve_reason);
    // The gateway's own sentence around the reason: "Slået fra til næste gem: X", "X · HAC1 styrer 4 min endnu".
    why = reason === null || reason === PLAIN_HAC1_REASON ? null
      : reason.replace(/^Slået fra til næste gem:\s*/, "").replace(/\s*·\s*HAC1 styrer \d+ min endnu$/, "") || null;
  }
  const text = why ? `HAC1 har overtaget: ${why}` : "HAC1 har overtaget ventilen";
  const retry = finite(attributes?.valve_retry_seconds);
  const note = kind === "latched" ? "Slået fra indtil indstillingerne gemmes igen"
    : kind === "cooldown" ? (retry !== null && retry >= 90 ? `Shelly'en prøver igen om ca. ${Math.ceil(retry / 60)} min` : "Shelly'en prøver igen om lidt")
    : null;
  return { kind, text, note };
}

export function valveViewOf(sensorValue: unknown, attributes?: Record<string, unknown>): ValveView {
  const actual = valvePercentOf(sensorValue, attributes);
  const raw = attributes?.valve_controller;
  const link = { relayOk: boolOf(attributes?.valve_relay_ok), online: boolOf(attributes?.valve_shelly_online) };
  if (typeof raw !== "string" || raw.trim() === "") return { controller: null, effective: null, actual, pulse: null, reason: null, zTop: 100, takeover: null, relayOk: null, online: null };
  const controller: ValveController = raw === "shelly" || raw === "starting" ? raw : "hac1";
  const rawReason = attributes?.valve_reason;
  const reason = controller !== "hac1" && typeof rawReason === "string" && rawReason.trim() !== "" ? rawReason.trim() : null;
  if (controller === "hac1") return { controller, effective: actual, actual, pulse: null, reason: null, zTop: 100, takeover: valveTakeoverOf(attributes), ...link };
  // While the Shelly drives, never fall back to HAC1's level × 10: that is not the valve's opening then.
  const shellyActual = pctOrNull(sensorValue) ?? pctOrNull(attributes?.valve_percent);
  if (controller === "starting") return { controller, effective: null, actual: shellyActual, pulse: null, reason, zTop: zoomTop(null), takeover: null, ...link };
  const equivalent = pctOrNull(attributes?.valve_equivalent_percent) ?? pctOrNull(attributes?.valve_effective_percent);
  const low = pctOrNull(attributes?.valve_pulse_low_percent);
  const high = pctOrNull(attributes?.valve_pulse_high_percent);
  let pulse: ValvePulse | null = null;
  if (attributes?.valve_pulse_active === true && equivalent !== null && low !== null && high !== null) {
    // Percent 0..100 from the integration (0.5 is 0.5 %, not half the time).
    const duty = finite(attributes?.valve_pulse_duty);
    const period = finite(attributes?.valve_pulse_period_s);
    const periodS = period !== null && period > 0 ? Math.round(period) : 120;
    pulse = {
      low: Math.min(low, high), high: Math.max(low, high),
      duty: duty === null ? null : Math.round(Math.min(100, Math.max(0, duty))),
      periodMin: Math.round((periodS / 60) * 10) / 10,
      periodS,
    };
  }
  const effective = pulse ? equivalent : shellyActual ?? pctOrNull(attributes?.valve_effective_percent);
  return { controller, effective, actual: shellyActual, pulse, reason, zTop: zoomTop(effective, pulse?.high ?? null), takeover: null, ...link };
}

/** "12,1" for a percentage; whole numbers without decimals ("11"). */
export const formatShortPercent = (value: number) => Number.isInteger(value) ? String(value) : formatValvePercent(value);
/** "hvert 2. minut", "hvert minut", "hvert 90. sekund" (like the gateway). */
export function formatEvery(periodS: number): string {
  if (periodS === 60) return "hvert minut";
  return periodS % 60 === 0 ? `hvert ${periodS / 60}. minut` : `hvert ${periodS}. sekund`;
}

/** Length of the short high pulse: "ca. 27 sek." or "ca. 1,5 min"; null without a duty. */
export function pulseLength(pulse: ValvePulse): string | null {
  if (pulse.duty === null) return null;
  const seconds = Math.round((pulse.duty / 100) * pulse.periodS);
  if (seconds < 90) return `ca. ${seconds} sek.`;
  const minutes = Math.round((seconds / 60) * 10) / 10;
  return `ca. ${Number.isInteger(minutes) ? minutes : String(minutes).replace(".", ",")} min`;
}

export interface ValveDetail {
  label: string;
  value: string;
  /** "bad" marks a fault (relay or link); "wide" takes a full row (the reason). */
  tone?: "bad" | "wide";
}

/**
 * The detailed Shelly view: exactly what the Shelly does now. Shown by itself
 * whenever the Shelly drives (or takes over); null while HAC1 drives.
 */
export function valveDetails(view: ValveView): ValveDetail[] | null {
  if (!shellyDrives(view)) return null;
  const rows: ValveDetail[] = [];
  const pct = (value: number) => `${formatValvePercent(value)} %`;
  const { pulse } = view;
  if (pulse && view.effective !== null) {
    rows.push({ label: "Virker som", value: pct(view.effective) });
    if (view.actual !== null) rows.push({ label: "Lige nu", value: pct(view.actual) });
    rows.push({ label: "Varmestød", value: `${formatShortPercent(pulse.low)} % ↔ ${formatShortPercent(pulse.high)} %` });
    const length = pulseLength(pulse);
    rows.push({ label: "Stød", value: `${length ? `${length} ` : ""}${formatEvery(pulse.periodS)}` });
    if (pulse.duty !== null) rows.push({ label: "Åben ekstra", value: `${pulse.duty} % af tiden` });
  } else if (view.controller === "shelly") {
    if (view.actual !== null) rows.push({ label: "Åbning", value: pct(view.actual) });
    rows.push({ label: "Varmestød", value: "Ingen lige nu" });
  }
  if (view.relayOk !== null) rows.push({ label: "Relæ", value: view.relayOk ? "OK" : "Fejl", tone: view.relayOk ? undefined : "bad" });
  if (view.online !== null) rows.push({ label: "Shelly", value: view.online ? "Online" : "Svarer ikke", tone: view.online ? undefined : "bad" });
  if (view.reason) rows.push({ label: "Hvorfor", value: view.reason, tone: "wide" });
  return rows;
}

/** Text of the chip: who drives the valve. */
export function controllerChip(view: ValveView): string | null {
  if (view.takeover) return "HAC1 har overtaget";
  return view.controller === "shelly" ? "Shelly styrer" : view.controller === "starting" ? "Shelly tager over" : view.controller === "hac1" ? "HAC1 styrer" : null;
}

/** The big line: how far the valve is open (or works as being open while pulsing). */
export function valveHeadline(view: ValveView): string {
  if (view.controller === "starting") return "Shelly'en overtager ventilen";
  if (view.effective === null) return "Ventilåbningen er ukendt";
  if (view.pulse) return `Ventilen virker som ${formatValvePercent(view.effective)} % åben`;
  const shown = view.controller === "hac1" && Number.isInteger(view.effective) ? String(view.effective) : formatValvePercent(view.effective);
  return `Ventilen er ${shown} % åben`;
}

/** The plain explanation under the headline, or null. HAC1 keeps its own reason paragraph. */
export function valveSubline(view: ValveView): string | null {
  if (view.controller === "starting") return "Det tager et øjeblik. Ventilen står stille imens.";
  if (view.controller !== "shelly") return null;
  if (view.pulse && view.effective !== null) {
    const { low, high, periodS } = view.pulse;
    return `Korte varmestød: den står på ${formatShortPercent(low)} % og åbner kort til ${formatShortPercent(high)} % ${formatEvery(periodS)}. Det er helt normalt og giver samme varme som ${formatValvePercent(view.effective)} %.`;
  }
  // The reason is in the details below.
  return null;
}

/** One-line legend under the bar while pulsing, or null. */
export function valveLegend(view: ValveView): string | null {
  if (!view.pulse || view.effective === null) return null;
  const now = view.actual === null ? "" : ` · ● lige nu ${formatShortPercent(view.actual)} %`;
  return `▮ virker som ${formatValvePercent(view.effective)} % · ▨ skifter ${formatShortPercent(view.pulse.low)}–${formatShortPercent(view.pulse.high)} %${now}`;
}

/** True when the Shelly drives (or is taking over): no HAC1 level, wanted level or HAC1 texts then. */
export const shellyDrives = (view: ValveView | null | undefined) => view?.controller === "shelly" || view?.controller === "starting";

export interface AfterheatReadbackInput {
  valvePercent: number | null;
  /** HAC1 level 0..10, or null; derived from the valve when only that is known. */
  level: number | null;
  /** The climate's `control_active`: "pi" while the Pi steps HAC1. */
  controlActive?: unknown;
  heating: boolean;
  lockout: boolean;
  /** Who drives the valve; null/undefined keeps the old texts. */
  view?: ValveView | null;
}

/** One decimal with a Danish comma, e.g. 14.6 -> "14,6", 20 -> "20,0". */
export const formatValvePercent = (value: number) => value.toFixed(1).replace(".", ",");

/** Text of the "Ekstern eftervarme" readback: the valve opening and the HAC1 level. */
export function afterheatReadback({ valvePercent, level, controlActive, heating, lockout, view = null }: AfterheatReadbackInput): { value: string; note: string } {
  if (view?.controller === "starting") return { value: "Ventilåbning –", note: "Shelly tager over" };
  if (view?.controller === "shelly") {
    const shown = view.effective ?? valvePercent;
    const value = shown === null ? "Ventilåbning –"
      : view.pulse ? `Virker som ${formatValvePercent(shown)} % (varmestød)` : `Ventilåbning ${formatValvePercent(shown)} %`;
    return { value, note: "Shelly styrer" };
  }
  const value = valvePercent !== null ? `Ventilåbning ${formatValvePercent(valvePercent)} %` : heating ? "Aktiv" : lockout ? "Spærret" : "Ikke aktiv";
  const step = level !== null ? clampLevel(Math.round(level)) : valvePercent !== null ? Math.round(valvePercent / 10) : null;
  const note = lockout ? "Sommerstop: ude ≥ 15 °C"
    : step !== null ? `HAC1 trin ${step}/${AFTERHEAT_LEVEL_MAX}${view?.takeover ? " · HAC1 har overtaget" : controlActive === "pi" ? " · Pi styrer" : view?.controller === "hac1" ? " · HAC1 styrer" : ""}`
    // Older integrations without the level: HAC1 regulates itself from the setpoint.
    : "Kun setpunkt styres";
  return { value, note };
}

/**
 * The valve sensor: the configured `afterheat_valve`, else found next to the
 * device's other afterheat entities (same prefix, suffix "_eftervarme_ventil"
 * or "_afterheat_valve"). Returns the entity id, or null when there is none.
 */
export function resolveValveEntity(entities: Record<string, string>, states: Record<string, unknown>): string | null {
  if (entities.afterheat_valve) return entities.afterheat_valve;
  for (const id of Object.values(entities)) {
    const match = /^[a-z_]+\.(.+?)_(eftervarme|afterheat)(?:_[a-z0-9_]+)?$/.exec(id);
    if (!match) continue;
    for (const suffix of ["eftervarme_ventil", "afterheat_valve"]) {
      const candidate = `sensor.${match[1]}_${suffix}`;
      if (candidate in states) return candidate;
    }
  }
  return null;
}
