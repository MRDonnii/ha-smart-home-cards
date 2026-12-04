// The energy tabs' hero and use chart (Claude AI, 2026-12-01; user: "bygge de andre sider lige så lækkert og
// overskuelige som den her"). Both live in their own shadow root and borrow the heat insight card's style, so all tabs
// look the same. Live figures are written into the existing DOM; nothing is redrawn while you read.
import { keepScroll } from "../../shared/keep-scroll.js";
import { countUp, paint } from "../../../shared/entry-anim.js";
import { fetchUsage, usageHtml, usageRange, USAGE_STYLE, KWH } from "../../shared/usage-chart.js";
import { STYLE as BASE } from "../../ha-heat-insight-card/ha-heat-insight-card.js";
import { escapeHtml, fmt as fmtN, startOfDay, addDays, startOfMonth, HOUR_MS } from "../utils/format.js";
import { collectPlans, overlay, mountTick, legendHtml, PLAN_CSS } from "../../shared/price-plan.js";

const fmt = (v, d = 0) => fmtN(v, d);

/** main, light, dark, second colour of the aurora. */
export const TONES = {
  el: ["#338ced", "#66adf7", "#1c62bd", "#00a888"],
  heat: ["#e76624", "#f08a3c", "#c4481a", "#338ced"],
  water: ["#17b3cb", "#4fd0e3", "#0c7f99", "#338ced"],
  ev: ["#2fae5f", "#5fcf88", "#1d7f43", "#338ced"],
};
const vars = (t) => { const [m, l, d, w] = TONES[t] || TONES.el; return `--h:${m};--u:${m};--u1:${l};--u2:${d};--w:${w}`; };

const STYLE = `
.stat[data-goto],.stat[data-entity]{cursor:pointer}.stat{position:relative;overflow:hidden}.stat[style*="--dot"]::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:calc(var(--dashboard-left-accent-width, 0) * 4px);border-radius:0 4px 4px 0;background:var(--dot)}
.stat small{display:flex;align-items:center;justify-content:space-between;gap:6px}.stat small svg{flex:none;opacity:.6}.stat[hidden]{display:none}
.stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.stats.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.stats.n1{grid-template-columns:1fr}
.ring .seg-a{fill:none;stroke-width:12}.ring .over{stroke:var(--bad)}.ring circle.arc{stroke:var(--h)}.ring-in b{font-size:32px}.ring-in span{font-size:12.5px}
.strip{min-width:0}.sbars{display:flex;align-items:flex-end;gap:3px;height:74px}.sbars i{position:relative;flex:1;min-width:0;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--primary-text-color) 24%,transparent)}.sbars i.lo{background:var(--ok)}.sbars i.hi{background:var(--bad)}.sbars i.t{background:color-mix(in srgb,var(--h) 70%,transparent)}.sbars i.f{opacity:.35}.sbars i.past{opacity:.45}.sbars i.now{opacity:1;box-shadow:0 0 0 2px var(--primary-text-color)}
.sax{display:flex;margin-top:5px}.sax span{flex:1;font-size:11px;color:var(--secondary-text-color)}.scap{margin-top:6px;font-size:13px;color:var(--secondary-text-color);line-height:1.4}.scap b{color:var(--primary-text-color)}.scap em{font-style:normal;display:inline-block;width:9px;height:9px;border-radius:3px;margin:0 5px 0 0}.scap span{display:inline-block;white-space:nowrap;margin-right:14px}
.tube2{position:relative;height:56px;border-radius:999px;display:grid;place-items:center;overflow:hidden;background:linear-gradient(90deg,color-mix(in srgb,var(--w) 55%,transparent),color-mix(in srgb,var(--h) 70%,transparent))}.hero.on .tube2 .flowline{opacity:1;animation:hiflow 2.4s linear infinite}
.hero .pipe{grid-template-columns:auto minmax(0,1fr) auto}.hero .pipe .end b{font-size:17px}
@media(max-width:620px){.stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.stats.n3 .stat{padding:10px}.stats.n3 .stat u{margin-left:0}}
@media(max-width:470px){.stats.n3{grid-template-columns:1fr 1fr}.sbars{height:60px;gap:2px}}
`;

