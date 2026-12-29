// The front page's compact charge sheet (src/shared/ev-charge-sheet.js): Lad nu / Stop / plans take two taps, an
// EV Ledger hold asks first, and the savings line. By Claude AI.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const filename = new URL("../src/shared/ev-charge-sheet.js", import.meta.url);
const words = await readFile(new URL("../src/shared/ev-words.js", import.meta.url), "utf8");
const source = `${words}\n${(await readFile(filename, "utf8")).replace(/^import .*$/gm, "")}`.replace(/^export /gm, "");
const registry = new Map();
const timers = [];
class HTMLElement { dispatchEvent() { return true; } }
const context = {
  HTMLElement, CustomEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
  customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
  Intl, Date, Promise,
};
vm.runInNewContext(`${source}\nObject.assign(this, { sheetLimit, sheetSaving, sheetHoldInfo, sheetHoldLine, sheetHoldAsk, sheetIds, sheetConfig, sheetWhen, sheetModeLabel });`, context, { filename: filename.pathname });
const { sheetLimit, sheetSaving, sheetHoldInfo, sheetHoldLine, sheetHoldAsk, sheetIds, sheetConfig, sheetWhen } = context;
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
assert.equal(sheetHoldLine(hold), "Lad nu gælder, til bilen tages fra · derefter Smart");
const ask = sheetHoldAsk(hold, "fixed");
assert.equal(ask.ask, "Vil du stoppe og lade EV Ledger styre efter Fast tid?");
assert.equal(ask.no, "Nej, fortsæt ladningen");
assert.equal(sheetHoldInfo({ manual_hold: null }), null);
assert.equal(sheetHoldAsk(sheetHoldInfo({ manual_hold: "off" }), "smart").ask, "Vil du lade EV Ledger styre efter Smart i stedet?");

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
// Lad nu when the select already says so: two taps and it is sent (that press clears a failed start).
t = make(base({}, "now"));
t.card.press("now"); assert.equal(t.calls.length, 0);
t.card.press("now");
assert.equal(t.calls[0][2].option, "now");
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
assert.match(t.card._r.ask.innerHTML, /Vil du stoppe og lade EV Ledger styre efter Smart\?/);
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
assert.match(t.card._r.ask.innerHTML, /Vil du stoppe ladningen\?/);
assert.equal(t.card.escape(), true);
assert.equal(t.calls.length, 0);
assert.equal(t.card.escape(), false);

// --- price limit question (EV Ledger "Vent over prisgrænsen", as th-tesla-dashboard-card) ---
const tomorrow = new Date(2026, 11, 5, 1, 45).getTime();
const limA = { above_limit_kwh: 22, limit_soc: 65, price_limit: 2, limit_ask: true, limit_saving: 18.2, limit_cheaper: [{ start: new Date(tomorrow).toISOString(), saving: 18, kind: "night" }] };
let L = sheetLimit(limA, { soc: 40, mode: "smart", wait: "off", limit: "on", now: evening });
assert.equal(L.text, `Lad til 65 % nu for højst 2,00 kr/kWh, og vent med de sidste 22 kWh til ${sheetWhen(tomorrow, evening)} – sparer ca. 18 kr.`);
assert.equal(L.waiting, false);
L = sheetLimit(limA, { soc: 40, mode: "smart", wait: "on", limit: "on", now: evening });
assert.equal(L.head, "Venter med resten");
assert.match(L.text, /^Lader til 65 % nu og tager de sidste 22 kWh /);
assert.match(sheetLimit({ ...limA, limit_soc: 40 }, { soc: 40, mode: "smart", wait: "off", now: evening }).text, /^Lad ikke nu, og vent/);
assert.equal(sheetLimit({ ...limA, limit_ask: false }, { soc: 40, mode: "smart", wait: "off", now: evening }), null, "EV Ledger does not ask");
assert.equal(sheetLimit({ ...limA, above_limit_kwh: 0.2 }, { soc: 40, mode: "smart", wait: "off", now: evening }), null, "nothing above the limit");
assert.equal(sheetLimit(limA, { soc: 40, mode: "fixed", wait: "off", now: evening }), null, "only on Billigst");
assert.equal(sheetLimit(limA, { soc: 40, mode: "smart", wait: "", now: evening }), null, "no wait switch");
assert.equal(sheetLimit(limA, { soc: 40, mode: "smart", wait: "off", limit: "off", now: evening }), null, "price limit off");

