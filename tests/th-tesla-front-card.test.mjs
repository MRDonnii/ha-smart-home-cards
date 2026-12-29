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
const { tfConfig, tfModel, tfTexts, tfInfo, tfActions, tfTimeline, tfDuration, tfCheapest, tfAgo, tfCc, tfNextFace, tfTank, tfCableState, tfCalm, tfFlags, tfFooter } = context.TF;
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
assert.match(v.t.sub, /40 % → 80 % · 160 km/);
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
assert.equal(v.t.title, "Ladningen er stoppet");
// "pause" is Stop too. The front card keeps its own short line; the full sentence is in the charge sheet.
v = view(states({ "select.car_charge_mode": s("pause"), "sensor.car_charge_status": s("paused", { status_text: "Du har stoppet ladningen." }) }));
assert.equal(v.m.mode, "off");
assert.notEqual(v.t.sub, "Du har stoppet ladningen.");

// --- the price limit asks: the card points to the sheet, it never answers itself ---
v = view(states({ "sensor.car_next_charge_start": { attributes: { above_limit_kwh: 12, limit_soc: 62, limit_ask: true, limit_saving: 21, limit_cheaper: [{ start: iso(now + 50 * H), saving: 21 }] } } }));
assert.ok(v.m.limit);
assert.equal(v.info.tone, "warn");
assert.equal(v.info.text, "Vent med de sidste 12 kWh? · spar ca. 21 kr");
assert.ok(v.info.sheet, "a tap opens the sheet");

// --- done ---
v = view(states({ "sensor.car_charge_status": s("done"), "sensor.car_battery": s(80), "sensor.car_next_charge_start": { attributes: { blocks: [] } } }));
assert.equal(v.m.state, "done");
assert.ok(!/klar til at køre/.test(v.t.sub), "done: the line does not repeat the title");
assert.equal(v.t.title, "Klar til at køre");
assert.equal(v.t.time.label, "Klar kl.");
eqJ([...v.acts], ["plan"]);

// --- unplugged at home: the cheapest time tonight, no buttons ---
v = view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }) }));
assert.equal(v.m.state, "unplugged");
// EV Ledger's plan while unplugged is only "if you plug it in" (Claude AI, 2026-12-11): say so, never "Lader i nat".
assert.equal(v.t.title, "Ikke sat til");
assert.equal(v.t.chip, "Ikke sat til");
assert.equal(v.t.tone, "warn");
assert.match(tfFooter(v.m, v.t, now).label, /^Hvis sat til$/);
assert.equal(tfFooter(v.m, v.t, now).value, "01.00–04.00");
assert.match(v.info.text, /^Sæt den til – så lader den .*kl\. 01.00–04.00 \(billigst\)$/, "the line under the timeline says the same, not the plan's kWh and price");
// The same with EV Ledger Server's not_plugged status while the car's plug sensor is off.
assert.equal(view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("not_plugged") })).t.title, "Ikke sat til");
// No plan: just parked.
assert.equal(view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("not_plugged"), "sensor.car_next_charge_start": s("unknown", { blocks: [], prices }) })).t.title, "Parkeret hjemme");
assert.equal(v.t.time, null, "no teaser for the cheapest time");
assert.equal(v.m.planFirst, false, "the car itself first");
eqJ([...v.acts], []);
assert.ok(v.tl.cheap, "the cheapest window on the timeline");
assert.equal(view(states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected"), "sensor.car_battery": s(18) })).t.tone, "crit");

// --- away ---
v = view(states({ "device_tracker.car": s("Arbejde"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { battery_level_estimated: true, battery_level: 37 }) }));
assert.equal(v.m.state, "away");
assert.equal(v.t.title, "Arbejde");
assert.equal(v.m.soc, 37, "EV Ledger's estimate between late car readings");
assert.ok(v.m.est);
assert.equal(v.m.range, 148, "range from the same level: 160 km × 37/40");
// A fresh EV Ledger level is used too (one source), not marked as an estimate.
{
  const fr = view(states({ "sensor.car_charge_status": s("charging", { battery_level_estimated: false, battery_level: 41.5, battery_capacity_kwh: 55 }) }));
  assert.equal(fr.m.soc, 41.5); assert.ok(!fr.m.est);
}
// The ring always fills to the level: no CSS dash pattern may override the arc's stroke-dasharray; no tank bar left.
{
  const src = (await import("node:fs")).readFileSync(path.join(root, "src/cards/th-tesla-front-card/th-tesla-front-card.js"), "utf8");
  assert.doesNotMatch(src, /\.arc\{[^}]*stroke-dasharray:\s*\d/, "no dash pattern on the arc");
  assert.doesNotMatch(src, /data-r="tank"/, "the tank bar is folded into the ring");
}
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
// Lad nu when the select already says so (a failed start): sent, and a double tap right after is not sent again.
({ card, calls } = make(states({ "select.car_charge_mode": s("now") })));
card.press("now"); card.press("now");
await new Promise((r) => setImmediate(r));
card.press("now"); card.press("now");
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "now" }]]);
// Stopped elsewhere while the select says Smart: the Smart button (follow) sends it again.
({ card, calls } = make(states({ "sensor.car_charge_status": s("paused") })));
card.press("follow"); card.press("follow");
eqJ(calls, [["select", "select_option", { entity_id: "select.car_charge_mode", option: "smart" }]]);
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
assert.equal(card._err, "Det lykkedes ikke: nope");
// A tap on the card: the sheet while plugged in at home, else the car's page.
({ card } = make(states()));
opened = 0; card.openSheet = () => { opened++; };
card._tap();
assert.equal(opened, 1);
// No tap ever turns a wait switch on: following the plan stays the default.
assert.ok(!calls.some(([d]) => d === "switch"));

