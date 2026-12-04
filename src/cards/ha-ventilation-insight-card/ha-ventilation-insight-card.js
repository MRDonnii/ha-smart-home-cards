// HA Ventilation Insight Card (Claude AI, 2026-12-02; user: "Luft siden … skal du også bygge lækkert som alt det andet").
// A ventilation unit with heat recovery: what it saves, the two air paths with their temperatures, CO2 and humidity
// against their limits, a week of temperatures, month by month and the unit's condition. Read only: the controls stay in
// the unit's own card. Same look as the heat insight card.
import { keepScroll } from "../shared/keep-scroll.js";
import { entryConnect, entryDisconnect, entryRendered } from "../shared/count-up.js";
import { STYLE as BASE } from "../ha-heat-insight-card/ha-heat-insight-card.js";
import "../ha-energy-center-card/components/premium.js";

const VERSION = "1.1.0";
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const fmt = (n, d = 0) => (Number.isFinite(n) ? (Number(n.toFixed(d)) || 0).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const LINES = [["outdoor", "Ude", "#338ced"], ["before", "Efter veksler", "#00a888"], ["supply", "Ind i huset", "#e76624"], ["extract", "Fra huset", "#b07cf0"]];

/** Money and kWh for one period. A kWh of recovered heat is worth the heat price; the unit's power is what it costs. */
export function ventilationValue(row, heatPrice, elPrice) {
  const rec = Number.isFinite(row.rec) ? row.rec : 0, el = Number.isFinite(row.el) ? row.el : 0;
  const saved = rec * heatPrice, cost = el * elPrice;
  return { saved, cost, net: saved - cost, factor: el > 0 && rec > 0 ? rec / el : NaN };
}
/** good / warn / bad for a value against its limit; `span` is how far above the limit still counts as warn. */
export const airLevel = (v, limit, span) => (!Number.isFinite(v) ? "" : v <= limit ? "good" : v <= limit + span ? "warn" : "bad");

const rowsOf = (st, ids) => {
  const by = new Map();
  for (const [k, id] of Object.entries(ids)) for (const r of (id && st?.[id]) || []) { const o = by.get(r.start) || { start: r.start }; if (Number.isFinite(r.change)) o[k] = Math.max(0, r.change); else if (Number.isFinite(r.mean)) o[k] = r.mean; by.set(r.start, o); }
  return [...by.values()].sort((a, b) => a.start - b.start);
};
const CACHE = new Map();
function load(h, c) {
  const key = [c.recovered_energy, c.unit_energy, c.supply].join("|"), hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < 540000) return hit.data;
  const at = (n, m = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); if (m) { d.setDate(1); d.setMonth(d.getMonth() - m); } else d.setDate(d.getDate() - n); return d; };
  const ask = (start, period, ids) => h.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), statistic_ids: Object.values(ids).filter(Boolean), period, types: ["change", "mean"], units: { energy: "kWh" } }).then((st) => rowsOf(st, ids));
  const e = { rec: c.recovered_energy, aft: c.afterheat_energy, el: c.unit_energy };
  const data = Promise.all([ask(at(29), "day", e), ask(at(0, 11), "month", e), ask(at(1), "hour", { co2: c.co2, rh: c.humidity }), ask(at(6), "hour", { outdoor: c.outdoor, before: c.before, supply: c.supply, extract: c.extract })])
    .then(([days, months, air, temps]) => ({ days, months: months.filter((r) => r.rec > 0 || r.el > 0), air, temps }));
  CACHE.set(key, { at: Date.now(), data });
  data.catch(() => CACHE.delete(key));
  return data;
}

