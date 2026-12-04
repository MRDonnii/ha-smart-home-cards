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
vm.runInNewContext(source + "\nObject.assign(this, { statusInfo, powerKw, headline, dayPart, stepReady, flipHalf, parseHM, fmtHM });", context, { filename: filename.pathname });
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
// headline: charging with a plan shows when it is full; battery unknown says so in plain words
st = base(); st["sensor.cs"] = s("charging"); st["sensor.w"] = s(7.4, { unit_of_measurement: "kW" });
st["sensor.n"] = s("2026-12-04T19:00:00", { blocks: [{ start: "2026-12-04T19:00:00", end: "2026-12-05T04:30:00" }] });
assert.equal(context.headline({ states: st }, cfg, now).text, "Bilen lader – fuld ca. kl. 04:30");
st = base(); st["sensor.n"] = s("2026-12-05T02:15:00");
assert.equal(context.headline({ states: st }, cfg, now).text, "Sat til – venter på billig strøm");
assert.equal(context.headline({ states: {} }, cfg, now).text, "Bilen er ikke forbundet endnu");
m = make(dead);
assert.match(m.html(), /class="pct">—</, "empty ring shows a dash");
assert.match(m.html(), /Bilen er ikke forbundet endnu/);
assert.match(m.html(), /data-mode="smart"/, "buttons still work without battery data");

// ready-by: words, morning/afternoon toggle, ±30 min, payload, hidden when not configured
for (const [h, w] of [[0, "nat"], [4, "nat"], [5, "morgen"], [8, "morgen"], [9, "formiddag"], [11, "formiddag"], [12, "eftermiddag"], [17, "eftermiddag"], [18, "aften"], [23, "aften"]]) {
  assert.equal(context.dayPart(h), w, `hour ${h}`);
}
assert.equal(context.parseHM("05:00:00"), 300); assert.equal(context.parseHM("unknown"), null); assert.equal(context.fmtHM(1020), "17:00");
assert.equal(context.flipHalf(300, "pm"), 1020); assert.equal(context.flipHalf(1020, "am"), 300);
assert.equal(context.flipHalf(300, "am"), 300); assert.equal(context.flipHalf(1020, "pm"), 1020);
assert.equal(context.stepReady(300, 1), 330); assert.equal(context.stepReady(300, -1), 270);
assert.equal(context.stepReady(315, 1), 330); assert.equal(context.stepReady(315, -1), 300);
assert.equal(context.stepReady(1410, 1), 0); assert.equal(context.stepReady(0, -1), 1410);
const withReady = () => ({ ...base(), "time.rb": s("05:00:00") });
m = make(withReady(), { ready_by: "time.rb" });
assert.match(m.html(), /Klar til/); assert.match(m.html(), /class="big">05:00</); assert.match(m.html(), /class="part">morgen</);
assert.match(m.html(), /Bilen er opladet til <b>kl\. 05:00 om morgenen<\/b>/);
assert.match(m.html(), /data-half="am" class="on"/, "morning active");
m.card._pickHalf("pm");
assert.equal(m.calls.length, 0, "ready-by debounced");
assert.match(m.html(), /class="big">17:00</, "shows the new time at once"); assert.match(m.html(), /om eftermiddagen/);
assert.match(m.html(), /data-half="pm" class="on"/);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["time", "set_value", { entity_id: "time.rb", time: "17:00:00" }]]));
assert.match(m.html(), /class="big">17:00</, "sent value stays until Home Assistant reports it");
m.card._pickHalf("am");
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls[1]), JSON.stringify(["time", "set_value", { entity_id: "time.rb", time: "05:00:00" }]), "and back to the morning");
m = make(withReady(), { ready_by: "time.rb" });
m.card._stepReady(1); assert.match(m.html(), /class="big">05:30</);
m.card._stepReady(-1); m.card._stepReady(-1); assert.match(m.html(), /class="big">04:30</); assert.match(m.html(), /class="part">nat</);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["time", "set_value", { entity_id: "time.rb", time: "04:30:00" }]]), "one call after the last tap");
m = make(base());
assert.doesNotMatch(m.html(), /Klar til|data-rstep|data-half/, "hidden when ready_by is not set");
m = make({ ...base(), "time.rb": s("unavailable") }, { ready_by: "time.rb" });
assert.match(m.html(), /Klar til/); assert.match(m.html(), /data-rstep="1"[^>]*disabled/);
m.card._pickHalf("pm"); await new Promise((r) => setTimeout(r, 1200)); assert.equal(m.calls.length, 0, "no call without a known time");

// manual: the charger's own app controls it, EV Ledger stands aside
const manualSt = () => ({ ...base(), "select.m": s("manual", { options: ["smart", "now", "off", "manual"] }), "sensor.cs": s("manual") });
m = make(manualSt(), { manual_app: "FusionSolar" });
assert.match(m.html(), /FusionSolar styrer laderen<\/b> – EV Ledger er slået fra/, "banner");
assert.match(m.html(), /class="modes dim"/, "plan buttons dimmed, not hidden"); assert.match(m.html(), /data-mode="now"/);
assert.match(m.html(), /data-ctl="app" class="on"/);
assert.equal(context.headline({ states: manualSt() }, cfg, now).text, "Sat til – lader ikke lige nu");
m.card._pickMode("now");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "now" }]]), "a plan button turns EV Ledger back on");
m = make(manualSt(), { manual_app: "FusionSolar" }); m.card._pickControl("ev");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "smart" }]]));
m = make(base(), { manual_app: "FusionSolar" });
assert.doesNotMatch(m.html(), /EV Ledger er slået fra|modes dim/);
assert.match(m.html(), /Hvem styrer laderen\?/); assert.match(m.html(), /data-ctl="ev" class="on"/);
m.card._pickControl("ev"); assert.equal(m.calls.length, 0, "already on");
m.card._pickControl("app");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "manual" }]]));
assert.match(m.html(), /EV Ledger er slået fra/, "banner at once");
m = make({ ...base(), "select.m": s("smart", { options: ["smart", "now", "off"] }) });
assert.doesNotMatch(m.html(), /Hvem styrer/, "no app choice when the select has no manual option");
m = make(manualSt()); assert.match(m.html(), /Laderens app styrer laderen/, "plain default name");

for (const states of [withReady(), manualSt(), { "time.rb": s("unknown") }]) {
  const h = make(states, { ready_by: "time.rb" }).html().replace(/<style>[\s\S]*?<\/style>/, "");
  assert.doesNotMatch(h, /undefined|NaN|null/);
}
console.log("ha-ev-simple-card tests passed");
