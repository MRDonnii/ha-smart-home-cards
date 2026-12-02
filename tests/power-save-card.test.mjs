// ha-power-save-card (Claude AI 2026-12-02): what a part does on a level, the level texts and the plan periods.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const { partOnLevel, levelBlurb, shownLevel, planPeriods, span, dayWord } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");

const mx = { Let: { l: "Normalt", p: 1, s: 1, k: 1, u: 1, v: 0, e: 0 }, Mellem: { l: "Svagt", p: 1, s: 1, k: 1, u: 1, v: 1, e: 1 }, Fuld: { l: "Slukket", p: 1, s: 1, k: 1, u: 1, v: 1, e: 1 } };
const heat = { del: "v", navn: "Heat pump", gor: "Slukkes", info: "District heating takes over" };
const light = { del: "l", navn: "Lights", gor_lys: { Normalt: "Kører normalt", Svagt: "Tænder svagt 20 %", Slukket: "Tænder ikke selv" } };
assert.deepEqual(partOnLevel(heat, "Let", mx), { on: false, text: "Slukkes ikke på dette niveau", info: "District heating takes over" });
assert.equal(partOnLevel(heat, "Fuld", mx).text, "Slukkes");
assert.equal(partOnLevel(light, "Let", mx).on, false);
assert.equal(partOnLevel(light, "Mellem", mx).text, "Tænder svagt 20 %");
assert.equal(partOnLevel(light, "Mellem", mx, "Slukket").text, "Tænder ikke selv", "the live light choice wins on the level in use");
assert.equal(partOnLevel({ ...heat, med: { Let: true } }, "Let", null).on, true, "a part may bring its own levels");
assert.equal(levelBlurb(mx, "Let"), "Pynt, skærm, stik, udsugning");
assert.equal(levelBlurb(mx, "Mellem"), "+ varmepumper, ventilation, svagt lys");
assert.equal(levelBlurb(mx, "Fuld"), "+ lys slukket");
assert.equal(shownLevel("Automatisk efter pris", "Fuld"), "Fuld");
assert.equal(shownLevel("Let", "Fuld"), "Let");
const now = new Date("2026-12-02T15:00:00+01:00");
const plan = { attributes: { blocks: [{ start: "2026-12-03T07:15:00+01:00", end: "2026-12-03T21:15:00+01:00" }], perioder: [
  { start: "2026-12-02T07:00:00+01:00", slut: "2026-12-02T08:00:00+01:00", maks: 6, kor: false },
  { start: "2026-12-03T07:15:00+01:00", slut: "2026-12-03T21:15:00+01:00", maks: 10.26, kor: true,
    niveauer: [{ start: "2026-12-03T07:15:00+01:00", slut: "2026-12-03T09:00:00+01:00", niveau: "Let" }, { start: "2026-12-03T09:00:00+01:00", slut: "2026-12-03T21:15:00+01:00", niveau: "Fuld" }] }] } };
const pp = planPeriods(plan, now);
assert.equal(pp.length, 1, "past periods are left out");
assert.equal(pp[0].runs, true); assert.equal(pp[0].niveauer.length, 2);
assert.equal(span(pp[0].s, pp[0].e), "kl. 07.15–21.15");
assert.equal(dayWord(now, pp[0].s), "i morgen");
assert.equal(span(new Date("2026-12-03T00:00:00+01:00"), new Date("2026-12-04T00:00:00+01:00")), "hele dagen");
console.log("power save card tests passed");