class HAVentilationInsightCard extends HTMLElement {
  static getStubConfig() { return { recovered_energy: "sensor.recovered_heat_energy", unit_energy: "sensor.ventilation_energy", supply: "sensor.supply_air", extract: "sensor.extract_air", outdoor: "sensor.outdoor_air" }; }
  setConfig(c) {
    if (!c.supply || !c.extract) throw new Error("supply and extract are required");
    this._config = { title: "Ventilation", co2_limit: 800, humidity_limit: 55, ...c };
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this.shadowRoot.addEventListener("click", (ev) => { const id = ev.target.closest?.("[data-entity]")?.dataset.entity; if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } })); }); }
    this._at = 0;
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._busy && Date.now() - this._at > 600000) this._load();
    const u = this.shadowRoot.querySelector("ec-usage");
    if (u?.card && Date.now() - u.at > 300000 && !u.u.off) u.load();
    this._live();
  }
  connectedCallback() {
    // Entry animation (shared/entry-anim.js): blocks slide in, the efficiency ring draws and the day bars grow.
    entryConnect(this, "section.hero,section.panel");
    if (this._config) this._render();
  }
  disconnectedCallback() { entryDisconnect(this); }
  getCardSize() { return 12; }
  getGridOptions() { return { rows: "auto", columns: 12, min_columns: 6 }; }
  _has(p) { return !Array.isArray(this._config.show) || this._config.show.includes(p); }
  _st(id) { return this._hass?.states?.[id]; }
  _num(id) { const n = parseFloat(String(this._st(id)?.state ?? "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; }
  _txt(id) { const s = this._st(id)?.state; return !s || ["unknown", "unavailable"].includes(s) ? "" : s; }

  async _load() {
    this._busy = true; this._at = Date.now();
    try { this._d = await load(this._hass, this._config); this._err = ""; } catch (e) { this._err = String(e?.message || e); }
    this._busy = false;
    this._render();
  }

  _render() {
    if (!this.shadowRoot) return;
    const keep = this.shadowRoot.querySelector("ec-usage");
    keepScroll(this, () => {
      this.shadowRoot.innerHTML = `<style>${BASE}${STYLE}</style><div class="hi">${this._html()}</div>`;
      const slot = this.shadowRoot.querySelector("[data-usage]");
      if (slot && this._hass) { if (keep?.card) slot.replaceWith(keep); else this._mountUsage(slot); }
    });
    this._live();
    entryRendered(this, this.shadowRoot, !!(this._d || this._err));
  }

  /** The use chart from the energy center, fed with this card's own entities. */
  _mountUsage(slot) {
    const c = this._config, self = this;
    const ids = { rec: c.recovered_energy, aft: c.afterheat_energy, el: c.unit_energy, hp: c.heat_price, ep: c.electricity_price };
    const api = { get hass() { return self._hass; }, has: (k) => Boolean(ids[k] && self._st(ids[k])), id: (k) => ids[k], num: (k) => self._num(ids[k]), statLive: (k) => self._num(ids[k]) };
    const el = document.createElement("ec-usage");
    slot.replaceWith(el);
    el.setup(api, [
      { key: "rec", tone: "ev", title: "Genvundet varme", label: "Genvundet", stat: "rec", price: "hp", outdoor: c.outdoor },
      { key: "aft", tone: "heat", title: "Eftervarme", label: "Eftervarme", stat: "aft", price: "hp", outdoor: c.outdoor },
      { key: "el", tone: "el", title: "Anlæggets strøm", label: "Strøm", stat: "el", price: "ep", figures: { bar: (v, k) => fmt(v, k === "year" ? 0 : 2), unit: () => "kWh", total: (v) => [fmt(v, v < 10 ? 2 : 1), "kWh"] } },
    ], { kind: "week" });
    el.load(true);
  }

  _live() {
    const r = this.shadowRoot, c = this._config;
    if (!r || !this._hass) return;
    const set = (k, v) => r.querySelectorAll(`[data-live="${k}"]`).forEach((e) => { if (e.textContent !== v) e.textContent = v; });
    const deg = (id) => (Number.isFinite(this._num(id)) ? `${fmt(this._num(id), 1)}°` : "—");
    for (const k of ["outdoor", "before", "supply", "extract", "exhaust"]) set(k, deg(c[k]));
    const air = this._num(c.airflow), ex = this._num(c.extract_percent), su = this._num(c.supply_percent), w = this._num(c.power);
    set("mega", Number.isFinite(air) ? fmt(air) : fmt(ex)); set("ex", Number.isFinite(ex) ? `${fmt(ex)} %` : "—"); set("su", Number.isFinite(su) ? `${fmt(su)} %` : "—"); set("power", Number.isFinite(w) ? `${fmt(w)} W` : "—");
    const lv = this._txt(c.level), why = this._txt(c.reason);
    set("status", [lv ? `Trin ${lv}` : "", why].filter(Boolean).join(" · ") || "Kører");
    const on = ex > 0 || su > 0 || w > 5;
    const hero = r.querySelector(".hero");
    hero?.classList.toggle("on", on);
    hero?.style.setProperty("--fx", `${(5 - Math.min(100, ex || 0) / 28).toFixed(2)}s`); hero?.style.setProperty("--fs", `${(5 - Math.min(100, su || 0) / 28).toFixed(2)}s`);
    const eff = this._num(c.efficiency);
    set("eff", fmt(eff)); r.querySelector(".hero .arc")?.setAttribute("stroke-dasharray", `${(2 * Math.PI * 62 * Math.max(0, Math.min(100, eff || 0)) / 100).toFixed(1)} 999`);
    const co2 = this._num(c.co2), rh = this._num(c.humidity);
    for (const [k, v, lim, span, lo, hi, u] of [["co2", co2, this._limit("co2"), 300, 400, 1500, "ppm"], ["rh", rh, this._limit("humidity"), 8, 20, 80, "%"], ["pm", this._num(c.pm25), 15, 10, 0, 50, "µg/m³"]]) {
      const row = r.querySelector(`[data-row="${k}"]`);
      set(k, Number.isFinite(v) ? `${fmt(v)} ${u}` : "—");
      if (!row) continue;
      row.className = `arow ${airLevel(v, lim, span)}`;
      row.style.setProperty("--p", `${Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)) || 0}%`);
      row.style.setProperty("--m", `${Math.max(0, Math.min(100, (lim - lo) / (hi - lo) * 100))}%`);
    }
    set("co2r", this._txt(c.co2_room)); set("rhr", this._txt(c.humidity_room));
    set("co2t", { good: "Frisk luft", warn: "Lidt tung luft", bad: "Tung luft", "": "—" }[airLevel(co2, this._limit("co2"), 300)]);
    set("rht", !Number.isFinite(rh) ? "—" : rh < 30 ? "Tør luft" : { good: "Fin fugtighed", warn: "Lidt fugtigt", bad: "For fugtigt" }[airLevel(rh, this._limit("humidity"), 8)]);
    set("filter", Number.isFinite(this._num(c.filter)) ? `${fmt(this._num(c.filter))} %` : "—");
    set("filterh", Number.isFinite(this._num(c.filter_hours)) ? `${fmt(this._num(c.filter_hours))} timer siden skift` : "tilbage");
  }
  _limit(k) { const id = this._config[`${k}_limit_entity`], n = id ? this._num(id) : NaN; return Number.isFinite(n) ? n : this._config[`${k}_limit`]; }

  _hero() {
    const c = this._config, hp = this._num(c.heat_price), ep = this._num(c.electricity_price), d = this._d;
    const now = new Date(), month = now.toLocaleDateString("da-DK", { month: "long" });
    const t = d?.days.find((r) => dayKey(r.start) === dayKey(now)) || {}, y = d?.days.find((r) => dayKey(r.start) === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)));
    const ml = d?.months.length ? d.months[d.months.length - 1] : null, m = ml && new Date(ml.start).getMonth() === now.getMonth() ? ml : {};
    const kr = (v) => (Number.isFinite(v) ? `${fmt(v, Math.abs(v) < 10 ? 1 : 0)} kr` : "");
    const mv = ventilationValue(m, hp, ep);
    const stat = (cls, label, value, sub, ent = "") => `<div class="stat ${cls}" ${ent ? `data-entity="${esc(ent)}"` : ""}><small>${label}</small><b>${value}</b><em>${sub || "&nbsp;"}</em></div>`;
    const duct = (cls, a, ak, b, bk, mid) => `<div class="duct ${cls}"><div class="end" data-entity="${esc(c[ak])}"><small>${a}</small><b data-live="${ak}">—</b></div><div class="tube"><span class="flowline"></span>${mid}</div><div class="end cold" data-entity="${esc(c[bk])}"><small>${b}</small><b data-live="${bk}">—</b></div></div>`;
    return `<section class="hero"><div class="aurora"></div>
<div class="top"><div class="now" data-entity="${esc(c.airflow || c.extract_percent || "")}"><div class="eyebrow">${esc(c.title)}<span class="pill"><i></i><span data-live="status">—</span></span></div><div class="mega"><b data-live="mega">—</b><span>${c.airflow ? "m³/h" : "%"}</span></div><div class="sub">${c.airflow ? "Frisk luft ind lige nu" : "Udsugning lige nu"}</div><div class="meta">${c.extract_percent ? `<span><small>Udsugning</small><b data-live="ex">—</b></span>` : ""}${c.supply_percent ? `<span><small>Indblæsning</small><b data-live="su">—</b></span>` : ""}${c.power ? `<span><small>Strøm</small><b data-live="power">—</b></span>` : ""}</div></div>
<div class="mini">${d ? `<div>${d.days.map((r, i) => `<i class="${i === d.days.length - 1 ? "t" : ""}" data-gr="y" style="height:${Math.max(2, (r.rec || 0) / Math.max(1e-6, ...d.days.map((x) => x.rec || 0)) * 100).toFixed(0)}%"></i>`).join("")}</div><small>Genvundet varme pr. dag, seneste 30 dage</small>` : ""}</div>
<div class="ring" ${c.efficiency ? `data-entity="${esc(c.efficiency)}"` : "hidden"}><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="bg" cx="75" cy="75" r="62"/><circle class="arc" data-ring="eff" cx="75" cy="75" r="62" stroke-dasharray="0 999"/></svg><div class="ring-in"><b><span data-live="eff">—</span><s>%</s></b><span>genvinding</span><small>af varmen</small></div></div></div>
<div class="ducts">${duct("in", "Ude", "outdoor", "Ind i huset", "supply", c.before ? `<div class="mid" data-entity="${esc(c.before)}"><b data-live="before">—</b><small>efter veksleren</small></div>` : `<div class="mid"><b>Frisk luft</b></div>`)}${duct("out", "Fra huset", "extract", "Ud igen", c.exhaust ? "exhaust" : "outdoor", `<div class="mid"><b>Brugt luft</b><small>afgiver sin varme</small></div>`)}</div>
<div class="stats">${stat("", "Genvundet i dag", `${fmt(t.rec, 1)} <i>kWh</i> <u>${kr((t.rec || 0) * hp)}</u>`, y ? `i går ${fmt(y.rec, 1)} kWh` : "", c.recovered_energy)}${stat("sok", `${esc(month)} indtil nu`, `${fmt(m.rec, 1)} <i>kWh</i> <u>${kr(mv.net)}</u>`, Number.isFinite(mv.factor) ? `${fmt(mv.factor)} gange strømmen` : "sparet minus strøm", c.recovered_energy)}${c.co2 ? stat("", "Luften", `<span data-live="co2">—</span>`, `<span data-live="co2t">—</span>${c.co2_room ? ` · <span data-live="co2r"></span>` : ""}`, c.co2) : ""}${c.filter ? stat("", "Filter", `<span data-live="filter">—</span>`, `<span data-live="filterh"></span>`, c.filter) : ""}</div></section>`;
  }

  _chart(rows, key, limit, color, unit) {
    const p = rows.filter((r) => Number.isFinite(r[key]));
    if (p.length < 4) return "";
    const W = 600, H = 90, lo = Math.min(...p.map((r) => r[key]), limit) * 0.94, hi = Math.max(...p.map((r) => r[key]), limit) * 1.04, t0 = p[0].start, t1 = p[p.length - 1].start;
    const x = (t) => ((t - t0) / (t1 - t0 || 1)) * W, y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const d = p.map((r, i) => `${i ? "L" : "M"}${x(r.start).toFixed(1)},${y(r[key]).toFixed(1)}`).join("");
    const top = p.reduce((a, r) => (r[key] > a[key] ? r : a), p[0]);
    return `<div class="spark"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${W},${H}L0,${H}Z" fill="${color}" opacity=".14"/><line x1="0" x2="${W}" y1="${y(limit).toFixed(1)}" y2="${y(limit).toFixed(1)}"/><path d="${d}" style="stroke:${color}"/></svg></div><div class="scap2">I går og i dag · højest ${fmt(top[key])} ${unit} ${new Date(top.start).toLocaleDateString("da-DK", { weekday: "short" })} kl. ${new Date(top.start).getHours()}</div>`;
  }

  _airPanel() {
    const c = this._config, d = this._d;
    const row = (k, title, room, hint, id) => `<div class="arow" data-row="${k}" data-entity="${esc(id)}"><div class="ah"><b>${title}</b><span>${room}</span><strong data-live="${k}">—</strong></div><div class="scale"><i></i><u></u></div><small>${hint}</small></div>`;
    const a = c.co2 ? `<div>${row("co2", "CO₂", c.co2_room ? `<span data-live="co2r"></span>` : "", `<span data-live="co2t"></span> · anlægget skruer op ved ${fmt(this._limit("co2"))} ppm`, c.co2)}${d ? this._chart(d.air, "co2", this._limit("co2"), "#338ced", "ppm") : ""}</div>` : "";
    const b = c.humidity ? `<div>${row("rh", "Fugt", c.humidity_room ? `<span data-live="rhr"></span>` : "", `<span data-live="rht"></span> · anlægget skruer op ved ${fmt(this._limit("humidity"))} %`, c.humidity)}${d ? this._chart(d.air, "rh", this._limit("humidity"), "#00a888", "%") : ""}</div>` : "";
    const p = c.pm25 ? `<div>${row("pm", "Partikler ude (PM2,5)", "", "WHO's døgngrænse er 15", c.pm25)}</div>` : "";
    return a || b ? `<section class="panel"><div class="ph"><h3>Luften i huset</h3><small>Det rum, der har det værst lige nu, styrer anlægget.</small></div><div class="airg">${a}${b}${p}</div></section>` : "";
  }

  _temps() {
    const p = (this._d?.temps || []).filter((r) => Number.isFinite(r.supply) || Number.isFinite(r.extract));
    if (p.length < 6) return "";
    const on = LINES.filter(([k]) => p.some((r) => Number.isFinite(r[k]))), all = p.flatMap((r) => on.map(([k]) => r[k])).filter(Number.isFinite);
    const lo = Math.floor(Math.min(...all) / 5) * 5, hi = Math.ceil(Math.max(...all) / 5) * 5, W = 600, H = 220, t0 = p[0].start, t1 = p[p.length - 1].start;
    const x = (t) => ((t - t0) / (t1 - t0 || 1)) * W, y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const path = (k) => { let pen = false; return p.map((r) => { if (!Number.isFinite(r[k])) { pen = false; return ""; } const s = `${pen ? "L" : "M"}${x(r.start).toFixed(1)},${y(r[k]).toFixed(1)}`; pen = true; return s; }).join(""); };
    const grid = []; for (let v = lo; v <= hi; v += 5) grid.push(v);
    const days = []; for (const r of p) { const t = new Date(r.start); if (t.getHours() === 0) days.push(r.start); }
    return `<section class="panel"><div class="ph"><h3>Temperaturer</h3><small>Seneste 7 dage, time for time. Afstanden fra blå til grøn er den gratis varme fra veksleren.</small></div>
<div class="tlg">${on.map(([k, n, col]) => `<span><i style="background:${col}"></i>${n} <b data-live="${k}">—</b></span>`).join("")}</div>
<div class="tplot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${grid.map((v) => `<line class="g" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`).join("")}${on.map(([k, , col]) => `<path d="${path(k)}" style="stroke:${col}"/>`).join("")}</svg>${grid.map((v) => `<span class="gl" style="top:${((hi - v) / (hi - lo) * 100).toFixed(1)}%">${v}°</span>`).join("")}</div>
<div class="tax">${days.map((t) => `<span style="left:${(x(t) / W * 100).toFixed(1)}%">${new Date(t).toLocaleDateString("da-DK", { weekday: "short" }).replace(".", "")}</span>`).join("")}</div></section>`;
  }

  _months() {
    const c = this._config, hp = this._num(c.heat_price), ep = this._num(c.electricity_price), rows = (this._d?.months || []).slice().reverse();
    if (!rows.length) return "";
    const max = Math.max(1, ...rows.map((r) => r.rec || 0)), now = new Date();
    const tot = rows.reduce((a, r) => ({ rec: a.rec + (r.rec || 0), el: a.el + (r.el || 0), aft: a.aft + (r.aft || 0) }), { rec: 0, el: 0, aft: 0 }), tv = ventilationValue(tot, hp, ep);
    return `<section class="panel"><div class="ph"><h3>Måned for måned</h3><small>Genvundet varme og hvad den er værd med dagens priser, minus anlæggets strøm.</small></div><div class="tbl">${rows.map((r) => { const d = new Date(r.start), v = ventilationValue(r, hp, ep), cur = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); return `<div class="tr vt"><span class="tm">${MONTHS[d.getMonth()]} <em>${d.getFullYear()}${cur ? " · indtil nu" : ""}</em></span><span class="tb"><i style="width:${((r.rec || 0) / max * 100).toFixed(1)}%"></i></span><span class="tk"><b>${Number.isFinite(r.rec) ? `${fmt(r.rec)} kWh` : "ikke målt"}</b><em>strøm ${fmt(r.el, 1)}${Number.isFinite(r.aft) ? ` · eftervarme ${fmt(r.aft)}` : ""}</em></span><span class="tc ${v.net >= 0 ? "pos" : "neg"}">${Number.isFinite(r.rec) && Number.isFinite(v.net) ? `${v.net >= 0 ? "+" : "−"}${fmt(Math.abs(v.net))} kr` : "—"}</span></div>`; }).join("")}</div>
<div class="tot"><span>Genvundet i alt<b>${fmt(tot.rec)} kWh${Number.isFinite(tv.net) ? ` · ${fmt(tv.net)} kr` : ""}</b></span><span>For hver kWh strøm<b>${fmt(tv.factor, 1)} kWh varme</b></span></div></section>`;
  }

  _condition() {
    const c = this._config, t = (id) => this._txt(id), n = (id) => this._num(id), items = [];
    if (c.diagnostics) { const s = t(c.diagnostics), txt = t(c.diagnostics_text); items.push([s === "ok" ? "good" : s === "alarm" || s === "error" ? "bad" : "warn", "Diagnose", s === "ok" ? "Alt i orden" : txt || s || "—", c.diagnostics]); }
    if (c.filter) { const v = n(c.filter); items.push([v > 20 ? "good" : v > 5 ? "warn" : "bad", "Filter", `${fmt(v)} % tilbage`, c.filter]); }
    if (c.frost) { const s = t(c.frost); items.push([s === "ok" ? "good" : "warn", "Frost i veksleren", s === "ok" ? "Ingen" : s || "—", c.frost]); }
    if (c.bypass) items.push(["good", "Bypass", t(c.bypass) === "on" ? "Åben: køler med udeluften" : "Lukket: varmen genvindes", c.bypass]);
    if (c.balance) { const v = n(c.balance); items.push([Math.abs(v) <= 12 ? "good" : "warn", "Luftbalance", Number.isFinite(v) ? `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v), 1)} % udsugning` : "—", c.balance]); }
    if (c.sfp) { const v = n(c.sfp); items.push([v <= 1200 ? "good" : "warn", "Strøm til luften (SFP)", Number.isFinite(v) ? `${fmt(v)} W/(m³/s)` : "—", c.sfp]); }
    // extra: [{entity, name, ok, ok_text, bad_text, digits}]; with `ok` the tile is green only in that state.
    for (const x of Array.isArray(c.extra) ? c.extra : []) {
      const o = this._st(x.entity); if (!o) continue;
      const v = n(x.entity), u = o.attributes?.unit_of_measurement || "", bad = x.ok !== undefined && o.state !== x.ok;
      items.push([bad ? "warn" : "good", x.name, x.ok !== undefined && (x.ok_text || x.bad_text) ? (bad ? x.bad_text : x.ok_text) || o.state : Number.isFinite(v) && u ? `${fmt(v, x.digits ?? 0)} ${u}` : (x.map?.[o.state] || t(x.entity) || "—"), x.entity]);
    }
    return items.length ? `<section class="panel"><div class="ph"><h3>Anlæggets tilstand</h3></div><div class="cond">${items.map(([lv, l, v, id]) => `<div class="ci ${lv}" data-entity="${esc(id)}"><i>${lv === "good" ? "✓" : lv === "bad" ? "!" : "●"}</i><div><small>${l}</small><b>${esc(v)}</b></div></div>`).join("")}</div></section>` : "";
  }

  _html() {
    if (this._err && !this._d) return `${this._has("hero") ? this._hero() : ""}<section class="panel"><p class="muted">Kunne ikke hente statistikken: ${esc(this._err)}</p></section>`;
    return [this._has("hero") && this._hero(), this._has("usage") && "<div data-usage></div>", this._has("air") && this._airPanel(), this._has("temps") && this._temps(), this._has("condition") && this._hass && this._condition(), this._has("months") && this._months()].filter(Boolean).join("");
  }
}