const R = 62, C = 2 * Math.PI * R;
const chev = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** "1.234,5" → { v: 1234.5, d: 1 } when fmt() would print exactly that (no sign, no other text); else null. */
function parseNum(t) {
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$/.test(t || "")) return null;
  const d = (t.split(",")[1] || "").length, v = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(v) && v > 0 && fmtNum(v, d) === t ? { v, d } : null;
}
const fmtNum = (v, d) => fmtN(v, d);

class EcHero extends HTMLElement {
  /** o: {tone, title, unit, sub, entity, metas:[[key,label]], ring, strip, stats:[{key,label,goto,entity,dot,cls}]} */
  build(o) {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const go = ev.target.closest("[data-goto]"), en = ev.target.closest("[data-entity]");
        if (go) this.dispatchEvent(new CustomEvent("ec-goto", { detail: go.dataset.goto, bubbles: true, composed: true }));
        else if (en?.dataset.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: en.dataset.entity }, bubbles: true, composed: true }));
      });
    }
    const ent = (id) => (id ? `data-entity="${escapeHtml(id)}"` : "");
    this.shadowRoot.innerHTML = `<style>${BASE}${STYLE}${PLAN_CSS}.sbars{position:relative}:host{${vars(o.tone)}}</style><section class="hero"><div class="aurora"></div>
<div class="top"><div class="now" ${ent(o.entity)}><div class="eyebrow">${escapeHtml(o.title)}<span class="pill"><i></i><span data-live="status">—</span></span></div><div class="mega"><b data-live="mega">—</b><span data-live="unit">${o.unit || ""}</span></div><div class="sub">${escapeHtml(o.sub || "")}</div><div class="meta">${(o.metas || []).map(([k, l]) => `<span data-meta="${k}"><small>${l}</small><b data-live="${k}">—</b></span>`).join("")}</div></div>
<div class="mini"></div><div class="ring"><svg viewBox="0 0 150 150" aria-hidden="true"></svg><div class="ring-in"><b data-live="ringV">—</b><span data-live="ringU"></span><small data-live="ringS"></small></div></div></div>
<div class="strip" ${o.strip ? "" : "hidden"}></div>
<div class="stats n${o.stats.length}">${o.stats.map((s) => `<div class="stat ${s.cls || ""}" data-stat="${s.key}" ${s.goto ? `data-goto="${s.goto}" role="button" tabindex="0"` : ent(s.entity)} ${s.dot ? `style="--dot:${s.dot}"` : ""}><small><span data-live="${s.key}L">${escapeHtml(s.label)}</span>${s.goto ? chev : ""}</small><b><span data-live="${s.key}">—</span> <i data-live="${s.key}U"></i> <u data-live="${s.key}K"></u></b><em data-live="${s.key}S">&nbsp;</em></div>`).join("")}</div></section>`;
    this.$ = {}; this._statKeys = o.stats.map((s) => s.key);
    this.shadowRoot.querySelectorAll("[data-live]").forEach((e) => { this.$[e.dataset.live] = e; });
  }

  set(key, value) {
    const e = this.$?.[key]; const v = value === "" || value == null ? "" : String(value);
    if (!e || e.__v === v) return;
    e.__v = v; e.textContent = v;
    // A figure that arrives after the view was entered (statistics) counts up when it first gets a value (Claude AI).
    if (this._waitN?.has(key) && parseNum(v)) { this._waitN.delete(key); this._count(e); }
  }

  /* Entry animation (src/shared/entry-anim.js), started by the card when its view is entered: figures count up, the
   * ring draws, the price strip and the 30-day bars grow. A part that is still empty (its data is being fetched)
   * plays when its content first arrives; later redraws only tween the ring from its last length. */
  enter() {
    if (!this.shadowRoot) return;
    this._ea = this._ea || {};
    this._enterAt = performance.now();
    this._waitN = new Set(); this._waitH = new Set();
    for (const key of ["mega", ...(this._statKeys || [])]) { const e = this.$?.[key]; if (!e) continue; if (parseNum(e.textContent)) this._count(e); else this._waitN.add(key); }
    for (const sel of [".ring svg", ".strip", ".mini"]) { const e = this.shadowRoot.querySelector(sel); if (e?.__h) paint(e, this._ea, true); else this._waitH.add(sel); }
  }

  _count(e) {
    const n = parseNum(e.textContent);
    if (n && performance.now() - (this._enterAt ?? -1e9) < 15000) countUp(e, 0, n.v, (v) => fmtNum(v, n.d));
  }

  stat(key, [v, u] = ["—", ""], kr = "", sub = "") { this.set(key, v); this.set(`${key}U`, u); this.set(`${key}K`, kr); this.set(`${key}S`, sub || " "); }

  on(v) { this.shadowRoot?.querySelector(".hero").classList.toggle("on", Boolean(v)); }

  showMeta(key, v) { const e = this.shadowRoot?.querySelector(`[data-meta="${key}"]`); if (e) e.hidden = !v; }

  /** Only the tiles this home has; the rest share the row. */
  showStats(keys) {
    const on = new Set(keys);
    this.shadowRoot?.querySelectorAll("[data-stat]").forEach((e) => { e.hidden = !on.has(e.dataset.stat); });
    const box = this.shadowRoot?.querySelector(".stats");
    if (box) box.className = `stats n${on.size}`;
  }

  _html(sel, html) {
    const e = this.shadowRoot?.querySelector(sel);
    if (!e || e.__h === html) return;
    e.__h = html; e.innerHTML = html;
    if (!this._ea || !html) return;
    const first = this._waitH?.delete(sel) && performance.now() - this._enterAt < 15000;
    paint(e, this._ea, first);
  }

  /** One arc (k 0–1, mark 0–1) or several segments ([{k, color}], 2 px gaps). */
  ring({ k, mark, over, segments, hidden } = {}) {
    const box = this.shadowRoot?.querySelector(".ring");
    if (box) box.hidden = Boolean(hidden);
    let g = `<circle class="bg" cx="75" cy="75" r="${R}"/>`;
    if (segments) {
      let at = 0;
      for (const s of segments) { const len = Math.max(0, s.k * C - 3); g += `<circle class="seg-a" data-ring="s${segments.indexOf(s)}" cx="75" cy="75" r="${R}" style="stroke:${s.color}" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at * C).toFixed(1)}"/>`; at += s.k; }
    } else if (Number.isFinite(k)) {
      g += `<circle class="arc ${over ? "over" : ""}" data-ring="a" cx="75" cy="75" r="${R}" stroke-dasharray="${(C * Math.min(1, Math.max(0, k))).toFixed(1)} ${C.toFixed(1)}"/>`;
      if (Number.isFinite(mark)) { const a = mark * 2 * Math.PI, x = (r) => 75 + r * Math.cos(a), y = (r) => 75 + r * Math.sin(a); g += `<line x1="${x(R - 9).toFixed(1)}" y1="${y(R - 9).toFixed(1)}" x2="${x(R + 9).toFixed(1)}" y2="${y(R + 9).toFixed(1)}" stroke="currentColor" stroke-width="3"/>`; }
    }
    this._html(".ring svg", g);
  }

  strip(html) { const e = this.shadowRoot?.querySelector(".strip"); if (e) e.hidden = !html; this._html(".strip", html || "");
    if (html && lastStrip?.html === html) mountTick(this.shadowRoot.querySelector(".strip .ppo"), lastStrip.po); }

  mini(html) { this._html(".mini", html || ""); }
}

