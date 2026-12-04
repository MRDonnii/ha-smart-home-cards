// ha-power-save-card (Claude AI 2026-12-02): what a part does on a level, the level texts and the plan periods.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const { partOnLevel, levelBlurb, shownLevel, planPeriods, span, dayWord, fmtKr, fmtKwh, rowSaving, totalSaving, profilResume, rowAmount, sortRows, weekBars, lampNames } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
const { psNow, psIds, daySummary, definite, left, moneyRound } = await import("../src/cards/shared/power-save.js");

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
// polish 2026-12-02: amounts, sorting, week bars, lamp names, live state
assert.deepEqual(rowAmount({ forventet_kr: 3.2, forventet_kwh: 0.6 }), { kr: 3.2, kwh: 0.6, kind: "forventet" });
assert.equal(rowAmount({ aktiv: true, sparet_kr: 1.5, forventet_kr: 3 }).kind, "sparet");
assert.equal(rowAmount({ navn: "x" }), null, "missing fields: no number");
const rs = [{ on: true, amt: { kr: 1 } }, { on: false, amt: { kr: 9 } }, { on: true, amt: { kr: 5 } }, { on: true, amt: null }];
assert.deepEqual(sortRows(rs, "impact").map((r) => r.amt?.kr ?? null), [5, 1, null, 9], "biggest first, parts not on the level last");
assert.equal(sortRows(rs, "order"), rs);
const wn = new Date("2026-12-02T15:00:00+01:00");
const wb = weekBars([{ start: new Date("2026-12-01T00:00:00+01:00").getTime(), change: 4.5 }, { start: "2026-12-02T00:00:00+01:00", change: 2 }, { start: "2026-11-20T00:00:00+01:00", change: 9 }, { start: "x", change: 1 }], wn);
assert.deepEqual(wb.map((x) => x.kr), [0, 0, 0, 0, 0, 4.5, 2]);
assert.equal(weekBars(null, wn).length, 7);
assert.deepEqual(lampNames([{ id: "a", navn: "Spejl" }, { id: "b", navn: "Spejl" }, { id: "c" }, { id: "d", navn: "Spejl" }]), ["Spejl", "Spejl 2", "c", "Spejl 3"]);
assert.equal(definite("Varmepumper"), "varmepumperne"); assert.equal(definite("Standby-stik"), "standby-stikkene"); assert.equal(definite("Noget nyt"), "noget nyt");
assert.equal(daySummary(21.4, { name: "Varmepumper", kr: 9.8 }), "Sparede ca. 21 kr i dag – mest på varmepumperne");
assert.equal(daySummary(0.2, null), ""); assert.equal(daySummary(3.2, null), "Sparede ca. 3,20 kr i dag");
assert.equal(left(5 * 36e5 + 20 * 6e4), "5 t 20 min"); assert.equal(left(12 * 6e4), "12 min");
assert.equal(moneyRound(54.2), "54 kr");
const st = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? { state: v, attributes: {} } : v])) });
const H = st({ "switch.sp": "on", "sensor.sp_aktivt_niveau": "Mellem", "binary_sensor.sp_plan_aktiv_nu": { state: "on", attributes: { slut: "2026-12-02T21:15:00+01:00" } },
  "sensor.sp_plan": { state: "1", attributes: { blocks: [{ start: "2026-12-02T07:15:00+01:00", end: "2026-12-02T21:15:00+01:00" }], perioder: [{ start: "2026-12-02T07:15:00+01:00", slut: "2026-12-02T21:15:00+01:00", niveauer: [{ start: "2026-12-02T07:15:00+01:00", slut: "2026-12-02T21:15:00+01:00", niveau: "Mellem" }], ny_ting: 1 }] } },
  "sensor.sp_sparet_i_dag": { state: "6.4", attributes: { dato: "2026-12-02", dele: { Lys: { kr: 2 }, Varmepumper: { kr: 4.4 } } } } });
const ids = psIds(H, { entity: "sensor.sp_status" });
assert.equal(ids.entity, "switch.sp", "the status sensor leads to the switch"); assert.equal(ids.saved_today, "sensor.sp_sparet_i_dag");
const P = psNow(H, ids, wn);
assert.equal(P.on, true); assert.equal(P.level, "Mellem"); assert.equal(P.period.niveauer.length, 1);
assert.equal(Math.round(P.progress * 100), 55); assert.equal(P.saved, 6.4); assert.equal(P.best.name, "Varmepumper");
assert.equal(psNow(st({ "switch.sp": "unavailable" }), psIds(st({}), { entity: "switch.sp" }), wn).ok, false);
assert.equal(psNow(st({}), {}, wn).ok, false, "nothing configured: no crash");
console.log("power save card tests passed");