// --- idle info face (Claude AI, 2026-12-05) ---
assert.equal(tfAgo(30000), "lige nu");
assert.equal(tfAgo(12 * 60000), "12 min siden");
assert.equal(tfAgo(3 * H), "3 t siden");
assert.equal(tfAgo(50 * H), "2 dage siden");
const idleConfig = { ...config, outside_temperature: "sensor.car_outside", odometer: "sensor.car_odo", last_update: "sensor.car_seen",
  car_controls: { lock: ["lock.ble_doors", "lock.car"], climate: ["climate.ble", "climate.car"], sentry: ["switch.ble_sentry", "switch.car_sentry"] },
  ready_schedule: { weekly: "input_boolean.rs_on", time: "input_datetime.rs_time", days: "input_text.rs_days", once: "input_text.rs_once", temperature: "input_number.rs_temp" } };
const idleCfg = tfConfig(idleConfig);
const idle = (over = {}) => states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }),
  "sensor.car_outside": s(1), "sensor.car_odo": s(74602.4), "sensor.car_seen": s(iso(now - 12 * 60000)), "climate.car": s("off", { current_temperature: 6 }),
  "lock.ble_doors": s("unavailable"), "input_boolean.rs_on": s("off"), "input_datetime.rs_time": s("07:00:00"), "input_text.rs_days": s("1,2,3,4,5"), "input_text.rs_once": s(""),
  "input_number.rs_temp": s(21), ...over });
const iv = (st) => { const m = tfModel({ states: st }, idleCfg, now); return { m, t: tfTexts(m, now) }; };
v = iv(idle());
assert.equal(v.m.planFirst, false);
assert.equal(v.t.time.label, "Ude");
assert.equal(v.t.time.value, "1°");
assert.equal(v.t.time.sub, "inde 4°");
assert.match(v.t.sub, /set 12 min siden$/);
assert.equal(Math.round(v.m.odo), 74602);
assert.equal(v.m.tyre, null, "no tyre warning without one");
// Bluetooth is out of range: Tesla Fleet shows the state and takes the command.
assert.equal(v.m.cc.lock.obj.state, "locked");
eqJ([...v.m.cc.lock.targets], ["lock.car"]);
// In range: Bluetooth first, Fleet after it.
const ble = tfCc({ states: { "lock.ble_doors": s("locked"), "lock.car": s("unknown") } }, ["lock.ble_doors", "lock.car"], "lock");
eqJ([...ble.targets], ["lock.ble_doors", "lock.car"]);
// The next "Klar kl." of the ready schedule.
v = iv(idle({ "input_boolean.rs_on": s("on") }));
assert.equal(v.t.time.label, "Klar kl.");
assert.equal(v.t.time.value, "07.00");
assert.match(v.t.time.sub, /21° · ude 1°$/);
// A tyre warning only when there is one (psi converted to bar).
const tyreCfg = tfConfig({ ...idleConfig, tpms: { rear_left: "sensor.t_rl" } });
assert.equal(tfModel({ states: { ...idle(), "sensor.t_rl": s(41.8, { unit_of_measurement: "psi" }) } }, tyreCfg, now).tyre, null);
assert.equal(tfModel({ states: { ...idle(), "sensor.t_rl": s(30, { unit_of_measurement: "psi" }) } }, tyreCfg, now).tyre.text, "Lavt dæktryk · VB 2,1 bar");
// Plugged in with no plan, or a finished one: the car first. With a plan, or charging: the plan first.
assert.equal(tfModel({ states: states({ "sensor.car_next_charge_start": { attributes: { blocks: [] } }, "sensor.car_charge_status": s("done") }) }, idleCfg, now).planFirst, false);
assert.equal(tfModel({ states: states({ "sensor.car_next_charge_start": { attributes: { blocks: [] } } }) }, idleCfg, now).planFirst, false);
assert.equal(tfModel({ states: states() }, idleCfg, now).planFirst, true);
assert.equal(tfModel({ states: states({ "sensor.car_charge_status": s("charging") }) }, idleCfg, now).planFirst, true);
assert.equal(tfModel({ states: idle({ "device_tracker.car": s("not_home") }) }, idleCfg, now).planFirst, false);