const STYLE = `
:host{--h:#2fae5f;--w:#338ced}
.hero{background:linear-gradient(160deg,rgba(51,140,237,.14),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 45%,rgba(231,102,36,.12))}
.hero .aurora{background:radial-gradient(closest-side at 22% 35%,rgba(51,140,237,.3),transparent 70%),radial-gradient(closest-side at 80% 60%,rgba(231,102,36,.24),transparent 70%)}
.hi{grid-template-columns:minmax(0,1fr)}ec-usage{display:block;min-width:0}.ring-in b span{font-size:inherit;font-weight:inherit}.ring circle.arc{stroke:var(--ok)}.ring-in b{font-size:33px}.ring-in s{text-decoration:none;font-size:18px;margin-left:2px}
.hero.on .pill{border-color:rgba(51,140,237,.7)}.hero.on .pill i{background:#338ced}.pill{max-width:100%}
.ducts{display:grid;gap:10px}.duct{display:grid;grid-template-columns:86px minmax(0,1fr) 86px;gap:12px;align-items:center}.duct .end small{font-size:11.5px}.duct .end b{font-size:22px}.duct .tube{height:48px}
.duct.in .tube{background:linear-gradient(90deg,rgba(51,140,237,.75),rgba(0,168,136,.7) 55%,rgba(231,102,36,.8))}.duct.out .tube{background:linear-gradient(90deg,rgba(176,124,240,.6),rgba(176,124,240,.25) 60%,rgba(51,140,237,.45))}
.hero.on .duct .flowline{opacity:1;animation:hiflow var(--fs,3s) linear infinite}.hero.on .duct.out .flowline{animation-duration:var(--fx,3s)}.duct .mid b{font-size:17px}
.airg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px}
.arow{--c:var(--secondary-text-color);cursor:pointer}.arow.good{--c:var(--ok)}.arow.warn{--c:#fbb315}.arow.bad{--c:#dc3c3d}.ah{display:flex;align-items:baseline;gap:8px}.ah b{font-size:15px;font-weight:850}.ah span{font-size:13px;color:var(--secondary-text-color)}.ah strong{margin-left:auto;font-size:21px;font-weight:850;font-variant-numeric:tabular-nums}
.scale{position:relative;height:12px;border-radius:6px;margin:8px 0 6px;background:var(--l)}.scale i{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);border-radius:6px;background:var(--c);transition:width .6s}.scale u{position:absolute;left:var(--m,50%);top:-4px;bottom:-4px;width:3px;margin-left:-1px;border-radius:2px;background:var(--primary-text-color)}.arow small{font-size:12.5px;color:var(--secondary-text-color)}
.spark{height:74px;margin-top:12px}.spark svg{width:100%;height:100%;display:block;overflow:visible}.spark path{fill:none;stroke-width:2;vector-effect:non-scaling-stroke}.spark path:first-child{stroke:none}.spark line{stroke:var(--primary-text-color);opacity:.55;stroke-dasharray:5 5;vector-effect:non-scaling-stroke;stroke-width:1.5}.scap2{margin-top:6px;font-size:12px;color:var(--secondary-text-color)}
.tlg{display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:12px;font-size:13px;color:var(--secondary-text-color)}.tlg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}.tlg b{color:var(--primary-text-color)}
.tplot{position:relative;height:220px;margin-left:30px}.tplot svg{width:100%;height:100%;display:block;overflow:visible}.tplot path{fill:none;stroke-width:2;vector-effect:non-scaling-stroke}.tplot .g{stroke:var(--l);vector-effect:non-scaling-stroke}.gl{position:absolute;left:-30px;transform:translateY(-50%);font-size:11px;color:var(--secondary-text-color)}.tax{position:relative;height:18px;margin:6px 0 0 30px}.tax span{position:absolute;font-size:11.5px;color:var(--secondary-text-color);text-transform:capitalize;padding-left:4px}
.cond{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px}.ci{--c:var(--ok);display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:15px;border:1px solid var(--l);background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);cursor:pointer}.ci.warn{--c:#fbb315}.ci.bad{--c:#dc3c3d}.ci i{display:grid;place-items:center;width:30px;height:30px;flex:none;border-radius:50%;font-style:normal;font-weight:850;color:var(--c);background:color-mix(in srgb,var(--c) 18%,transparent)}.ci small{display:block;font-size:12px;color:var(--secondary-text-color)}.ci b{font-size:14.5px;font-weight:800}
.tr.vt .tb i{background:var(--ok)}.tr.vt{grid-template-columns:104px minmax(0,1fr) minmax(120px,auto) 84px}
@media(max-width:620px){.tr.vt{grid-template-columns:78px minmax(0,1fr) minmax(110px,auto) 76px}.duct{grid-template-columns:66px minmax(0,1fr) 72px;gap:10px}.duct .end b{font-size:19px}}
@media(max-width:400px){.tr.vt{grid-template-columns:62px minmax(0,1fr) 70px}.tr.vt .tb{display:none}.tr.vt .tk em{white-space:normal}}
`;

if (!customElements.get("ha-ventilation-insight-card")) customElements.define("ha-ventilation-insight-card", HAVentilationInsightCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-ventilation-insight-card", name: "HA Ventilation Insight Card", description: "Ventilation med genvinding: besparelse, luftveje, CO₂ og fugt, temperaturer, måned for måned og tilstand", preview: false });
console.info(`%c HA-VENTILATION-INSIGHT-CARD %c ${VERSION} `, "color:#111;background:#66adf7;font-weight:700", "color:#66adf7;background:#111");