// Automatik (Claude AI 2026-12-03): the level by the price, same rule as the integration's plan.level_times.
{
  const { parsePrices, mergeSlots, toHours, levelForPrice, levelTimes, stepAllowed, autoStatus } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const at = (h, m = 0) => new Date(`2026-12-03T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`).getTime();
  const q = (h, m, p) => ({ start: new Date(at(h, m)).toISOString(), end: new Date(at(h, m) + 9e5).toISOString(), price: p });
  const sl = parsePrices([q(16, 0, 7), q(16, 15, 8), q(16, 30, 11), q(16, 45, 6), q(17, 0, 6)]);
  assert.equal(sl.length, 5); assert.equal(sl[0].e - sl[0].s, 9e5);
  assert.equal(parsePrices([{ hour: "2026-12-03T10:00:00+01:00", price: 2 }, { hour: "2026-12-03T11:00:00+01:00", price: 3 }])[1].e - at(11), 36e5, "a missing end = one step");
  assert.equal(mergeSlots(sl, [{ s: sl[0].s, e: sl[0].e, p: 99 }])[0].p, 7, "today wins");
  assert.deepEqual(toHours(sl.slice(0, 4)).map((x) => x.p), [8]);
  assert.equal(levelForPrice(7.5, 7.5, 10), "Mellem"); assert.equal(levelForPrice(7.49, 7.5, 10), "Let"); assert.equal(levelForPrice(10, 7.5, 10), "Fuld");
  // 16.00 Let (7) → 16.15 Mellem (8) is held back to 16.30 (30 min), Fuld jumps at once at 16.30, then back down after the hold.
  const b = levelTimes(at(16), at(17, 15), sl, 7.5, 10, 30 * 6e4);
  assert.deepEqual(b.map((x) => [new Date(x.s).getHours() + ":" + new Date(x.s).getMinutes(), x.niveau]), [["16:0", "Let"], ["16:30", "Fuld"], ["17:0", "Let"]]);
  assert.deepEqual(levelTimes(at(16), at(17), [], 7.5, 10, 0), [{ s: at(16), e: at(17), niveau: "Let" }], "no prices = Let");
  // limits may not fall from one level to the next (equal is allowed, like the integration)
  assert.equal(stepAllowed(0, 1, [7.5, 7.5, 10], 0.25), false, "Let stays at or under Mellem");
  assert.equal(stepAllowed(0, 1, [7.25, 7.5, 10], 0.25), true, "equal is allowed");
  assert.equal(stepAllowed(1, -1, [5, 5, 10], 0.25), false);
  assert.equal(stepAllowed(1, 1, [5, 10, 10], 0.25), false);
  assert.equal(stepAllowed(2, -1, [5, 7.5, 7.5], 0.25), false);
  assert.equal(stepAllowed(2, 1, [5, 7.5, 10], 0.25), true); assert.equal(stepAllowed(0, -1, [9, 7.5, 10], 0.25), true, "a wrong order can be repaired");
  assert.equal(stepAllowed(4, -1, [5, 6, 8, 10, 12], 0.25), true); assert.equal(stepAllowed(3, 1, [5, 6, 8, 12, 12], 0.25), false, "5 levels");
  const bands = [{ s: at(7, 15), e: at(17), niveau: "Mellem" }, { s: at(17), e: at(19, 30), niveau: "Fuld" }, { s: at(19, 30), e: at(21, 15), niveau: "Mellem" }];
  const n = new Date(at(15, 10));
  assert.equal(autoStatus(bands, n, "Mellem", 7.82), "Nu: Mellem (7,82 kr) · Næste: Fuld kl. 17.00–19.30");
  assert.equal(autoStatus(bands, new Date(at(20)), "Mellem", 6), "Nu: Mellem (6,00 kr) · Slutter kl. 21.15");
  assert.equal(autoStatus(bands, new Date(at(6)), null, 3), "Nu: ingen sparetilstand (3,00 kr) · Næste: Mellem kl. 07.15–17.00");
  assert.equal(autoStatus([], new Date(at(22)), null, null), "Nu: ingen sparetilstand · Ingen dyre perioder planlagt");
}
console.log("power-save automatik ok");
{
  const { autoStatus } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const { levelName } = await import("../src/cards/shared/power-save.js");
  assert.equal(levelName("Fuld"), "Høj"); assert.equal(levelName("Mellem"), "Mellem");
  const at = (h, m = 0) => new Date(`2026-12-03T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`).getTime();
  const bands = [{ s: at(7, 15), e: at(17), niveau: "Mellem" }, { s: at(17), e: at(19, 30), niveau: "Fuld" }];
  assert.equal(autoStatus(bands, new Date(at(15)), "Mellem", 7.82, { now: (x) => `Automatisk ${levelName(x).toLowerCase()}`, next: levelName }), "Nu: Automatisk mellem (7,82 kr) · Næste: Høj kl. 17.00–19.30", "the card shows Fuld as Høj");
}
{
  const { noMeterParts } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const dele = [{ id: "lys", del: "l", kilde: null }, { id: "c1", del: "c", navn: "Kompressor i garagen (sluk ved start)", entity_id: "input_boolean.kompressor", kilde: null },
    { id: "c2", del: "c", navn: "AL Køkken (fra under spare-presets)", entity_id: "switch.koekkenet_adaptive_lighting_koekkenet", kilde: null },
    { id: "c3", del: "c", navn: "Køleskab", entity_id: "input_boolean.koleskab", kilde: "sensor.koleskab_energy" }, { id: "c4", navn: "Hjælper", ingen_maaler_noedvendig: true }];
  assert.deepEqual(noMeterParts(dele), ["Kompressor i garagen"], "AL switches, metered parts and marked parts are not counted");
  assert.equal(noMeterParts(undefined), null);
}
{
  const { levelNames, levelColors, levelColor } = await import("../src/cards/shared/power-save.js");
  const G = "#4ade80", Y = "#fbbf24", O = "#fb923c", R = "#f87171", P = "#d946ef";
  assert.deepEqual(levelNames(undefined), ["Let", "Mellem", "Fuld"], "falls back to the three classic levels");
  assert.deepEqual(levelNames([{ navn: "A" }, { navn: "B" }]), ["A", "B"]);
  assert.deepEqual(levelNames(["1", "2", "3", "4", "5", "6"]), ["Let", "Mellem", "Fuld"], "more than 5 is not a level list");
  assert.deepEqual(Object.values(levelColors(["a"])), [R]);
  assert.deepEqual(Object.values(levelColors(["a", "b"])), [Y, R]);
  assert.deepEqual(Object.values(levelColors(["Let", "Mellem", "Fuld"])), [G, Y, R], "3 levels keep green / yellow / red");
  assert.deepEqual(Object.values(levelColors(["a", "b", "c", "d"])), [G, Y, O, R]);
  assert.deepEqual(Object.values(levelColors(["a", "b", "c", "d", "e"])), [G, Y, O, R, P]);
  assert.equal(levelColor("Fuld"), R);
}
console.log("level colours ok");

{
  // b10: 1–5 levels, any step up at once, a step down waits for the hold time
  const { levelTimesN, levelForPriceN } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const ids = ["Let", "Mellem", "Fuld", "Niveau4", "Niveau5"], lims = [6.5, 8, 10, 12];
  assert.equal(levelForPriceN(5, ids, lims), "Let"); assert.equal(levelForPriceN(10, ids, lims), "Niveau4"); assert.equal(levelForPriceN(99, ids, lims), "Niveau5");
  assert.equal(levelForPriceN(99, ["Let"], []), "Let", "one level");
  const at = (h, m = 0) => new Date(`2026-12-03T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`).getTime();
  const sl = [[16, 0, 7], [16, 15, 8.5], [16, 30, 7], [16, 45, 7], [17, 0, 7]].map(([h, m, p]) => ({ s: at(h, m), e: at(h, m) + 9e5, p }));
  const b = levelTimesN(at(16), at(17, 15), sl, ids, lims, 30 * 6e4, true);
  assert.deepEqual(b.map((x) => [new Date(x.s).getHours() + ":" + new Date(x.s).getMinutes(), x.niveau]), [["16:0", "Mellem"], ["16:15", "Fuld"], ["16:45", "Mellem"]], "up at once, down after 30 min");
  const b9 = levelTimesN(at(16), at(17, 15), sl, ["Let", "Mellem", "Fuld"], [7.5, 10], 30 * 6e4, false);
  assert.deepEqual(b9.map((x) => x.niveau), ["Let"], "b9: a short step up to Mellem waits");
}
console.log("levels 1-5 ok");

