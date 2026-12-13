import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const { coolingRows, weighted, monthForecast } = await import("../src/cards/ha-heat-insight-card/ha-heat-insight-card.js");
const ids = { energy: "k", volume: "v", e8: "a", e9: "b" };
const st = { v: [{ start: 1, change: 2 }, { start: 2, change: 1 }, { start: 3, change: 0 }], k: [{ start: 1, change: 69.78 }, { start: 2, change: 11.63 }, { start: 3, change: 0 }], a: [{ start: 1, change: 140 }], b: [{ start: 1, change: 80 }] };
const r = coolingRows(st, ids);
assert.equal(r[0].dt, 30); assert.equal(r[0].supply, 70); assert.equal(r[0].ret, 40);
assert.ok(Math.abs(r[1].dt - 10) < 0.01); assert.ok(Number.isNaN(r[1].supply));
assert.ok(Number.isNaN(r[2].dt));
assert.ok(Math.abs(weighted(r) - 70 / 3) < 0.01);
assert.ok(Number.isNaN(weighted([])));
// Expected month: a house that uses 100 − 5·T kWh a day, 1 Dec 12:00, 2 forecast days, the rest normal weather.
const now = new Date(2026, 11, 1, 12), hist = [];
for (let i = 40; i >= 1; i -= 1) { const temp = (i % 9) - 2; hist.push({ start: +new Date(2026, 11, 1 - i), kwh: 100 - 5 * temp, temp }); }
hist.push({ start: +new Date(2026, 11, 1), kwh: 40, temp: 4 });
const f = monthForecast({ rows: hist, forecast: [{ t: +new Date(2026, 11, 1), temp: 4 }, { t: +new Date(2026, 11, 2), temp: 0 }, { t: +new Date(2026, 11, 3), temp: 2 }], now });
assert.equal(f.used, 40); assert.equal(f.days.length, 31); assert.equal(f.fcDays, 2); assert.equal(f.normalDays, 28);
assert.ok(Math.abs(f.perDegree - 5) < 1e-6); assert.ok(Math.abs(f.days[0].kwh - 80) < 1e-6); assert.ok(Math.abs(f.days[1].kwh - 100) < 1e-6);
assert.ok(f.low < f.total && f.total < f.high && f.low >= f.used);
assert.ok(Math.abs(f.used + f.rest - f.total) < 1e-9);
// Summer: no link to the weather gives the plain average; too little history gives nothing.
const flat = Array.from({ length: 20 }, (_, i) => ({ start: +new Date(2026, 6, 1 + i), kwh: 6, temp: 18 }));
assert.ok(Math.abs(monthForecast({ rows: flat, now: new Date(2026, 6, 21, 0) }).total - 186) < 1e-6);
assert.equal(monthForecast({ rows: flat.slice(0, 2), now }), null);
// Use chart: slots per period, and the difference only on finished bars measured in both periods.
const { usageRange, usageRows, usageSummary, usageHtml } = await import("../src/cards/ha-heat-insight-card/usage.js");
const at = new Date(2026, 11, 1, 22);
assert.equal(usageRange("day", 0, at).slots.length, 24); assert.equal(usageRange("month", 1, at).slots.length, 30);
assert.equal(usageRange("week", 0, at).slots[6].getTime(), +new Date(2026, 11, 1)); assert.equal(usageRange("week", 1, at).slots[6].getTime(), +new Date(2026, 10, 24));
assert.equal(usageRange("year", 1, at).from.getFullYear(), 2025);
const wk = usageRange("week", 0, at), rowsU = usageRows(wk, { e: wk.slots.map((x, i) => ({ start: +x, change: 100 + i })), o: [{ start: +wk.slots[0], mean: 3 }] }, { energy: "e", outdoor: "o" }, at);
assert.equal(rowsU[6].state, "now"); assert.equal(rowsU[0].temp, 3);
const prevU = rowsU.map((r, i) => ({ kwh: i === 0 ? NaN : 50, state: "done" }));
const su = usageSummary(rowsU, prevU);
assert.equal(su.total, 721); assert.equal(su.avg, 102.5); assert.equal(su.compared, 5); assert.ok(Math.abs(su.diff - 106) < 1e-9); assert.equal(su.max.kwh, 105);
assert.ok(usageHtml({ kind: "week", off: 0, pick: rowsU[2].start, data: { range: wk, rows: rowsU, prev: prevU } }, { price: 0.6 }).includes("102 kWh"));
// Sensors that start over each period, and the live part the statistics lack.
const rs = usageRows(wk, { e: [{ start: +wk.slots[5], state: 12 }, { start: +wk.slots[6], state: 3 }] }, { energy: "e", reset: true, live: { energy: 4 } }, at);
assert.equal(rs[5].kwh, 12); assert.equal(rs[6].kwh, 4);
const lv = usageRows(wk, { e: [{ start: +wk.slots[6], change: 5, state: 100 }] }, { energy: "e", live: { energy: 102 } }, at);
assert.equal(lv[6].kwh, 7);
// Registers only recorded for half the month are not trusted.
const half = coolingRows({ v: [{ start: 1, change: 85 }], k: [{ start: 1, change: 2108 }], a: [{ start: 1, change: 2805 }], b: [{ start: 1, change: 1737 }] }, ids);
assert.ok(Math.abs(half[0].dt - 21.3) < 0.1 && Number.isNaN(half[0].supply));
console.log("heat insight card tests passed");
process.exit(0);

