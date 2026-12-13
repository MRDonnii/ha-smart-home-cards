// HA Heat Insight Card (Claude AI, 2026-12-01; user: "en ny, mere lækker oversigt over afkølingen af fjernvarmevandet").
// Cooling of the district heating water (flow-weighted, from the meter's own E8/E9 registers when available), day by day
// and month by month, with supply/return, where the heat goes and what it costs. Statistics are read once every ten
// minutes; live figures are written into the existing DOM, so the page never jumps while you read.
import { keepScroll } from "../shared/keep-scroll.js";
import { entryConnect, entryDisconnect, entryRendered } from "../shared/count-up.js";
import { fetchUsage, usageHtml, USAGE_STYLE } from "./usage.js";
import { balanceHtml } from "./balance.js";
import { at, controlCall, fetchLimit, limitHtml, limitScale, LIMIT_STYLE } from "./limit.js";
import { chartHover, hoverTime, nearestPoint } from "../../shared/chart-hover.js";

const VERSION = "1.9.0";
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const fmt = (n, d = 0) => (Number.isFinite(n) ? n.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KWH_PER_M3K = 1.163;

/**
 * One row per period: volume, energy, flow-weighted cooling and (with E8/E9) flow-weighted supply and return.
 * E8/E9 are the meter's registers for volume × supply and volume × return temperature, so (E8 − E9) / volume is exact.
 * Periods with almost no flow have no meaningful cooling and get NaN.
 */
export function coolingRows(stats, ids, minVolume = 0.5) {
  const by = (id) => Object.fromEntries(((id && stats?.[id]) || []).map((r) => [r.start, Number(r.change)]));
  const vol = by(ids.volume), kwh = by(ids.energy), e8 = by(ids.e8), e9 = by(ids.e9);
  return Object.keys(vol).map(Number).sort((a, b) => a - b).map((start) => {
    const v = vol[start], k = kwh[start];
    // The registers must agree with the heat itself; they do not when they were only recorded for a part of the period.
    const fits = !(k > 20) || Math.abs((e8[start] - e9[start]) * KWH_PER_M3K / k - 1) < 0.15;
    const exact = Number.isFinite(e8[start]) && Number.isFinite(e9[start]) && e8[start] > 0 && fits;
    const ok = Number.isFinite(v) && v >= minVolume;
    let dt = !ok ? NaN : exact ? (e8[start] - e9[start]) / v : Number.isFinite(k) ? k / KWH_PER_M3K / v : NaN;
    if (!(dt > 0 && dt < 90)) dt = NaN;
    // heat carried, in m³·K: also kept for periods too small to show, so the averages include every drop
    const q = exact ? e8[start] - e9[start] : Number.isFinite(k) ? k / KWH_PER_M3K : NaN;
    return { start, q, vol: v, kwh: k, dt, supply: ok && exact ? e8[start] / v : NaN, ret: ok && exact ? e9[start] / v : NaN };
  });
}
/** Volume-weighted cooling over several rows. */
export function weighted(rows) {
  const r = rows.filter((x) => Number.isFinite(x.q) && x.vol > 0);
  const v = r.reduce((s, x) => s + x.vol, 0);
  return v > 0 ? r.reduce((s, x) => s + x.q, 0) / v : NaN;
}

// Monthly mean temperature in Denmark, DMI climate normal 1991-2020 (January first).
const NORMALS = [1.6, 1.5, 3.3, 7.2, 11.4, 14.5, 16.9, 16.9, 13.6, 9.4, 5.5, 2.8];
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/**
 * Expected heat use this month. What is already used is measured; the rest is the house's own heat use per degree (a line
 * through the last 60 days, newest days weigh most) on the weather forecast, and on normal weather beyond it.
 * rows: [{start, kwh, temp}] per day including today. forecast: [{t, temp}] per day.
 */
export function monthForecast({ rows, forecast = [], normals = NORMALS, now = new Date() }) {
  const today = dayKey(now), y = now.getFullYear(), m = now.getMonth(), n = new Date(y, m + 1, 0).getDate();
  const past = rows.filter((r) => dayKey(r.start) !== today && r.start < now.getTime() && r.kwh > 0);
  if (past.length < 5) return null;
  const fit = past.filter((r) => Number.isFinite(r.temp));
  const weight = (r) => 0.5 ** ((now.getTime() - r.start) / 86400000 / 14);
  const avg = past.slice(-14).reduce((a, r) => a + r.kwh, 0) / Math.min(14, past.length);
  let a = avg, b = 0, sigma = 0;
  if (fit.length >= 10) {
    const W = fit.reduce((x, r) => x + weight(r), 0);
    const mx = fit.reduce((x, r) => x + weight(r) * r.temp, 0) / W, my = fit.reduce((x, r) => x + weight(r) * r.kwh, 0) / W;
    const sxx = fit.reduce((x, r) => x + weight(r) * (r.temp - mx) ** 2, 0), sxy = fit.reduce((x, r) => x + weight(r) * (r.temp - mx) * (r.kwh - my), 0);
    if (sxx / W > 0.5 && sxy < 0) { b = sxy / sxx; a = my - b * mx; }
    sigma = Math.sqrt(fit.reduce((x, r) => x + weight(r) * (r.kwh - a - b * r.temp) ** 2, 0) / W);
  }
  // No day uses less than the quietest measured day: below that there is only hot water left.
  const floor = Math.min(...past.map((r) => r.kwh));
  const use = (t) => Math.max(floor, a + b * t);
  const normal = (d) => { const f = (d - 15) / 30, o = normals[(m + (f < 0 ? 11 : 1)) % 12]; return normals[m] + (o - normals[m]) * Math.abs(f); };
  const fc = new Map(forecast.filter((f) => Number.isFinite(f.temp)).map((f) => [dayKey(f.t), f.temp]));
  const got = new Map(rows.map((r) => [dayKey(r.start), r]));
  const days = [];
  let used = 0, rest = 0, normalDays = 0, fcDays = 0;
  for (let d = 1; d <= n; d += 1) {
    const t = new Date(y, m, d), k = dayKey(t), g = got.get(k);
    const temp = fc.has(k) ? fc.get(k) : normal(d);
    if (d < now.getDate()) { const v = g?.kwh || 0; used += v; days.push({ d, kwh: v, temp: g?.temp, kind: "used" }); continue; }
    const isToday = d === now.getDate();
    const left = isToday ? 1 - (now.getHours() * 60 + now.getMinutes()) / 1440 : 1;
    const v = isToday ? g?.kwh || 0 : 0, e = use(temp) * left;
    used += v; rest += e;
    if (!isToday) { if (fc.has(k)) fcDays += 1; else normalDays += 1; }
    days.push({ d, kwh: v + e, done: v, temp, kind: isToday ? "today" : fc.has(k) ? "forecast" : "normal" });
  }
  // Normal weather: a month's mean typically differs 1.8 K from the normal. Forecast: about 1 K. Plus 3 % for the house itself.
  const spread = Math.hypot(normalDays * -b * 1.8, fcDays * -b, rest * 0.03, sigma * Math.sqrt(normalDays + fcDays));
  return { total: used + rest, used, rest, low: Math.max(used, used + rest - spread), high: used + rest + spread, days, fcDays, normalDays, perDegree: -b };
}

async function fetchForecast(h, c) {
  const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 60);
  try {
    const st = await h.callWS({ type: "recorder/statistics_during_period", start_time: from.toISOString(), statistic_ids: [c.energy, c.outdoor].filter(Boolean), period: "day", types: ["change", "mean"] });
    const temp = new Map((st[c.outdoor] || []).map((r) => [r.start, r.mean]));
    const rows = (st[c.energy] || []).map((r) => ({ start: r.start, kwh: Number(r.change), temp: Number.isFinite(temp.get(r.start)) ? temp.get(r.start) : NaN }));
    let forecast = [];
    if (c.weather) {
      try {
        const r = await h.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: c.weather }, return_response: true });
        forecast = (r?.response?.[c.weather]?.forecast || []).map((f) => ({ t: Date.parse(f.datetime), temp: Number.isFinite(f.templow) ? (f.temperature + f.templow) / 2 : f.temperature }));
      } catch { /* without a forecast the rest of the month is normal weather */ }
    }
    return monthForecast({ rows, forecast, normals: c.normals || NORMALS });
  } catch { return null; }
}

