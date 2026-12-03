// Header "næste" line: what shows and in which order. Change by Claude AI.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { computeNext, nextIds, todayEvents } from "../src/cards/ha-home-header-card/next-line.js";

const now = new Date("2026-12-02T14:10:00+01:00");
const S = (states) => ({ states: Object.fromEntries(Object.entries(states).map(([id, v]) => [id, typeof v === "string" ? { state: v, attributes: {} } : v])) });
const hour = (h, extra = {}) => ({ datetime: new Date(`2026-12-02T${String(h).padStart(2, "0")}:00:00+01:00`).toISOString(), ...extra });
const car = { name: "Bilen", weekly: "input_boolean.w", time: "input_datetime.t", days: "input_text.d", once: "input_text.o", last_goal: "input_text.l" };
const carStates = (weekly, once = "") => ({ "input_boolean.w": weekly, "input_datetime.t": "07:00:00", "input_text.d": "1,2,3,4,5", "input_text.o": once, "input_text.l": "" });

assert.deepEqual(computeNext(S({}), {}, [], [], now), [], "nothing configured, nothing shown");

// Waste: tomorrow shows, put out (kvitteret) does not, a week away does not
const waste = (days, kvitteret = false) => S({ "sensor.w": { state: String(days), attributes: { typer: "Rest/mad", kvitteret } } });
assert.equal(computeNext(waste(1), { waste: "sensor.w" }, [], [], now)[0].text, "Affald i morgen: Rest/mad");
assert.equal(computeNext(waste(1, true), { waste: "sensor.w" }, [], [], now).length, 0);
assert.equal(computeNext(waste(7), { waste: "sensor.w" }, [], [], now).length, 0);

// Car: only when a run is set within a day
assert.equal(computeNext(S(carStates("off")), { car_ready: car }, [], [], now).length, 0, "weekly plan off, no one-time run");
assert.equal(computeNext(S(carStates("on")), { car_ready: car }, [], [], now)[0].text, "Bilen er klar i morgen kl. 07.00");
const once = String(Math.floor(new Date("2026-12-02T16:30:00+01:00").getTime() / 1000));
assert.equal(computeNext(S(carStates("off", once)), { car_ready: car }, [], [], now)[0].text, "Bilen er klar kl. 16.30");

// Rain: from the hourly forecast; while it rains, when it stops
const dry = [hour(14), hour(15), hour(16, { precipitation: 0.8 }), hour(17)];
assert.equal(computeNext(S({}), { rain: true }, dry, [], now)[0].text, "Regn fra kl. 16");
const wet = [hour(14, { precipitation: 1 }), hour(15, { precipitation: 1 }), hour(16), hour(17)];
assert.equal(computeNext(S({ "binary_sensor.r": "on" }), { rain: true, rain_now: "binary_sensor.r" }, wet, [], now)[0].text, "Tørt fra kl. 16");
assert.equal(computeNext(S({}), { rain: false }, dry, [], now).length, 0, "rain off");

// Calendar: the next timed event later today
const events = todayEvents([
  { start: { dateTime: "2026-12-02T17:00:00+01:00" }, summary: "Møde" },
  { start: { date: "2026-12-02" }, summary: "Hele dagen" },
  { start: { dateTime: "2026-12-03T08:00:00+01:00" }, summary: "I morgen" },
], now);
assert.equal(computeNext(S({}), {}, [], events, now)[0].text, "Kl. 17.00 · Møde");

// Warnings: the most severe, with its start time
const warn = S({ "sensor.v": { state: "1", attributes: { varsler: [{ overskrift: "Kraftig vind", niveau: 2, start: "2026-12-02T18:00:00+01:00", slut: "2026-12-03T06:00:00+01:00" }] } } });
assert.equal(computeNext(warn, { warnings: "sensor.v" }, [], [], now)[0].text, "Kraftig vind fra kl. 18.00");

// Order: warning > rain > waste > car > event
const all = computeNext({ states: { ...warn.states, ...waste(1).states, ...S(carStates("on")).states } }, { warnings: "sensor.v", rain: true, waste: "sensor.w", car_ready: car }, dry, events, now);
assert.deepEqual(all.map((it) => it.key), ["warn", "rain", "waste", "car", "cal"]);
assert.deepEqual(nextIds({ waste: "sensor.w", car_ready: car }).sort(), ["input_boolean.w", "input_datetime.t", "input_text.d", "input_text.l", "input_text.o", "sensor.w"]);
console.log("next-line ok");

// Low power mode (Claude AI 2026-12-02)
const ps = { entity: "input_boolean.ps", level: "input_select.lvl", plan: "sensor.plan", plan_active: "binary_sensor.pa" };
const psStates = (on, active = "off") => ({ "input_boolean.ps": on, "input_select.lvl": "Mellem",
  "sensor.plan": { state: "1", attributes: { blocks: [{ start: "2026-12-03T07:15:00+01:00", end: "2026-12-03T21:15:00+01:00" }] } },
  "binary_sensor.pa": { state: active, attributes: { slut: active === "on" ? "2026-12-02T21:15:00+01:00" : null } } });
