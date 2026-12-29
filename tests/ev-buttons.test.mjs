// Smart / Lad nu are sent also when the select already says so, the lit button follows the charge status, the badge for
// "idle" follows the car, and no connection means no buttons. By Claude AI.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = (p) => readFile(new URL(`../src/shared/${p}`, import.meta.url), "utf8");
const source = `${await read("ev-words.js")}\n${(await read("ev-charge-sheet.js")).replace(/^import .*$/gm, "")}`.replace(/^export /gm, "");
const registry = new Map();
class HTMLElement { dispatchEvent() { return true; } }
let clock = 1_000_000;
const context = {
  HTMLElement, CustomEvent: class {}, customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  setTimeout: () => 1, clearTimeout() {}, Intl, Promise,
  Date: class extends Date { static now() { return clock; } },
};
vm.runInNewContext(`${source}\nObject.assign(this, { evLit, evSmartMode });`, context);
const { evLit, evSmartMode } = context;
const Sheet = registry.get("ha-ev-charge-sheet");
const s = (state, attributes = {}) => ({ state: String(state), attributes });
const OPTIONS = ["smart", "price_cap", "now", "off", "manual"];
const GUEST = "Venter på, at gæstens kabel tages ud. Er det din egen bil, så tryk Smart.";

function make({ mode = "smart", status = "waiting_cheap", said, charging = "off", plugged = "on", attrs = {} } = {}) {
  const calls = [];
  const card = new Sheet();
  card._render = () => {};
  card._r = { ask: { hidden: true, querySelector: () => null } };
  card.setConfig({ name: "Bil", smart_charge: "select.car_charge_mode", battery: "sensor.b", charging: "binary_sensor.car_charging", plugged: "binary_sensor.car_plugged_in" });
  card._hass = {
    states: {
      "select.car_charge_mode": s(mode, mode === "unavailable" ? {} : { options: OPTIONS, ...attrs }),
      "sensor.car_charge_status": s(status, said ? { status_text: said } : {}),
      "binary_sensor.car_charging": s(charging), "binary_sensor.car_plugged_in": s(plugged), "sensor.b": s(60),
    },
    callService: async (domain, service, data) => { calls.push(data.option); },
  };
  return { card, calls, model: () => card._model(), texts: () => card._texts(card._model()) };
}
const twice = async (t, key) => { t.card.press(key); t.card.press(key); await null; await null; };

// 1. The same choice again is sent: stopped / guest hold with select=smart, failed start with select=now.
for (const [key, state] of [["smart", { status: "paused" }], ["smart", { status: "paused", said: GUEST }], ["now", { mode: "now", status: "idle" }]]) {
  const t = make(state);
  await twice(t, key);
  assert.deepEqual(t.calls, [key], `${key} is sent`);
  // A double tap right after sends nothing; a few seconds later it does.
  await twice(t, key);
  assert.equal(t.calls.length, 1, "double tap");
  clock += 3100;
  await twice(t, key);
  assert.equal(t.calls.length, 2);
}
// Stop on a stop is not sent.
{ const t = make({ mode: "off", status: "paused" }); await twice(t, "off"); assert.deepEqual(t.calls, []); }

// Smart sends the car's normal mode; on the price limit's running plan it still switches the limit off (as before).
assert.equal(evSmartMode(s("off", { options: OPTIONS, default_mode: "price_cap" })), "price_cap");
assert.equal(evSmartMode(s("now", { options: OPTIONS })), "smart");
assert.equal(evSmartMode(s("price_cap", { options: OPTIONS }), s("paused")), "price_cap");
assert.equal(evSmartMode(s("price_cap", { options: OPTIONS }), s("waiting_cheap")), "smart");

// The lit button follows the status.
assert.equal(evLit("smart", s("paused")), "off");
assert.equal(evLit("smart", s("paused", { status_text: GUEST })), "");
assert.equal(evLit("smart", s("charging_now", { status_text: "Gæst lader. Din egen plan venter, til gæstens kabel er taget ud." })), "");
assert.equal(evLit("smart", s("waiting_cheap")), "smart");
assert.equal(evLit("pause", s("idle")), "off");
assert.equal(make({ status: "paused" }).model().lit, "off");

// 2. "idle": the badge follows the car, the server's sentence is shown unchanged.
{
  const t = make({ status: "idle", charging: "on" });
  assert.equal(t.texts().chip, "Lader");
  assert.match(t.texts().big, /^Lader nu/);
}
{
  const said = "Ladeboksen svarer ikke. Jeg fortsætter, så snart den er tilbage.";
  const t = make({ status: "idle", said });
  assert.equal(t.texts().chip, "Sat i");
  assert.equal(t.texts().sub, said);
  assert.equal(make({ status: "idle" }).texts().chip, "Sat i");
  assert.equal(make({ status: "idle" }).texts().big, "Bilen er sat i");
}

// 3. No connection: says so and nothing can be pressed.
{
  const t = make({ mode: "unavailable", status: "unavailable", charging: "unavailable", plugged: "unavailable" });
  assert.equal(t.model().down, true);
  assert.equal(t.texts().chip, "Ingen forbindelse");
  assert.equal(t.texts().big, "Ingen forbindelse");
  for (const key of ["smart", "now", "off"]) await twice(t, key);
  assert.deepEqual(t.calls, []);
}

console.log("ev-buttons: all tests passed");