/** 24 hour bars. kinds[i] = "lo" | "hi" | "t" | ""; hours after now can be marked f (not yet). */
export function hourBars(values, classes, caption) {
  const max = Math.max(0.0001, ...values.filter(Number.isFinite));
  const min = Math.min(0, ...values.filter(Number.isFinite));
  return `<div class="sbars">${values.map((v, i) => `<i class="${classes[i] || ""}" data-gr="y" style="height:${Number.isFinite(v) ? Math.max(3, (v - min) / (max - min) * 100).toFixed(0) : 2}%"></i>`).join("")}</div><div class="sax"><span>0</span><span>6</span><span>12</span><span>18</span></div><div class="scap">${caption}</div>`;
}

/** The plans on the price strip (shared layer of every price graph: sparetilstand, planned loads; Claude AI, 2026-12-03). */
export function stripPlans(card) { return collectPlans(card?.hass, { power_save: card?.config?.power_save, planned: card?.config?.planned }); }
/** Changes when a plan the strip shows changes (so the strip is redrawn). */
export function stripPlanKey(card) {
  const st = card?.hass?.states || {}, ps = card?.config?.power_save, P = card?.config?.planned;
  const ids = [ps === false ? null : typeof ps === "string" ? ps : "sensor.sparetilstand_plan", ...(Array.isArray(P) ? P.map((x) => x?.entity) : [])];
  return ids.filter(Boolean).map((id) => st[id]?.last_updated || "").join("|");
}
let lastStrip = null; // { html, po }: the plan layer of the strip just built, started by HeroPanel.strip

