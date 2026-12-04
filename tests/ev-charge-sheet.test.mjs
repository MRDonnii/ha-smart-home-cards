// The front page's compact charge sheet (src/shared/ev-charge-sheet.js): Lad nu / Stop / plans take two taps, an
// EV Ledger hold asks first, and the savings line. By Claude AI.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const filename = new URL("../src/shared/ev-charge-sheet.js", import.meta.url);
const source = (await readFile(filename, "utf8")).replace(/^export /gm, "");
const registry = new Map();
const timers = [];
class HTMLElement { dispatchEvent() { return true; } }
const context = {
  HTMLElement, CustomEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
  customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
  Intl, Date, Promise,
};
vm.runInNewContext(`${source}\nObject.assign(this, { sheetSaving, sheetHoldInfo, sheetHoldLine, sheetHoldAsk, sheetIds, sheetConfig, sheetWhen, sheetModeLabel });`, context, { filename: filename.pathname });
const { sheetSaving, sheetHoldInfo, sheetHoldLine, sheetHoldAsk, sheetIds, sheetConfig, sheetWhen } = context;
const Sheet = registry.get("ha-ev-charge-sheet");
assert.ok(Sheet, "sheet registers");

const s = (state, attributes = {}) => ({ state: String(state), attributes });
const H = 3600000;

// --- ids and config ---
assert.equal(sheetIds("select.car_charge_mode").status, "sensor.car_charge_status");
assert.equal(sheetIds("sensor.x"), null);
const conf = sheetConfig({ name: "Bil", smart_charge: "select.car_charge_mode", entities: { battery: "sensor.b", charger_power: "sensor.w" } }, { navigation_path: "/tesla" });
assert.equal(conf.battery, "sensor.b");
assert.equal(conf.power, "sensor.w");
assert.equal(conf.navigation_path, "/tesla");

// --- hold wording (same as th-tesla-dashboard-card) ---
const hold = sheetHoldInfo({ manual_hold: "now", hold_until: "unplug", hold_return_mode: "smart" });
assert.equal(sheetHoldLine(hold), "Lad nu gælder, til bilen tages fra · derefter Billigst");
const ask = sheetHoldAsk(hold, "fixed");
assert.equal(ask.ask, "Vil du stoppe og lade EV Ledger styre efter Fast tid?");
assert.equal(ask.no, "Nej, fortsæt ladningen");
assert.equal(sheetHoldInfo({ manual_hold: null }), null);
assert.equal(sheetHoldAsk(sheetHoldInfo({ manual_hold: "off" }), "smart").ask, "Vil du lade EV Ledger styre efter Billigst i stedet?");

// --- time words ---
const evening = new Date(2026, 11, 4, 21, 0).getTime();
assert.match(sheetWhen(new Date(2026, 11, 5, 1, 45).getTime(), evening), /^i nat kl\. 01.45$/);
assert.match(sheetWhen(new Date(2026, 11, 5, 9, 0).getTime(), evening), /^i morgen kl\./);
assert.match(sheetWhen(new Date(2026, 11, 4, 23, 0).getTime(), evening), /^kl\. 23.00$/);