// Several cards on one page (the hero on top, the rest further down) share one fetch.
const CACHE = new Map();
function sharedData(h, c) {
  const key = [c.energy, c.volume, c.e8, c.e9, c.outdoor, c.weather].join("|");
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < 540000) return hit.data;
  const ids = [c.energy, c.volume, c.e8, c.e9].filter(Boolean);
  const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - 29);
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(1); mon.setMonth(mon.getMonth() - 11);
  const ask = (start, period) => h.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), statistic_ids: ids, period, types: ["change"] });
  const data = Promise.all([ask(day, "day"), ask(mon, "month"), fetchForecast(h, c)])
    .then(([d, m, fc]) => ({ days: coolingRows(d, c), months: coolingRows(m, c).filter((r) => r.kwh > 0), fc }));
  CACHE.set(key, { at: Date.now(), data });
  data.catch(() => CACHE.delete(key));
  return data;
}

class HAHeatInsightCard extends HTMLElement {
  static getStubConfig() { return { energy: "sensor.heat_meter_energy", volume: "sensor.heat_meter_volume", supply: "sensor.heat_meter_supply", return: "sensor.heat_meter_return" }; }

  setConfig(c) {
    if (!c.energy || !c.volume) throw new Error("energy and volume are required");
    this._config = { title: "Afkøling af fjernvarmevandet", goal: 20, ...c };
    this._mode = "days";
    this._use = { kind: c.usage_kind || "week", off: 0, pick: null, data: null };
    this._lim = { kind: "day", data: null };
    this._pick = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
      chartHover(this.shadowRoot, ".limbox", (_box, f) => this._limitPoint(f));
    }
    this._at = 0;
    if (this._has("hero")) this._render();
  }

  /** Which parts this card draws; everything unless `show` lists them. */
  _has(part) { return !Array.isArray(this._config.show) || this._config.show.includes(part); }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._onlyLimit() && !this._busy && Date.now() - (this._at || 0) > 600000) this._load();
    if (this._has("limit") && this._config.limiter) {
      if (!this._lim.busy && Date.now() - (this._lim.at || 0) > 300000) this._loadLimit();
      const l = this._config.limiter, seen = [l.switch, l.status, l.limit, l.last_change, l.cooling, l.wanted, l.held_back, ...Object.values(l.learning || {}), ...(l.controls || []).flatMap((g) => (g.items || []).map((i) => i[0]))].map((id) => hass.states[id]?.state).join("|");
      if (seen !== this._lim.seen) { this._lim.seen = seen; this._drawLimit(); }
    }
    this._live();
  }

  connectedCallback() {
    // Entry animation (shared/entry-anim.js): blocks slide in, numbers count, the ring, the bars and the columns grow.
    entryConnect(this, "section.hero,section.panel");
    if (this._hass && this._config && (this._days || this._has("hero") || this._onlyLimit())) this._render();
  }
  disconnectedCallback() { entryDisconnect(this); }
  getCardSize() { return 14; }
  getGridOptions() { return { rows: "auto", columns: 12, min_columns: 6 }; }

  /** A card that draws nothing but the return limit needs no meter statistics. */
  _onlyLimit() { const s = this._config.show; return Array.isArray(s) && s.length === 1 && s[0] === "limit"; }

  async _loadLimit() {
    const l = this._lim, kind = l.kind;
    l.busy = true; l.at = Date.now();
    try { const data = await fetchLimit(this._hass, this._config.limiter, kind); if (kind === l.kind) { l.data = data; l.failed = false; } } catch { l.failed = !l.data; }
    l.busy = false;
    if (kind !== l.kind) { this._loadLimit(); return; }
    this._drawLimit();
  }

  _drawLimit() {
    const el = this.shadowRoot?.querySelector(".limit");
    if (el) keepScroll(this, () => { el.outerHTML = this._limit(); });
    else if (this._onlyLimit()) this._render();
  }

  async _control({ set, by, opt }) {
    const c = controlCall(this._hass, set, Number(by), opt);
    if (!c) return;
    try { await this._hass.callService(c[0], c[1], c[2], { entity_id: set }); this._lim.error = ""; } catch (e) { this._lim.error = `Det lykkedes ikke: ${e?.message || e}`; this._drawLimit(); }
  }

  _limit() { return this._config.limiter ? limitHtml(this._lim, this._config.limiter, this._hass) : ""; }

  _limitPoint(f) {
    const d = this._lim.data, p = d && nearestPoint(d.ret, d.t0, d.t1, f);
    if (!p) return null;
    const s = limitScale(d), lim = at(d.limit, p.t);
    return { x: s.x(p.t), y: s.y(p.v), color: "var(--w)", text: `${hoverTime(p.t, this._hass)} · retur ${fmt(p.v, 1)}°${Number.isFinite(lim) ? ` · grænse ${fmt(lim)}°` : ""}` };
  }

  _num(id) { const n = parseFloat(String(this._hass?.states?.[id]?.state ?? "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; }

  async _load() {
    this._busy = true;
    this._at = Date.now();
    try {
      const d = await sharedData(this._hass, this._config);
      this._days = d.days; this._months = d.months; this._fc = d.fc; this._err = "";
    } catch (e) { this._err = String(e?.message || e); }
    this._busy = false;
    this._render();
    if (this._has("usage")) this._loadUsage();
  }

  /** The use chart has its own periods, so it is fetched on its own and only its panel is redrawn. */
  async _loadUsage(grow = !this._use.data) {
    const u = this._use, want = `${u.kind}${u.off}`;
    u.busy = true;
    this._drawUsage(true);
    try {
      const data = await fetchUsage(this._hass, { ...this._config, live: { energy: this._num(this._config.energy), cost: this._num(this._config.cost) } }, u.kind, u.off);
      if (want !== `${u.kind}${u.off}`) return;
      u.data = data; u.failed = false;
    } catch { if (want !== `${u.kind}${u.off}`) return; u.failed = !u.data; }
    u.busy = false;
    this._drawUsage(!grow);
  }

  _drawUsage(still = true) {
    const el = this.shadowRoot?.querySelector(".use");
    if (!el) return;
    const u = this._use;
    // While a new period loads the old chart stays, with the new tab marked.
    if (u.busy && u.data) { el.classList.add("busy"); el.querySelectorAll("[data-use]").forEach((b) => b.classList.toggle("on", b.dataset.use === u.kind)); return; }
    keepScroll(this, () => { el.outerHTML = this._usage(still); });
  }

  _usage(still = true) {
    const html = usageHtml(this._use, { title: "Fjernvarmeforbrug", price: this._num(this._config.price) });
    return still ? html.replace('class="panel use', 'class="panel use still') : html;
  }

  _click(ev) {
    const use = ev.target.closest?.("[data-use]"), step = ev.target.closest?.("[data-step]"), slot = ev.target.closest?.("[data-slot]");
    if (use) { if (use.dataset.use !== this._use.kind || this._use.off) { Object.assign(this._use, { kind: use.dataset.use, off: 0, pick: null }); this._loadUsage(true); } return; }
    if (step) { if (!this._use.busy) { this._use.off = Math.max(0, this._use.off + Number(step.dataset.step)); this._use.pick = null; this._loadUsage(true); } return; }
    if (slot) { const t = Number(slot.dataset.slot); this._use.pick = this._use.pick === t ? null : t; this._drawUsage(true); return; }
    if (ev.target.closest?.("[data-settings]")) { this._lim.open = !this._lim.open; this._lim.error = ""; this._drawLimit(); return; }
    const ctl = ev.target.closest?.("[data-set]");
    if (ctl) { this._control(ctl.dataset); return; }
    const lim = ev.target.closest?.("[data-limit]");
    if (lim) { if (lim.dataset.limit !== this._lim.kind) { Object.assign(this._lim, { kind: lim.dataset.limit, data: null }); this._drawLimit(); if (!this._lim.busy) this._loadLimit(); } return; }
    const mode = ev.target.closest?.("[data-mode]");
    if (mode) { this._mode = mode.dataset.mode; this._pick = null; this._render(); return; }
    const col = ev.target.closest?.("[data-col]");
    if (col) { this._pick = Number(col.dataset.col); this._render(); return; }
    const day = ev.target.closest?.("[data-day]");
    if (day) { this._day = Number(day.dataset.day); this._render(); return; }
    const ent = ev.target.closest?.("[data-entity]");
    if (ent?.dataset.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: ent.dataset.entity } }));
  }

  _render() {
    if (!this.shadowRoot || !this._config) return;
    keepScroll(this, () => { this.shadowRoot.innerHTML = `<style>${STYLE}${USAGE_STYLE}${LIMIT_STYLE}</style>${this._html()}`; entryRendered(this, this.shadowRoot, !!this._days); });
    this._live();
  }

  /** Live figures: text only, never a redraw. */
  _live() {
    const r = this.shadowRoot;
    if (!r || !this._hass) return;
    const c = this._config;
    const set = (k, v) => { const el = r.querySelector(`[data-live="${k}"]`); if (el && el.textContent !== v) el.textContent = v; };
    const f = this._num(c.supply), t = this._num(c.return);
    const cool = c.cooling ? this._num(c.cooling) : f - t;
    set("supply", `${fmt(f, 1)}°`); set("ret", `${fmt(t, 1)}°`); set("cool", `${fmt(cool, 1)} K`);
    const raw = this._num(c.power), fl = this._num(c.flow), price = this._num(c.price);
    const kw = this._hass.states[c.power]?.attributes?.unit_of_measurement === "W" ? raw / 1000 : raw;
    set("power", fmt(kw, 1)); set("flow", Number.isFinite(fl) ? `${fmt(fl)} L/h` : "—"); set("price", Number.isFinite(price) ? `${fmt(price, 2)} kr/kWh` : "—");
    const on = kw > 0 || fl > 0, known = Number.isFinite(kw) || Number.isFinite(fl);
    if (c.outside) set("outside", `${fmt(this._num(c.outside), 1)}°`);
    if (c.pressure) set("pressure", `${fmt(this._num(c.pressure), 1)} ${this._hass.states[c.pressure]?.attributes?.unit_of_measurement || "bar"}`);
    set("status", !known ? "Ingen data" : on ? "Varmer nu" : "Holder pause");
    r.querySelector(".hero")?.classList.toggle("on", on);
    const last = this._days?.[this._days.length - 1], isToday = last && dayKey(last.start) === dayKey(Date.now());
    const td = c.today ? this._num(c.today) : isToday ? last.kwh : NaN, tk = c.today_cost ? this._num(c.today_cost) : td * price;
    set("today", fmt(td)); set("todaykr", Number.isFinite(tk) ? `${fmt(tk)} kr` : "");
    for (const [k, s] of [["day", c.split_day], ["month", c.split_month]]) {
      if (!s) continue;
      const w = this._num(s.water), h = s.total ? Math.max(0, this._num(s.total) - (w || 0)) : this._num(s.heat), sum = (h || 0) + (w || 0);
      const bar = r.querySelector(`[data-split="${k}"]`);
      if (!bar || !(sum > 0)) continue;
      bar.children[0].style.flexGrow = String(Math.max(h, sum * 0.015)); bar.children[1].style.flexGrow = String(Math.max(w, sum * 0.015));
      set(`${k}h`, `${fmt(h, 1)} kWh · ${fmt(h / sum * 100)} %`); set(`${k}w`, `${fmt(w, 1)} kWh · ${fmt(w / sum * 100)} %`); set(`${k}s`, `${fmt(sum, 1)} kWh`);
      if (s.extra) set(`${k}x`, `${fmt(this._num(s.extra), 1)} kWh`);
    }
    this._drawBalance(r);
  }

  _drawBalance(root) {
    const box = root.querySelector("[data-balance]"), cfg = this._config.balance;
    if (!box) return;
    const html = balanceHtml(cfg, this._hass.states[cfg.entity || cfg]);
    if (box._html !== html) box.innerHTML = box._html = html;
  }

  _hero() {
    const c = this._config, g = c.goal, price = this._num(c.price), f = this._fc;
    const avg = this._days ? weighted(this._days) : NaN, diff = avg - g, known = Number.isFinite(avg), good = !known || diff >= 0;
    const R = 62, C = 2 * Math.PI * R, k = known ? Math.max(0, Math.min(1, avg / (g * 2))) : 0;
    const now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yest = this._days?.find((r) => dayKey(r.start) === dayKey(y)), fcToday = f?.days.find((d) => d.kind === "today");
    const month = now.toLocaleDateString("da-DK", { month: "long" }), r10 = (v) => Math.round(v / 10) * 10;
    const kr = (v) => (Number.isFinite(v * price) ? `${fmt(v * price)} kr` : "");
    const stat = (cls, label, value, sub, ent = "") => `<div class="stat ${cls}" ${ent ? `data-entity="${esc(ent)}"` : ""}><small>${label}</small><b>${value}</b><em>${sub}</em></div>`;
    // Wide screens only: the last 30 days between the power and the ring.
    const top = Math.max(1, ...(this._days || []).map((r) => r.kwh || 0));
    const mini = this._days ? `<div class="mini" aria-hidden="true"><div>${this._days.map((r, i) => `<i class="${i === this._days.length - 1 ? "t" : ""}" data-gr="y" style="height:${((r.kwh || 0) / top * 100).toFixed(0)}%"></i>`).join("")}</div><small>Forbrug pr. dag, seneste 30 dage · mest ${fmt(top)} kWh</small></div>` : "";
    const todaySub = [fcToday ? `ventet ${fmt(fcToday.kwh)} kWh` : "", yest ? `i går ${fmt(yest.kwh)}` : ""].filter(Boolean).join(" · ") || "&nbsp;";
    return `<section class="hero ${good ? "" : "bad"}"><div class="aurora"></div>
<div class="top"><div class="now" data-entity="${esc(c.power || c.energy)}"><div class="eyebrow">${esc(c.hero_title || "Fjernvarme")}<span class="pill"><i></i><span data-live="status">—</span></span></div><div class="mega"><b data-live="power">—</b><span>kW</span></div><div class="sub">Effekt lige nu</div><div class="meta">${c.flow ? `<span><small>Vand</small><b data-live="flow">—</b></span>` : ""}${c.price ? `<span><small>Pris</small><b data-live="price">—</b></span>` : ""}${c.outside ? `<span data-entity="${esc(c.outside)}"><small>Ude</small><b data-live="outside">—</b></span>` : ""}${c.pressure ? `<span data-entity="${esc(c.pressure)}"><small>Tryk</small><b data-live="pressure">—</b></span>` : ""}</div></div>${mini}
<div class="ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="bg" cx="75" cy="75" r="${R}"/><circle class="arc" data-ring="hero" cx="75" cy="75" r="${R}" stroke-dasharray="${(C * k).toFixed(1)} ${C.toFixed(1)}"/><line class="tick" x1="75" y1="${75 + R - 9}" x2="75" y2="${75 + R + 9}"/></svg><div class="ring-in"><b ${known ? `data-count="${avg.toFixed(1)}" data-dec="1"` : ""}>${fmt(avg, 1)}</b><span>K afkøling</span><small>snit af 30 dage</small></div></div></div>
<div class="pipe"><div class="end hot" data-entity="${esc(c.supply)}"><small>Frem</small><b data-live="supply">—</b></div><div class="tube"><span class="flowline"></span><div class="mid" data-entity="${esc(c.cooling || "")}"><b data-live="cool">—</b><small>afkøling lige nu</small></div></div><div class="end cold" data-entity="${esc(c.return)}"><small>Tilbage</small><b data-live="ret">—</b></div></div>
<div class="stats">${stat("sh", "I dag", `<span data-live="today">—</span> <i>kWh</i> <u data-live="todaykr"></u>`, todaySub, c.today || c.energy)}${stat("sh", `${esc(month)} indtil nu`, f ? `${fmt(f.used)} <i>kWh</i> <u>${kr(f.used)}</u>` : "—", f ? `${fmt(f.used / f.total * 100)} % af det ventede` : "&nbsp;")}${stat("sw", `Forventet i ${esc(month)}`, f ? `${fmt(r10(f.total))} <i>kWh</i> <u>${Number.isFinite(price) ? `${fmt(r10(f.total * price))} kr` : ""}</u>` : "—", f ? `${fmt(r10(f.low))}–${fmt(r10(f.high))} kWh` : "&nbsp;")}${stat(good ? "sok" : "sbad", "Krav til afkøling", known ? `${good ? "▲" : "▼"} ${fmt(Math.abs(diff), 1)} <i>K ${good ? "over" : "under"}</i>` : "—", `kravet er ${fmt(g)} K`)}</div></section>`;
  }

  _columns(rows, months) {
    const g = this._config.goal;
    const max = Math.max(g * 1.25, ...rows.map((r) => r.dt).filter(Number.isFinite)) * 1.06;
    const sel = rows.findIndex((r) => r.start === this._pick);
    const i = sel >= 0 ? sel : rows.length - 1;
    const p = rows[i];
    const name = (r) => { const d = new Date(r.start); return months ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" }); };
    const lab = (r, n) => { const d = new Date(r.start); return months ? MONTHS[d.getMonth()] : (rows.length - 1 - n) % 7 === 0 ? `${d.getDate()}/${d.getMonth() + 1}` : ""; };
    const bits = p ? [`${fmt(p.kwh)} kWh`, `${fmt(p.vol, 1)} m³`, Number.isFinite(p.supply) ? `frem ${fmt(p.supply, 1)}°` : "", Number.isFinite(p.ret) ? `tilbage ${fmt(p.ret, 1)}°` : ""].filter(Boolean).join(" · ") : "";
    return `<div class="readout">${p ? `<b>${esc(name(p))}</b><strong class="${p.dt < g ? "neg" : "pos"}">${Number.isFinite(p.dt) ? `${p.dt < g ? "▼" : "▲"} ${fmt(p.dt, 1)} K` : "intet forbrug"}</strong><span>${bits}</span>` : ""}</div>
<div class="cols ${months ? "few" : ""}"><div class="goal" style="bottom:${(g / max * 100).toFixed(1)}%"><span>Krav ${fmt(g)} K</span></div>${rows.map((r, n) => `<button class="col ${n === i ? "sel" : ""}" data-col="${r.start}" aria-label="${esc(name(r))}: ${fmt(r.dt, 1)} K"><i class="${r.dt < g ? "neg" : "pos"}" data-gr="y" style="height:${Number.isFinite(r.dt) ? (r.dt / max * 100).toFixed(1) : 0}%"></i></button>`).join("")}</div>
<div class="xlab ${months ? "few" : ""}">${rows.map((r, n) => `<span>${lab(r, n)}</span>`).join("")}</div>`;
  }

  _expected() {
    const f = this._fc;
    if (!f) return "";
    const c = this._config, price = this._num(c.price), now = new Date();
    const prevAt = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prev = this._months.find((r) => { const d = new Date(r.start); return d.getMonth() === prevAt.getMonth() && d.getFullYear() === prevAt.getFullYear(); });
    const name = now.toLocaleDateString("da-DK", { month: "long" }), prevName = prevAt.toLocaleDateString("da-DK", { month: "long" });
    const r10 = (v) => Math.round(v / 10) * 10;
    const top = Math.max(f.high, prev?.kwh || 0) * 1.02, pc = (v) => `${Math.min(100, v / top * 100).toFixed(1)}%`;
    const diff = prev ? f.total - prev.kwh : NaN, max = Math.max(...f.days.map((d) => d.kwh), 1);
    const what = { used: "brugt", today: "ventet i alt i dag", forecast: "ventet efter vejrudsigten", normal: "ventet ved normalt vejr" };
    const pick = f.days.find((d) => d.d === this._day);
    const basis = [f.fcDays ? `vejrudsigten for ${f.fcDays} ${f.fcDays === 1 ? "dag" : "dage"}` : "", f.normalDays ? `normalt ${esc(name)}svejr de sidste ${f.normalDays} ${f.normalDays === 1 ? "dag" : "dage"}` : ""].filter(Boolean).join(" og ");
    return `<section class="panel"><div class="ph"><h3>Forventet forbrug i ${esc(name)}</h3><small>${basis ? `Bygger på jeres eget forbrug, ${basis}.` : "Sidste dag i måneden."}</small></div>
<div class="exp"><div><b class="big" data-count="${Math.round(r10(f.total))}" data-dec="0">${fmt(r10(f.total))}</b><span class="unit">kWh</span></div>${Number.isFinite(price) ? `<div class="kr"><b>ca. ${fmt(r10(f.total * price))} kr</b><small>uden faste afgifter</small></div>` : ""}</div>
<div class="prog"><i class="done" data-gr="x" data-k="prog" style="width:${pc(f.used)}"></i><i class="rest" style="left:${pc(f.used)};width:calc(${pc(f.total)} - ${pc(f.used)})"></i>${prev ? `<u style="left:${pc(prev.kwh)}"></u>` : ""}</div>
<div class="lg"><span><i class="h"></i>Brugt indtil nu <b>${fmt(f.used)} kWh</b></span><span><i class="soft"></i>Ventet resten <b>${fmt(f.rest)} kWh</b></span>${prev ? `<span><i class="mark"></i>${esc(prevName)} <b>${fmt(prev.kwh)} kWh</b></span>` : ""}</div>
<div class="chips"><span class="chip">Sandsynligvis mellem ${fmt(r10(f.low))} og ${fmt(r10(f.high))} kWh</span>${prev ? `<span class="chip">${fmt(Math.abs(r10(diff)))} kWh ${diff >= 0 ? "mere" : "mindre"} end ${esc(prevName)}</span>` : ""}${f.perDegree > 0 ? `<span class="chip">1 grad koldere koster ca. ${fmt(f.perDegree, 1)} kWh i døgnet</span>` : ""}</div>
<div class="readout ex">${pick ? `<b>${pick.d}. ${esc(name)}</b><strong>${fmt(pick.kwh)} kWh</strong><span>${what[pick.kind]}${Number.isFinite(pick.temp) ? ` · ${fmt(pick.temp, 1)}° ude` : ""}</span>` : "<span>Tryk på en dag for detaljer.</span>"}</div>
<div class="cols ecols">${f.days.map((d) => `<button class="col ${d.d === this._day ? "sel" : ""}" data-day="${d.d}" aria-label="${d.d}. ${esc(name)}: ${fmt(d.kwh)} kWh, ${what[d.kind]}"><i class="e ${d.kind}" data-gr="y" style="height:${(d.kwh / max * 100).toFixed(1)}%;${d.kind === "today" ? `--done:${(d.done / d.kwh * 100).toFixed(0)}%` : ""}"></i></button>`).join("")}</div>
<div class="xlab">${f.days.map((d) => `<span>${d.d === 1 || d.d % 7 === 0 ? d.d : ""}</span>`).join("")}</div>
<div class="lg"><span><i class="h"></i>Brugt</span><span><i class="soft"></i>Efter vejrudsigten</span><span><i class="faint"></i>Normalt vejr</span></div></section>`;
  }

  _lines(rows) {
    const r = rows.filter((x) => Number.isFinite(x.supply) && Number.isFinite(x.ret));
    if (r.length < 3) return "";
    const lo = Math.floor(Math.min(...r.map((x) => x.ret)) / 5) * 5 - 5, hi = Math.ceil(Math.max(...r.map((x) => x.supply)) / 5) * 5;
    const W = 600, H = 170, x = (n) => (n / (r.length - 1)) * W, y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const path = (k) => r.map((p, n) => `${n ? "L" : "M"}${x(n).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
    const area = `${path("supply")}${r.slice().reverse().map((p, n) => `L${x(r.length - 1 - n).toFixed(1)},${y(p.ret).toFixed(1)}`).join("")}Z`;
    const l = r[r.length - 1], pc = (v) => `${(100 - ((v - lo) / (hi - lo)) * 100).toFixed(1)}%`;
    return `<section class="panel"><div class="ph"><h3>Frem og tilbage</h3><small>Vægtet temperatur pr. dag. Jo bredere bånd, jo mere varme får I ud af vandet.</small></div>
<div class="lines"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${area}"/><path class="ls" d="${path("supply")}"/><path class="lr" d="${path("ret")}"/></svg>
<span class="lend" style="top:${pc(l.supply)}"><i class="s"></i>Frem <b>${fmt(l.supply)}°</b></span><span class="lend" style="top:${pc(l.ret)}"><i class="r"></i>Tilbage <b>${fmt(l.ret)}°</b></span></div></section>`;
  }

  _split() {
    const c = this._config;
    const one = (k, title, s) => (s ? `<div class="sp"><div class="sph"><b>${title}</b><span data-live="${k}s">—</span></div><div class="sbar" data-split="${k}"><i class="h"></i><i class="w"></i></div><div class="lg"><span data-entity="${esc(s.heat || s.total)}"><i class="h"></i>Varme <b data-live="${k}h">—</b></span>${s.extra ? `<span data-entity="${esc(s.extra)}">${esc(s.extra_name || "Heraf")} <b data-live="${k}x">—</b></span>` : ""}<span data-entity="${esc(s.water)}"><i class="w"></i>Varmt vand <b data-live="${k}w">—</b></span></div></div>` : "");
    const balance = c.balance ? `<div class="sp" data-balance></div>` : "";
    const html = one("day", "I dag", c.split_day) + one("month", "Denne måned", c.split_month) + balance;
    return html ? `<section class="panel"><div class="ph"><h3>Hvor går varmen hen</h3><small>Skøn fra fjernvarmeunitten, ikke officiel afregning.</small></div>${html}</section>` : "";
  }

  _table() {
    const c = this._config, g = c.goal, price = this._num(c.price);
    const rows = this._months.slice().reverse();
    const max = Math.max(1, ...rows.map((r) => r.kwh));
    const year = new Date().getFullYear(), ytd = rows.filter((r) => new Date(r.start).getFullYear() === year);
    const sum = ytd.reduce((s, r) => s + r.kwh, 0), wk = weighted(this._months);
    const now = new Date();
    return `<section class="panel"><div class="ph"><h3>Måned for måned</h3><small>Forbrug, pris og afkøling.${Number.isFinite(price) ? ` Prisen er skønnet med dagens ${fmt(price, 2)} kr/kWh uden faste afgifter.` : ""}</small></div><div class="tbl">${rows.map((r) => { const d = new Date(r.start), cur = d.getMonth() === now.getMonth() && d.getFullYear() === year; return `<div class="tr"><span class="tm">${MONTHS[d.getMonth()]} <em>${d.getFullYear()}${cur ? " · indtil nu" : ""}</em></span><span class="tb"><i style="width:${(r.kwh / max * 100).toFixed(1)}%"></i></span><span class="tk"><b>${fmt(r.kwh)} kWh</b>${Number.isFinite(price) ? `<em>${fmt(r.kwh * price)} kr</em>` : ""}</span><span class="tc ${r.dt < g ? "neg" : "pos"}">${Number.isFinite(r.dt) ? `${r.dt < g ? "▼" : "▲"} ${fmt(r.dt, 1)} K` : "—"}</span></div>`; }).join("")}</div>
<div class="tot"><span>I ${year} indtil nu<b>${fmt(sum)} kWh${Number.isFinite(price) ? ` · ${fmt(sum * price)} kr` : ""}</b></span><span>Afkøling, alle viste måneder<b>${fmt(wk, 1)} K</b></span></div></section>`;
  }

  _html() {
    const c = this._config, g = c.goal, inset = c.inset === "wide" ? "inset-wide" : c.inset ? "inset" : "";
    if (this._onlyLimit()) return `<div class="hi ${inset}">${this._limit()}</div>`;
    const hero = this._has("hero") ? this._hero() : "";
    if (!this._days && hero) return `<div class="hi ${inset}">${hero}${this._err ? `<p class="muted">${esc(this._err)}</p>` : ""}</div>`;
    if (Array.isArray(c.show) && c.show.length === 1 && hero) return `<div class="hi ${inset}">${hero}</div>`;
    if (!this._days) return `<div class="hi ${inset}"><section class="panel"><p class="muted">${this._err ? `Kunne ikke hente varmemålerens statistik: ${esc(this._err)}` : "Indlæser…"}</p></section></div>`;
    const ok = this._days.filter((r) => Number.isFinite(r.dt));
    const low = ok.filter((r) => r.dt < g);
    const best = ok.reduce((a, r) => (!a || r.dt > a.dt ? r : a), null), worst = ok.reduce((a, r) => (!a || r.dt < a.dt ? r : a), null);
    const dname = (r) => new Date(r.start).toLocaleDateString("da-DK", { day: "numeric", month: "short" });
    const facts = `<div class="chips"><span class="chip ${low.length ? "neg" : "pos"}">${low.length ? `${low.length} ${low.length === 1 ? "dag" : "dage"} under kravet` : "Ingen dage under kravet"}</span>${best ? `<span class="chip">Bedste dag ${dname(best)}: ${fmt(best.dt, 1)} K</span>` : ""}${worst ? `<span class="chip">Svageste dag ${dname(worst)}: ${fmt(worst.dt, 1)} K</span>` : ""}</div>`;
    return `<div class="hi ${inset}">${hero}
${this._has("usage") ? this._usage() : ""}${this._has("expected") ? this._expected() : ""}${this._has("limit") ? this._limit() : ""}
${!this._has("days") ? "" : `<section class="panel"><div class="ph row"><div><h3>${this._mode === "days" ? "Afkøling dag for dag" : "Afkøling måned for måned"}</h3><small>Tryk på en søjle for detaljer.</small></div><div class="seg"><button data-mode="days" class="${this._mode === "days" ? "on" : ""}">30 dage</button><button data-mode="months" class="${this._mode === "months" ? "on" : ""}">12 måneder</button></div></div>${this._mode === "days" ? this._columns(this._days, false) : this._columns(this._months, true)}${facts}</section>`}
${this._has("lines") || this._has("split") ? `<div class="two">${this._has("lines") ? this._lines(this._days) : ""}${this._has("split") ? this._split() : ""}</div>` : ""}
${this._has("table") ? this._table() : ""}</div>`;
  }
}

export const STYLE = `
:host{display:block;--ok:#0aac23;--bad:#f18a59;--h:#e76624;--w:#338ced;--l:color-mix(in srgb,var(--primary-text-color) 10%,transparent);color:var(--primary-text-color)}
*{box-sizing:border-box}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.hi{display:grid;gap:14px}.panel,.hero{position:relative;border-radius:20px;padding:18px;background:color-mix(in srgb,var(--primary-text-color) 4%,transparent);border:1px solid var(--l);min-width:0}
.hero{display:grid;gap:18px;overflow:hidden;padding:20px;background:linear-gradient(160deg,color-mix(in srgb,var(--h) 13%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 45%,color-mix(in srgb,var(--w) 12%,transparent))}
.hero>*{position:relative}.aurora{position:absolute!important;inset:-40%;background:radial-gradient(closest-side at 25% 35%,color-mix(in srgb,var(--h) 30%,transparent),transparent 70%),radial-gradient(closest-side at 78% 60%,color-mix(in srgb,var(--w) 28%,transparent),transparent 70%);pointer-events:none;opacity:.7}.hero.on .aurora{animation:hiaur 12s ease-in-out infinite alternate}@keyframes hiaur{to{transform:translate3d(3%,2%,0) scale(1.06)}}
.top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}.eyebrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:17px;font-weight:850}.pill{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:750;padding:4px 10px;border-radius:999px;border:1px solid var(--l);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}.pill i{width:8px;height:8px;border-radius:50%;background:var(--secondary-text-color)}.hero.on .pill{border-color:color-mix(in srgb,var(--h) 70%,transparent)}.hero.on .pill i{background:var(--h)}
.mega{display:flex;align-items:baseline;gap:8px;margin-top:10px}.mega b{font-size:clamp(46px,11vw,64px);line-height:1;font-weight:850;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.mega span{font-size:20px;font-weight:750;color:var(--secondary-text-color)}.now .sub{font-size:12.5px;color:var(--secondary-text-color);margin-top:4px}.meta{display:flex;gap:18px;margin-top:12px;flex-wrap:wrap}.meta small{display:block;font-size:11.5px;color:var(--secondary-text-color)}.meta b{font-size:15px;font-variant-numeric:tabular-nums}
.mini{display:none}.mini>div{display:flex;align-items:flex-end;gap:3px;height:96px}.mini i{flex:1;max-width:14px;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--h) 55%,transparent)}.mini i.t{background:var(--h)}.mini small{display:block;margin-top:7px;font-size:12px;color:var(--secondary-text-color)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.stat{min-width:0;padding:12px 14px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--l)}.stat small{display:block;font-size:12px;color:var(--secondary-text-color)}.stat small::first-letter{text-transform:uppercase}.stat>b{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:5px;margin:3px 0 2px;font-size:21px;font-weight:850;font-variant-numeric:tabular-nums}.stat i{font-style:normal;font-size:12.5px;font-weight:700;color:var(--secondary-text-color)}.stat u{margin-left:auto;text-decoration:none;font-size:14px;font-weight:800}.stat em{font-style:normal;font-size:12px;color:var(--secondary-text-color)}.stat.sok{border-color:color-mix(in srgb,var(--ok) 65%,transparent)}.stat.sbad{border-color:var(--bad)}
.ring{position:relative;width:150px;height:150px}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}.ring circle{fill:none;stroke-width:12}.ring .bg{stroke:var(--l)}.ring .arc{stroke:var(--ok);stroke-linecap:round}.hero.bad .arc{stroke:var(--bad)}
.ring .tick{stroke:var(--primary-text-color);stroke-width:3;transform:rotate(90deg);transform-origin:75px 75px}
.ring-in{position:absolute;inset:0;display:grid;place-content:center;text-align:center}.ring-in b{font-size:34px;font-weight:850;line-height:1}.ring-in span{font-size:13px;font-weight:700}.ring-in small{font-size:10.5px;color:var(--secondary-text-color)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.chip{font-size:12.5px;font-weight:700;padding:6px 11px;border-radius:999px;border:1px solid var(--l);background:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}.chip.pos{border-color:var(--ok)}.chip.neg{border-color:var(--bad)}
.ph{margin-bottom:12px}.ph h3{margin:0;font-size:17px;font-weight:850}.ph small{font-size:12.5px;color:var(--secondary-text-color);line-height:1.4}.ph.row{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}
.seg{display:flex;gap:4px;padding:4px;border-radius:12px;background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}.seg button{padding:8px 12px;border-radius:9px;font-size:13px;font-weight:750;color:var(--secondary-text-color)}.seg .on{background:color-mix(in srgb,var(--w) 30%,transparent);color:var(--primary-text-color)}
.hero .pipe{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center}.end small{display:block;font-size:12px;color:var(--secondary-text-color)}.end b{font-size:26px;font-weight:850;font-variant-numeric:tabular-nums}.end.cold{text-align:right}[data-entity]{cursor:pointer}
.tube{position:relative;height:56px;border-radius:999px;background:linear-gradient(90deg,color-mix(in srgb,var(--h) 70%,transparent),color-mix(in srgb,var(--w) 70%,transparent));display:grid;place-items:center;overflow:hidden}
.flowline{position:absolute;inset:0;opacity:0;background:repeating-linear-gradient(90deg,transparent 0 22px,rgba(255,255,255,.18) 22px 30px);background-size:60px 100%}.hero.on .flowline{opacity:1;animation:hiflow 2.4s linear infinite}@keyframes hiflow{to{background-position:60px 0}}
.mid{position:relative;text-align:center;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}.mid b{font-size:20px;font-weight:850}.mid small{display:block;font-size:11px}
.readout{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;min-height:44px;margin-bottom:6px;font-size:13px}.readout b{font-size:15px;font-weight:850}.readout strong{font-size:15px}.readout span{color:var(--secondary-text-color)}.pos{--c:var(--ok)}.neg{--c:var(--bad)}strong.pos,strong.neg{color:var(--primary-text-color)}
.cols{position:relative;display:flex;gap:2px;height:170px;border-bottom:1px solid var(--l)}.col{flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;justify-content:center;border-radius:6px 6px 0 0}.col i{display:block;width:min(24px,82%);border-radius:4px 4px 0 0;background:var(--c);opacity:.75}.col.sel{background:color-mix(in srgb,var(--primary-text-color) 8%,transparent)}.col.sel i{opacity:1}.cols.few,.xlab.few{gap:6px}
.goal{position:absolute;left:0;right:0;border-top:2px dashed color-mix(in srgb,var(--primary-text-color) 60%,transparent);pointer-events:none;z-index:1}.goal span{position:absolute;right:0;bottom:3px;font-size:11px;font-weight:800;padding:1px 6px;border-radius:6px;background:var(--card-background-color,#191919)}
.xlab{display:flex;gap:2px;margin-top:5px}.xlab span{flex:1;min-width:0;text-align:center;font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:visible}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:14px}
.lines{position:relative;height:180px;padding-right:92px}.lines svg{width:100%;height:100%;display:block;overflow:visible}.area{fill:color-mix(in srgb,var(--primary-text-color) 7%,transparent)}.ls,.lr{fill:none;stroke-width:2;vector-effect:non-scaling-stroke}.ls{stroke:var(--h)}.lr{stroke:var(--w)}
.lend{position:absolute;right:0;width:86px;transform:translateY(-50%);font-size:12.5px;color:var(--secondary-text-color);white-space:nowrap}.lend b{color:var(--primary-text-color)}.lend i,.lg i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}.lend .s,.lg .h,.sbar .h{background:var(--h)}.lend .r,.lg .w,.sbar .w{background:var(--w)}
.sp+.sp{margin-top:18px}.sph{display:flex;justify-content:space-between;font-size:14px}.sph span{font-weight:800}.sbar{display:flex;gap:2px;height:20px;margin:8px 0 8px;border-radius:5px;overflow:hidden;background:var(--l)}.sbar i{flex:0 1 0}.lg{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;color:var(--secondary-text-color)}.lg b{color:var(--primary-text-color)}
.tbl{display:grid}.tr{display:grid;grid-template-columns:104px minmax(0,1fr) minmax(96px,auto) 84px;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--l);font-size:13.5px}.tm{font-weight:800;text-transform:capitalize}.tm em,.tk em{display:block;font-style:normal;font-size:11.5px;font-weight:600;color:var(--secondary-text-color);text-transform:none}.tb{height:10px;border-radius:4px;background:var(--l);overflow:hidden}.tb i{display:block;height:100%;background:var(--w);border-radius:0 4px 4px 0}.tk{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.tc{justify-self:end;font-weight:800;font-size:12.5px;padding:4px 8px;border-radius:8px;border:1px solid var(--c);white-space:nowrap;font-variant-numeric:tabular-nums}
.tot{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:14px}.tot span{font-size:12.5px;color:var(--secondary-text-color);padding:12px;border-radius:14px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}.tot b{display:block;font-size:17px;color:var(--primary-text-color)}
.exp{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap}.exp .big{font-size:42px;line-height:1;font-weight:850}.exp .unit{margin-left:8px;font-size:16px;font-weight:750;color:var(--secondary-text-color)}.kr{text-align:right}.kr b{display:block;font-size:20px;font-weight:850}.kr small{font-size:12px;color:var(--secondary-text-color)}
.prog{position:relative;height:20px;border-radius:5px;background:var(--l);margin:14px 0 10px}.prog i{position:absolute;top:0;bottom:0}.prog .done{left:0;background:var(--h);border-radius:5px 0 0 5px}.prog .rest{background:color-mix(in srgb,var(--h) 45%,transparent);border-radius:0 5px 5px 0;margin-left:2px}.prog u{position:absolute;top:-4px;bottom:-4px;width:3px;margin-left:-1px;border-radius:2px;background:var(--primary-text-color)}
.sbar .pr{background:var(--h)}.sbar .pw{background:var(--w)}.sbar .po{background:#8b5cf6}.sbar .pu{background:color-mix(in srgb,var(--primary-text-color) 32%,transparent)}.lg .pr{background:var(--h)}.lg .pw{background:var(--w)}.lg .po{background:#8b5cf6}.lg .pu{background:color-mix(in srgb,var(--primary-text-color) 32%,transparent)}.sp .why{margin:8px 0 0;font-size:13px;color:var(--secondary-text-color)}.lg .soft{background:color-mix(in srgb,var(--h) 45%,transparent)}.lg .faint{background:color-mix(in srgb,var(--h) 20%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--h) 60%,transparent)}.lg .mark{width:3px;background:var(--primary-text-color)}
.readout.ex{min-height:26px;margin:16px 0 8px}.ecols{height:110px}.col i.e{opacity:1;background:var(--h)}.col i.forecast{background:color-mix(in srgb,var(--h) 45%,transparent)}.col i.normal{background:color-mix(in srgb,var(--h) 20%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--h) 60%,transparent)}.col i.today{background:linear-gradient(0deg,var(--h) var(--done),color-mix(in srgb,var(--h) 45%,transparent) var(--done))}.ecols+.xlab{margin-bottom:10px}
.muted{margin:0;color:var(--secondary-text-color)}
@media(max-width:620px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.hero .ring{width:132px;height:132px}.ring-in b{font-size:30px}.tr{grid-template-columns:82px minmax(0,1fr) minmax(78px,auto) 80px;gap:8px}.end b{font-size:21px}.pipe{gap:10px}.panel,.hero{padding:15px}}
@media(max-width:400px){.hero .ring{width:112px;height:112px}.ring-in b{font-size:24px}.ring-in span{font-size:11px}.ring-in small{font-size:10px}.stat{padding:10px}.stat>b{font-size:18px}.stat u{margin-left:0}}
@media(min-width:900px){.top{grid-template-columns:auto minmax(0,1fr) auto;gap:44px}.mini{display:block;justify-self:center;width:min(100%,520px)}.top{padding:0 8px}.hero .ring{width:170px;height:170px}.ring-in b{font-size:40px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
`;

if (!customElements.get("ha-heat-insight-card")) customElements.define("ha-heat-insight-card", HAHeatInsightCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-heat-insight-card", name: "HA Heat Insight Card", description: "Afkøling af fjernvarmevandet: krav, dag for dag, frem og tilbage, fordeling og måned for måned", preview: false });
console.info(`%c HA-HEAT-INSIGHT-CARD %c ${VERSION} `, "color:#111;background:#4fa3ff;font-weight:700", "color:#4fa3ff;background:#111");