// Lås op and Klima: two taps each; a failed way goes on to the next.
function makeIdle(st) {
  const calls = [];
  const c2 = new Card();
  c2._update = () => {};
  c2.setConfig(idleConfig);
  c2.hass = { states: st, callService: (d, sv, data) => { calls.push([d, sv, data.entity_id]); return Promise.resolve(); } };
  c2._m = tfModel(c2.hass, c2._cfg, now);
  return { c2, calls };
}
let { c2, calls: cc } = makeIdle(idle());
c2.pressCar("lock");
assert.equal(cc.length, 0, "one tap on Låst sends nothing");
c2.pressCar("lock");
eqJ(cc, [["lock", "unlock", "lock.car"]]);
c2.pressCar("lock"); c2.pressCar("lock");
assert.equal(cc.length, 1, "not twice while it is on its way");
({ c2, calls: cc } = makeIdle(idle({ "lock.car": s("unlocked") })));
c2.pressCar("lock"); c2.pressCar("lock");
eqJ(cc, [["lock", "lock", "lock.car"]]);
({ c2, calls: cc } = makeIdle(idle()));
c2.pressCar("climate"); c2.pressCar("climate");
eqJ(cc, [["climate", "turn_on", "climate.car"]]);
({ c2, calls: cc } = makeIdle(idle({ "climate.ble": s("heat_cool"), "climate.car": s("heat_cool") })));
c2.pressCar("climate"); c2.pressCar("climate");
eqJ(cc, [["climate", "turn_off", "climate.ble"]]);
// Bluetooth fails: the same command goes through Tesla Fleet.
({ c2, calls: cc } = makeIdle(idle({ "lock.ble_doors": s("locked") })));
c2._hass.callService = (d, sv, data) => { cc.push([d, sv, data.entity_id]); return data.entity_id === "lock.ble_doors" ? Promise.reject(new Error("no ble")) : Promise.resolve(); };
c2.pressCar("lock"); c2.pressCar("lock");
await new Promise((r) => setImmediate(r));
eqJ(cc, [["lock", "unlock", "lock.ble_doors"], ["lock", "unlock", "lock.car"]]);
assert.ok(!cc.some(([d]) => d === "switch"));

// --- faces wrap round like a carousel ---
assert.equal(tfNextFace(["plan", "car"], "plan", 1), "car");
assert.equal(tfNextFace(["plan", "car"], "car", 1), "plan", "past the last face comes the first");
assert.equal(tfNextFace(["plan", "car"], "plan", -1), "car", "before the first face comes the last");
assert.equal(tfNextFace(["a", "b", "c"], "c", 1), "a");
assert.equal(tfNextFace(["a", "b", "c"], "a", -1), "c");
assert.equal(tfNextFace(["car"], "car", 1), "car");
({ c2 } = makeIdle(idle()));
c2._faces = ["plan", "car"]; c2._curFace = "car";
c2._update = function () { this._curFace = this._face; };
const seq = [];
for (let i = 0; i < 4; i++) { c2.step(1); seq.push(c2._curFace); }
eqJ(seq, ["plan", "car", "plan", "car"], "the same direction forever");
c2.step(-1); c2.step(-1);
assert.equal(c2._curFace, "car");
c2._faces = ["car"]; c2.step(1);
assert.equal(c2._curFace, "car", "one face: nothing to switch");

