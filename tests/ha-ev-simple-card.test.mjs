import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const filename = new URL("../src/cards/ha-ev-simple-card/ha-ev-simple-card.js", import.meta.url);
const words = await readFile(new URL("../src/shared/ev-words.js", import.meta.url), "utf8");
const card = (await readFile(filename, "utf8")).replace(/^import .*$/gm, "");
const source = `const onEnter = () => ({ armed: false, poke() {}, dispose() {} }), paint = () => {};\n${words}\n${card}`.replace(/^export /gm, "");
const registry = new Map();
class HTMLElement {
  attachShadow() { this.shadowRoot = { innerHTML: "", addEventListener() {} }; }
}
const context = {
  HTMLElement,
  customElements: { define(n, c) { registry.set(n, c); }, get(n) { return registry.get(n); } },
  window: { customCards: [] },
  Intl, Date, setTimeout, clearTimeout,
};
vm.runInNewContext(source + "\nObject.assign(this, { statusInfo, powerKw, headline, dayPart, stepReady, flipHalf, parseHM, fmtHM, parsePrices, hourlyPrices, priceLevel, priceView, chargerStatus, whenText, parseWhen, planBlocks, planDay, nextReady, aheadText, holdInfo, holdAsk, measuredText });", context, { filename: filename.pathname });
const Card = registry.get("ha-ev-simple-card");
assert.ok(Card, "card registers");
assert.equal(context.window.customCards.filter((c) => c.type === "ha-ev-simple-card").length, 1);
assert.equal(Card.getStubConfig().image, "");

const s = (state, attributes = {}) => ({ state: String(state), attributes });
const cfg = {
  battery: "sensor.b", range: "sensor.r", plugged: "binary_sensor.p", charger_power: "sensor.w", session_energy: "sensor.e",
  next_charge_start: "sensor.n", charge_status: "sensor.cs", charge_mode: "select.m", target_soc: "number.t",
  today_energy: "sensor.te", today_cost: "sensor.tc",
};
const base = () => ({
  "sensor.b": s(54), "sensor.r": s(231), "binary_sensor.p": s("on"), "sensor.w": s(0, { unit_of_measurement: "kW" }),
  "sensor.e": s(0), "sensor.n": s("unknown"), "sensor.cs": s("waiting"), "select.m": s("smart"),
  "number.t": s(80, { min: 20, max: 100, step: 5 }), "sensor.te": s(12.3), "sensor.tc": s(14.5),
});
function make(states, extra = {}) {
  const calls = [];
  const card = new Card();
  card.setConfig({ ...cfg, ...extra });
  card.hass = { states, callService: (d, sv, data) => { calls.push([d, sv, data]); return Promise.resolve(); } };
  return { card, calls, html: () => card.shadowRoot.innerHTML };
}
const now = new Date("2026-12-04T20:00:00");
const info = (states) => context.statusInfo({ states }, cfg, now);

// status texts
let st = base(); st["sensor.cs"] = s("charging"); st["sensor.w"] = s(7.4, { unit_of_measurement: "kW" });
assert.equal(info(st).text, "Lader nu · 7,4 kW");
st["sensor.w"] = s(7400, { unit_of_measurement: "W" });
assert.equal(info(st).text, "Lader nu · 7,4 kW");
st = base(); st["binary_sensor.p"] = s("off"); st["sensor.cs"] = s("disconnected");
assert.equal(info(st).text, "Ikke sat til");
st = base(); st["sensor.cs"] = s("done"); assert.equal(info(st).text, "Færdig");
st = base(); st["sensor.n"] = s("2026-12-05T02:15:00");
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter i morgen kl. 02:15)");
st["sensor.n"] = s("2026-12-04T23:30:00");
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter kl. 23:30)");
st["sensor.n"] = s("unknown", { blocks: [{ start: "2026-12-04T22:00:00", end: "2026-12-04T23:00:00", kwh: 7, cost: 5 }] });
assert.equal(info(st).text, "Sat til – venter på billig strøm (starter kl. 22:00)");
st = base(); st["select.m"] = s("off"); assert.equal(info(st).text, "Sat til – lader ikke (stoppet)");

