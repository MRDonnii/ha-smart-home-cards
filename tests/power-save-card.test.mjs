// ha-power-save-card (Claude AI 2026-12-02): what a part does on a level, the level texts and the plan periods.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const { partOnLevel, levelBlurb, shownLevel, planPeriods, span, dayWord, fmtKr, fmtKwh, rowSaving, totalSaving, profilResume } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");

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
// savings (all fields optional)
assert.equal(fmtKr(3.2), "3,20 kr"); assert.equal(fmtKr(31), "31 kr"); assert.equal(fmtKr(1234.5), "1.235 kr");
assert.equal(fmtKwh(0.6), "0,6 kWh"); assert.equal(fmtKwh(0.04), "0,04 kWh"); assert.equal(fmtKwh(12), "12,0 kWh");
assert.equal(rowSaving({ forventet_kr: 3.2, forventet_kwh: 0.6 }), "forventet ca. 3,20 kr · 0,6 kWh");
assert.equal(rowSaving({ aktiv: true, sparet_kr: 1.5, sparet_kwh: 0.3, forventet_kr: 3 }), "sparet ca. 1,50 kr · 0,3 kWh");
assert.equal(rowSaving({ sparet_kr: 0.5, sparet_kwh: 0.05, forventet_kr: 3 }), "sparet ca. 0,50 kr · 0,05 kWh");
assert.equal(rowSaving({ forventet_kr: 0, forventet_kwh: null }), "", "0/null hides the line");
assert.equal(rowSaving({ navn: "old integration" }), "", "missing fields show nothing");
assert.equal(rowSaving(undefined), "");
assert.equal(totalSaving(undefined, now), ""); assert.equal(totalSaving({}, now), "");
assert.equal(totalSaving({ fase: "forventet", dag: "2026-12-03", periode: "07.15–21.15", forventet_kr: 31, forventet_kwh: 12 }, now),
  "Forventet besparelse ca. 31 kr · 12,0 kWh (i morgen 07.15–21.15)");
assert.equal(totalSaving({ fase: "sparet", sparet_kr: 12.4, sparet_kwh: 4.1, forventet_kr: 31 }, now), "Sparet i dag ca. 12,40 kr · 4,1 kWh");
assert.equal(totalSaving({ fase: "forventet", forventet_kr: 0, sparet_kr: 2 }, now), "Sparet i dag ca. 2 kr");
assert.equal(totalSaving({ fase: "sparet", sparet_kr: 0, forventet_kr: 5 }, now), "Forventet besparelse ca. 5 kr");
// light profiles
assert.equal(profilResume(null), "Ingen profil – tænder normalt dæmpet"); assert.equal(profilResume(undefined), "Ingen profil – tænder normalt dæmpet");
assert.equal(profilResume({ lys: ["light.a", "light.b", "light.c"], pct: 25, mork: true, altid: false }), "3 lamper · 25 % · kun når mørkt");
assert.equal(profilResume({ lys: ["light.a"], pct: 40, mork: false }), "1 lampe · 40 %");
assert.equal(profilResume({ lys: [], pct: 10, altid: true }), "Altid svagt 10 %");
assert.equal(profilResume({ lys: ["light.a"], pct: 10, altid: true, mork: true }), "1 lampe · 10 % · altid svagt · kun når mørkt");
assert.equal(profilResume({}), "Tom profil");
assert.equal(rowSaving({ forventet_kr: 0.001, forventet_kwh: 0.004 }), "", "tiny values are hidden");
assert.equal(rowSaving({ forventet_kr: 0, forventet_kwh: 0.03 }), "");
assert.equal(rowSaving({ forventet_kr: 0.003, forventet_kwh: 0.2 }), "forventet 0,2 kWh", "kWh alone when kr is missing");
assert.equal(rowSaving({ forventet_kr: 0.45, forventet_kwh: 0.04 }), "forventet ca. 0,45 kr", "kWh under 0,05 is left out");
assert.equal(rowSaving({ aktiv: true, sparet_kr: 0, sparet_kwh: 0, forventet_kr: 2 }), "forventet ca. 2 kr", "nothing saved yet falls back to expected");
console.log("power save card tests passed");