// Return limit: the limit is a step line, and the share above it uses the limit that counted at the time.
const { steps, at: limitAt, overShare, limitHtml } = await import("../src/cards/ha-heat-insight-card/limit.js");
const lim = steps([{ s: "40.0", lu: 0.5 }, { s: "unavailable", lu: 3 }, { s: "42.0", lu: 5 }], 1000, 10000);
assert.deepEqual(lim, [{ t: 1000, v: 40 }, { t: 5000, v: 42 }, { t: 10000, v: 42 }]);
assert.equal(limitAt(lim, 4999), 40); assert.ok(Number.isNaN(limitAt(lim, 10)));
const ret = [{ t: 2000, v: 41 }, { t: 4000, v: 39 }, { t: 6000, v: 41 }, { t: 8000, v: 42 }];
assert.equal(overShare(ret, lim), 50);
const lc = { return: "sensor.r", limit: "number.l", switch: "switch.a", last_change: "sensor.c" };
const lh = { states: { "number.l": { state: "42" }, "switch.a": { state: "off" }, "sensor.c": { state: "Ingen endnu", attributes: {} } } };
const lhtml = limitHtml({ kind: "day", data: { t0: 1000, t1: 10000, kind: "day", ret, calc: [], limit: lim } }, lc, lh);
assert.ok(lhtml.includes("Automatikken er slået fra") && lhtml.includes("50 % af tiden") && !lhtml.includes("NaN") && !lhtml.includes("Sidst ændret"));
assert.ok(limitHtml({ kind: "day" }, lc, { states: {} }).includes("Indlæser"));