// buttons
let m = make(base());
assert.match(m.html(), /data-mode="smart"/); assert.match(m.html(), /data-mode="now"/); assert.match(m.html(), /data-mode="off"/);
assert.match(m.html(), /class="b smart on"/, "active mode highlighted");
// A refused choice: the error is shown, no confirmation, and the lit button stays where the select is.
{
  const f = make(base());
  f.card.hass = { states: base(), callService: () => Promise.reject({ message: "Vent lidt" }) };
  await f.card._pickMode("off");
  assert.match(f.html(), /Det lykkedes ikke: Vent lidt/);
  assert.ok(!f.html().includes("✓ Valgt"));
  assert.match(f.html(), /class="b smart on"/);
  // "pause" is Stop, and a select that only offers "pause" gets that word.
  const p = make({ ...base(), "select.m": s("smart", { options: ["smart", "now", "pause"] }) });
  p.card._pickMode("off");
  assert.equal(p.calls[0][2].option, "pause");
  assert.match(make({ ...base(), "select.m": s("pause") }).html(), /class="b stop on"/);
  assert.match(make({ ...base(), "sensor.cs": s("waiting_cheap", { status_text: "Venter på billig strøm. Lader kl. 01:00." }) }).html(), /Venter på billig strøm\. Lader kl\. 01:00\./);
}
// Stopped while the select says Smart: Stop is lit, and Smart is sent once even on a double tap.
{
  const f = make({ ...base(), "sensor.cs": s("paused") });
  assert.match(f.html(), /class="b stop on"/);
  f.card._pickMode("smart"); f.card._pickMode("smart");
  assert.equal(f.calls.length, 1);
}
for (const o of ["smart", "now", "off"]) {
  m = make(base()); const sent = m.card._pickMode(o);
  assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: o }]]));
  assert.ok(!m.html().includes("✓ Valgt"), "nothing is confirmed before Home Assistant answers");
  await sent;
  m.card.hass = { states: { ...base(), "select.m": s(o) }, callService: () => Promise.resolve() };
  assert.match(m.html(), /✓ Valgt/);
}

// target -/+ clamped, debounced
m = make(base()); m.card._stepTarget(1); m.card._stepTarget(1);
assert.equal(m.calls.length, 0, "debounced");
assert.match(m.html(), />100<small>/);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["number", "set_value", { entity_id: "number.t", value: 100 }]]));
let hi = base(); hi["number.t"] = s(100, { min: 20, max: 100 });
m = make(hi); m.card._stepTarget(1); await new Promise((r) => setTimeout(r, 1200)); assert.equal(m.calls.length, 0, "max clamp");
let lo = base(); lo["number.t"] = s(25, { min: 20, max: 100 });
m = make(lo); m.card._stepTarget(-1); await new Promise((r) => setTimeout(r, 1200));
assert.equal(m.calls[0][2].value, 20, "min clamp");

// missing car
const gone = { "binary_sensor.p": s("on"), "sensor.cs": s("waiting"), "select.m": s("smart"), "number.t": s(80, { min: 20, max: 100 }) };
m = make(gone);
assert.match(m.html(), /Bilen er ikke forbundet endnu/);
const dead = base(); dead["sensor.b"] = s("unavailable"); dead["sensor.r"] = s("unknown");
m = make(dead);
assert.match(m.html(), /Bilen er ikke forbundet endnu/); assert.doesNotMatch(m.html(), /km</);
m = make({}, {}); assert.match(m.html(), /Bilen er ikke forbundet endnu/);
// range / footer optional
m = make(base(), { range: "", today_energy: "", today_cost: "" });
assert.doesNotMatch(m.html(), /km|I dag/);

// no junk strings anywhere
for (const states of [base(), gone, dead, {}]) {
  const h = make(states).html().replace(/<style>[\s\S]*?<\/style>/, "");
  assert.doesNotMatch(h, /undefined|NaN|null/);
}
// headline: charging with a plan shows when it is full; battery unknown says so in plain words
st = base(); st["sensor.cs"] = s("charging"); st["sensor.w"] = s(7.4, { unit_of_measurement: "kW" });
st["sensor.n"] = s("2026-12-04T19:00:00", { blocks: [{ start: "2026-12-04T19:00:00", end: "2026-12-05T04:30:00" }] });
assert.equal(context.headline({ states: st }, cfg, now).text, "Bilen lader – fuld ca. kl. 04:30");
st = base(); st["sensor.n"] = s("2026-12-05T02:15:00");
assert.equal(context.headline({ states: st }, cfg, now).text, "Sat til – venter på billig strøm");
assert.equal(context.headline({ states: {} }, cfg, now).text, "Bilen er ikke forbundet endnu");
m = make(dead);
assert.match(m.html(), /class="pct">—</, "empty ring shows a dash");
assert.match(m.html(), /Bilen er ikke forbundet endnu/);
assert.match(m.html(), /data-mode="smart"/, "buttons still work without battery data");

