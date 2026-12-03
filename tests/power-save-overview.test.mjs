// Sparetilstand b25 (Claude AI 2026-12-03): "Slukket lige nu" + "Tænd igen", the front card, "Besparelse over tid" and the
// expected saving per hour in the shared price-plan layer.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const O = await import("../src/cards/ha-power-save-card/overview.js");
const { collectPlans, legendHtml, hoverHtml, slotSavings, savingIn } = await import("../src/cards/shared/price-plan.js");
const { psIds } = await import("../src/cards/shared/power-save.js");
await import("../src/cards/ha-power-save-card/ha-power-save-card.js");

const rows = [
  { id: "stik:switch.example_tv", navn: "TV", ikon: "mdi:television", status: "slukket", tekst: "Slukket – står på standby", siden: "2026-12-03T17:05:00+01:00", kan_taendes: true },
  { id: "custom_fridge", navn: "Garage fridge", status: "billig", tekst: "Tændes kl. 22.00, når strømmen er billigst", kan_taendes: true },
  { id: "stik:switch.example_console", navn: "Console", status: "venter", tekst: "I brug – slukkes, når den er færdig", kan_taendes: true },
  { id: "varme:climate.example", navn: "Heat pump", status: "fejl", tekst: "Slukkede ikke", kan_taendes: false },
  { id: "pynt", navn: "Pynt og udendørslys", status: "overstyret", tekst: "Tændt igen kl. 18.00 – slukkes ikke igen i denne periode", kan_taendes: false },
];
// --- the list
const h = O.offListHtml(rows);
assert.equal((h.match(/data-act="ov-rel"/g) || []).length, 3, "a button on every row that can be switched on");
assert.match(h, />Tænd igen</); assert.match(h, />Lad være</, "a waiting device is left alone instead");
assert.match(h, /Venter på den billigste time/); assert.match(h, /Fejlede/); assert.match(h, /Tændt af en person/); assert.match(h, /siden kl\. 17\.05/);
assert.match(O.offListHtml(rows, { pend: new Set(["stik:switch.example_tv"]) }), /disabled aria-label="Tænd igen: TV">Tænder …/);
assert.match(O.offListHtml([]), /Intet er slukket/);
const c3 = O.offListHtml(rows, { compact: true, max: 3, more: "/x" });
assert.equal((c3.match(/class="ov-r /g) || []).length, 3); assert.match(c3, /\+ 2 mere – se alle/); assert.doesNotMatch(c3, /står på standby/, "compact rows show the status only");
assert.equal(O.offCount(rows), "2 slukket · 1 venter · 1 fejlede · 1 tændt igen");
assert.deepEqual(O.ovIds({ entity: "switch.sp" }), { off: "sensor.sp_slukket_nu", hist: "sensor.sp_besparelse_historik" });
assert.equal(psIds({ states: { "sensor.sp_slukket_nu": { state: "2" } } }, { entity: "switch.sp" }).off_now, "sensor.sp_slukket_nu");

// --- the front card: hidden while off/empty, list + call while saving
{
  const el = document.createElement(O.OFF_TAG);
  el.setConfig({ entity: "switch.sp", navigation_path: "/energi/spare" });
  el.hass = { states: { "sensor.sp_slukket_nu": { state: "0", attributes: { aktiv: false, liste: rows } } } };
  assert.equal(el.style.display, "none", "not shown when Sparetilstand is off");
  const calls = [];
  el.hass = { states: { "sensor.sp_slukket_nu": { state: "2", attributes: { aktiv: true, liste: rows } } }, callService: async (...a) => { calls.push(a); } };
  assert.equal(el.style.display, "");
  const html = el.shadowRoot.innerHTML;
  assert.match(html, /Slukket lige nu/); assert.doesNotMatch(html, /Pynt og udendørslys/, "rows switched on again are left out on the front");
  assert.match(html, /\+ 1 mere – se alle/);
  el._click({ target: { closest: () => ({ dataset: { act: "ov-rel", id: "stik:switch.example_tv" }, disabled: false }) }, preventDefault() {} });
  assert.deepEqual(calls, [["sparetilstand", "taend_igen", { del: "stik:switch.example_tv" }]]);
  assert.match(el.shadowRoot.innerHTML, /Tænder …/);
}

// --- history
const now = new Date("2026-12-03T15:00:00+01:00");
const hist = {
  dage: [["2026-11-30", 2, 0.3], ["2026-12-01", 3, 0.5], ["2026-12-02", 4.5, 0.6], ["2026-12-03", 1.25, 0.2]],
  maaneder: Array.from({ length: 12 }, (_, i) => { const m = i + 1 === 12 ? "2026-12" : `2026-${String(i + 1).padStart(2, "0")}`; return { maaned: i === 11 ? "2026-12" : i === 10 ? "2026-11" : `2026-${String(i + 1).padStart(2, "0")}`, navn: "x", kort: "jan feb mar apr maj jun jul aug sep okt nov dec".split(" ")[i], kr: i === 11 ? 8.75 : i === 10 ? 30 : 0, kwh: 0, kilde: i >= 10 ? "dage" : null, m }; }),
  aar_kr: 38.75, aar_kwh: 4, top_maaned: [{ id: "a", navn: "Heat pump", kr: 6 }, { id: "b", navn: "TV", kr: 2.75 }], top_aar: [{ id: "a", navn: "Heat pump", kr: 30 }],
};
const hm = O.histHtml(hist, {}, now);
assert.equal((hm.match(/class="hs-b[ "]/g) || []).length, 31, "one bar per day in December");
assert.match(hm, /Denne måned/); assert.match(hm, /8,75 kr/); assert.match(hm, /Mest sparet i måneden/); assert.match(hm, /Heat pump/);
assert.match(hm, /class="hs-b now"/, "today is marked");
assert.match(O.histHtml(hist, { i: 1 }, now), /<b>2\. december<\/b> · 4,50 kr/);
const hy = O.histHtml(hist, { mode: "aar" }, now);
assert.equal((hy.match(/class="hs-b[ "]/g) || []).length, 12); assert.match(hy, /De sidste 12 måneder/); assert.match(hy, /38,75 kr/); assert.match(hy, /Mest sparet i året/);
const hn = O.histHtml(hist, { mode: "maaned", m: "2026-11" }, now);
assert.equal((hn.match(/class="hs-b[ "]/g) || []).length, 30); assert.match(hn, /November 2026/);
assert.match(O.histHtml({ dage: [], maaneder: [] }, {}, now), /ikke gemt nogen dage endnu/);
assert.equal(O.histHtml(null), "");