{
  // b11 "Sluk med bekræft": bell on rows the integration marks with `advarsel`, panel with speaker/text/test; b10 (no
  // `advarsel`) shows nothing new.
  const Card = customElements.get("ha-power-save-card");
  const self = Object.create(Card.prototype);
  self._cellPend = new Map(); self._adv = null; self._advMsg = null; self._cfg = { parts: "sensor.sparetilstand_dele" };
  const dm = { advarsel_stille: { fra: 21, til: 7 } };
  self._hass = { states: { "sensor.sparetilstand_dele": { attributes: { del_matrix: dm } },
    "media_player.room": { entity_id: "media_player.room", attributes: { friendly_name: "Room" } } } };
  const row = { id: "stik:switch.ps", navn: "PlayStation", celler: { Let: "sluk_bekraeft" }, advarsel: { hoejttaler: null, status: "spurgt" } };
  assert.match(self._advBell(row), /data-act="dm-adv"/); assert.match(self._advBell(row), /bell-ring/);
  assert.equal(self._advBell({ ...row, advarsel: undefined }), "", "b10: no bell");
  assert.equal(self._advBell({ ...row, celler: { Let: "sluk" }, advarsel: {} }), "", "not used and no speaker: no bell");
  const html = self._advHtml(row);
  assert.match(html, /Ingen højttaler/); assert.match(html, /value="media_player.room"/); assert.match(html, /Prøv beskeden/);
  assert.match(html, /Stille tid 21–7/); assert.match(html, /Spurgt på telefonen/);
  assert.doesNotMatch(html, /Vælg "Sluk med bekræft"/);
  assert.match(self._advHtml({ ...row, celler: { Let: "sluk" } }), /Vælg "Sluk med bekræft"/);
}
console.log("sluk med bekræft ok");

{
  // integration 0.1.0b15: categories (only how the table is shown), fold, "Ordne og kategorier"; without kategorier
  // the table is grouped by the kind of part as before.
  const Card = customElements.get("ha-power-save-card");
  const self = Object.create(Card.prototype);
  self._fold = new Set(["lys"]); self._arr = false;
  const rows = [{ id: "rum:stue", navn: "Stue", gruppe: "rum", kategori: "lys" }, { id: "custom_opvask", navn: "Opvask", gruppe: "egne", kategori: "hvidevarer", kategori_forslag: "hvidevarer" },
    { id: "custom_vask", navn: "Vask", gruppe: "egne", kategori: "hvidevarer", kategori_egen: true, kategori_forslag: "andet" }];
  const dm = { raekker: rows, kategorier: [{ id: "lys", navn: "Lys" }, { id: "hvidevarer", navn: "Hvidevarer" }, { id: "andet", navn: "Andet" }] };
  const g = self._dmGroups(dm);
  assert.equal(g.cats, true); assert.deepEqual(g.groups.map((x) => [x.g, x.rows.length]), [["lys", 1], ["hvidevarer", 2], ["andet", 0]]);
  assert.deepEqual(self._dmGroups({ raekker: rows }).groups.map((x) => x.name), ["Lys i rummene", "Egne enheder"], "old integration");
  const head = self._dmGroupHead(g.groups[0], true);
  assert.match(head, /aria-expanded="false"/); assert.match(head, /chevron-right/);
  const arr = self._arrHtml(dm, g.groups);
  assert.match(arr, /data-dmk="custom_vask"/); assert.match(arr, /↺ Foreslået: Andet/); assert.match(arr, /data-act="dm-kdel" data-k="andet"/);
  assert.match(arr, /data-act="dm-up" data-id="custom_opvask" disabled/, "first in its category cannot go up");
  assert.match(arr, /Ingen enheder endnu/, "an empty category is shown while arranging");
}
console.log("kategorier ok");

{
  // integration 0.1.0b15: (i) per row with what each choice does, meter settings for own devices, "Sådan virker det".
  const Card = customElements.get("ha-power-save-card");
  const self = Object.create(Card.prototype);
  self._cfg = { parts: "sensor.sparetilstand_dele" }; self._help = null;
  const dm = { handling_navne: { sluk: "Sluk", ror_ikke: "Rør ikke" }, hjaelp: [{ titel: "Alt sættes tilbage", tekst: "Når perioden slutter …" }] };
  self._hass = { states: { "sensor.sparetilstand_dele": { attributes: { del_matrix: dm } }, "sensor.vask_power": { attributes: { device_class: "power", friendly_name: "Vask effekt" } } } };
  const row = { id: "custom_ab", navn: "Vask", entity_id: "switch.vask", handlinger: [{ id: "ror_ikke", navn: "Rør ikke" }, { id: "sluk", navn: "Sluk" }],
    forklaring: { ror_ikke: "Gør ingenting.", sluk: "Slukkes kun, når den ikke bruges." }, info: "Måler: sensor.vask_power", vagt: { maaler: "sensor.vask_power", under_watt: 5, hvile_min: 15 } };
  assert.match(self._helpBtn(row), /data-act="dm-help"/); assert.equal(self._helpBtn({ id: "x" }), "", "old integration: no (i)");
  const h = self._helpHtml(row);
  assert.match(h, /<dt>Sluk<\/dt><dd>Slukkes kun/); assert.match(h, /id="hvM"/); assert.match(h, /value="sensor.vask_power" selected/); assert.match(h, /dm-help-save/);
  assert.doesNotMatch(self._helpHtml({ ...row, vagt: undefined }), /hvM/, "only own devices can be edited");
  // b27: Forbered før perioden – off by default, choices from the integration.
  assert.doesNotMatch(h, /Forbered før perioden/, "only rows the integration offers it for");
  const pf = self._helpHtml({ ...row, forbered: { valg: [{ id: "koldere", navn: "Koldere" }, { id: "varmere", navn: "Varmere" }], enhed: "°C", minutter: [15, 30, 60], min: 0, maal: "koldere", vaerdi: null, nu: "" } });
  assert.match(pf, /Forbered før perioden/); assert.match(pf, /<option value="0" selected>Fra<\/option>/); assert.match(pf, /id="pfV"/); assert.match(pf, /dm-prep-save/);
  const pv = self._helpHtml({ ...row, forbered: { valg: [{ id: "trin", navn: "Højere trin" }], enhed: "trin", minutter: [30], min: 30, maal: "trin", vaerdi: 5, nu: "Forbereder nu – perioden starter kl. 17.00" } });
  assert.match(pv, /value="30" selected>30 min før/); assert.match(pv, /type="hidden" value="trin"/); assert.match(pv, /Forbereder nu/);
  const pt = self._helpHtml({ ...row, forbered: { valg: [{ id: "taendt", navn: "Hold tændt" }], enhed: "", minutter: [30], min: 0 } });
  assert.doesNotMatch(pt, /id="pfV"/, "keep on has no value");
  assert.match(self._howHtml(dm), /Sådan virker det/); assert.doesNotMatch(self._howHtml(dm), /Når perioden/, "closed at first"); self._howOpen = true; assert.match(self._howHtml(dm), /Når perioden/); assert.equal(self._howHtml({}), "");
}
console.log("forklaringer ok");

