// th-tesla-front-card: what it shows in each car state, the timeline, and the taps (Lad nu / Stop / Følg planen take two
// taps, an EV Ledger hold asks first, the card never turns the wait switches on). By Claude AI.
import assert from "node:assert/strict";
import path from "node:path";
import vm from "node:vm";
import { build } from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const out = await build({
  stdin: { contents: `export * from "./src/cards/th-tesla-front-card/th-tesla-front-card.js";`, resolveDir: root, loader: "js" },
  bundle: true, write: false, format: "iife", globalName: "TF", platform: "browser", target: ["es2022"],
});
const registry = new Map();
const timers = [];
class HTMLElement { attachShadow() { this.shadowRoot = {}; return this.shadowRoot; } dispatchEvent() { return true; } toggleAttribute() {} }
const context = {
  HTMLElement, CustomEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
  customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
  Intl, Date, Promise, Math, Number, String, Object, Array, Set, Map, JSON, console: { info() {}, log: console.log },
};
vm.runInNewContext(`${out.outputFiles[0].text}\nthis.TF = TF;`, context);
const { tfConfig, tfModel, tfTexts, tfInfo, tfActions, tfTimeline, tfDuration, tfCheapest } = context.TF;
const Card = registry.get("th-tesla-front-card");
assert.ok(Card, "the card registers");

const eqJ = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);
const H = 3600000;
const now = new Date(2026, 11, 4, 22, 0).getTime();
const iso = (t) => new Date(t).toISOString();
const s = (state, attributes = {}) => ({ state: String(state), attributes, last_updated: iso(now) });
const config = {
  name: "Bil", battery: "sensor.car_battery", range: "sensor.car_range", charging: "sensor.car_charging", charger_power: "sensor.car_power",
  energy_added: "sensor.car_added", charge_finish: "sensor.car_finish", plugged: "binary_sensor.car_plugged", location: "device_tracker.car",
  lock: "lock.car", sentry: "switch.car_sentry", inside_temperature: "sensor.car_inside", energy_today: "sensor.car_today", cost_per_km: "sensor.car_km",
  smart_charge: "select.car_charge_mode", navigation_path: "/car",
};
const prices = Array.from({ length: 40 }, (_, i) => ({ t: iso(now + i * 15 * 60000), p: i >= 12 && i < 24 ? 1.2 : 2.6 }));
const blocks = [{ start: iso(now + 3 * H), end: iso(now + 6 * H), kwh: 30, cost: 36 }];
function states(over = {}) {
  const base = {
    "sensor.car_battery": s(40), "sensor.car_range": s(160, { unit_of_measurement: "km" }), "sensor.car_charging": s("stopped"), "sensor.car_power": s(0, { unit_of_measurement: "kW" }),
    "sensor.car_added": s(0), "binary_sensor.car_plugged": s("on"), "device_tracker.car": s("home"), "lock.car": s("locked"), "switch.car_sentry": s("off"),
    "sensor.car_inside": s(4), "sensor.car_today": s(3.2), "sensor.car_km": s(0.42),
    "select.car_charge_mode": s("smart", { options: ["smart", "fixed", "now", "off"], default_mode: "smart" }),
    "sensor.car_charge_status": s("waiting", { manual_hold: null }),
    "sensor.car_next_charge_start": s(iso(now + 3 * H), { blocks, prices, slot_minutes: 15, deadline: iso(now + 9 * H), deadline_target: 80, price_limit: 3 }),
    "sensor.car_next_charge_end": s(iso(now + 6 * H)), "sensor.car_planned_charge_cost": s(36, { alternatives: { now: { cost: 78 } } }),
    "sensor.car_planned_charge_energy": s(30), "sensor.car_plan_target_soc": s(80),
    "switch.car_wait_above_the_price_limit": s("off"), "switch.car_price_limit_in_cheapest": s("on"),
  };
  for (const [k, v] of Object.entries(over)) { if (v === null) delete base[k]; else base[k] = { ...base[k], ...v, attributes: { ...(base[k]?.attributes || {}), ...(v.attributes || {}) } }; }
  return base;
}
const cfg = tfConfig(config);
const view = (st) => { const m = tfModel({ states: st }, cfg, now); return { m, t: tfTexts(m, now), info: tfInfo(m), acts: tfActions(m), tl: tfTimeline(m, now) }; };

