/**
 * EV Ledger's words and the pause/off rule, the same in every card (Claude AI).
 * Home Assistant's select says "off" for Stop; the web app and the API say "pause". Both are Stop.
 */
export const EV_MODE_NAMES = { smart: "Smart", price_cap: "Lad kun under pris", now: "Lad nu", off: "Stop", pause: "Stop", manual: "Styr selv" };
export const evMode = (mode) => (mode === "pause" ? "off" : mode);
/** What a tap on a mode sends: Stop is "off", or "pause" when the select offers that and not "off". */
export const evOption = (mode, options) => {
  if (mode !== "off" && mode !== "pause") return mode;
  return Array.isArray(options) && options.includes("pause") && !options.includes("off") ? "pause" : "off";
};
/** The server's finished sentence about the car or the charger (attribute status_text), or "". */
export const evStatusText = (stateObj) => {
  const text = stateObj?.attributes?.status_text;
  return typeof text === "string" ? text.trim() : "";
};
/** A failed call in plain words, with Home Assistant's own explanation when it gives one. */
export const evErrorText = (err) => {
  const why = err?.message || (typeof err === "string" ? err : "");
  return why ? `Det lykkedes ikke: ${why}` : "Det lykkedes ikke. Prøv igen.";
};
/** True when the car is run by EV Ledger 2.x: one plan, no route adviser and no extra strategies. */
export const evIsV2 = (hass, chargeStatus) => {
  const states = hass?.states || {};
  const version = chargeStatus?.attributes?.server_version || states["update.ev_ledger_server_ev_ledger_server_docker"]?.attributes?.installed_version || "";
  return String(version).startsWith("2.");
};

/** A second identical choice within this time is a double tap and is not sent again. */
export const EV_DOUBLE_TAP_MS = 3000;
export const evDoubleTap = (last, key, now = Date.now()) => !!last && last.key === key && now - last.at < EV_DOUBLE_TAP_MS;
/**
 * The button that is lit, the same in every card. The select can still say Smart or Lad nu while the charging is stopped,
 * so the charge status comes first: "paused" is Stop, and while a guest has the charger nothing is lit.
 */
export const evLit = (mode, statusObj) => {
  if (/Klar til gæst|Gæst lader|gæstens kabel/.test(evStatusText(statusObj))) return "";
  if (statusObj?.state === "paused") return "off";
  return evMode(mode) || "";
};
/**
 * What the Smart button sends: the car's normal mode, "price_cap" when the price limit is on, else "smart". While the
 * price limit's own plan runs, Smart still switches to "smart" (the way to turn the limit off from the card).
 */
export const evSmartMode = (modeObj, statusObj) => {
  const mode = evMode(modeObj?.state);
  const attrs = modeObj?.attributes || {};
  if (mode === "smart" || (Array.isArray(attrs.options) && !attrs.options.includes("price_cap"))) return "smart";
  if (mode === "price_cap") return evLit(mode, statusObj) === "price_cap" ? "smart" : "price_cap";
  return attrs.default_mode === "price_cap" ? "price_cap" : "smart";
};
