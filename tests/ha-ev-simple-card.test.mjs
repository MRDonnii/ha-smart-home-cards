import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const filename = new URL("../src/cards/ha-ev-simple-card/ha-ev-simple-card.js", import.meta.url);
const source = (await readFile(filename, "utf8")).replace(/^export /gm, "");
const registry = new Map();
class HTMLElement {
  attachShadow() { this.shadowRoot = { innerHTML: "", addEventListener() {} }; }
}
const context = {
  HTMLElement,
  customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  window: { customCards: [] },
  Intl, Date, setTimeout, clearTimeout,
};
vm.runInNewContext(source + "\nthis.statusInfo = statusInfo; this.powerKw = powerKw;", context, { filename: filename.pathname });
const Card = registry.get("ha-ev-simple-card");
assert.ok(Card, "card registers");
assert.equal(context.window.customCards.filter((c) => c.type === "ha-ev-simple-card").length, 1);
assert.equal(Card.getStubConfig().paint, "#ffffff");

const s = (state, attributes = {}) => ({ state: String(state), attributes });
const cfg = {
  battery: "sensor.b", range: "sensor.r", plugged: "binary_sensor.p", charger_power: "sensor.w", session_energy: "sensor.e",
  next_charge_start: "sensor.n", charge_status: "sensor.cs", charge_mode: "select.m", target_soc: "number.t",
  today_energy: "sensor.te", today_cost: "sensor.tc",
};
const base = () => ({
  "sensor.b": s(54), "sensor.r": s(231), "binary_sensor.p": s("on"), "sensor.w": s(0, { unit_of_measurement: "kW" }),
  "sensor.e": s(0), "sensor.n": s("unknown"), "sensor.cs": s("waiting"), "select.m": s("smart"),
  "number.t": s(80, { min: 20, max: 100, step: 5 }), "sensor.te": s(12.3), "sensor.tc": s(14.5),
});
function make(states, extra = {}) {
  const calls = [];
  const card = new Card();
  card.setConfig({ ...cfg, ...extra });
  card.hass = { states, callService: (d, sv, data) => { calls.push([d, sv, data]); return Promise.resolve(); } };
  return { card, calls, html: () => card.shadowRoot.innerHTML };
}
const now = new Date("2026-12-04T20:00:00");
const info = (states) => context.statusInfo({ states }, cfg, now);

// status texts
let st = base(); st["sensor.cs"] = s("charging"); st["sensor.w"] = s(7.4, { unit_of_measurement: "kW" });
assert.equal(info(st).text, "Lader nu · 7,4 kW");
st["sensor.w"] = s(7400, { unit_of_measurement: "W" });
assert.equal(info(st).text, "Lader nu · 7,4 kW");
st = base(); st["binary_sensor.p"] = s("off"); st["sensor.cs"] = s("disconnected");
assert.equal(info(st).text, "Ikke sat til");
st = base(); st["sensor.cs"] = s("done"); assert.equal(info(st).text, "Færdig");
st = base(); st["sensor.n"] = s("2026-12-05T02:15:00");
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter i morgen kl. 02:15)");
st["sensor.n"] = s("2026-12-04T23:30:00");
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter kl. 23:30)");
st["sensor.n"] = s("unknown", { blocks: [{ start: "2026-12-04T22:00:00", end: "2026-12-04T23:00:00", kwh: 7, cost: 5 }] });
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter kl. 22:00)");
st = base(); st["select.m"] = s("off"); assert.equal(info(st).text, "Sat til – lader ikke (stoppet)");

// buttons
let m = make(base());
assert.match(m.html(), /data-mode="smart"/); assert.match(m.html(), /data-mode="now"/); assert.match(m.html(), /data-mode="off"/);
assert.match(m.html(), /class="b smart on"/, "active mode highlighted");
for (const o of ["smart", "now", "off"]) {
  m = make(base()); m.card._pickMode(o);
  assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: o }]]));
  assert.match(m.html(), /✓ Valgt/);
}

// target -/+ clamped, debounced
m = make(base()); m.card._stepTarget(1); m.card._stepTarget(1);
assert.equal(m.calls.length, 0, "debounced");
assert.match(m.html(), />100<small>/);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["number", "set_value", { entity_id: "number.t", value: 100 }]]));
let hi = base(); hi["number.t"] = s(100, { min: 20, max: 100 });
m = make(hi); m.card._stepTarget(1); await new Promise((r) => setTimeout(r, 1200)); assert.equal(m.calls.length, 0, "max clamp");
let lo = base(); lo["number.t"] = s(25, { min: 20, max: 100 });
m = make(lo); m.card._stepTarget(-1); await new Promise((r) => setTimeout(r, 1200));
assert.equal(m.calls[0][2].value, 20, "min clamp");

// missing car
const gone = { "binary_sensor.p": s("on"), "sensor.cs": s("waiting"), "select.m": s("smart"), "number.t": s(80, { min: 20, max: 100 }) };
m = make(gone);
assert.match(m.html(), /Bilen er ikke forbundet endnu/);
const dead = base(); dead["sensor.b"] = s("unavailable"); dead["sensor.r"] = s("unknown");
m = make(dead);
assert.match(m.html(), /Bilen er ikke forbundet endnu/); assert.doesNotMatch(m.html(), /km</);
m = make({}, {}); assert.match(m.html(), /Bilen er ikke forbundet endnu/);
// range / footer optional
m = make(base(), { range: "", today_energy: "", today_cost: "" });
assert.doesNotMatch(m.html(), /km|I dag/);

// no junk strings anywhere
for (const states of [base(), gone, dead, {}]) {
  const h = make(states).html().replace(/<style>[\s\S]*?<\/style>/, "");
  assert.doesNotMatch(h, /undefined|NaN|null/);
}
console.log("ha-ev-simple-card tests passed");