// ready-by: words, morning/afternoon toggle, ±30 min, payload, hidden when not configured
for (const [h, w] of [[0, "nat"], [4, "nat"], [5, "morgen"], [8, "morgen"], [9, "formiddag"], [11, "formiddag"], [12, "eftermiddag"], [17, "eftermiddag"], [18, "aften"], [23, "aften"]]) {
  assert.equal(context.dayPart(h), w, `hour ${h}`);
}
assert.equal(context.parseHM("05:00:00"), 300); assert.equal(context.parseHM("unknown"), null); assert.equal(context.fmtHM(1020), "17:00");
assert.equal(context.flipHalf(300, "pm"), 1020); assert.equal(context.flipHalf(1020, "am"), 300);
assert.equal(context.flipHalf(300, "am"), 300); assert.equal(context.flipHalf(1020, "pm"), 1020);
assert.equal(context.stepReady(300, 1), 330); assert.equal(context.stepReady(300, -1), 270);
assert.equal(context.stepReady(315, 1), 330); assert.equal(context.stepReady(315, -1), 300);
assert.equal(context.stepReady(1410, 1), 0); assert.equal(context.stepReady(0, -1), 1410);
const withReady = () => ({ ...base(), "time.rb": s("05:00:00") });
m = make(withReady(), { ready_by: "time.rb" });
assert.match(m.html(), /Klar til/); assert.match(m.html(), /class="big">05:00</); assert.match(m.html(), /class="part">morgen</);
assert.match(m.html(), /Bilen er opladet til <b>kl\. 05:00 om morgenen<\/b>/);
assert.match(m.html(), /data-half="am" class="on"/, "morning active");
m.card._pickHalf("pm");
assert.equal(m.calls.length, 0, "ready-by debounced");
assert.match(m.html(), /class="big">17:00</, "shows the new time at once"); assert.match(m.html(), /om eftermiddagen/);
assert.match(m.html(), /data-half="pm" class="on"/);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["time", "set_value", { entity_id: "time.rb", time: "17:00:00" }]]));
assert.match(m.html(), /class="big">17:00</, "sent value stays until Home Assistant reports it");
m.card._pickHalf("am");
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls[1]), JSON.stringify(["time", "set_value", { entity_id: "time.rb", time: "05:00:00" }]), "and back to the morning");
m = make(withReady(), { ready_by: "time.rb" });
m.card._stepReady(1); assert.match(m.html(), /class="big">05:30</);
m.card._stepReady(-1); m.card._stepReady(-1); assert.match(m.html(), /class="big">04:30</); assert.match(m.html(), /class="part">nat</);
await new Promise((r) => setTimeout(r, 1200));
assert.equal(JSON.stringify(m.calls), JSON.stringify([["time", "set_value", { entity_id: "time.rb", time: "04:30:00" }]]), "one call after the last tap");
m = make(base());
assert.doesNotMatch(m.html(), /Klar til|data-rstep|data-half/, "hidden when ready_by is not set");
m = make({ ...base(), "time.rb": s("unavailable") }, { ready_by: "time.rb" });
assert.match(m.html(), /Klar til/); assert.match(m.html(), /data-rstep="1"[^>]*disabled/);
m.card._pickHalf("pm"); await new Promise((r) => setTimeout(r, 1200)); assert.equal(m.calls.length, 0, "no call without a known time");

// manual: the charger's own app controls it, EV Ledger stands aside
const manualSt = () => ({ ...base(), "select.m": s("manual", { options: ["smart", "now", "off", "manual"] }), "sensor.cs": s("manual") });
m = make(manualSt(), { manual_app: "FusionSolar" });
assert.match(m.html(), /FusionSolar styrer laderen<\/b> – EV Ledger er slået fra/, "banner");
assert.match(m.html(), /class="modes dim"/, "plan buttons dimmed, not hidden"); assert.match(m.html(), /data-mode="now"/);
assert.match(m.html(), /data-ctl="app" class="on"/);
assert.equal(context.headline({ states: manualSt() }, cfg, now).text, "Sat til – lader ikke lige nu");
m.card._pickMode("now");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "now" }]]), "a plan button turns EV Ledger back on");
m = make(manualSt(), { manual_app: "FusionSolar" }); m.card._pickControl("ev");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "smart" }]]));
m = make(base(), { manual_app: "FusionSolar" });
assert.doesNotMatch(m.html(), /EV Ledger er slået fra|modes dim/);
assert.match(m.html(), /Hvem styrer laderen\?/); assert.match(m.html(), /data-ctl="ev" class="on"/);
m.card._pickControl("ev"); assert.equal(m.calls.length, 0, "already on");
m.card._pickControl("app");
assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "manual" }]]));
assert.doesNotMatch(m.html(), /EV Ledger er slået fra/, "not before the select says so");
m.card.hass = { states: manualSt(), callService: () => Promise.resolve() };
assert.match(m.html(), /EV Ledger er slået fra/);
m = make({ ...base(), "select.m": s("smart", { options: ["smart", "now", "off"] }) });
assert.doesNotMatch(m.html(), /Hvem styrer/, "no app choice when the select has no manual option");
m = make(manualSt()); assert.match(m.html(), /Laderens app styrer laderen/, "plain default name");