// --- savings ---
const later = new Date(2026, 11, 5, 1, 45).getTime();
const plan = s("x", { blocks: [{ start: new Date(later).toISOString(), end: new Date(later + 4 * H).toISOString(), kwh: 26, cost: 54 }] });
const costState = s(54, { alternatives: { now: { cost: 72.4 } } });
let sv = sheetSaving({ plan, costState, energy: "26", now: evening, mode: "smart" });
assert.equal(sv.kind, "later");
assert.equal(sv.text, `Venter du til ${sheetWhen(later, evening)}, sparer du ca. 18 kr`);
// Under 2 kr: nothing.
assert.equal(sheetSaving({ plan, costState: s(54, { alternatives: { now: { cost: 55.5 } } }), now: evening, mode: "smart" }), null);
// Lad nu while charging: what the plan would have saved.
sv = sheetSaving({ plan, costState, now: evening, mode: "now", charging: true });
assert.equal(sv.text, "Lader du efter planen i stedet, sparer du ca. 18 kr");
// The plan's window has begun (not later): the price of charging now.
sv = sheetSaving({ plan: s("x", { blocks: [{ start: new Date(evening - H).toISOString(), end: new Date(evening + H).toISOString(), kwh: 26, cost: 54 }] }), costState, now: evening, mode: "smart" });
assert.equal(sv.text, "Lader du nu, koster det ca. 18 kr mere end planen");
// Without EV Ledger's estimate: the price slots over the hours needed (26 kWh at 13 kW = 2 h at 3 kr = 78 kr).
const slots = Array.from({ length: 12 }, (_, i) => ({ t: new Date(evening + i * 15 * 60000).toISOString(), p: 3 }));
sv = sheetSaving({ plan: s("x", { blocks: plan.attributes.blocks, prices: slots }), costState: s(54), now: evening, kw: 13, mode: "smart" });
assert.equal(Math.round(sv.saving), 24);
// The price limit holds kWh back for a cheaper day.
sv = sheetSaving({ plan: s("x", { blocks: plan.attributes.blocks, limit_saving: 20.2, above_limit_kwh: 8, limit_cheaper: [{ start: new Date(later + 24 * H).toISOString(), saving: 20 }] }), costState, now: evening, mode: "smart" });
assert.equal(sv.kind, "wait");
assert.match(sv.text, /^Venter du til .+, sparer du ca\. 20 kr$/);

// --- taps: service calls and confirmations ---
function make(states) {
  const calls = [];
  const card = new Sheet();
  card._render = () => {};
  card._r = { ask: { hidden: true, innerHTML: "", querySelector: () => null } };
  card.setConfig({ name: "Bil", smart_charge: "select.car_charge_mode" });
  card.hass = { states, callService: (d, sv2, data) => { calls.push([d, sv2, data]); return Promise.resolve(); } };
  return { card, calls };
}
const base = (extra = {}, mode = "smart") => ({ "select.car_charge_mode": s(mode, { options: ["smart", "fixed", "now", "off"] }), "sensor.car_charge_status": s("waiting", extra) });

// Lad nu: first tap arms, second sends select now.
let t = make(base());
t.card.press("now");
assert.equal(t.calls.length, 0, "first tap only arms");
assert.equal(t.card._armed, "now");
t.card.press("now");
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["select", "select_option", { entity_id: "select.car_charge_mode", option: "now" }]]);
// Stop needs its own two taps; a tap on Lad nu in between does not count.
t = make(base());
t.card.press("now"); t.card.press("off");
assert.equal(t.calls.length, 0);
t.card.press("off");
assert.equal(t.calls[0][2].option, "off");
// The plan that runs already: nothing.
t = make(base({}, "now"));
t.card.press("now"); t.card.press("now");
assert.equal(t.calls.length, 0);
// Another plan: two taps.
t = make(base());
t.card.choose("fixed");
assert.equal(t.calls.length, 0);
assert.equal(t.card._armed, "mode:fixed");
t.card.choose("fixed");
assert.equal(t.calls[0][2].option, "fixed");
// The arm runs out after a few seconds.
t = make(base());
t.card.choose("fixed");
timers.at(-1).fn();
assert.equal(t.card._armed, null);

// Hold: another plan asks first with the question; "Nej" sends nothing, "Ja" sends at once.
const held = { manual_hold: "now", hold_until: "unplug", hold_return_mode: "smart" };
t = make(base(held, "now"));
t.card.choose("smart");
assert.equal(t.calls.length, 0);
assert.equal(t.card._r.ask.hidden, false);
assert.match(t.card._r.ask.innerHTML, /Vil du stoppe og lade EV Ledger styre efter Billigst\?/);
assert.match(t.card._r.ask.innerHTML, /Nej, fortsæt ladningen/);
t.card._answer(false);
assert.equal(t.calls.length, 0, "Nej sends nothing");
assert.equal(t.card._r.ask.hidden, true);
t.card.choose("smart");
t.card._answer(true);
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["select", "select_option", { entity_id: "select.car_charge_mode", option: "smart" }]]);
// Stop during a Lad nu hold asks too; Escape closes the question, not the sheet.
t = make(base(held, "now"));
t.card.press("off");
assert.match(t.card._r.ask.innerHTML, /Vil du sætte ladningen på pause\?/);
assert.equal(t.card.escape(), true);
assert.equal(t.calls.length, 0);
assert.equal(t.card.escape(), false);

console.log("ev-charge-sheet: all tests passed");