assert.equal(computeNext(S(psStates("off")), { power_save: ps }, [], [], now)[0].text, "Sparetilstand i morgen kl. 07.15–21.15");
assert.equal(computeNext(S(psStates("on", "on")), { power_save: ps, waste: "sensor.w" }, [], [], now)[0].text, "Sparetilstand · Mellem til kl. 21.15");
assert.equal(computeNext(S(psStates("on")), { power_save: ps }, [], [], now)[0].text, "Sparetilstand · Mellem");
assert.ok(nextIds({ power_save: ps }).includes("sensor.plan"));
// Saved today: running shows it, after the period a summary (saved_today derived from the main switch's name)
const ps2 = { entity: "switch.ps" };
const today = (kr, dato = "2026-12-02") => ({ state: String(kr), attributes: { dato, dele: { Lys: { kr: 2 }, Varmepumper: { kr: kr - 2 } } } });
assert.equal(computeNext(S({ "switch.ps": "on", "sensor.ps_aktivt_niveau": "Fuld", "sensor.ps_sparet_i_dag": today(3.2) }), { power_save: ps2 }, [], [], now)[0].text, "Sparetilstand · Høj · sparet 3 kr");
assert.equal(computeNext(S({ "switch.ps": "off", "sensor.ps_sparet_i_dag": today(21.4) }), { power_save: ps2 }, [], [], now)[0].text, "Sparede ca. 21 kr i dag – mest på varmepumperne");
assert.equal(computeNext(S({ "switch.ps": "off", "sensor.ps_sparet_i_dag": today(21.4, "2026-12-01") }), { power_save: ps2 }, [], [], now).length, 0, "yesterday's saving is not today's");
console.log("next-line power save ok");

// b21 pause (Claude AI 2026-12-03): the header line and the front status tile
{
  const pz = (til, extra = {}) => S({ "switch.ps": { state: "off", attributes: { pause_til: til } },
    "sensor.ps_plan": { state: "1", attributes: { blocks: [{ start: "2026-12-02T17:00:00+01:00", end: "2026-12-02T19:00:00+01:00" }] } }, ...extra });
  const lines = computeNext(pz("2026-12-02T15:30:00+01:00"), { power_save: { entity: "switch.ps", path: "/x" } }, [], [], now);
  assert.equal(lines.length, 1, "no planned line next to the pause");
  assert.deepEqual({ text: lines[0].text, icon: lines[0].icon, prio: lines[0].prio, path: lines[0].path }, { text: "Sparetilstand · pause til kl. 15.30", icon: "mdi:pause-circle-outline", prio: 0, path: "/x" });
  assert.equal(computeNext(pz("2026-12-03T00:00:00+01:00"), { power_save: { entity: "switch.ps" } }, [], [], now)[0].text, "Sparetilstand · pause resten af dagen");
  assert.equal(computeNext(pz("2026-12-03T06:00:00+01:00"), { power_save: { entity: "switch.ps" } }, [], [], now)[0].text, "Sparetilstand · pause til i morgen kl. 06.00");
  // from the status sensor when the switch has no pause_til; a past pause shows the plan again
  const st = pz(null, { "sensor.ps_status": { state: "pause", attributes: { pause_til: "2026-12-02T16:00:00+01:00" } } });
  assert.equal(computeNext(st, { power_save: { entity: "switch.ps" } }, [], [], now)[0].text, "Sparetilstand · pause til kl. 16.00");
  assert.equal(computeNext(pz("2026-12-02T14:00:00+01:00"), { power_save: { entity: "switch.ps" } }, [], [], now)[0].text, "Sparetilstand kl. 17.00–19.00");
}
{
  const { installFakeDom } = await import("./helpers/fake-dom.mjs");
  installFakeDom();
  await import("../src/cards/ha-home-status-grid-card/ha-home-status-grid-card.js");
  const tile = Object.create(customElements.get("ha-home-status-card").prototype);
  const til = new Date(Date.now() + 2 * 36e5), hm = `${String(til.getHours()).padStart(2, "0")}.${String(til.getMinutes()).padStart(2, "0")}`;
  tile._hass = { states: { "switch.ps": { state: "off", attributes: { pause_til: til.toISOString() } }, "sensor.ps_plan": { state: "1", attributes: {} } } };
  const v = tile.view({ type: "power_save", power_save: { entity: "switch.ps" } });
  if (til.getDate() === new Date().getDate()) assert.equal(v.detail, `Til kl. ${hm} · så fortsætter planen`);
  assert.equal(v.value, "Pause"); assert.equal(v.meter, 0); assert.match(v.color, /info/);
  tile._hass.states["switch.ps"].attributes.pause_til = null;
  assert.notEqual(tile.view({ type: "power_save", power_save: { entity: "switch.ps" } }).value, "Pause", "older integration: no pause");
}
console.log("next-line pause ok");