// --- helpers ---
assert.equal(tfDuration(5 * H + 49 * 60000), "5 t 49 min");
assert.equal(tfDuration(25 * 60000), "25 min");
assert.equal(tfDuration(2 * H), "2 t");
assert.equal(cfg.ids.status, "sensor.car_charge_status");
assert.equal(tfConfig({ battery: "sensor.b", popup: { smart_charge: "select.x_charge_mode", vehicle: { photos: { charging: "/c.webp", cable: { path: "M0 0", width: 1, height: 1 } } } } }).image_charging, "/c.webp");
const cheap = tfCheapest(prices.map((x) => ({ t: Date.parse(x.t), p: x.p })), 15, now, 3);
assert.equal(cheap.t, now + 3 * H, "the cheapest three hours start where the low prices start");

// --- plugged in, waiting for the plan ---
let v = view(states());
assert.equal(v.m.state, "waiting");
assert.equal(v.t.title, "Lader om 3 t");
assert.equal(v.t.chip, "Venter på billig strøm");
assert.equal(v.t.time.label, "Starter");
assert.match(v.t.sub, /160 km · 40 % → 80 %/);
eqJ([...v.acts], ["now", "plan"]);
assert.equal(v.info.tone, "good");
assert.match(v.info.text, /sparer du ca\. 42 kr$/);
assert.ok(v.tl, "a timeline");
assert.equal(v.tl.blocks.length, 1);
assert.equal(v.tl.bars.filter((b) => b.cls.includes("on")).length, 12, "the 12 slots in the block are lit");
assert.ok(v.tl.ready && v.tl.ready.label === `klar ${new Date(now + 9 * H).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" })}`);
assert.ok(v.tl.now >= 0 && v.tl.now < 5, "the now marker at the start");

// --- charging on the plan ---
v = view(states({ "sensor.car_charge_status": s("charging"), "sensor.car_power": s(10.8, { unit_of_measurement: "kW" }), "sensor.car_added": s(4.2),
  "sensor.car_finish": s(iso(now + 4 * H)), "sensor.car_next_charge_start": { attributes: { blocks: [{ start: iso(now - H), end: iso(now + 4 * H), kwh: 30, cost: 40 }] } } }));
assert.equal(v.m.state, "charging");
assert.equal(v.t.title, "Lader nu");
assert.equal(Math.round(v.t.kw * 10), 108);
assert.equal(v.t.time.label, "Færdig kl.");
assert.equal(v.t.time.sub, "om 4 t");
eqJ([...v.acts], ["off", "plan"]);
assert.match(v.info.text, /^\+4,2 kWh ladet/);
assert.ok(v.tl.blocks[0].run, "the running block flows");
assert.ok(v.tl.bars.some((b) => b.cls.includes("live")), "the slot of now pulses");
// Power in W.
assert.equal(view(states({ "sensor.car_charge_status": s("charging"), "sensor.car_power": s(7400, { unit_of_measurement: "W" }) })).t.kw, 7.4);

// --- Lad nu held by EV Ledger: Stop and Følg planen, the hold line ---
v = view(states({ "select.car_charge_mode": s("now"), "sensor.car_charge_status": s("charging", { manual_hold: "now", hold_until: "unplug", hold_return_mode: "fixed" }),
  "sensor.car_power": s(11, { unit_of_measurement: "kW" }) }));
eqJ([...v.acts], ["off", "follow", "plan"]);
assert.equal(v.m.followTo, "fixed", "Følg planen goes back to the plan from before");
assert.equal(v.info.text, "Lad nu, til bilen tages fra");
assert.equal(v.info.full, "Lad nu gælder, til bilen tages fra · derefter Fast tid");

// --- pause ---
v = view(states({ "select.car_charge_mode": s("off"), "sensor.car_charge_status": s("paused") }));
assert.equal(v.m.state, "paused");
eqJ([...v.acts], ["now", "follow", "plan"]);
assert.equal(v.t.title, "Ladningen holder pause");

// --- the price limit asks: the card points to the sheet, it never answers itself ---
v = view(states({ "sensor.car_next_charge_start": { attributes: { above_limit_kwh: 12, limit_soc: 62, limit_ask: true, limit_saving: 21, limit_cheaper: [{ start: iso(now + 50 * H), saving: 21 }] } } }));
assert.ok(v.m.limit);
assert.equal(v.info.tone, "warn");
assert.equal(v.info.text, "Vent med de sidste 12 kWh? · spar ca. 21 kr");
assert.ok(v.info.sheet, "a tap opens the sheet");

// --- done ---
v = view(states({ "sensor.car_charge_status": s("done"), "sensor.car_battery": s(80), "sensor.car_next_charge_start": { attributes: { blocks: [] } } }));
assert.equal(v.m.state, "done");
assert.equal(v.t.title, "Fyldt til 80 %");
assert.equal(v.t.time.label, "Klar kl.");
eqJ([...v.acts], ["plan"]);

