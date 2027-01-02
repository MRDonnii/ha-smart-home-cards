// ha-medicine-card: date logic + render smoke test with example data (node tests/medicine-card.test.mjs).
import assert from "node:assert/strict";
import { installFakeDom, mockHass, renderCard, disconnect } from "./helpers/fake-dom.mjs";

installFakeDom();
const S = await import("../src/cards/ha-medicine-card/stats.js");
await import("../src/cards/ha-medicine-card/ha-medicine-card.js");

const log = S.cleanLog({ "2027-01-01": ["07:00", "19:30"], "2027-01-02": ["14:00"], "2027-01-04": ["08:15"], bad: ["x"], "2027-01-05": [] });
assert.deepEqual(Object.keys(log), ["2027-01-01", "2027-01-02", "2027-01-04"]);
const ctx = { log, today: "2027-01-05", start: "2027-01-01", from: 4, until: 12 };
assert.equal(S.dayStatus("2027-01-01", ctx), "morning");
assert.equal(S.dayStatus("2027-01-02", ctx), "later");
assert.equal(S.dayStatus("2027-01-03", ctx), "missed");
assert.equal(S.dayStatus("2027-01-05", ctx), "pending");
assert.equal(S.dayStatus("2026-12-31", ctx), "off");
assert.equal(S.dayStatus("2027-01-06", ctx), "off");
assert.deepEqual(S.summary(S.monthKeys(2027, 0), ctx), { days: 4, taken: 3, morning: 2 });
assert.deepEqual(S.weekKeys(new Date(2027, 0, 3))[0], "2026-12-28");
assert.equal(S.startDay({}, undefined, "2027-01-05"), "2027-01-05");
assert.equal(S.morningStreak(new Date(2027, 0, 5, 9), ctx), 1);
assert.equal(S.morningStreak(new Date(2027, 0, 5, 13), ctx), 0, "a missed morning ends the run");
assert.equal(S.headline(new Date(2027, 0, 5, 9), ctx).tone, "wait");
assert.equal(S.headline(new Date(2027, 0, 5, 13), ctx).tone, "miss");
assert.equal(S.headline(new Date(2027, 0, 1, 20), { ...ctx, today: "2027-01-01" }).sub, "Kl. 07:00 · 2 gange i dag");

const fresh = { log: {}, today: "2027-01-05", start: "2027-01-05", from: 4, until: 12 };
assert.equal(S.headline(new Date(2027, 0, 5, 21), fresh).title, "Klar til at tælle");
assert.equal(S.dayStatus("2027-01-05", { ...fresh, today: "2027-01-06" }), "off", "the start day is not forgotten");

const today = S.dayKey(new Date());
const hass = mockHass({ states: { "sensor.example_medicine_log": { state: "1", attributes: { log: { [today]: ["07:12"] }, start: today } } } });
const card = await renderCard("ha-medicine-card", { entity: "sensor.example_medicine_log" }, hass);
assert.match(card.shadowRoot.innerHTML, /Taget i morges/);
assert.match(card.shadowRoot.innerHTML, /07:12/);
disconnect(card);
const missing = await renderCard("ha-medicine-card", { entity: "sensor.example_none" }, hass);
assert.match(missing.shadowRoot.innerHTML, /Kan ikke finde/);
disconnect(missing);
const I = await import("../src/cards/ha-medicine-card/intake.js");
assert.deepEqual(I.related("sensor.example_medicine_log"), { intake: "sensor.example_medicine_indtag", list: "sensor.example_medicine_liste", script: "script.example_medicine_registrer" });
const meds = I.cleanMedicines([{ id: "1", name: "Vitamin D", dose: "20 µg", per_day: 1 }, { id: "2", name: "Example", count: 2 }, { name: "no id" }]);
assert.equal(meds.length, 2);
assert.deepEqual(I.parsePick("1:1,2:2,bad,3:0"), [["1", 1], ["2", 2]]);
assert.equal(I.formatPick(new Map([["1", 1], ["2", 2]])), "1:1,2:2");
const day = I.intakesOf({ "2027-01-05": { "19:00": "2:1", "07:12": "1:1,2:2" } }, "2027-01-05");
assert.equal(day[0].time, "07:12");
assert.equal(I.totals(day).get("2"), 3);
assert.equal(I.itemText(day[0].items, meds), "Vitamin D, Example ×2");
assert.equal(I.defaultTime(["07:12"], new Date(2027, 0, 5, 8, 0)), "07:12");
assert.equal(I.defaultTime(["07:12"], new Date(2027, 0, 5, 15, 5)), "15:05");

const full = mockHass({ states: {
  "sensor.example_medicine_log": { state: "1", attributes: { log: { [today]: ["07:12"] }, start: today } },
  "sensor.example_medicine_liste": { state: "1", attributes: { medicines: [{ id: "1", name: "Vitamin D" }] } },
  "sensor.example_medicine_indtag": { state: "1", attributes: { taken: { [today]: { "07:12": "1:2" } } } },
} });
const withList = await renderCard("ha-medicine-card", { entity: "sensor.example_medicine_log" }, full);
assert.match(withList.shadowRoot.innerHTML, /Hvad har du taget/);
assert.match(withList.shadowRoot.innerHTML, /Vitamin D ×2/);
withList._takeClick({ dataset: { med: "1" } });
withList._takeClick({ dataset: { save: "" } });
await new Promise((r) => setTimeout(r, 20));
const call = full.calls.find((c) => c.service === "example_medicine_registrer");
assert.equal(call.data.valg, "1:1");
assert.equal(call.data.dag, today);
withList._takeClick({ dataset: { del: "07:12" } });
assert.match(withList.shadowRoot.innerHTML, /Slet\?/);
disconnect(withList);
console.log("medicine-card: ok");
