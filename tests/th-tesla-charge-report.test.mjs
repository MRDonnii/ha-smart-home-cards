// "Bilen er færdig" on th-tesla-premium-card: the report model, its texts, the chart and how the entity is found.
import assert from "node:assert/strict";
import { crReportId, crModel, crHtml, crDetailHtml, crHeadline, crCourse, crChart, crPriceColor, crDuration, crUnit, crFormat } from "../src/cards/th-tesla-premium-card/charge-report.js";

const f = crFormat("Europe/Copenhagen");
const base = Date.parse("2026-12-13T01:30:00Z"); // 02:30 in Copenhagen
const at = (min) => new Date(base + min * 60e3).toISOString();
const prices = [1.18, 1.21, 1.24, 1.27, 1.29, 1.33, 1.38, 1.42, 1.47, 1.55, 1.52];
const kwh = [2.6, 2.75, 2.75, 2.75, 2.75, 2.75, 2.7, 2.6, 2.4, 2.1, 0.35];
const attrs = (over = {}) => ({
  phase: "plugged", hide_at: null, vehicle_name: "Min bil", plugged_at: at(-262), started_at: at(0), finished_at: at(152), unplugged_at: null,
  soc_start: 63, soc_end: 100, target_soc: 100, reached: true, kwh: 24.5, cost: 32.41, avg_price: 1.32, currency: "DKK", solar_share_pct: 0, co2_kg: null,
  deadline: at(330), margin_min: 178, starts: 1, periods: [{ start: at(0), end: at(152), kwh: 24.5, cost: 32.41 }], max_kw: 11, avg_kw: 9.7,
  cost_now: 51.2, saved: 18.79, quarters: kwh.map((k, i) => ({ t: at(i * 15), kwh: k, cost: +(k * prices[i]).toFixed(2), price: prices[i] })),
  ...over,
});
const on = (over) => ({ state: "on", attributes: attrs(over) });
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/* ------------------------------------------------------------------ shown only while on */
assert.equal(crModel(undefined), null, "missing entity: hidden");
assert.equal(crModel({ state: "off", attributes: attrs() }), null, "off: hidden");
assert.equal(crModel({ state: "unavailable", attributes: {} }), null, "unavailable: hidden");
assert.ok(crModel(on()), "on: shown");
const late = crModel(on({ phase: "unplugged", hide_at: new Date(Date.now() - 10 * 60e3).toISOString() }));
assert.equal(late, null, "an unplugged report long past hide_at is not shown, even if the entity was left on");
assert.ok(crModel(on({ phase: "unplugged", hide_at: new Date(Date.now() + 8 * 60e3).toISOString() })), "unplugged before hide_at: shown");

/* ------------------------------------------------------------------ texts */
const m = crModel(on());
assert.equal(crHeadline(m, f), "Min bil er færdig · 100 %");
assert.deepEqual(crCourse(m, f).parts, ["Ladede 02:30–05:02", "63 → 100 %", "klar 2 t 58 min før 08:00"]);
assert.equal(crModel(on({ vehicle_name: null }), { name: "Bil" }).name, "Bil", "card name when the report has none");

const notReached = crModel(on({ soc_end: 92, reached: false, margin_min: -25, deadline: at(127) }));
assert.equal(crHeadline(notReached, f), "Min bil nåede ikke målet · 92 % af 100 %");
const nr = crCourse(notReached, f);
assert.equal(nr.parts[nr.late], "klar 25 min efter 04:37", "late is named and marked");
assert.ok(crHtml(notReached, f).includes('<span data-late="">klar 25 min efter 04:37</span>'));
assert.equal(crModel(on({ reached: undefined, soc_end: 90, target_soc: 100 })).reached, false, "no reached flag: from the levels");

const two = crModel(on({ starts: 2, solar_share_pct: 12, margin_min: 0.4 }));
assert.deepEqual(crCourse(two, f).parts, ["Ladede 02:30–05:02 i 2 omgange", "63 → 100 %", "klar til tiden 08:00", "12 % solstrøm"]);
const far = crModel(on({ deadline: new Date(base + 3 * 864e5).toISOString(), margin_min: 3 * 1440 - 152 }));
assert.equal(crCourse(far, f).parts[2], "klar i god tid til onsdag 02:30", "a ready-by time days away names the day");
assert.equal(crDuration(178), "2 t 58 min"); assert.equal(crDuration(45), "45 min"); assert.equal(crDuration(120), "2 t");
assert.equal(crUnit("DKK"), "kr"); assert.equal(crUnit("EUR"), "€"); assert.equal(crUnit(undefined), "kr");