// Settings on the card: each kind gives the right call, numbers stay in range, and hidden until opened.
const { controlCall } = await import("../src/cards/ha-heat-insight-card/limit.js");
const ch = { states: { "switch.a": { state: "on" }, "number.n": { state: "0.4", attributes: { step: 0.1, min: 0, max: 0.5, unit_of_measurement: "K" } }, "select.s": { state: "Normal", attributes: { options: ["Rolig", "Normal"] } }, "button.b": { state: "unknown" }, "sensor.ls": { state: "Måler", attributes: {} }, "sensor.lr": { state: "x", attributes: { results: [{ strength: 2, swing: 2.4, cooling: 28.1, verdict: "Målt" }] } } } };
assert.deepEqual(controlCall(ch, "switch.a"), ["switch", "turn_off", {}]);
assert.deepEqual(controlCall(ch, "number.n", 1), ["number", "set_value", { value: 0.5 }]);
assert.equal(controlCall({ states: { "number.n": { ...ch.states["number.n"], state: "0.5" } } }, "number.n", 1)[2].value, 0.5);
assert.deepEqual(controlCall(ch, "select.s", NaN, "Rolig"), ["select", "select_option", { option: "Rolig" }]);
assert.deepEqual(controlCall(ch, "button.b"), ["button", "press", {}]); assert.equal(controlCall(ch, "switch.zz"), null);
const cc = { return: "sensor.r", limit: "number.l", learning: { status: "sensor.ls", result: "sensor.lr" }, controls: [{ title: "T", items: [["switch.a", "A", "h"], ["number.n", "N"], ["select.s", "S"], ["switch.zz", "Z"]] }] };
const closed = limitHtml({ kind: "day" }, cc, ch), opened = limitHtml({ kind: "day", open: true }, cc, ch);
assert.ok(closed.includes("data-settings") && !closed.includes("data-set=") && closed.includes("±2,4°"));
assert.ok(opened.includes('data-by="1"') && opened.includes("0,4°") && opened.includes('data-opt="Rolig"') && !opened.includes("switch.zz") && !opened.includes("NaN"));

// Yearly requirement: twelve month chip, and the target only while it is above the wanted cooling.
{
  const yc = { return: "sensor.r", limit: "number.l", wanted: "number.w", year: "sensor.y", requirement: "number.q", target: "sensor.t" };
  const ys = (y, q, t) => ({ states: { "sensor.y": { state: y }, "number.q": { state: q }, "number.w": { state: "25" }, "sensor.t": { state: t } } });
  const behind = limitHtml({ kind: "day" }, yc, ys("21.9", "25", "27"));
  assert.ok(behind.includes("Seneste 12 måneder 21,9° · årskrav 25°") && behind.includes('chip neg" data-entity="sensor.y"'));
  assert.ok(behind.includes("Styrer efter 27° for at hente året ind"));
  const fine = limitHtml({ kind: "day" }, yc, ys("25.9", "0", "25"));
  assert.ok(fine.includes("Seneste 12 måneder 25,9°") && !fine.includes("årskrav") && !fine.includes("Styrer efter"));
  assert.ok(!limitHtml({ kind: "day" }, yc, ys("unknown", "25", "25")).includes("Seneste 12"));
}

// Heat balance: the parts of the last 24 hours, the rest, and the two special cases.
{
  const { balanceHtml } = await import("../src/cards/ha-heat-insight-card/balance.js");
  const cfg = { entity: "sensor.rest", other_name: "Ventilation <x>" };
  const breakdown = [{ key: "radiators", kwh: 40 }, { key: "hot_water", kwh: 0 }, { key: "other", kwh: 10 }, { key: "unaccounted", kwh: 50 }];
  const full = balanceHtml(cfg, { state: "50", attributes: { total_kwh: 100, coverage_hours: 24, breakdown } });
  assert.ok(full.includes("100,0 kWh") && full.includes("Radiatorer <b>40,0 kWh · 40 %") && full.includes("Resten <b>50,0 kWh · 50 %"));
  assert.ok(full.includes("Ventilation &lt;x&gt;") && full.includes('class="pw" style="flex-grow:0"') && !full.includes("af 24 timer endnu"));
  assert.ok(balanceHtml("sensor.rest", { state: "5", attributes: { total_kwh: 10, coverage_hours: 3.2, breakdown } }).includes("målt i 3 af 24 timer"));
  assert.ok(balanceHtml(cfg, { state: "0", attributes: { total_kwh: 10, coverage_hours: 24, breakdown, estimate_exceeds_meter: true } }).includes("højere end måleren"));
  for (const s of [undefined, { state: "unknown", attributes: {} }]) assert.ok(balanceHtml(cfg, s).includes("Måler stadig"));
}