for (const states of [withReady(), manualSt(), { "time.rb": s("unknown") }]) {
  const h = make(states, { ready_by: "time.rb" }).html().replace(/<style>[\s\S]*?<\/style>/, "");
  assert.doesNotMatch(h, /undefined|NaN|null/);
}
// ---------- Strømpris ----------
const qp = (from, n, fn) => Array.from({ length: n }, (_, i) => {
  const t = new Date(from.getTime() + i * 900000);
  return { price: fn(i, t), start: t.toISOString(), end: new Date(t.getTime() + 900000).toISOString() };
});
const d0 = new Date("2026-12-04T00:00:00");
// hour h costs 3 + h/10, except 02:00–05:00 tomorrow (cheapest stretch) and a single dip at 23:00 today
const todayQ = qp(d0, 96, (i) => (Math.floor(i / 4) === 23 ? 1.5 : 3 + Math.floor(i / 4) / 10));
const tomQ = qp(new Date("2026-12-05T00:00:00"), 96, (i) => { const h = Math.floor(i / 4); return h >= 2 && h < 5 ? 1.8 + (i % 4) * 0.02 : 3 + h / 10; });
let pv = context.priceView(s(5.0, { prices: todayQ }), s(3, { prices: tomQ }), now);
assert.equal(pv.now, 5);
assert.equal(pv.hours.length, 24, "next 24 hours");
assert.equal(new Date(pv.hours[0].t).getHours(), 20, "starts at the current hour");
assert.ok(Math.abs(pv.hours[3].p - 1.5) < 1e-9, "23:00 hour");
assert.equal(new Date(pv.cheapest.t).getHours(), 23, "cheapest single hour");
assert.equal(new Date(pv.hours[pv.cheap.i].t).getHours(), 2, "cheapest 3-hour stretch starts 02:00");
assert.equal(pv.cheap.len, 3);
assert.ok(Math.abs(pv.cheap.avg - 1.83) < 1e-9, "quarters averaged per hour");
assert.equal(pv.level, "dyr", "5 kr is dear today");
assert.equal(context.priceLevel(3.1, [3, 4, 5]), "billig"); assert.equal(context.priceLevel(4, [3, 4, 5]), "normal"); assert.equal(context.priceLevel(null, [3]), "");
// no prices attribute at all: price only, no chart
pv = context.priceView(s(2.5), undefined, now);
assert.equal(pv.now, 2.5); assert.equal(pv.hours.length, 0); assert.equal(pv.cheap, null); assert.equal(pv.level, "");
pv = context.priceView(s("unknown", { prices: "junk" }), s("unknown", { prices: [{ price: "x", start: "y" }] }), now);
assert.equal(pv.now, null); assert.equal(pv.hours.length, 0);
// state unknown: falls back to the quarter that covers now
pv = context.priceView(s("unknown", { prices: todayQ }), undefined, now);
assert.ok(Math.abs(pv.now - 5) < 1e-9);
// the wide chart can ask for 48 hours
assert.equal(context.priceView(s(5.0, { prices: todayQ }), s(3, { prices: tomQ }), now, 48).hours.length, 28, "rest of today + all of tomorrow");
// hourly data works too
assert.equal(context.hourlyPrices(context.parsePrices(s(1, { prices: [{ price: 2, start: "2026-12-04T20:00:00" }, { price: 4, start: "2026-12-04T21:00:00" }] }))).length, 2);

