// Today's pace on the front-page tiles and the price card's next cheap period / planned loads (Claude AI, 2026-12-02).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
await import("../src/cards/th-electricity-price-card/th-electricity-price-card.js");
await import("../src/cards/ha-home-status-grid-card/ha-home-status-grid-card.js");

const priceCard = () => { const C = customElements.get("th-electricity-price-card"); const c = new C(); c.setConfig({ levels: { cheap: 1.5, dear: 3, very_dear: 3.75, extreme: 5 } }); return c; };
const q = (h, m, p, len = 15) => ({ t: new Date(2026, 11, 2, h, m).getTime(), e: new Date(2026, 11, 2, h, m).getTime() + len * 6e4, p });

test("next cheap period is the first cheap run of at least an hour", () => {
  const c = priceCard(); const now = new Date(2026, 11, 2, 14, 5).getTime();
  // 14–15 normal, 15:00–15:30 cheap (too short), 16–17 normal, 17:00–18:15 cheap
  const s = [...[0, 15, 30, 45].map((m) => q(14, m, 2)), q(15, 0, 1), q(15, 15, 1), q(15, 30, 2), q(15, 45, 2), q(16, 0, 2, 60), q(17, 0, 1.2, 60), q(18, 0, 1.1), q(18, 15, 2)];
  const w = c.nextCheap(s, now);
  assert.equal(w.L, 0); assert.equal(new Date(w.t).getHours(), 17); assert.equal(new Date(w.e).getMinutes(), 15);
});

test("without cheap prices the cheapest level ahead is used, and a run in progress starts now", () => {
  const c = priceCard(); const now = new Date(2026, 11, 2, 14, 20).getTime();
  const s = [q(14, 0, 2, 60), q(15, 0, 2.2, 60), q(16, 0, 3.2, 60)];
  const w = c.nextCheap(s, now);
  assert.equal(w.L, 1); assert.equal(w.t, now); assert.equal(new Date(w.e).getHours(), 16);
});

test("planned loads: the car's plan shows before it is plugged in, merged across short gaps", () => {
  const c = priceCard(); c.setConfig({ charge: { plan: "sensor.plan", mode: "select.mode", name: "Bil" }, planned: true });
  const iso = (h, m) => new Date(Date.now() + 864e5).setHours(h, m, 0, 0) && new Date(new Date(Date.now() + 864e5).setHours(h, m, 0, 0)).toISOString();
  c._h = { states: { "select.mode": { state: "smart" }, "sensor.plan": { state: "x", attributes: { blocks: [{ start: iso(2, 0), end: iso(2, 30) }, { start: iso(2, 45), end: iso(3, 0) }, { start: iso(5, 0), end: iso(5, 30) }] } } } };
  assert.equal(c.planned(null).length, 0); // not plugged in: nothing about the car is shown
  c.cfg.charge.cable = "binary_sensor.plug"; c._h.states["binary_sensor.plug"] = { state: "on" };
  const p = c.planned({});
  assert.equal(p.length, 1); assert.equal(p[0].runs.length, 2); assert.equal(p[0].live, true); assert.equal(p[0].icon, "car");
  c._h.states["select.mode"].state = "off"; assert.equal(c.planned(null).length, 0);
  c.setConfig({ charge: { plan: "sensor.plan" } }); assert.equal(c.planned(null).length, 0); // off unless configured
});

test("today's pace: median of earlier days up to the same time of day", () => {
  const S = customElements.get("ha-home-summary-card"); const s = new S(); s.config = { today_pace: true };
  const now = new Date(); const day = (k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - k).getTime();
  const days = new Map(); for (let k = 1; k <= 7; k++) days.set(day(k), new Array(24).fill(k === 3 ? 10 : 1)); // one odd day (a meter glitch) is left out
  s._paceDays = new Map([["sensor.m", days]]);
  const n = s._paceNormal("sensor.m");
  assert.equal(n.n, 6); assert.equal(Math.round(n.full), 24); assert.ok(Math.abs(n.by - (now.getHours() + now.getMinutes() / 60)) < 0.02);
  assert.equal(s._paceLine("sensor.m", 0, "kWh").includes("upace"), true);
  s.config = {}; assert.equal(s._paceLine("sensor.m", 5, "kWh"), "");
});