{
  // integration 0.1.0b18: "Sådan regnes besparelsen" from the integration, and the lines under the totals.
  const Card = customElements.get("ha-power-save-card");
  const self = Object.create(Card.prototype);
  self._cfg = { parts: "sensor.sparetilstand_dele", label_name: "sparetilstand_sluk" };
  const bs = { forklaring: "Vi sammenligner med jeres almindelige hverdag.", linjer: ["Målt på 3 enheder i dag: 1,20 kr (0,30 kWh).", "Ikke talt med (ingen måler): Kompressor."] };
  self._hass = { states: { "sensor.sparetilstand_dele": { state: "ok", attributes: { besparelse: bs } } } };
  self._extra = (k) => (k === "besparelse" ? bs : null);
  assert.match(self._about(), /Vi sammenligner med jeres almindelige hverdag/);
  assert.doesNotMatch(self._about(), /fjernvarmen/, "no district heating text from the integration's own explanation");
  self._extra = () => ({});
  assert.match(self._about(), /for hver del/, "older integration: the old text");
}
console.log("besparelse-forklaring ok");

{
  // integration 0.1.0b20: what did not follow (with «Prøv igen»), the end report line, the switches' (i), temperature.
  const Card = customElements.get("ha-power-save-card");
  const self = Object.create(Card.prototype);
  self._cfg = { parts: "sensor.sparetilstand_dele", label_name: "sparetilstand_sluk" };
  let tj = { til: true, fejl: [{ navn: "Stik A", tekst: "skulle være slukket, men er tændt" }], slut: null };
  self._extra = (k) => (k === "tjek" ? tj : null);
  assert.match(self._checks(), /prøvede tre gange/); assert.match(self._checks(), /Stik A skulle være slukket/); assert.match(self._checks(), /chk-retry/);
  tj = { fejl: [], slut: { status: "fejl", tid: "03/12 21.20", fejl: [{ navn: "Køleskab", tekst: "skulle være tændt, men svarer ikke" }] } };
  assert.match(self._checks(), /Perioden er slut, men ikke alt kom tilbage \(03\/12 21.20\)/);
  tj = { fejl: [], slut: { status: "ok", ok: 12, tid: "03/12 21.20", venter: [{ navn: "Køleskab", tekst: "tændes kl. 01.00 (billigste time)" }] } };
  assert.equal(self._checks(), "", "all OK: no warning");
  assert.match(self._checkInfo(), /alt kom tilbage \(12 enheder\)/); assert.match(self._checkInfo(), /tændes kl. 01.00/);
  self._extra = () => null;
  assert.equal(self._checks(), ""); assert.equal(self._checkInfo(), "", "older integration: nothing");
  self._hass = { states: { "sensor.koel_temp": { state: "4", attributes: { device_class: "temperature", friendly_name: "Køl temp" } } } };
  const V = { maaler: "", temp_maaler: "sensor.koel_temp", temp_graense: null, temp_standard: 8, temp_nu: 4.5, temp_margen: 2 };
  const h = self._tempEdit(V);
  assert.match(h, /value="sensor.koel_temp" selected/); assert.match(h, /placeholder="8"/); assert.match(h, /4,5 °C/);
}
console.log("tjek og temperatur ok");

{
  // integration b21 (Claude AI 2026-12-03): pause, questions on the card, plan for tomorrow, no estimated "Sparet indtil nu".
  const { advStatus, unitList } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const { pauseWhen } = await import("../src/cards/shared/power-save.js");
  const at = new Date("2026-12-03T13:00:00+01:00");
  // status texts
  assert.equal(advStatus({ status: "udsat", udsat_til: "2026-12-03T13:30:00+01:00" }), "Spørger igen kl. 13.30");
  assert.equal(advStatus({ status: "udsat" }), "Spørger igen om lidt");
  assert.equal(advStatus({ status: "slukket" }), "Slukket af sparetilstanden");
  assert.equal(advStatus({}), undefined);
  // level unit lines
  assert.equal(unitList(["Pynt: slukkes", "Skærm: slukkes", "Varmepumper: slukkes"]), "Pynt, skærm og varmepumper");
  assert.equal(unitList(["Pynt: a", "PlayStation: b"]), "Pynt og PlayStation", "a name with more capitals stays");
  assert.equal(unitList(["A: x", "B: x", "C: x", "D: x", "E: x", "F: x", "G: x", "H: x"]), "A, b, c, d, e, f og 2 mere");
  assert.equal(unitList(["Lys: tænder højst 20 %", "Lys: dæmpes"]), "Lys", "the same name once");
  assert.equal(unitList(undefined), ""); assert.equal(unitList([]), "");
  // plan periods carry id and sprunget_over (and stay without them)
  const pp2 = planPeriods({ attributes: { blocks: [], perioder: [{ id: "2026-12-03T17:00:00+01:00", start: "2026-12-03T17:00:00+01:00", slut: "2026-12-03T20:00:00+01:00", kor: true, sprunget_over: true }, { start: "2026-12-03T21:00:00+01:00", slut: "2026-12-03T22:00:00+01:00", kor: true }] } }, at);
  assert.equal(pp2[0].id, "2026-12-03T17:00:00+01:00"); assert.equal(pp2[0].skip, true);
  assert.equal(pp2[1].id, null); assert.equal(pp2[1].skip, false);
  // psNow pause: main switch first, then the status sensor; only in the future and only while off
  const hs = (main, status) => ({ states: { "switch.ex": main, ...(status ? { "sensor.ex_status": status } : {}) } });
  const off = (a = {}) => ({ state: "off", attributes: a });
  assert.equal(psNow(hs(off({ pause_til: "2026-12-03T15:30:00+01:00" })), { entity: "switch.ex" }, at).pause.getHours(), 15);
  assert.equal(psNow(hs(off({ pause_til: null }), { state: "pause", attributes: { pause_til: "2026-12-03T16:00:00+01:00" } }), { entity: "switch.ex" }, at).pause.getHours(), 16);
  assert.equal(psNow(hs(off({ pause_til: "2026-12-03T12:00:00+01:00" })), { entity: "switch.ex" }, at).pause, null, "a pause in the past is over");
  assert.equal(psNow(hs({ state: "on", attributes: { pause_til: "2026-12-03T15:30:00+01:00" } }), { entity: "switch.ex" }, at).pause, null);
  assert.equal(psNow(hs(off()), { entity: "switch.ex" }, at).pause, null, "older integration: no pause");
  assert.equal(psIds(hs(off(), { state: "x", attributes: {} }), { entity: "switch.ex" }).status, "sensor.ex_status");
  assert.equal(pauseWhen(at, new Date("2026-12-03T15:30:00+01:00")), "til kl. 15.30");
  assert.equal(pauseWhen(at, new Date("2026-12-04T00:00:00+01:00")), "resten af dagen");
  assert.equal(pauseWhen(at, new Date("2026-12-04T06:00:00+01:00")), "til i morgen kl. 06.00");
}
{
  const Card = customElements.get("ha-power-save-card"), self = Object.create(Card.prototype);
  self._cellPend = new Map(); self._cfg = { parts: "sensor.ex_dele" }; self._hass = { states: { "sensor.ex_dele": { attributes: { del_matrix: {} } } } };
  const html = self._advHtml({ id: "stik:switch.example", navn: "Example", celler: { Let: "sluk_bekraeft" }, advarsel: { status: "udsat", udsat_til: "2026-12-03T13:30:00+01:00" } });
  assert.match(html, /\(Sluk nu \/ 30 min mere \/ Lad den køre\)/); assert.doesNotMatch(html, /Sluk når den er færdig/);
  assert.match(html, /Spørger igen kl\. 13\.30/);
}
console.log("b21 helpers ok");