// --- unplugged at home: the cheapest time tonight, no buttons ---
v = view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }) }));
assert.equal(v.m.state, "unplugged");
assert.equal(v.t.title, "Parkeret hjemme");
assert.equal(v.t.time.label, "Billigst");
eqJ([...v.acts], []);
assert.ok(v.tl.cheap, "the cheapest window on the timeline");
assert.equal(view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected"), "sensor.car_battery": s(18) })).t.tone, "crit");

// --- away ---
v = view(states({ "device_tracker.car": s("Arbejde"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { battery_level_estimated: true, battery_level: 37 }) }));
assert.equal(v.m.state, "away");
assert.equal(v.t.title, "Arbejde");
assert.equal(v.m.soc, 37, "EV Ledger's estimate between late car readings");
assert.ok(v.m.est);
assert.equal(v.m.limit, null);
eqJ([...v.acts], []);
// Charging away (another charger): the car's own sensors.
v = view(states({ "device_tracker.car": s("not_home"), "binary_sensor.car_plugged": s("on"), "sensor.car_charging": s("charging"), "sensor.car_charge_status": s("disconnected") }));
assert.equal(v.m.state, "away_charging");
assert.equal(v.t.title, "Lader ude");
// Driving.
assert.equal(view(states({ "device_tracker.car": s("not_home"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected") , "sensor.car_shift": s("D") })).m.state, "away");
assert.equal(tfModel({ states: { ...states({ "binary_sensor.car_plugged": s("off") }), "sensor.car_shift": s("D") } }, tfConfig({ ...config, shift_state: "sensor.car_shift" }), now).state, "driving");

// --- taps: service calls and confirmations ---
function make(st) {
  const calls = [];
  const card = new Card();
  card._update = () => {};
  card.setConfig(config);
  card.hass = { states: st, callService: (d, sv, data) => { calls.push([d, sv, data]); return Promise.resolve(); } };
  card._m = tfModel(card.hass, card._cfg, now);
  return { card, calls };
}
timers.length = 0;
// Lad nu: the first tap arms, the second sends.
let { card, calls } = make(states());
card.press("now");
assert.equal(calls.length, 0, "one tap sends nothing");
assert.equal(card._armed, "now");
card.press("now");
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "now" }]]);
// While it sends, more taps do nothing.
card.press("now"); card.press("now");
assert.equal(calls.length, 1);
// The arming runs out: the next tap arms again.
({ card, calls } = make(states()));
timers.length = 0;
card.press("now");
const arm = timers.find((x) => x.ms === 4000); assert.ok(arm, "armed for 4 s"); arm.fn();
assert.equal(card._armed, null);
card.press("now");
assert.equal(calls.length, 0);
// Stop while charging.
({ card, calls } = make(states({ "sensor.car_charge_status": s("charging") })));
card.press("off"); card.press("off");
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "off" }]]);
// Lad nu when it already is Lad nu: nothing.
({ card, calls } = make(states({ "select.car_charge_mode": s("now") })));
card.press("now"); card.press("now");
assert.equal(calls.length, 0);
// During EV Ledger's hold, another plan asks first: Nej sends nothing, Ja sends the plan from before.
const held = states({ "select.car_charge_mode": s("now"), "sensor.car_charge_status": s("charging", { manual_hold: "now", hold_until: "unplug", hold_return_mode: "smart" }) });
({ card, calls } = make(held));
card.press("follow");
assert.equal(calls.length, 0);
assert.ok(card._q, "the question is open");
card._answer(false);
assert.equal(calls.length, 0);
card.press("follow");
card._answer(true);
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "smart" }]]);
// Stop during the hold asks too (it ends Lad nu).
({ card, calls } = make(held));
card.press("off");
assert.ok(card._q);
card._answer(true);
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "off" }]]);
// Plan opens the sheet, nothing is sent.
({ card, calls } = make(states()));
let opened = 0; card.openSheet = () => { opened++; };
card.press("plan");
assert.equal(opened, 1);
assert.equal(calls.length, 0);
// A failed call shows the error and frees the button.
({ card } = make(states()));
card._hass.callService = () => Promise.reject(new Error("nope"));
card.press("now"); card.press("now");
await new Promise((r) => setImmediate(r));
assert.equal(card._busy, null);
assert.equal(card._err, true);
// A tap on the card: the sheet while plugged in at home, else the car's page.
({ card } = make(states()));
opened = 0; card.openSheet = () => { opened++; };
card._tap();
assert.equal(opened, 1);
// No tap ever turns a wait switch on: following the plan stays the default.
assert.ok(!calls.some(([d]) => d === "switch"));

console.log("th-tesla-front-card: ok");