// --- quick choices: wait with the rest, cheaper day, charge limit, Klar kl. ---
const quick = (wait = "off", extra = {}) => ({ ...base(), "switch.car_wait_above_the_price_limit": s(wait), "switch.car_wait_for_a_cheaper_day": s("off"),
  "number.car_target_soc": s(80, { min: 50, max: 100, step: 1 }), "time.car_ready_by": s("07:00:00"), "switch.car_week_plan": s("off"), ...extra });
// "Vent med resten": first tap arms, the second turns the switch on.
t = make(quick("off"));
t.card.chooseWait(true);
assert.equal(t.calls.length, 0, "first tap only arms");
assert.equal(t.card._armed, "wait:true");
t.card.chooseWait(true);
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["switch", "turn_on", { entity_id: "switch.car_wait_above_the_price_limit" }]]);
// "Følg planen igen" while waiting: two taps turn it off; a tap on "Ja" in between does not count.
t = make(quick("on"));
t.card.chooseWait(false); t.card.chooseWait(true);
assert.equal(t.calls.length, 0, "Ja is chosen already: nothing");
t.card.chooseWait(false); t.card.chooseWait(false);
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["switch", "turn_off", { entity_id: "switch.car_wait_above_the_price_limit" }]]);
// Waits already: "Ja" sends nothing.
t = make(quick("on"));
t.card.chooseWait(true); t.card.chooseWait(true);
assert.equal(t.calls.length, 0);
// Vent på billigere dag: turning it on is an active choice – the first tap only arms, the second sends.
t = make(quick());
t.card.toggleCheapDay();
assert.equal(t.calls.length, 0);
t.card.toggleCheapDay();
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["switch", "toggle", { entity_id: "switch.car_wait_for_a_cheaper_day" }]]);
// Charge limit −/+: only a value to confirm; Gem sends it, Fortryd nothing.
t = make(quick());
t.card.stepTarget(1); t.card.stepTarget(1);
assert.equal(t.calls.length, 0, "−/+ only changes the value to confirm");
assert.equal(t.card._tgtPending, 90);
t.card.saveTarget();
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["number", "set_value", { entity_id: "number.car_target_soc", value: 90 }]]);
t = make(quick());
t.card.stepTarget(-1); t.card.undoTarget(); t.card.saveTarget();
assert.equal(t.calls.length, 0, "Fortryd sends nothing");
t = make(quick("off", { "number.car_target_soc": s(100, { min: 50, max: 100 }) }));
t.card.stepTarget(1);
assert.equal(t.card._tgtPending, null, "not above the max");
// Klar kl.: closes the sheet and opens Home Assistant's dialog for the ready-by time.
t = make(quick());
const events = []; t.card.dispatchEvent = (e) => { events.push(e); return true; };
t.card.openReady();
assert.deepEqual(events.map((e) => e.type), ["tesla-popup-close", "hass-more-info"]);
assert.equal(events[1].detail.entityId, "time.car_ready_by");