// --- the battery tank ---
let tm = tfModel({ states: states({ "sensor.car_charge_status": s("waiting", { battery_capacity_kwh: 55 }) }) }, cfg, now);
let tk = tfTank(tm, now);
assert.equal(tk.fill, 40);
assert.equal(Math.round(tk.kwh), 22);
assert.equal(tk.left, "22 af 55 kWh · 160 km");
assert.equal(tk.ghost, 80, "tonight's plan takes it to the target");
assert.equal(tk.tick, 80);
assert.match(tk.right, /^→ 80 % kl\. /);
assert.match(tfTexts(tm, now).sub, /22\/55 kWh → 80 %/, "the tank's kWh now in the line under the title");
tm = tfModel({ states: states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected") }) }, cfg, now);
tk = tfTank(tm, now);
assert.equal(tk.ghost, 0, "no ghost without a plan");
assert.equal(tk.tick, 0);
assert.equal(tk.left, "40 % · 160 km", "the level in % without the capacity");

// --- the cable: one look per state ---
assert.equal(tfCableState(tfModel({ states: states({ "sensor.car_charge_status": s("charging") }) }, cfg, now)), "charge");
assert.equal(tfCableState(tfModel({ states: states() }, cfg, now)), "wait");
assert.equal(tfCableState(tfModel({ states: states({ "sensor.car_charge_status": s("done"), "sensor.car_battery": s(80), "sensor.car_next_charge_start": { attributes: { blocks: [] } } }) }, cfg, now)), "done");
assert.equal(tfCableState(tfModel({ states: states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected") }) }, cfg, now)), "idle");

// --- driving: speed and destination ---
const dCfg = tfConfig({ ...config, shift_state: "sensor.car_shift", speed: "sensor.car_speed", destination: "sensor.car_dest", arrival_time: "sensor.car_eta", distance_to_arrival: "sensor.car_togo" });
const dm = tfModel({ states: { ...states({ "device_tracker.car": s("not_home"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected") }),
  "sensor.car_shift": s("D"), "sensor.car_speed": s(72), "sensor.car_dest": s("Hjem"), "sensor.car_eta": s(iso(now + 0.5 * H)), "sensor.car_togo": s(31) } }, dCfg, now);
assert.equal(dm.state, "driving");
const dt = tfTexts(dm, now);
assert.equal(dt.title, "Kører · 72 km/t · mod Hjem");
assert.equal(dt.time.label, "Fremme kl.");
assert.equal(dt.time.sub, "31 km tilbage");

// --- charging away: Supercharger / DC / AC, place, kW, kWh and price ---
const awCfg = tfConfig({ ...config, battery: "sensor.car_battery", away_charger_power: "sensor.car_away_kw", away_energy_added: "sensor.car_away_added" });
assert.equal(awCfg.charger_info, "binary_sensor.car_charger");
assert.equal(awCfg.charging_session, "sensor.car_charging_status");
const away = (over = {}) => ({ ...states({ "device_tracker.car": s("not_home"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected"), "sensor.car_charging": s("charging") }),
  "sensor.car_away_kw": s(142, { unit_of_measurement: "kW" }), "sensor.car_away_added": s(18.4),
  "binary_sensor.car_charger": s("on", { charging_state: "Charging", fast_charger_present: true, fast_charger_brand: "Tesla", fast_charger_type: "Supercharger" }),
  "sensor.car_charging_status": s("public", { location_kind: "public", location_name: "Aarhus Syd", operator: null, station_kw: 250 }),
  "number.car_default_public_price_per_kwh": s(3.9, { operator_prices: { Tesla: { price: 2.6, fast: 2.6 }, Clever: { price: 3.2, fast: 4.1 } } }), ...over });
let am = tfModel({ states: away() }, awCfg, now);
assert.equal(am.state, "away_charging");
assert.ok(am.away.dc);
assert.equal(am.away.type, "Supercharger");
assert.equal(am.away.perKwh, 2.6);
let at = tfTexts(am, now);
assert.equal(at.title, "Lader ude");
assert.equal(at.chip, "Supercharger");
assert.equal(at.kw, 142);
assert.equal(at.sub, "Aarhus Syd · +18,4 kWh · ca. 48 kr");
assert.equal(tfCableState(am), "charge");
// Another operator's DC charger: its own fast price.
am = tfModel({ states: away({ "binary_sensor.car_charger": s("on", { charging_state: "Charging", fast_charger_present: true, fast_charger_brand: "Clever" }) }) }, awCfg, now);
assert.equal(am.away.type, "DC-lynlader");
assert.equal(am.away.perKwh, 4.1);
// Public AC, plugged in but not charging: "Sat i ude", the standby cable, the default public price.
am = tfModel({ states: away({ "sensor.car_charging": s("stopped"), "sensor.car_away_kw": s(0, { unit_of_measurement: "kW" }),
  "binary_sensor.car_charger": s("on", { charging_state: "Stopped", fast_charger_present: false, fast_charger_brand: "<invalid>" }), "sensor.car_charging_status": s("x", {}) }) }, awCfg, now);
assert.equal(am.state, "away_charging");
assert.equal(am.away.type, "AC-lader");
assert.equal(am.away.perKwh, 3.9);
assert.equal(tfTexts(am, now).title, "Sat i ude");
assert.equal(tfCableState(am), "wait");
// Unplugged away: just away.
assert.equal(tfModel({ states: away({ "sensor.car_charging": s("stopped"), "binary_sensor.car_charger": s("off", { charging_state: "Disconnected" }) }) }, awCfg, now).state, "away");

console.log("th-tesla-front-card: ok");

// --- the calm idle face: flags only when something is on; Sentry two taps too ---
{
  const m0 = tfModel({ states: idle() }, idleCfg, now);
  assert.equal(tfCalm(m0, "car"), true);
  assert.equal(tfCalm(m0, "plan"), false);
  assert.equal(tfCalm(tfModel({ states: states({ "sensor.car_charge_status": s("charging") }) }, idleCfg, now), "car"), false, "never while charging");
  const fl = (o) => tfFlags(tfModel({ states: idle(o) }, idleCfg, now));
  { const f0 = fl({ "lock.car": s("locked"), "lock.ble_doors": s("locked"), "climate.car": s("off"), "climate.ble": s("off"), "switch.car_sentry": s("off"), "switch.ble_sentry": s("off") }); eqJ([f0.lock, f0.climate, f0.sentry], [false, false, false]); }
  assert.equal(fl({ "lock.car": s("unlocked"), "lock.ble_doors": s("unlocked") }).lock, true);
  assert.equal(fl({ "climate.car": s("heat_cool"), "climate.ble": s("heat_cool") }).climate, true);
  assert.equal(fl({ "switch.car_sentry": s("on"), "switch.ble_sentry": s("on") }).sentry, true);
  // No "Plan 04.15" flag while the car is not plugged in (the plan is only "if you plug it in").
  assert.equal(tfFlags(tfModel({ states: states({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("not_plugged") }) }, idleCfg, now)).plan, false);
  assert.equal(tfFlags(tfModel({ states: states() }, idleCfg, now)).plan, true);
  let { c2: c3, calls: cs } = makeIdle(idle({ "switch.ble_sentry": s("off"), "switch.car_sentry": s("off") }));
  c3.pressCar("sentry");
  assert.equal(cs.length, 0, "one tap on Sentry sends nothing");
  c3.pressCar("sentry");
  eqJ(cs, [["switch", "turn_on", "switch.ble_sentry"]]);
  // A tap on the calm card opens the charge sheet too; it carries the quick car buttons.
  ({ c2: c3 } = makeIdle(idle())); c3._curFace = "car"; let sheets = 0; c3.openSheet = () => { sheets++; };
  c3._tap(); assert.equal(sheets, 1);
  // Calm: the "Klar kl." is a line in the text block (same text as the side block), so the side holds only the car.
  if (c3._r && c3._r.t3) { if (!c3._r.when.hidden) assert.equal(c3._r.t3L.textContent, c3._r.whenL.textContent); }
  const items = c3.carItems();
  eqJ(items.map((x) => x.key), ["climate", "lock", "sentry"]);
  c3.pressCar("lock"); assert.equal(c3.carItems().find((x) => x.key === "lock").armed, true, "first tap arms the button in the sheet");
}

// one background line per charging phase (Claude AI, 2026-12-05)
{
  const { tfPhases } = context.TF;
  const on = (r) => r.map((x) => x.on).join();
  const pc = { phase_currents: ["sensor.p1", "sensor.p2", "sensor.p3"], charger_power: "sensor.cp" };
  const H = (a, b, c, ph) => ({ states: { "sensor.p1": { state: a }, "sensor.p2": { state: b }, "sensor.p3": { state: c }, "sensor.cp": { state: "7", attributes: { charger_phases: ph } } } });
  assert.equal(on(tfPhases(H("15.8", "0.2", "0.3"), pc, { home: true, charging: true, kw: 3.6 })), "true,false,false", "1 phase from the charger");
  assert.equal(on(tfPhases(H("15", "15", "15"), pc, { home: true, charging: true, kw: 11 })), "true,true,true", "3 phases");
  assert.equal(on(tfPhases(H("0.3", "0.3", "0.3"), pc, { home: true, charging: false })), "false,false,false", "standby trickle stays still");
  assert.equal(on(tfPhases(H("x", "x", "x", 1), { charger_power: "sensor.cp" }, { home: false, charging: true, kw: 7 })), "true,false,false", "the car's phase count away");
}

// --- the calm footer follows the situation (Claude AI, 2026-12-05) ---
{
  const fc = tfConfig({ ...config, shift_state: "sensor.car_shift_state", speed: "sensor.car_speed", last_update: "sensor.car_seen" });
  assert.equal(fc.asleep, "binary_sensor.car_asleep");
  const zone = { "zone.home": s("1", { latitude: 56.0, longitude: 10.0 }), "zone.arbejde": s("0", { friendly_name: "Arbejde" }) };
  const F = (over) => { const m = tfModel({ states: { ...states(), ...zone, "sensor.car_shift_state": s("P"), ...over } }, fc, now); return [m.state, tfFooter(m, tfTexts(m, now), now)]; };
  const txt = (f) => [f.label, f.value, f.sub].filter(Boolean).join(" ");
  const away = { "device_tracker.car": s("not_home"), "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected") };
  let [st, f] = F({ ...away, "sensor.car_shift_state": s("D"), "sensor.car_speed": s(62), "device_tracker.car": s("not_home", { latitude: 56.1, longitude: 10.0, heading: 180 }) });
  assert.equal(st, "driving"); assert.equal(f.icon, "mdi:speedometer"); assert.equal(txt(f), "Kører 62 km/t på vej hjem · 11 km");
  [, f] = F({ ...away, "sensor.car_shift_state": s("D"), "sensor.car_speed": s(80), "device_tracker.car": s("Arbejde", { latitude: 56.1, longitude: 10.0, heading: 0 }) });
  assert.equal(txt(f), "Kører 80 km/t Arbejde");
  [, f] = F({ "sensor.car_charge_status": s("charging"), "sensor.car_charging": s("charging"), "sensor.car_power": s(7.4, { unit_of_measurement: "kW" }) });
  assert.equal(f.icon, "mdi:battery-charging"); assert.match(txt(f), /^Lader 7,4 kW/);
  [, f] = F({});
  assert.equal(f.icon, "mdi:timer-sand"); assert.equal(f.label, "Lader kl."); assert.equal(f.value, "01.00");
  [st, f] = F({ "sensor.car_battery": s(80), "sensor.car_charge_status": { ...s("done", { blocks: [] }), last_changed: iso(now - 2 * H) }, "sensor.car_next_charge_start": s("unknown", { blocks: [] }) });
  assert.equal(f.icon, "mdi:battery-check"); assert.equal(txt(f), "Færdig kl. 20.00 80 %");
  [, f] = F({ ...away, "device_tracker.car": { ...s("Arbejde"), last_changed: iso(now - 3 * H) } });
  assert.equal(f.icon, "mdi:map-marker-outline"); assert.equal(txt(f), "Parkeret Arbejde siden 19.00");
  [, f] = F({ ...away, "binary_sensor.car_asleep": s("on"), "sensor.car_seen": s(iso(now - 1 * H)), "device_tracker.car": s("Arbejde") });
  assert.equal(f.icon, "mdi:sleep"); assert.equal(txt(f), "Sover Arbejde · sidst set 21.00");
  // Unplugged with a plan: only what happens if it is plugged in (Claude AI, 2026-12-11); without one: parked.
  [, f] = F({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }) });
  assert.equal(f.icon, "mdi:power-plug-off-outline"); assert.equal(f.label, "Hvis sat til");
  [, f] = F({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }), "sensor.car_next_charge_start": s("unknown", { blocks: [] }) });
  assert.equal(f.icon, "mdi:car-outline"); assert.equal(f.label, "Parkeret hjemme");
  [, f] = F({ "binary_sensor.car_plugged": s("off"), "sensor.car_charge_status": s("disconnected", { car_plugged_in: false }), "binary_sensor.car_asleep": s("on") });
  assert.equal(f.label, "Sover");
  assert.equal(tfCalm(tfModel({ states: { ...states(away), "sensor.car_shift_state": s("D") } }, fc, now), "car"), true, "driving is calm: the footer carries the trip");
}