// ---------- card blocks with a live "now" ----------
const rn = new Date(); const r0 = new Date(rn); r0.setHours(0, 0, 0, 0);
const liveQ = qp(r0, 192, (i) => 2.4 + (i % 96) / 30);
const yest = new Date(rn.getTime() - 86400000); yest.setHours(7, 10, 0, 0);
const extraCfg = {
  price: "sensor.price", price_forecast: "sensor.pf", month_energy: "sensor.me", month_cost: "sensor.mc",
  last_session_energy: "sensor.le", last_session_cost: "sensor.lc", last_session_end: "input_datetime.le",
  charger_status: "sensor.chs", charger_temperature: "sensor.cht", charger_max_current: "number.chm", charger_total: "sensor.chtot",
  charger_phase_currents: ["sensor.l1", "sensor.l2", "sensor.l3"],
};
const full = () => ({
  ...base(), "sensor.cs": s("charging"), "sensor.w": s(11, { unit_of_measurement: "kW" }),
  "sensor.price": s(3.2, { prices: liveQ.slice(0, 96) }), "sensor.pf": s(2.4, { prices: liveQ.slice(96) }),
  "sensor.me": s(182), "sensor.mc": s(512), "sensor.le": s(23.4), "sensor.lc": s(61),
  "input_datetime.le": s(`${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, "0")}-${String(yest.getDate()).padStart(2, "0")} 07:10:00`),
  "sensor.chs": s(3), "sensor.cht": s(31), "number.chm": s(16, { min: 6, max: 32 }), "sensor.chtot": s(4812),
  "sensor.l1": s(15.8), "sensor.l2": s(15.9), "sensor.l3": s(15.6),
});
m = make(full(), extraCfg);
let h = m.html();
assert.match(h, /Strømpris/); assert.match(h, /class="pv">3,20<span class="u">kr\/kWh/);
assert.match(h, /class="chart"/);
{
  // phone chart (24 hours) and the wide chart for tablet/PC (today from 00:00 plus tomorrow) each mark the current hour once
  const phone = h.slice(h.indexOf('class="pxm"'), h.indexOf('class="pxd"'));
  const wide = h.slice(h.indexOf('class="pxd"'), h.indexOf("</section>", h.indexOf('class="pxd"')));
  assert.equal((phone.match(/<i class="n/g) || []).length, 1, "current hour marked once (phone)");
  assert.equal((wide.match(/<i class="n/g) || []).length, 1, "current hour marked once (wide)");
  assert.equal((phone.match(/<i(?: class="[^"]*")?(?: data-gr="y")? style="height/g) || []).length, 24, "phone chart: next 24 hours");
  const past = rn.getHours();
  assert.equal((wide.match(/<i(?: class="[^"]*")?(?: data-gr="y")? style="height/g) || []).length, 48, "wide chart: all of today and tomorrow");
  assert.equal((wide.match(/<i class="o/g) || []).length, past, "hours gone today are dimmed");
  assert.match(wide, /class="chart wide"/); assert.match(wide, /class="mid"[^>]*><b>I morgen</);
  assert.match(wide, /em class="lo"/); assert.match(wide, /em class="hi"/);
  assert.match(wide, />Laveste</); assert.match(wide, />Højeste</); assert.match(wide, />I morgen<\/div><div class="pfv">[\d,]+ kr/);
  // the layout wrappers: control, ready time, plan and info groups in the phone order via CSS
  assert.match(h, /<div class="cols"><div class="gl"><div class="ga"><section class="blk s-modes/);
}
assert.match(h, /class="band"/); assert.match(h, /Billigst/);
assert.match(h, /Forbrug/); assert.match(h, /Denne måned/); assert.match(h, />182<span class="u">kWh/); assert.match(h, /512 kr/); assert.match(h, /12,3<span class="u">kWh/);
assert.doesNotMatch(h, /<div class="tile"[^>]*>(?:(?!<\/div><\/div>).)*I dag/, "I dag tile moves into Forbrug");
assert.match(h, /23,4 kWh · 61 kr/); assert.match(h, /Sidste ladning · i går kl\. 07:10/);
assert.match(h, /Laderen/); assert.match(h, /--c:var\(--emer\)">Lader</); assert.match(h, /31<span class="u">°C/);
assert.match(h, /Største strøm/); assert.match(h, /4\.812<span class="u">kWh/); assert.match(h, /Fase 2 · 15,9 A/);
assert.doesNotMatch(h.replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|null/);
// not charging: no phase bars
let idle = full(); idle["sensor.chs"] = s(0); idle["sensor.cs"] = s("waiting"); idle["sensor.w"] = s(0, { unit_of_measurement: "kW" });
h = make(idle, extraCfg).html();
assert.match(h, />Klar</); assert.doesNotMatch(h, /Fase 1/);
// configured but entities missing: blocks hidden
h = make(base(), extraCfg).html();
assert.doesNotMatch(h, /Strømpris|Forbrug|Sidste ladning|Laderen<|Fase 1/);
assert.match(h, /I dag/, "I dag tile stays without month entities");
// not configured: hidden
h = make(full()).html();
assert.doesNotMatch(h, /Strømpris|Forbrug|Sidste ladning|Laderen</);
// unknown values: dashes, price without prices, last charge 0 hidden
const unk = { ...base(), "sensor.price": s("unknown"), "sensor.me": s("unknown"), "sensor.mc": s("unavailable"), "sensor.le": s(0), "sensor.lc": s(0),
  "sensor.chs": s("unknown"), "sensor.cht": s("unavailable"), "number.chm": s("unknown"), "sensor.chtot": s("unknown") };
h = make(unk, extraCfg).html();
assert.match(h, /class="pv">—</); assert.match(h, /Priserne for de næste timer kan ikke ses lige nu/); assert.doesNotMatch(h, /class="chart"/);
assert.match(h, /Forbrug/); assert.match(h, /Denne måned/); assert.doesNotMatch(h, /Sidste ladning|23,4/);
assert.match(h, /Laderen/); assert.match(h, /">—<\/span>/, "unknown status chip");
assert.doesNotMatch(h.replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|null/);
// last charge alone (no month): own small block
h = make({ ...base(), "sensor.le": s(9.5), "input_datetime.le": s("garbage") }, { last_session_energy: "sensor.le", last_session_end: "input_datetime.le" }).html();
assert.match(h, /class="k">Sidste ladning</); assert.match(h, /9,5 kWh/); assert.match(h, /tidspunkt ukendt/);
// phase currents as a comma string
h = make(full(), { ...extraCfg, charger_phase_currents: "sensor.l1, sensor.l2" }).html();
assert.match(h, /Fase 2 · 15,9 A/); assert.doesNotMatch(h, /Fase 3/);
// charger codes and dates in plain words
assert.equal(context.chargerStatus(s(11)).text, "Lader på solstrøm"); assert.equal(context.chargerStatus(s(5)).text, "Fejl");
assert.equal(context.chargerStatus(s(42)), null); assert.equal(context.chargerStatus(s("unknown")), null);
assert.equal(context.whenText(new Date("2026-12-04T18:30:00"), now), "i dag kl. 18:30");
assert.equal(context.whenText(new Date("2026-12-03T07:10:00"), now), "i går kl. 07:10");
assert.equal(context.whenText(new Date("2026-12-01T07:10:00"), now), "tirsdag kl. 07:10");
assert.equal(context.whenText(new Date("2026-11-20T07:10:00"), now), "20. november");
assert.equal(context.parseWhen(s("2026-12-04 18:30:00")).getHours(), 18); assert.equal(context.parseWhen(s("unknown")), null);
assert.ok(Array.isArray(Card.getStubConfig().charger_phase_currents));
const schema = Card.getConfigForm().schema.map((x) => x.name);
for (const k of Object.keys(extraCfg)) assert.ok(schema.includes(k), `editor has ${k}`);

// ---------- Ladeplan ----------
const B = (start, end, kwh, cost, estimated = false) => ({ start, end, kwh, cost, estimated });
let pb = context.planBlocks(s("x", { blocks: [
  B("2026-12-04T19:00:00", "2026-12-04T20:30:00", 10, 20), B("2026-12-05T01:00:00", "2026-12-05T02:00:00", 6, 12),
  B("2026-12-05T02:00:00", "2026-12-05T04:30:00", 12, 30, true), B("2026-12-04T10:00:00", "2026-12-04T11:00:00", 5, 9), { start: "bad" },
] }), now);
assert.equal(pb.length, 2, "past dropped, touching joined, junk skipped");
assert.equal(pb[0].now, true); assert.equal(pb[1].kwh, 18); assert.equal(pb[1].cost, 42); assert.equal(pb[1].est, true);
assert.equal(context.planDay(new Date("2026-12-05T01:00:00"), now), "I nat");
assert.equal(context.planDay(new Date("2026-12-04T21:00:00"), now), "I aften");
assert.equal(context.planDay(new Date("2026-12-05T09:00:00"), now), "I morgen");
const plus = (h) => new Date(Date.now() + h * 3600000).toISOString();
const planSt = (attrs) => ({ ...base(), "sensor.n": s(plus(-0.5), { blocks: [], charge_now: false, deadline: null, shortfall_kwh: 0, mode: "smart", ...attrs }) });
const planA = () => planSt({ blocks: [B(plus(-0.5), plus(1), 9, 21), B(plus(4), plus(7), 14, 34, true)], deadline: plus(10) });
h = make(planA()).html();
assert.match(h, /class="k">Ladeplan</); assert.equal((h.match(/class="pr on"/g) || []).length, 1, "running block marked");
assert.match(h, />Lader nu</); assert.match(h, /anslået pris/); assert.match(h, /ca\. 34 kr/);
assert.match(h, /I alt <b>23 kWh<\/b> for ca\. <b>55 kr<\/b>/); assert.match(h, /Klar (i morgen )?kl\. \d\d:\d\d/);
assert.doesNotMatch(h, /når ikke helt op/);
h = make({ ...planA(), "sensor.pe": s(25), "sensor.pc": s(60.5) }, { planned_energy: "sensor.pe", planned_cost: "sensor.pc" }).html();
assert.match(h, /I alt <b>25 kWh<\/b> for ca\. <b>60,50 kr<\/b>/, "totals from the sensors");
h = make(planSt({ blocks: [B(plus(2), plus(3), 5, 10)], shortfall_kwh: 4.2 })).html();
assert.match(h, /Bilen når ikke helt op i tide/); assert.match(h, /mangler ca\. 4,2 kWh/);
h = make(planSt({})).html();
assert.match(h, /Ingen ladning planlagt/); assert.doesNotMatch(h, /I alt/);
h = make({ ...planA(), "select.m": s("manual", { options: ["smart", "manual"] }) }).html();
assert.doesNotMatch(h, /Ladeplan/, "hidden when the charger's app is in charge");
h = make(base()).html(); assert.doesNotMatch(h, /Ladeplan/, "hidden without blocks");
// planned hours light up in the price chart
h = make({ ...full(), "sensor.n": planA()["sensor.n"] }, extraCfg).html();
assert.match(h, /<i class="[^"]*\bp\b/); assert.match(h, /Bilen lader i de blå timer/);
for (const st2 of [planA(), planSt({ blocks: [{ start: plus(1), end: plus(2) }] })]) {
  assert.doesNotMatch(make(st2).html().replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|null/);
}

assert.doesNotMatch(make(planA()).html(), /Næste start/, "the plan replaces the Næste start tile");
assert.match(make(base()).html(), /Næste start/, "tile stays without a plan");

// ---------- week plan / one-time time ----------
assert.equal(context.aheadText(new Date("2026-12-05T07:00:00"), now), "i morgen kl. 07:00");
assert.equal(context.aheadText(new Date("2026-12-08T07:00:00"), now), "tirsdag kl. 07:00");
let nr = context.nextReady(s("on", { next_ready_by: "2026-12-05T06:30:00", next_source: "week", next_target: 90, normal_target: 80, once: null }), now);
assert.equal(nr.source, "fra ugeplanen"); assert.equal(nr.target, 90); assert.equal(nr.once, null); assert.equal(nr.at.getHours(), 6);
nr = context.nextReady(s("off", { next_ready_by: "2026-12-05T07:00:00", next_source: "time", next_target: 80, normal_target: 80 }), now);
assert.equal(nr.target, null, "same target as normal is not repeated");
assert.equal(context.nextReady(undefined, now), null);
const wk = (attrs, state = "on") => ({ ...withReady(), "time.rb": s("07:00:00"), "switch.wp": s(state, attrs) });
const tmw = (h, mi = 0) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, mi, 0, 0); return d.toISOString(); };
m = make(wk({ next_ready_by: tmw(6, 30), next_source: "week", next_target: 80, normal_target: 80 }), { ready_by: "time.rb", week_plan: "switch.wp" });
h = m.html();
assert.match(h, /Næste gang klar/); assert.match(h, /i morgen kl\. 06:30/); assert.match(h, /fra ugeplanen/);
assert.match(h, /Normal tid er <b>kl\. 07:00<\/b>/, "week plan picks another time");
assert.doesNotMatch(h, /Kun denne gang/);
m = make(wk({ next_ready_by: tmw(9), next_source: "once", once: { at: tmw(9) } }), { ready_by: "time.rb", week_plan: "switch.wp" });
h = m.html();
assert.match(h, /Kun denne gang klar/); assert.doesNotMatch(h, /Næste gang klar/); assert.match(h, /data-once="clear"/);
m.card._clearOnce();
assert.equal(JSON.stringify(m.calls), JSON.stringify([["evledger", "clear_ready_by_once", { entity_id: "switch.wp" }]]));
assert.match(m.html(), /✓ Slettet/);
h = make(wk({ next_ready_by: tmw(7), next_source: "time" }, "off"), { ready_by: "time.rb", week_plan: "switch.wp" }).html();
assert.match(h, /Bilen er opladet til <b>kl\. 07:00/, "plain sentence when the next time is the normal one");
assert.doesNotMatch(make(withReady(), { ready_by: "time.rb" }).html(), /Næste gang klar|Kun denne gang/, "hidden without week_plan");
assert.doesNotMatch(make(wk({}), { ready_by: "time.rb", week_plan: "switch.wp" }).html().replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|null|Næste gang klar/);

// EV Ledger 0.17: "Lad nu"/"Stop" holds until the car is unplugged; another plan asks first (Claude AI, 2026-12-04).
{
  const held = (hold, mode = hold) => { const st = base(); st["select.m"] = s(mode, { options: ["smart", "now", "off", "manual"] }); st["sensor.cs"] = s("charging", { manual_hold: hold, hold_until: "unplug", hold_return_mode: "smart" }); return st; };
  // No hold (older EV Ledger, or none now): no sheet, sent at once.
  let m = make(base()); m.card._pickMode("now");
  assert.equal(m.calls.length, 1); assert.doesNotMatch(m.html(), /class="ask/);
  assert.doesNotMatch(m.html(), /gælder, til bilen tages fra|anslået|>ca\.</, "older EV Ledger: nothing new on the card");
  // Hold "now": the line, and Billigst asks before anything is sent.
  m = make(held("now"));
  assert.match(m.html(), /class="hold"[^>]*>.*Lad nu gælder, til bilen tages fra/);
  m.card._pickMode("now");
  assert.equal(m.calls.length, 1, "the held plan itself needs no question"); assert.doesNotMatch(m.html(), /class="ask/);
  m = make(held("now")); m.card._pickMode("smart");
  assert.equal(m.calls.length, 0, "nothing sent before the answer");
  let h = m.html();
  assert.match(h, /Bilen lader nu, fordi du trykkede Lad nu\./);
  assert.match(h, /Vil du stoppe og lade EV Ledger styre efter Smart\?/);
  assert.match(h, /data-ask="yes">Ja, skift til Smart</); assert.match(h, /data-ask="no">Nej, fortsæt ladningen</);
  m.card._answer(false);
  assert.equal(m.calls.length, 0, "Nej sends nothing"); assert.doesNotMatch(m.html(), /class="ask/);
  m.card._pickMode("smart"); m.card._answer(true);
  assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "smart" }]]), "Ja sends the new plan");
  assert.doesNotMatch(m.html(), /class="ask/); assert.doesNotMatch(m.html(), /class="hold"/, "the line goes with the hold");
  // The charger's own app (manual) asks too, through "Hvem styrer laderen?".
  m = make(held("now"), { manual_app: "FusionSolar" }); m.card._pickControl("app");
  assert.equal(m.calls.length, 0); assert.match(m.html(), /Vil du stoppe og lade FusionSolar styre laderen\?/);
  m.card._answer(true);
  assert.equal(JSON.stringify(m.calls), JSON.stringify([["select", "select_option", { entity_id: "select.m", option: "manual" }]]));
  // Hold "off".
  m = make(held("off")); assert.match(m.html(), /Stop gælder, til bilen tages fra/);
  m.card._pickMode("now"); h = m.html();
  assert.match(h, /Laderen er stoppet, fordi du trykkede Stop\./); assert.match(h, /Vil du starte ladningen nu\?/);
  assert.match(h, />Ja, lad nu</); assert.match(h, />Nej, lad den være stoppet</);
  assert.equal(context.holdAsk({ mode: "off", label: "Stop", unplug: true }, "smart", {}).ask, "Vil du lade EV Ledger styre efter Smart i stedet?");
  // The sheet goes away when the hold ends by itself (the car unplugged).
  m = make(held("now")); m.card._pickMode("smart");
  const gone = base(); m.card.hass = { states: gone, callService: () => Promise.resolve() };
  assert.doesNotMatch(m.html(), /class="ask/);
  // manual_hold null: no hold.
  assert.equal(context.holdInfo({ states: { "sensor.cs": s("waiting", { manual_hold: null }) } }, cfg), null);
}
// EV Ledger 0.17: an estimated battery level shows "ca." and when the car last measured it.
{
  const st = base(); st["sensor.cs"] = s("charging", { battery_level: 63.4, battery_level_estimated: true, battery_level_age_minutes: 12.4 });
  const h = make(st).html();
  assert.match(h, /<div class="pct"[^>]*><span class="ca">ca\.<\/span>63<span class="u">%/, "the estimate replaces the late reading");
  assert.match(h, /<div class="k ek">Batteri · anslået<\/div>/);
  assert.match(h, /<div class="ms">sidst målt for 12 min siden<\/div>/);
  assert.match(h, /Batteriet er på <b>ca\. 63 %<\/b>/);
  st["sensor.cs"] = s("charging", { battery_level: 54, battery_level_estimated: false, battery_level_age_minutes: 1 });
  assert.doesNotMatch(make(st).html(), /anslået|class="ca"/, "a fresh reading is shown as it is");
  assert.equal(context.measuredText(0.4), "sidst målt for under 1 min siden");
  assert.equal(context.measuredText(75), "sidst målt for 1 t 15 min siden");
  assert.equal(context.measuredText(null), "");
}
console.log("ha-ev-simple-card tests passed");

{
  // "Bilen": read-only facts in plain Danish; missing entities are left out and nothing shows without car_info.
  const st = { ...base(), "lock.c": s("locked"), "cover.c": s("closed"), "device_tracker.c": s("not_home"),
    "sensor.km": s(35552, { unit_of_measurement: "km" }), "sensor.tyre": s(235, { unit_of_measurement: "kPa" }), "sensor.dead": s("unavailable") };
  assert.ok(!make(st).html().includes("s-car\""));
  const h = make(st, { charge_mode: "", target_soc: "", car_info: [{ entity: "lock.c", name: "Døre" }, "cover.c", { entity: "device_tracker.c", name: "Bilen er" },
    { entity: "sensor.km", name: "Kørt" }, { entity: "sensor.tyre", name: "<b>Dæk" }, { entity: "sensor.dead", name: "Død" }, "sensor.findes_ikke"] }).html();
  for (const t of ["Bilen</div>", "Låst", "Lukket", "Ude", "35.552<span class=\"u\">km", "2,4<span class=\"u\">bar", "&lt;b&gt;Dæk"]) assert.ok(h.includes(t), t);
  assert.ok(!h.includes("findes_ikke") && !h.includes("data-mode="));
}