{
  // b21 rendered: the card's hero, questions and plan (sections are read back from the patch signatures)
  const { renderCard, disconnect } = await import("./helpers/fake-dom.mjs");
  const RealDate = Date, NOW = new RealDate("2026-12-03T13:00:00+01:00").getTime();
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
  const iso = (h, m = 0, d = 3) => `2026-12-0${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`;
  const svc = { pause: {}, genoptag: {}, svar_spoergsmaal: {}, spring_periode: {}, laas_niveau: {} };
  const calls = [];
  const cfg = { entity: "switch.ex", level: "select.ex_niveau", parts: "sensor.ex_dele", plan: "sensor.ex_plan", saved_today: "sensor.ex_sparet_i_dag", saved_power: "sensor.ex_sparer_nu" };
  const tomorrow = { dag: "2026-12-04", dato: "4. december", priser_klar: true, laast_niveau: null, laast_navn: null,
    kan_laase: [{ id: "Let", navn: "Let", farve: "#4ade80" }, { id: "Fuld", navn: "Høj", farve: "#f87171" }],
    perioder: [
      { id: iso(7, 0, 4), start: iso(7, 0, 4), slut: iso(9, 0, 4), kor: true, korer: true, sprunget_over: false, maks: 4.1, forventet_kr: 3.4,
        niveauer: [{ start: iso(7, 0, 4), slut: iso(8, 0, 4), niveau: "Let", navn: "Let", farve: "#4ade80" }, { start: iso(8, 0, 4), slut: iso(9, 0, 4), niveau: "Fuld", navn: "Høj", farve: "#f87171" }] },
      { id: iso(17, 0, 4), start: iso(17, 0, 4), slut: iso(20, 0, 4), kor: true, korer: true, sprunget_over: true, maks: 5, forventet_kr: 0.2, niveauer: [{ start: iso(17, 0, 4), slut: iso(20, 0, 4), niveau: "Fuld", navn: "Høj", farve: "#f87171" }] }],
    niveau_enheder: { Let: ["Pynt: slukkes", "Skærm: slukkes"], Fuld: ["Pynt: slukkes", "Skærm: slukkes", "Varmepumper: slukkes", "Lys: tænder højst 20 %"] },
    forventet_kr: 3.6, tekst: "I morgen spares der to gange." };
  const make = ({ main = "on", mainA = {}, parts = {}, plan = {}, services = svc } = {}) => {
    const states = {
      "switch.ex": { state: main, attributes: mainA },
      "select.ex_niveau": { state: "Let", attributes: { options: ["Let", "Mellem", "Fuld"] } },
      "sensor.ex_dele": { state: "ok", attributes: { dele: [], ...parts } },
      "sensor.ex_plan": { state: "ok", attributes: { blocks: [{ start: iso(12), end: iso(14) }], perioder: [{ id: iso(12), start: iso(12), slut: iso(14), kor: true, maks: 3 }], ...plan } },
      "sensor.ex_sparet_i_dag": { state: "2.5", last_updated: iso(12), attributes: { dato: "2026-12-03" } },
      "sensor.ex_sparer_nu": { state: "400", attributes: { kr_pr_time: 1.2 } },
    };
    return { states, services: { sparetilstand: services }, callService: (d, s, x) => { calls.push([d, s, x]); return Promise.resolve(); }, callWS: () => Promise.resolve({}) };
  };
  const sig = (card, id) => card._sig.get(id) || "";
  const click = (card, act, data = {}) => card._click({ target: { closest: () => ({ dataset: { act, ...data }, disabled: false }) } });

  // running: pause chooser, measured saving only (no tick)
  let card = await renderCard("ha-power-save-card", cfg, make());
  let hero = sig(card, "hero");
  assert.match(hero, /Kører nu/); assert.match(hero, /data-act="ps-pause" data-h="1"/); assert.match(hero, /Resten af dagen/);
  assert.match(hero, /Sparet indtil nu/); assert.match(hero, /ca\. 2,50 kr/); assert.doesNotMatch(hero, /data-tick/, "no estimate on top of the measured value");
  assert.match(hero, /Sparer lige nu/);
  click(card, "ps-pause", { h: "2" });
  assert.deepEqual(calls.at(-1), ["sparetilstand", "pause", { timer: 2 }]);
  assert.match(sig(card, "hero"), /data-h="1" aria-label="Pause i 1 time" disabled/, "held until the state changes");
  click(card, "ps-pause", { rest: "1" }); // ignored by the real DOM (disabled); the service shape is still right
  assert.deepEqual(calls.at(-1), ["sparetilstand", "pause", { resten_af_dagen: true }]);
  click(card, "ps-info", { k: "pause" }); assert.match(sig(card, "hero"), /Pausen gælder også efter en genstart/);
  disconnect(card);
  // older integration: no pause service, no chooser
  card = await renderCard("ha-power-save-card", cfg, make({ services: {} }));
  assert.doesNotMatch(sig(card, "hero"), /ps-pause/); assert.equal(sig(card, "qs"), ""); assert.doesNotMatch(sig(card, "plan"), /I morgen ·|ps-skip/);
  disconnect(card);

  // paused: big "Pause", until when, "Fortsæt nu"
  card = await renderCard("ha-power-save-card", cfg, make({ main: "off", mainA: { pause_til: iso(15, 30) }, parts: { pause: { til: iso(15, 30), fra: iso(12, 30), resten_af_dagen: false, genoptager: "plan" } } }));
  hero = sig(card, "hero");
  assert.match(hero, /class="hero pause"/); assert.match(hero, />Pause</); assert.match(hero, /Til kl\. 15\.30 – så fortsætter planen af sig selv/);
  assert.match(hero, /Fortsæt nu/); assert.doesNotMatch(hero, /data-act="ps-pause"/);
  click(card, "ps-resume"); assert.deepEqual(calls.at(-1), ["sparetilstand", "genoptag", {}]);
  disconnect(card);
  card = await renderCard("ha-power-save-card", cfg, make({ main: "off", parts: { pause: { til: iso(0, 0, 4), resten_af_dagen: true, genoptager: "plan" } } }));
  assert.match(sig(card, "hero"), /Resten af dagen – planen fortsætter i morgen/);
  disconnect(card);
  // off with a period later today: the chooser shows; off with nothing today: it does not
  card = await renderCard("ha-power-save-card", cfg, make({ main: "off", plan: { blocks: [{ start: iso(17), end: iso(19) }], perioder: [{ id: iso(17), start: iso(17), slut: iso(19), kor: true }] } }));
  assert.match(sig(card, "hero"), /Planlagt/); assert.match(sig(card, "hero"), /ps-pause/);
  disconnect(card);
  card = await renderCard("ha-power-save-card", cfg, make({ main: "off", plan: { blocks: [], perioder: [] } }));
  assert.doesNotMatch(sig(card, "hero"), /ps-pause/);
  disconnect(card);

  // questions banner
  const q = { del: "stik:switch.example", navn: "PlayStation", titel: "Skal PlayStation slukkes?", besked: "Strømmen er dyr lige nu.", spurgt: iso(12, 50), udsat_til: null,
    knapper: [{ svar: "SLUKNU", titel: "Sluk nu" }, { svar: "UDSAET", titel: "30 min mere" }, { svar: "LADKOER", titel: "Lad den køre" }] };
  card = await renderCard("ha-power-save-card", cfg, make({ parts: { spoergsmaal: [q] } }));
  let qs = sig(card, "qs");
  assert.match(qs, /Skal PlayStation slukkes\?/); assert.match(qs, /Strømmen er dyr lige nu/); assert.match(qs, /Spurgt kl\. 12\.50/);
  assert.match(qs, /data-svar="UDSAET"[^>]*>30 min mere/); assert.doesNotMatch(qs, /disabled/);
  click(card, "ps-svar", { del: q.del, svar: "UDSAET" });
  assert.deepEqual(calls.at(-1), ["sparetilstand", "svar_spoergsmaal", { del: q.del, svar: "UDSAET" }]);
  assert.match(sig(card, "qs"), /disabled/, "buttons wait for the answer");
  card.hass = make({ parts: { spoergsmaal: [{ ...q, udsat_til: iso(13, 30) }] } });
  qs = sig(card, "qs"); assert.doesNotMatch(qs, /disabled/, "the attribute changed: buttons again"); assert.match(qs, /Spørger igen kl\. 13\.30/);
  disconnect(card);

  // plan: today's skip button, tomorrow's block
  card = await renderCard("ha-power-save-card", cfg, make({ plan: { i_morgen: tomorrow, perioder: [
    { id: iso(12), start: iso(12), slut: iso(14), kor: true, maks: 3 }, { id: iso(7, 0, 4), start: iso(7, 0, 4), slut: iso(9, 0, 4), kor: true }] } }));
  let plan = sig(card, "plan");
  assert.match(plan, /data-act="ps-skip" data-id="2026-12-03T12:00:00\+01:00" data-v="1"/); assert.match(plan, /Spring over/);
  assert.match(plan, /I morgen · 4\. december/); assert.match(plan, /I morgen spares der to gange/);
  assert.equal((plan.match(/I morgen kl\. 07\.00/g) || []).length, 0, "tomorrow's periods are only in the I morgen block");
  assert.match(plan, /class="db-p "[^>]*left:29\.17%;width:8\.33%/, "07–09 on the 24 hour bar");
  assert.match(plan, /class="db-p sk"/); assert.match(plan, /Kør alligevel/); assert.match(plan, /sparer ca\. 3,40 kr/); assert.doesNotMatch(plan, /0,20 kr/);
  assert.match(plan, /<b>Let:<\/b> Pynt og skærm/); assert.match(plan, /<b>Høj:<\/b> Pynt, skærm, varmepumper og lys/);
  assert.match(plan, /Niveau i morgen/); assert.match(plan, /aria-checked="true" data-act="ps-lock" data-dag="2026-12-04" data-v=""><b>Som valgt/);
  assert.match(plan, /Forventet besparelse i morgen: ca\. 3,60 kr/);
  click(card, "ps-skip", { id: iso(12), v: "1" }); assert.deepEqual(calls.at(-1), ["sparetilstand", "spring_periode", { start: iso(12), spring: true }]);
  assert.match(sig(card, "plan"), /Springes over/, "shown at once");
  click(card, "ps-lock", { dag: "2026-12-04", v: "Fuld" }); assert.deepEqual(calls.at(-1), ["sparetilstand", "laas_niveau", { dato: "2026-12-04", niveau: "Fuld" }]);
  assert.match(sig(card, "plan"), /I morgen bruges Høj i alle perioder/);
  click(card, "ps-lock", { dag: "2026-12-04", v: "" }); assert.deepEqual(calls.at(-1), ["sparetilstand", "laas_niveau", { dato: "2026-12-04", niveau: "" }]);
  disconnect(card);
  // prices not ready yet
  card = await renderCard("ha-power-save-card", cfg, make({ plan: { i_morgen: { dag: "2026-12-04", dato: "4. december", priser_klar: false, perioder: [], kan_laase: [] } } }));
  assert.match(sig(card, "plan"), /Morgendagens priser kommer normalt ved 13-tiden/);
  disconnect(card);
  globalThis.Date = RealDate;
}
{
  // b21: "Højst slukket" is a choice – "Ingen grænse" (0) by default, else half hours sent as minutes
  const c = new (customElements.get("ha-power-save-card"))();
  const none = c._maxOffSelect(undefined), four = c._maxOffSelect(240);
  assert.match(none, /<option value="0" selected>Ingen grænse<\/option>/);
  assert.match(none, /<option value="30" >0,5 t<\/option>/);
  assert.match(four, /<option value="240" selected>4 t<\/option>/);
  assert.match(c._maxOffSelect(45), /<option value="45" selected>0,75 t<\/option>/, "an old value off the grid is kept");
}
{
  // b21: "Start nu – til strømmen er billig" when the integration has the service; the sub text while it runs
  const c = new (customElements.get("ha-power-save-card"))();
  c.setConfig({ entity: "switch.ps", parts: "sensor.ps_dele" });
  const st = (on, cheap) => ({ "switch.ps": { state: on ? "on" : "off", attributes: { til_billig: cheap } }, "sensor.ps_dele": { state: "0", attributes: {} } });
  c._hass = { states: st(false, false), services: { sparetilstand: { start_til_billig: {} } } };
  assert.match(c._hero(new Date()), /data-act="ps-cheap"/);
  c._hass = { states: st(true, true), services: { sparetilstand: { start_til_billig: {} } } };
  assert.match(c._hero(new Date()), /Kører til strømmen er billig/);
  c._hass = { states: st(false, false), services: { sparetilstand: {} } };
  assert.doesNotMatch(c._hero(new Date()), /ps-cheap/, "an older integration: no button");
}
console.log("b21 card ok");
{
  // b22: "Når ingen er hjemme" (column Væk) and "Start når det er billigst" on machine rows
  const c = new (customElements.get("ha-power-save-card"))();
  const an = { sluk: "Sluk", ror_ikke: "Rør ikke" };
  const r = { id: "skaerm", navn: "Skærm", handlinger: [{ id: "ror_ikke", navn: "Rør ikke" }, { id: "sluk", navn: "Sluk" }], vaek: null };
  assert.match(c._dmVaek(r, an), /<option value="standard" selected>Som niveauet<\/option>/);
  assert.match(c._dmVaek({ ...r, vaek: "sluk" }, an), /<option value="sluk" selected>Sluk<\/option>/);
  assert.match(c._dmVaek({ ...r, vaek: "sluk" }, an), /class="dmc do own"/);
  assert.equal(c._vaekHtml({}), "", "an older integration: no away box");
  const box = c._vaekHtml({ vaek: { aktiv: true, forsinkelse_min: 30, tekst: "Ingen er hjemme" } });
  assert.match(box, /dmvk on/); assert.match(box, /<option value="30" selected>30 min<\/option>/); assert.match(box, /<option value="0" >Med det samme<\/option>/);
  assert.equal(c._machBtn(r), "", "no button on a row that is not a machine");
  const m = { id: "custom_dish", navn: "Opvaskemaskine", billigst: { varighed_min: 90, senest: "06:30", job: null } };
  assert.match(c._machBtn(m), /data-act="dm-mach"/);
  const panel = c._machHtml(m);
  assert.match(panel, /<option value="90" selected>1,5 t<\/option>/); assert.match(panel, /value="06:30"/); assert.match(panel, /dm-mach-go/);
  const job = { ...m, billigst: { ...m.billigst, job: { status: "venter", tekst: "Starter kl. 02.15 og er færdig ca. kl. 03.45" } } };
  assert.match(c._machJob(job), /Starter kl\. 02\.15/); assert.match(c._machJob(job), /dm-mach-now/); assert.match(c._machJob(job), /dm-mach-x/);
  assert.doesNotMatch(c._machJob({ ...m, billigst: { job: { status: "koerer", tekst: "Tændt" } } }), /dm-mach-now/, "no Start nu while it runs");
  // the price graph gets a band with the machine icon
  const { collectPlans } = await import("../src/cards/shared/price-plan.js");
  const in1 = new Date(Date.now() + 3600e3).toISOString(), in3 = new Date(Date.now() + 3 * 3600e3).toISOString();
  const hass = { states: { "sensor.sparetilstand_plan": { state: "x", attributes: { perioder: [], blocks: [], hvidevare_start: [{ del: "custom_dish", navn: "Opvaskemaskine", plan_ikon: "dish", start: in1, slut: in3 }, { del: "old", start: "2020-01-01T00:00:00Z", slut: "2020-01-01T01:00:00Z" }] } } } };
  const plans = collectPlans(hass, {});
  assert.equal(plans.length, 1, "past jobs are left out");
  assert.equal(plans[0].icon, "dish"); assert.equal(plans[0].name, "Opvaskemaskine"); assert.equal(plans[0].runs[0].t, Date.parse(in1));
  assert.equal(collectPlans(hass, { power_save: false }).length, 0);
}
console.log("b22 card ok");
{
  // b23: log book (who/why, grouped per day, filter per device via the service) and month report (Claude AI 2026-12-03)
  const { logDay, logSub } = await import("../src/cards/ha-power-save-card/ha-power-save-card.js");
  const { renderCard, disconnect } = await import("./helpers/fake-dom.mjs");
  const now = new Date("2026-12-03T15:00:00+01:00");
  assert.equal(logDay("2026-12-03", now), "I dag"); assert.equal(logDay("2026-12-02", now), "I går");
  assert.equal(logDay("2026-11-28", now), "28. november"); assert.equal(logDay("2025-12-28", now), "28. december 2025");
  assert.equal(logSub({ hvem: "Sparetilstand", hvorfor: "Sparer på niveau Mellem" }), "Sparetilstand · Sparer på niveau Mellem");
  assert.equal(logSub({ hvem: "Eksempel", hvorfor: "", n: 3, sidst_tid: "14.40" }), "Eksempel · 3 gange, sidst 14.40");

  const ws = [];
  // the card groups by the real date, so the rendered log uses today/yesterday relative to now (not a fixed date)
  const dkey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = dkey(new Date()), yesterday = dkey(new Date(Date.now() - 864e5));
  const entry = (t, type, af, hvem, tekst, enheder, dato = today) => ({ t, type, af, hvem, hvorfor: "Fordi", tekst, enheder, dato, klokken: "14.05" });
  const log = { state: "3", last_updated: "2026-12-03T14:05:00+01:00", attributes: {
    poster: [entry(3, "sat_tilbage", "integration", "Sparetilstand", "Sat tilbage som før: Printer", ["switch.printer"]),
      entry(2, "overstyret", "person", "Eksempel", "Tændt i hånden: Konsol", ["switch.console"]),
      entry(1, "slukket", "integration", "Sparetilstand", "Slukket: Printer", ["switch.printer"], yesterday)],
    enheder: [{ id: "switch.printer", navn: "Printer", antal: 2 }, { id: "switch.console", navn: "Konsol", antal: 1 }] } };
  const month = { state: "13.5", attributes: {
    denne_maaned: { maaned: "2026-12", navn: "december 2026", kr: 13.5, kwh: 5, enheder: [{ id: "a", navn: "Varmepumper", kr: 10, kwh: 3 }, { id: "b", navn: "Lys", kr: 3.5, kwh: 2, beregnet: true }],
      linjer: ["Fra 3. december 2026 til nu har Sparetilstand sparet ca. 13,50 kr (5 kWh).", "Mest sparet: Varmepumper 10,00 kr og Lys 3,50 kr.", "Ikke talt med (ingen måler): Pynt."] },
    tidligere: [{ maaned: "2026-11", navn: "november 2026", kr: 40, kwh: 12, enheder: [], linjer: ["I november 2026 har Sparetilstand sparet ca. 40,00 kr (12 kWh)."] }], push: true } };
  const states = {
    "switch.ex": { state: "off", attributes: {} },
    "sensor.ex_dele": { state: "ok", attributes: { dele: [], funktioner: { maanedsrapport: true } } },
    "sensor.sparetilstand_logbog": log, "sensor.sparetilstand_maanedsrapport": month,
    "switch.sparetilstand_maanedsrapport": { state: "on", attributes: {} },
  };
  const hass = { states, services: { sparetilstand: { logbog: {} } }, callService: () => Promise.resolve(),
    callWS: (m) => { ws.push(m); return Promise.resolve({ response: { poster: [log.attributes.poster[0], log.attributes.poster[2]] } }); } };
  const card = await renderCard("ha-power-save-card", { entity: "switch.ex", parts: "sensor.ex_dele" }, hass);
  const sig = (id) => card._sig.get(id) || "";
  // month report
  let mo = sig("month");
  assert.match(mo, /Sparet denne måned/); assert.match(mo, /13,50 kr/); assert.match(mo, /5,0 kWh/);
  assert.match(mo, /Varmepumper/); assert.match(mo, /\(regnet ud\)/); assert.doesNotMatch(mo, /Mest sparet:/, "the top line is shown as bars");
  assert.match(mo, /Ikke talt med \(ingen måler\): Pynt\./); assert.match(mo, /data-act="mo-pick" data-m="2026-11"/);
  card._click({ target: { closest: () => ({ dataset: { act: "mo-pick", m: "2026-11" }, disabled: false }) } });
  mo = sig("month"); assert.match(mo, /Sparet i november 2026/); assert.match(mo, /40 kr/);
  // log book: grouped per day, who and why, person lines marked
  let lb = sig("lb");
  assert.match(lb, /I dag/); assert.match(lb, /I går/); assert.match(lb, /Tændt i hånden: Konsol/); assert.match(lb, /Eksempel · Fordi/);
  assert.match(lb, /class="lb-person"/); assert.match(lb, /<option value="switch.printer" >Printer<\/option>/);
  // filter per device: all 7 days come from the service
  card._lbDev = "switch.printer"; card._logbook();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(ws.at(-1), { type: "call_service", domain: "sparetilstand", service: "logbog", service_data: { entity_id: "switch.printer" }, return_response: true });
  lb = sig("lb"); assert.doesNotMatch(lb, /Konsol<\/b>|Tændt i hånden/); assert.match(lb, /Slukket: Printer/);
  // the month message can be switched off under Ekstra
  assert.match(sig("extra"), /data-key="maanedsrapport"/); assert.match(sig("extra"), /Månedsrapport/);
  disconnect(card);
  // an older integration without the sensors: no panels
  const old = await renderCard("ha-power-save-card", { entity: "switch.ex", parts: "sensor.ex_dele" }, { states: { "switch.ex": states["switch.ex"], "sensor.ex_dele": states["sensor.ex_dele"] }, services: {}, callService: () => Promise.resolve(), callWS: () => Promise.resolve({}) });
  assert.equal(old._sig.get("month"), undefined); assert.equal(old._sig.get("lb"), undefined);
  disconnect(old);
}
console.log("b23 card ok");
{
  // b24: suggested new devices (own section for constant use), "Tilføj"/"Afvis" and suggested level limits
  const c = new (customElements.get("ha-power-save-card"))();
  c.setConfig({ entity: "switch.ps", parts: "sensor.ps_dele" });
  const dev = (id, extra = {}) => ({ entity_id: id, navn: "Example plug", tekst: "Slukket i de dyre timer, når den ikke bruges, spares ca. 120 kr om året.", kategori_navn: "Andet", handling_tekst: "Sluk i de dyre timer", kr_aar: 1234, ...extra });
  const sug = {
    tid: new Date("2026-12-03T12:00:00+01:00").getTime() / 1000, status: "ok", afviste: 2,
    enheder: [dev("switch.example_plug"), dev("switch.example_fridge", { navn: "Fridge", forsigtig: true, handling_tekst: "Sluk med bekræft – højst 1 time ad gangen" })],
    standby: [dev("switch.example_router", { navn: "Router", forsigtig: true })],
    graenser: { dage: 90, niveauer: [{ id: "Let", navn: "Let", nu: 4, forslag: 3.4, top_pct: 10, timer_om_ugen: 17 }, { id: "Mellem", navn: "Mellem", nu: 5, forslag: 3.95, top_pct: 5, timer_om_ugen: 8.2 }] },
  };
  c._hass = { states: { "switch.ps": { state: "off", attributes: {} }, "sensor.ps_dele": { state: "0", attributes: { forslag_nye: sug } } } };
  const h = c._sugHtml();
  assert.match(h, /Sidst gennemgået 3\. december 2026/);
  assert.match(h, /Nye enheder/); assert.match(h, /Bruger strøm hele tiden/);
  assert.match(h, /1\.234 kr<\/b><small>om året/);
  assert.equal((h.match(/data-act="sg-add"/g) || []).length, 3); assert.equal((h.match(/data-act="sg-no"/g) || []).length, 3);
  assert.equal((h.match(/Slukkes aldrig, mens den bruges/g) || []).length, 2, "careful kinds say so");
  assert.match(h, /Forslag til grænser/); assert.match(h, /3,40 kr/); assert.match(h, /de 10 % dyreste timer/); assert.match(h, /ca\. 17 timer om ugen/);
  assert.match(h, /data-act="sg-limits"/); assert.match(h, /Vis 2 afviste igen/);
  assert.equal(c._sugSub(), "3 forslag til flere enheder");
  const same = { ...sug, enheder: [], standby: [], afviste: 0, graenser: { ...sug.graenser, niveauer: sug.graenser.niveauer.map((r) => ({ ...r, nu: r.forslag })) } };
  c._hass.states["sensor.ps_dele"].attributes.forslag_nye = same;
  const s2 = c._sugHtml();
  assert.match(s2, /Ingen nye forslag lige nu/); assert.match(s2, /passer allerede med forslaget/); assert.doesNotMatch(s2, /sg-limits|Bruger strøm hele tiden|afviste igen/);
  const sent = []; c._call = async (...a) => { sent.push(a); };
  const tap = (act, data = {}) => c._click({ target: { closest: () => ({ dataset: { act, ...data }, disabled: false }) } });
  tap("sg-add", { id: "switch.example_plug" }); tap("sg-no", { id: "switch.example_router" }); tap("sg-limits"); tap("sg-run"); tap("sg-undo");
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(sent, [["sparetilstand", "tilfoej_forslag", { entity_id: "switch.example_plug" }], ["sparetilstand", "afvis_forslag", { entity_id: "switch.example_router" }],
    ["sparetilstand", "brug_graenseforslag", {}], ["sparetilstand", "analyser_forslag", {}], ["sparetilstand", "afvis_forslag", { entity_id: "*", fortryd: true }]]);
  c._hass.states["sensor.ps_dele"].attributes = {};
  assert.equal(c._sugHtml(), "", "an older integration: no section");
}
console.log("b24 card ok");
