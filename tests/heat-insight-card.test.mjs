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
console.log("heat insight card tests passed");
process.exit(0);