/** Today's price hour by hour, with the cheapest and the dearest quarter of the hours marked; plans (stripPlans) on top. */
export function priceStrip(prices, nowHour, plans = []) {
  const ok = prices.map((p, h) => [p, h]).filter(([p]) => Number.isFinite(p));
  if (ok.length < 12) return "";
  const s = ok.slice().sort((a, b) => a[0] - b[0]), n = Math.floor(ok.length / 4);
  const lo = new Set(s.slice(0, n).map((x) => x[1])), hi = new Set(s.slice(-n).map((x) => x[1]));
  const cls = prices.map((_, h) => `${lo.has(h) ? "lo" : hi.has(h) ? "hi" : ""} ${h < nowHour ? "past" : h === nowHour ? "now" : ""}`);
  const at = ([p, h]) => `kl. ${h} <b>${fmt(p, 2)} kr</b>`;
  let html = hourBars(prices, cls, `<span>Elpris i dag</span><span><em style="background:var(--ok)"></em>Billigst ${at(s[0])}</span><span><em style="background:var(--bad)"></em>Dyrest ${at(s[s.length - 1])}</span>`);
  if (plans?.length) {
    const t0 = startOfDay(Date.now()), po = overlay(plans, t0, t0 + 24 * HOUR_MS), lg = legendHtml(plans);
    if (po.html) html = html.replace('<div class="sbars">', `<div class="sbars"><div class="ppo" style="--ppo-b:0px">${po.html}</div>`);
    if (lg) html += `<div class="ppo-lg on">${lg}</div>`;
    lastStrip = { html, po };
  }
  return html;
}

/** Wide screens: the last 30 days between the figure and the ring. */
export function miniBars(series, text) {
  const top = Math.max(1e-6, ...series.filter(Number.isFinite));
  if (series.length < 5) return "";
  return `<div>${series.map((v) => `<i data-gr="y" style="height:${Math.max(2, v / top * 100).toFixed(0)}%"></i>`).join("")}</div><small>${text}</small>`;
}

export class HeroPanel {
  constructor(card, key) { this.card = card; this.key = key; }
  html() { return `<ec-hero class="a-full" data-hero="${this.key}" style="min-width:0"></ec-hero>`; }
  mount(root, o) {
    this.el = root.querySelector(`[data-hero="${this.key}"]`);
    this.el?.build?.(o);
    this.el?.addEventListener("ec-goto", (ev) => this.card.switchTab(ev.detail));
    return this.el;
  }
}

/** Use per day for the last month, and what the month has come to: for the heroes' tiles and forecast. */
export async function monthFigures(card, key, costKey, { reset = false } = {}) {
  const id = card.id(key), cid = costKey && card.has(costKey) ? card.id(costKey) : undefined;
  if (!id || !card.has(key)) return null;
  const sod = startOfDay(), som = startOfMonth(Date.now()), from = Math.min(som, addDays(sod, -30));
  const map = await card.stats.get([id, cid], "day", from, addDays(sod, 1));
  const f = reset ? "state" : "change", val = (r) => Number(r[f]);
  const rows = (map.get(id) || []).filter((r) => r.start < sod && Number.isFinite(val(r))), cost = (map.get(cid) || []).filter((r) => r.start < sod && Number.isFinite(val(r)));
  const sum = (l) => l.reduce((a, r) => a + Math.max(0, val(r)), 0);
  const last = rows.filter((r) => r.start >= addDays(sod, -30)), lastC = cost.filter((r) => r.start >= addDays(sod, -30));
  const yest = rows.find((r) => r.start === addDays(sod, -1));
  const now = new Date(), days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const avg = last.length ? sum(last) / last.length : NaN, unitCost = sum(last) > 0 && lastC.length ? sum(lastC) / sum(last) : NaN;
  return { avg, unitCost, yesterday: yest ? val(yest) : NaN, before: sum(rows.filter((r) => r.start >= som)), beforeCost: sum(cost.filter((r) => r.start >= som)), left: days - now.getDate(), series: last.map(val) };
}
/** The month's total if the rest of it is like the last 30 days. */
export function expectMonth(m, today) {
  if (!m || !Number.isFinite(m.avg)) return NaN;
  const t = Number.isFinite(today) ? today : 0;
  return m.before + Math.max(t, m.avg) + m.avg * m.left;
}
export const monthName = () => new Date().toLocaleDateString("da-DK", { month: "long" });
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Litres for hours and days, m³ for months and totals. */
export const WATER = {
  bar: (v, kind) => (kind === "year" ? fmt(v, 1) : fmt(v * 1000)),
  unit: (kind) => (kind === "year" ? "m³" : "L"),
  total: (v, kind) => (kind === "year" || v >= 1 ? [fmt(v, v < 10 ? 2 : 1), "m³"] : [fmt(v * 1000), "L"]),
};
export const POWER = { ...KWH, bar: (v, kind) => fmt(v, kind === "day" ? 2 : v < 10 ? 1 : 0) };