// --- "Vent og spar" from Lad nu, and "Lad som før" back to exactly what it replaced ---
t = make({ "select.car_charge_mode": s("now", { options: ["smart", "fixed", "now", "off"], default_mode: "fixed" }), "sensor.car_charge_status": s("charging") });
t.card.saveWait();
assert.equal(t.calls.length, 0, "first tap only arms");
assert.equal(t.card._armed, "save");
t.card.saveWait();
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["select", "select_option", { entity_id: "select.car_charge_mode", option: "fixed" }]]);
assert.deepEqual({ ...t.card._undo }, { mode: "now", to: "fixed" });
t.card._busy = null;
t.card.hass = { ...t.card.hass, states: { ...t.card.hass.states, "select.car_charge_mode": s("fixed", { options: ["smart", "fixed", "now", "off"] }) } };
t.card.undoWait();
assert.equal(t.calls.length, 1, "undo arms first");
t.card.undoWait();
assert.deepEqual(JSON.parse(JSON.stringify(t.calls[1])), ["select", "select_option", { entity_id: "select.car_charge_mode", option: "now" }]);
assert.equal(t.card._undo, null);
// With a Lad nu hold: back to the hold's return plan, after the hold question.
t = make(base(held, "now"));
t.card.saveWait();
assert.equal(t.card._r.ask.hidden, false, "the hold asks");
t.card._answer(true);
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["select", "select_option", { entity_id: "select.car_charge_mode", option: "smart" }]]);
assert.equal(t.card._undo.mode, "now");
// Nothing chosen here: no undo.
t = make(base());
t.card.undoWait(); t.card.undoWait();
assert.equal(t.calls.length, 0);
// Price limit: "Lad som før" while waiting is the second tap on turn_off (tested above); cheaper day back = one tap off.
t = make(quick("off", { "switch.car_wait_for_a_cheaper_day": s("on") }));
t.card.toggleCheapDay();
assert.deepEqual(JSON.parse(JSON.stringify(t.calls)), [["switch", "toggle", { entity_id: "switch.car_wait_for_a_cheaper_day" }]]);

// --- not plugged in (Claude AI, 2026-12-11): the plan is only "if you plug it in", never "Lader i nat" ---
{
  const night = new Date(2026, 11, 12, 4, 15).getTime(); const nEnd = new Date(2026, 11, 12, 5, 53).getTime();
  const nowT = new Date(2026, 11, 11, 20, 0).getTime();
  const planSt = s(new Date(night).toISOString(), { blocks: [{ start: new Date(night).toISOString(), end: new Date(nEnd).toISOString() }] });
  const st = (status, plug) => ({ "select.car_charge_mode": s("smart", { options: ["smart", "now", "off"] }), "sensor.car_charge_status": s(status),
    "sensor.car_next_charge_start": planSt, "sensor.car_next_charge_end": s(new Date(nEnd).toISOString()),
    ...(plug ? { "binary_sensor.car_plugged_in": s(plug) } : {}) });
  const tx = (states) => { const { card } = make(states); const m = card._model(nowT); return { m, tx: card._texts(m, nowT) }; };
  // EV Ledger still says waiting_cheap, but the car's own plug sensor is off: the plug sensor wins.
  let r = tx(st("waiting_cheap", "off"));
  assert.equal(r.m.unplugged, true);
  assert.equal(r.tx.chip, "Ikke sat til");
  assert.equal(r.tx.tone, "warn");
  assert.equal(r.tx.big, "Ikke sat til");
  assert.equal(r.tx.sub, `Sæt den til – så lader den ${sheetWhen(night, nowT)}–${new Date(nEnd).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" })} (billigst)`);
  assert.equal(r.m.saving, null, "no savings line while unplugged");
  // EV Ledger Server's not_plugged without any plug sensor.
  assert.equal(tx(st("not_plugged")).tx.chip, "Ikke sat til");
  // Plugged in and planned: "Lader i nat kl. …", and the chip says it waits for cheap power (not a grey "Sat i").
  r = tx(st("waiting_cheap", "on"));
  assert.equal(r.m.unplugged, false);
  assert.equal(r.tx.big, `Lader ${sheetWhen(night, nowT)}`);
  assert.equal(r.tx.chip, "Venter på billig strøm");
  assert.equal(r.tx.tone, "info");
  // The plug sensor says on, even if a stale status says not_plugged: plugged in.
  assert.equal(tx(st("not_plugged", "on")).m.unplugged, false);
  // The card's own plug sensor (config) is used first.
  assert.equal(sheetConfig({ entities: { plugged_in: "binary_sensor.x" } }).plugged, "binary_sensor.x");
  assert.equal(sheetConfig({}, { plugged: "binary_sensor.y" }).plugged, "binary_sensor.y");
}

console.log("ev-charge-sheet: all tests passed");
