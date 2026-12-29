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