// --- the power save card shows both panels and sends "Tænd igen"
{
  const c = document.createElement("ha-power-save-card");
  c.setConfig({ entity: "switch.sp", parts: "sensor.sp_dele", plan: "sensor.sp_plan", level: "select.sp_niveau" });
  c._hass = { states: { "switch.sp": { state: "on", attributes: {} }, "sensor.sp_slukket_nu": { state: "2", attributes: { aktiv: true, liste: rows } }, "sensor.sp_besparelse_historik": { state: "38.75", attributes: hist } }, services: {} };
  const P = {}; c.shadowRoot.getElementById = (id) => (P[id] ||= { hidden: true, innerHTML: "", isConnected: true });
  c._overview(now);
  assert.equal(P.ovP.hidden, false); assert.equal(P.hsP.hidden, false);
  assert.match(P.ov.innerHTML, /Slukket lige nu/); assert.match(P.hs.innerHTML, /Besparelse over tid/);
  const sent = []; c._call = (...a) => { sent.push(a); return Promise.resolve(); }; c._update = () => {};
  c._click({ target: { closest: () => ({ dataset: { act: "ov-rel", id: "custom_fridge" }, disabled: false }) } });
  assert.deepEqual(sent, [["sparetilstand", "taend_igen", { del: "custom_fridge" }]]);
  c._click({ target: { closest: () => ({ dataset: { act: "hs-mode", v: "aar" }, disabled: false }) } });
  assert.equal(c._hs.mode, "aar");
}

// --- expected saving per hour in the shared price layer
const t0 = Date.parse("2026-12-03T17:00:00+01:00");
const iso = (ms) => new Date(ms).toISOString();
const sav = [0, 1, 2, 3].map((q) => ({ start: iso(t0 + q * 9e5), slut: iso(t0 + (q + 1) * 9e5), kr: 0.5, kwh: 0.1 }));
assert.equal(slotSavings(sav).length, 4); assert.equal(slotSavings(null), null);
assert.equal(savingIn(slotSavings(sav), t0, t0 + 36e5), 2);
assert.equal(savingIn(slotSavings(sav), t0 + 4.5e5, t0 + 9e5), 0.25, "part of a slot counts by its share");
const hass = { states: { "sensor.sparetilstand_plan": { state: "1", attributes: {
  blocks: [{ start: iso(t0), end: iso(t0 + 36e5) }], perioder: [{ start: iso(t0), slut: iso(t0 + 36e5), niveauer: [{ start: iso(t0), slut: iso(t0 + 36e5), niveau: "Let" }] }],
  forventet_pr_time: sav } } } };
const realNow = Date.now; Date.now = () => t0 - 36e5;
const plans = collectPlans(hass, {});
Date.now = realNow;
assert.equal(plans.length, 1); assert.ok(plans[0].sav);
assert.match(legendHtml(plans, t0 - 36e5), /sparer ca\. 2,0 kr/);
assert.match(hoverHtml(plans, t0, t0 + 36e5), /sparer ca\. 2,0 kr/);
assert.match(hoverHtml(plans, t0, t0 + 9e5), /sparer ca\. 0,50 kr/);
const old = { states: { "sensor.sparetilstand_plan": { state: "1", attributes: { ...hass.states["sensor.sparetilstand_plan"].attributes, forventet_pr_time: undefined } } } };
Date.now = () => t0 - 36e5; const p2 = collectPlans(old, {}); Date.now = realNow;
assert.doesNotMatch(legendHtml(p2, t0 - 36e5) + hoverHtml(p2, t0, t0 + 36e5), /sparer/, "an older integration: nothing extra");
console.log("power save overview ok");