class EcUsage extends HTMLElement {
  setup(card, sources, o = {}) {
    this.card = card; this.sources = sources; this.o = o;
    this.source = sources[0]; this.u = { kind: o.kind || "week", off: 0, pick: null, data: null }; this.at = 0;
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this.shadowRoot.addEventListener("click", (ev) => this._click(ev)); }
    this.draw(true);
  }
  available() { return this.sources.filter((s) => this.card.has(s.stat)); }
  _num(key) { const n = this.card.num(key); return Number.isFinite(n) ? n : NaN; }
  _price() { const p = this.source.price; return typeof p === "function" ? p() : p ? this._num(p) : NaN; }
  draw(still) {
    const s = this.source, list = this.available();
    if (list.length && !list.includes(s)) { this.source = list[0]; return this.draw(still); }
    const html = usageHtml(this.u, { title: s.title, price: this._price(), kinds: s.kinds, figures: s.figures, sources: list.map((x) => ({ key: x.key, label: x.label || x.title, color: TONES[x.tone][0] })), source: s.key });
    keepScroll(this, () => { this.shadowRoot.innerHTML = `<style>${BASE}${USAGE_STYLE}:host{${vars(s.tone)}}</style>${still ? html.replace('class="panel use', 'class="panel use still') : html}`; });
  }
  async load(grow = false) {
    const s = this.source, u = this.u, c = this.card, want = `${s.key}${u.kind}${u.off}`;
    if (!c.hass || !c.has(s.stat)) return;
    this.at = Date.now();
    u.busy = true;
    const box = this.shadowRoot.querySelector(".use");
    if (u.data && box) box.classList.add("busy");
    const stat = (u.kind === "year" && s.yearStat) || s.stat, cost = s.cost && c.has(s.cost) && !(u.kind === "year" && s.reset) ? s.cost : undefined;
    const ids = { energy: c.id(stat), cost: cost ? c.id(cost) : undefined, outdoor: s.outdoor, reset: s.reset, live: { energy: c.statLive(stat, s.volume ? "volume" : "energy"), cost: cost ? c.statLive(cost, "monetary") : undefined } };
    let data = null;
    try { data = (u.kind === "year" && s.ledger && ledgerYear(c, s.ledger, u.off)) || await fetchUsage(c.hass, ids, u.kind, u.off); } catch { /* the old chart stays */ }
    if (want !== `${this.source.key}${this.u.kind}${this.u.off}`) return;
    if (data) u.data = data; else u.failed = !u.data;
    u.busy = false;
    this.draw(!grow);
  }
  _click(ev) {
    const q = (s) => ev.target.closest?.(s), u = this.u;
    const src = q("[data-src]"), use = q("[data-use]"), step = q("[data-step]"), slot = q("[data-slot]");
    if (src) { const s = this.sources.find((x) => x.key === src.dataset.src); if (s && s !== this.source) { this.source = s; if (s.kinds && !s.kinds.includes(u.kind)) u.kind = s.kinds[0]; Object.assign(u, { off: 0, pick: null, data: null, failed: false }); this.draw(true); this.load(true); } return; }
    if (use) { if (use.dataset.use !== u.kind || u.off) { Object.assign(u, { kind: use.dataset.use, off: 0, pick: null }); this.shadowRoot.querySelectorAll("[data-use]").forEach((b) => b.classList.toggle("on", b.dataset.use === u.kind)); this.load(true); } return; }
    if (step) { if (!u.busy) { u.off = Math.max(0, u.off + Number(step.dataset.step)); u.pick = null; this.load(true); } return; }
    if (slot) { const t = Number(slot.dataset.slot); u.pick = u.pick === t ? null : t; this.draw(true); }
  }
}