/* ------------------------------------------------------------------ tiles */
const tiles = (model) => [...crHtml(model, f).matchAll(/<div class="pv-cr-tile[^"]*"><b>(.*?)<\/b><small>(.*?)<\/small>/g)].map((x) => `${text(x[2])}: ${text(x[1])}`);
assert.deepEqual(tiles(m), ["Pris: 32,41 kr", "Energi: 24,5 kWh", "Gns. pris: 1,32 kr/kWh", "Sparet: 18,79 kr"]);
assert.deepEqual(tiles(crModel(on({ saved: null, cost_now: null }))), ["Pris: 32,41 kr", "Energi: 24,5 kWh", "Gns. pris: 1,32 kr/kWh"], "saved unknown: no Sparet");
assert.deepEqual(tiles(crModel(on({ saved: 0.6 }))).length, 3, "under 1 kr saved: no Sparet");
assert.equal(crModel(on({ avg_price: null })).avg.toFixed(4), (32.41 / 24.5).toFixed(4), "average price from cost and energy");
assert.equal(crModel(on({ saved: undefined })).saved.toFixed(2), "18.79", "saved from cost_now − cost when the attribute is missing");
assert.equal(crModel(on({ saved: null })).saved, null, "saved null stays unknown");
assert.ok(!crHtml(m, f).includes("pv-cr-out"), "plugged: no unplugged note");
assert.ok(text(crHtml(crModel(on({ phase: "unplugged", hide_at: null })), f)).includes("Stikket er taget ud – forsvinder om lidt"));

/* ------------------------------------------------------------------ chart */
const chart = crChart(m, f, { maxTicks: 6 });
assert.equal((chart.match(/class="pv-cr-b"/g) || []).length, 11, "one bar per quarter with energy");
assert.ok(chart.includes("Klar 08:00"), "the ready-by time is marked when it is near");
assert.deepEqual([...chart.matchAll(/<span style="left:[\d.]+%">(\d\d:00)<\/span>/g)].map((x) => x[1]), ["03:00", "04:00", "05:00", "06:00", "07:00"], "local hours");
assert.ok(chart.includes("1,18–1,55 kr/kWh"), "the price span in the key");
assert.ok(!crChart(far, f).includes("pv-cr-mark"), "a ready-by time days away is not drawn");
assert.equal(crChart(crModel(on({ quarters: [] })), f), "", "no quarters: no chart");
assert.equal(crPriceColor(1.18, 1.18, 1.55), "color-mix(in srgb,var(--cr-mid) 0%,var(--cr-lo))", "cheapest = green");
assert.equal(crPriceColor(1.68, 1.18, 1.68), "color-mix(in srgb,var(--cr-hi) 100%,var(--cr-mid))", "dearest = red");
assert.equal(crPriceColor(1.3, 1.29, 1.31), "color-mix(in srgb,var(--cr-mid) 5%,var(--cr-lo))", "a flat night stays mostly green");
assert.equal(crPriceColor(null, 1, 2), "var(--cr-none)");

/* ------------------------------------------------------------------ detail */
const detail = text(crDetailHtml(crModel(on({ starts: 2, co2_kg: 2.9, periods: [{ start: at(0), end: at(60), kwh: 10.9, cost: 13.48 }, { start: at(90), end: at(152), kwh: 13.6, cost: 18.93 }] })), f));
for (const want of ["Sat til 22:08", "Ladede 02:30–05:02 · 2 omgange", "Batteri 63 → 100 % (mål 100 %)", "Klar til 08:00 · 2 t 58 min før", "Med det samme 51,20 kr",
  "Sparet 18,79 kr", "Effekt højst 11,0 kW · i snit 9,7 kW", "CO₂ 2,9 kg", "02:30–03:30 10,9 kWh · 13,48 kr", "04:00–05:02 13,6 kWh · 18,93 kr",
  "Sparet 18,79 kr ved at vente på billig strøm – med det samme havde det kostet 51,20 kr."]) {
  assert.ok(detail.includes(want), `detail has "${want}": ${detail}`);
}
assert.ok(!text(crDetailHtml(m, f)).includes("CO₂"), "no CO₂ line without a value");
assert.ok(crHtml(crModel(on({ vehicle_name: '<img src=x onerror="1">' })), f).includes("&lt;img"), "names are escaped");

/* ------------------------------------------------------------------ finding the entity */
const scIds = { charge_status: "sensor.my_car_charge_status" };
assert.equal(crReportId({ explicit: "binary_sensor.other", scIds }), "binary_sensor.other", "config key first");
assert.equal(crReportId({ explicit: false, scIds }), null, "charge_report: false hides it");
assert.equal(crReportId({ scIds }), "binary_sensor.my_car_charge_report", "derived from the charge status id");
assert.equal(crReportId({ scIds: { ...scIds, charge_report: "binary_sensor.by_role" } }), "binary_sensor.by_role", "a role of its own wins");
const registry = {
  "select.my_car_charge_mode": { entity_id: "select.my_car_charge_mode", device_id: "d1", platform: "evledger" },
  "binary_sensor.renamed": { entity_id: "binary_sensor.renamed", device_id: "d1", platform: "evledger", translation_key: "charge_report" },
  "binary_sensor.x_charge_report": { entity_id: "binary_sensor.x_charge_report", device_id: "d2", platform: "evledger" },
};
assert.equal(crReportId({ scIds, registry, anchor: "select.my_car_charge_mode" }), "binary_sensor.renamed", "on the same device by translation key");
assert.equal(crReportId({ scIds: {}, registry: {}, anchor: "select.my_car_charge_mode" }), "binary_sensor.my_car_charge_report", "derived from the anchor");
assert.equal(crReportId({ scIds: { charge_status: "sensor.a_charge_status" }, anchor: "select.b_charge_mode", states: { "binary_sensor.b_charge_report": {} } }),
  "binary_sensor.b_charge_report", "with states: the candidate that exists");
assert.equal(crReportId({ scIds: {}, anchor: "sensor.something_else" }), null, "nothing to go by: none");

console.log("th-tesla charge report: all tests passed");
