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
const D = await import("../src/cards/ha-medicine-card/day.js");
assert.deepEqual(I.related("sensor.example_medicine_log"), { intake: "sensor.example_medicine_indtag", list: "sensor.example_medicine_liste", script: "script.example_medicine_registrer" });
const meds = I.cleanMedicines([{ id: "1", name: "Painkiller", slots: ["morgen", "aften"], max: 3 }, { id: "2", name: "Vitamin D", slots: ["morgen"] }, { id: "3", name: "Iron", slots: ["aften"] }, { id: "4", name: "Calming" }, { name: "no id" }]);
assert.equal(meds.length, 4);
assert.deepEqual(I.countable(meds).map((m) => m.id), ["1", "4"]);
const [M, A] = I.SLOTS;
let d = I.setSlot({}, M, ["1", "2"], true, "07:12");
assert.deepEqual(d, { "07:12": "1:1,2:1" });
d = I.setSlot(d, A, ["1", "3"], true, "19:00");
assert.equal(I.progress(d, meds).complete, true);
assert.deepEqual(I.setSlot(d, M, ["2"], false), { "07:12": "1:1", "19:00": "1:1,3:1" });
assert.equal(I.qtyInDay(I.addOne(d, "21:00", "1"), "1"), 3);
assert.deepEqual(I.removeOne(I.addOne(d, "21:00", "4"), "4"), d);
assert.deepEqual(I.changes(d, I.setSlot(d, M, ["1", "2"], false)), [{ time: "07:12", value: "" }]);
const at = new Date(2027, 0, 5, 9, 30);
assert.equal(I.slotTime(M, { day: {}, openings: ["07:05"], now: at, isToday: true }), "07:05");
assert.equal(I.slotTime(M, { day: {}, openings: [], now: at, isToday: true }), "09:30");
assert.equal(I.slotTime(A, { day: {}, openings: [], now: at, isToday: true }), "19:00");
assert.equal(I.slotTime(M, { day: { "08:00": "1:1" }, openings: ["07:05"], now: at, isToday: false }), "08:00");

const dc = { log: { "2027-01-03": ["07:00"] }, start: "2027-01-01", today: "2027-01-05", medicines: meds, taken: { "2027-01-01": d, "2027-01-02": { "07:00": "1:1" }, "2027-01-05": I.setSlot({}, M, ["1", "2"], true, "07:00") } };
assert.deepEqual(["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06"].map((k) => D.dayState(k, dc)), ["full", "part", "opened", "missed", "part", "off"]);
assert.deepEqual(D.tally(S.monthKeys(2027, 0), dc), { days: 5, taken: 4, full: 1 });
assert.equal(D.todayHeadline(new Date(2027, 0, 5, 9), dc).title, "Morgenmedicin taget");
assert.equal(D.todayHeadline(new Date(2027, 0, 5, 20), dc).title, "Aftenmedicin mangler");
assert.equal(D.todayHeadline(new Date(2027, 0, 5, 9), { ...dc, taken: {} }).title, "Morgenmedicin mangler");

const sent = [];
const full = mockHass({ states: {
  "sensor.example_medicine_log": { state: "1", attributes: { log: { [today]: ["07:12"] }, start: today } },
  "sensor.example_medicine_liste": { state: "4", attributes: { medicines: meds } },
  "sensor.example_medicine_indtag": { state: "0", attributes: { taken: {} } },
} });
const withList = await renderCard("ha-medicine-card", { entity: "sensor.example_medicine_log" }, full);
assert.match(withList.shadowRoot.innerHTML, /Tag alle/);
withList._editClick({ dataset: { all: "morgen" } });
await new Promise((r) => setTimeout(r, 20));
let call = full.calls.filter((c) => c.service === "example_medicine_registrer").at(-1);
assert.deepEqual(call.data, { dag: today, tid: "07:12", valg: "1:1,2:1", erstat: true });
assert.match(withList.shadowRoot.innerHTML, /aria-checked="true"/, "the tick shows before the sensor answers");
withList._editClick({ dataset: { tick: "2", slot: "morgen" } });
await new Promise((r) => setTimeout(r, 20));
call = full.calls.filter((c) => c.service === "example_medicine_registrer").at(-1);
assert.equal(call.data.valg, "1:1");
withList._editClick({ dataset: { more: "4" } });
await new Promise((r) => setTimeout(r, 20));
assert.equal(full.calls.filter((c) => c.service === "example_medicine_registrer").at(-1).data.valg.includes("4:1"), true);
disconnect(withList);

const { isPhoneApp } = await import("../src/cards/ha-medicine-card/phone.js");
const phone = { webkit: { messageHandlers: { getExternalAuth: {} } }, screen: { width: 430, height: 932 }, navigator: { userAgent: "" } };
assert.equal(isPhoneApp({}, phone), true);
assert.equal(isPhoneApp({ auth: { external: {} } }, { screen: { width: 390, height: 844 } }), true);
assert.equal(isPhoneApp({}, { ...phone, screen: { width: 1080, height: 1920 } }), false, "a large screen is not a phone");
assert.equal(isPhoneApp({}, { screen: { width: 430, height: 932 }, navigator: { userAgent: "Mozilla/5.0 Safari" } }), false, "a browser is not the app");
const hidden = await renderCard("ha-medicine-card", { entity: "sensor.example_medicine_log", mobile_only: true }, full);
assert.equal(hidden.shadowRoot.innerHTML, "");
disconnect(hidden);
console.log("medicine-card: ok");