test("sparetilstand plan levels colour the planned band per level (Claude AI, 2026-12-03)", async () => {
  const { planLevels, runPieces } = await import("../src/cards/th-electricity-price-card/th-electricity-price-card.js");
  const iso = (h, m = 0) => new Date(2026, 11, 3, h, m).toISOString(), ms = (h, m = 0) => new Date(2026, 11, 3, h, m).getTime();
  const lv = planLevels([{ start: iso(7, 15), slut: iso(21, 15), niveauer: [{ start: iso(7, 15), slut: iso(14, 30), niveau: "Mellem" }, { start: iso(14, 30), slut: iso(19, 45), niveau: "Fuld" }, { start: iso(19, 45), slut: iso(21, 15), niveau: "Mellem" }] }, { start: iso(1), slut: iso(2) }]);
  assert.deepEqual(lv.map((x) => x.n), ["Mellem", "Fuld", "Mellem"]);
  assert.deepEqual(planLevels(undefined), []);
  const pc = runPieces(ms(12), ms(22), lv);
  assert.deepEqual(pc.map((x) => [new Date(x.t).getHours() + ":" + new Date(x.t).getMinutes(), x.n]), [["12:0", "Mellem"], ["14:30", "Fuld"], ["19:45", "Mellem"], ["21:15", null]], "clipped to the run, the rest keeps the plan's own colour");
  assert.deepEqual(runPieces(ms(7), ms(8), []), [{ t: ms(7), e: ms(8), n: null }], "no levels = one piece");
});

test("price chart: the car's charger marker and legend show only when plugged in with a plan", () => {
  const c = priceCard(); c.setConfig({ charge: { plan: "sensor.plan", mode: "select.mode", name: "Bil", cable: "binary_sensor.plug" }, planned: true });
  const day = new Date(); day.setMinutes(0, 0, 0); const base = day.getTime();
  const all = Array.from({ length: 48 }, (_, i) => ({ t: base + i * 36e5 / 2, e: base + (i + 1) * 36e5 / 2, p: 1 + (i % 7) / 3 }));
  const iso = (k) => new Date(base + k * 36e5).toISOString();
  const hass = (plug) => ({ states: { "select.mode": { state: "smart" }, "binary_sensor.plug": { state: plug }, "sensor.plan": { state: "x", attributes: { mode: "smart", blocks: [{ start: iso(3), end: iso(5), kwh: 5, cost: 5 }] } } } });
  const out = {}; c.slots = () => ({ act: all.slice(0, 24), lastA: all[23], all }); c.set = (k, v) => { out[k] = v; };
  c.$ = (k) => ({ clientWidth: 800, clientHeight: 200, style: { setProperty() {} }, classList: { toggle() {} }, setAttribute() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 200 }; }, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, appendChild() {}, set innerHTML(v) { out[k] = v; }, get innerHTML() { return out[k] || ""; } });
  const render = (plug) => { for (const k of Object.keys(out)) delete out[k]; c._h = hass(plug); c._ps = ""; c._pk = ""; c.chart(c.charge()); return Object.values(out).join(""); };
  for (const plug of ["off", "unknown", "unavailable"]) { const h = render(plug); assert.ok(!/class="ppb|class="chg|class="pl[ "]|ppmc/.test(h), plug); assert.ok(!/ikke sat til|Billigst at lade/.test(h), plug); }
  const on = render("on"); assert.ok(/class="ppm ppmc"/.test(on) && /<span><svg/.test(on), "charger marker when plugged in"); assert.ok(!/class="ppb ppcar/.test(on), "no stripe for the car");
});