/**
 * A year from EV Ledger's month list instead of recorder statistics (Claude AI, 2026-12-03; user: "når jeg vælger år, så
 * skal den vise mit årlige forbrug for hele året"). The charger's own month sensor only has statistics since it was added,
 * while EV Ledger knows every logged charge: its "charging cost this year" sensor carries `months` (this year) and
 * `months_year_before`, each {month: "YYYY-MM", kwh, cost}. Offsets beyond the year before fall back to statistics.
 */
export function ledgerYear(card, key, off) {
  const st = card.has(key) ? card.hass.states[card.id(key)] : null;
  const a = st?.attributes;
  if (!a || !Array.isArray(a.months) || off > 1) return null;
  const lists = [a.months, Array.isArray(a.months_year_before) ? a.months_year_before : []];
  const rows = (range, list) => {
    // Months before the first logged charge are "no data" (the ledger had not started), not 0
    const first = list.filter((m) => m && m.month && (Number(m.charges) > 0 || Number(m.kwh) > 0)).map((m) => String(m.month)).sort()[0];
    const byMonth = new Map(list.filter((m) => m && m.month && first && String(m.month) >= first).map((m) => [String(m.month), m]));
    const now = Date.now();
    return range.slots.map((s, i) => {
      const start = s.getTime(), end = (range.slots[i + 1] || range.to).getTime();
      const m = byMonth.get(`${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}`);
      const state = start > now ? "future" : end > now ? "now" : "done";
      const known = first && `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}` >= first;
      const kwh = state === "future" || !known ? NaN : Number(m?.kwh ?? 0);
      const cost = state === "future" || !known ? NaN : Number(m?.cost ?? 0);
      return { start, kwh, cost, temp: NaN, state };
    });
  };
  const cur = usageRange("year", off), prev = usageRange("year", off + 1);
  return { range: cur, rows: rows(cur, lists[off]), prev: rows(prev, off === 0 ? lists[1] : []) };
}

/** Same interface as the old history panel, so a section can list it in `panels`. */
export class UsagePanel {
  constructor(card, key, sources, o = {}) { this.card = card; this.key = key; this.sources = sources; this.opts = o; this.o = { stat: sources[0].stat }; }
  html(cls = "a-full") { return `<ec-usage class="${cls}" data-panel="${this.key}" style="min-width:0"></ec-usage>`; }
  mount(root) { this.el = root.querySelector(`[data-panel="${this.key}"]`); this.el?.setup?.(this.card, this.sources, this.opts); }
  observe() { if (this.el && !this.loaded) this.card.observeLazy(this.el, () => { this.loaded = true; this.el.load(true); }); }
  refresh() { if (this.loaded) this.el.load(); }
  onLive() { if (this.loaded && Date.now() - this.el.at > 300000 && !this.el.u.off) this.el.load(); }
}

/** Sources the tabs share. */
export const SOURCES = {
  el: { key: "el", tone: "el", title: "Elforbrug", label: "Strøm", stat: "grid_energy", cost: "grid_cost", price: "grid_price", figures: POWER },
  heat: { key: "heat", tone: "heat", title: "Fjernvarmeforbrug", label: "Fjernvarme", stat: "heat_energy", cost: "heat_cost", price: "heat_price", figures: KWH },
  water: { key: "water", tone: "water", title: "Vandforbrug", label: "Vand", stat: "water_total", price: "water_price", figures: WATER, volume: true },
  ev: { key: "ev", tone: "ev", title: "Opladning", label: "Billader", stat: "ev_energy_today", yearStat: "ev_energy_month", ledger: "ev_year", cost: "ev_cost_today", reset: true, kinds: ["week", "month", "year"], figures: POWER },
};

/** Hourly values today from a total that keeps growing. */
export async function hoursToday(card, key, kind) {
  const sod = startOfDay(), map = await card.stats.get([card.id(key)], "hour", sod - HOUR_MS, addDays(sod, 1));
  const out = new Array(24).fill(NaN);
  for (const r of map.get(card.id(key)) || []) if (r.start >= sod && Number.isFinite(r.change)) out[new Date(r.start).getHours()] = Math.max(0, r.change);
  return kind === "volume" ? out.map((v) => v * 1000) : out;
}

if (!customElements.get("ec-hero")) customElements.define("ec-hero", EcHero);
if (!customElements.get("ec-usage")) customElements.define("ec-usage", EcUsage);
