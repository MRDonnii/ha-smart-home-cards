import { Section } from "./base.js";
import { HeroPanel, miniBars, UsagePanel, SOURCES, WATER, monthFigures, expectMonth, monthName, cap, hoursToday, hourBars } from "../components/premium.js";
import { fmt as fmtN, fmtVolume, startOfDay, addDays, HOUR_MS } from "../utils/format.js";

const fmt = (v, d = 0) => fmtN(v, d);

const TODAY_KEYS = [["water_total", "volume"]];
const kr = (v) => (Number.isFinite(v) ? `${fmt(v)} kr` : "");

export class WaterSection extends Section {
  constructor(card) {
    super(card);
    this.hero = new HeroPanel(card, "water");
    this.panels = [new UsagePanel(card, "wt-use", [SOURCES.water])];
  }

  ids() {
    return ["water_flow", "water_price", "water_cost_today", ...TODAY_KEYS.map(([k]) => k)].map((k) => this.card.id(k)).filter(Boolean);
  }

  html() {
    return `<div class="layout">${this.hero.html()}${this.panels[0].html()}</div>`;
  }

  mount(root) {
    super.mount(root);
    const c = this.card, m = monthName();
    this.h = this.hero.mount(root, {
      tone: "water", title: "Vand", unit: "L/min", sub: "Løber lige nu", entity: c.id("water_flow"), strip: true,
      metas: [["price", "Pris"], ["avg", "Snit pr. dag"]],
      stats: [{ key: "td", label: "I dag", entity: c.id("water_total") }, { key: "mo", label: `${cap(m)} indtil nu`, entity: c.id("water_total") }, { key: "ex", label: `Forventet i ${m}`, entity: c.id("water_total") }, { key: "ni", label: "Nat kl. 2–5", entity: c.id("water_flow") || c.id("water_total") }],
    });
    this.h?.set("ringU", "L i dag");
  }

  shown() { super.shown(); this._load(); }
  hourTick() { super.hourTick(); this._load(); }

  _load() {
    const c = this.card;
    c.loadToday(TODAY_KEYS, () => this._updateToday());
    if (!c.has("water_total")) return;
    monthFigures(c, "water_total").then((m) => { this.m = m; if (m) this.h?.mini(miniBars(m.series, `Vand pr. dag, seneste 30 dage · snit ${fmt(m.avg * 1000)} L`)); this._updateToday(); });
    hoursToday(c, "water_total", "volume").then((v) => {
      const now = new Date().getHours(), top = Math.max(...v.filter(Number.isFinite), 0), at = v.indexOf(top);
      this.h?.strip(hourBars(v, v.map((_, h) => (h > now ? "f" : "t")), `<span>Vand time for time i dag</span>${top > 0 ? `<span>Mest kl. ${at}–${(at + 1) % 24} <b>${fmt(top)} L</b></span>` : ""}`));
    });
    // Water between 2 and 5 at night: with nobody up it should be close to nothing.
    const sod = startOfDay(), id = c.id("water_total");
    c.stats.get([id], "hour", addDays(sod, -7), addDays(sod, 1)).then((map) => {
      const nights = new Map();
      for (const r of map.get(id) || []) { const d = new Date(r.start), h = d.getHours(); if (h >= 2 && h < 5 && Number.isFinite(r.change)) { const k = startOfDay(r.start); nights.set(k, (nights.get(k) || 0) + r.change * 1000); } }
      const done = [...nights].filter(([k]) => k < sod || Date.now() > sod + 5 * HOUR_MS).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      if (!done.length) return;
      const avg = done.reduce((a, b) => a + b, 0) / done.length;
      this.h?.stat("ni", [fmt(done[done.length - 1]), "L"], "", `snit ${fmt(avg)} L i ${done.length} nætter`);
    });
  }

  _arrange() {
    const c = this.card;
    if (!this.setupChanged(["water_flow", "water_total", "water_price"])) return;
    this.show(this.hero.el, c.has("water_flow") || c.has("water_total"));
    this.h?.showMeta("price", c.has("water_price"));
    this.h?.showStats(c.has("water_total") ? ["td", "mo", "ex", "ni"] : []);
    this.show(this.panels[0].el, c.has("water_total"));
  }

  update() {
    const c = this.card, h = this.h;
    this._arrange();
    if (!h) return;
    const lpm = c.flowLpm("water_flow"), st = c.waterFlowState(lpm);
    h.set("mega", Number.isFinite(lpm) ? fmt(lpm, lpm < 10 ? 1 : 0) : "—");
    h.set("status", !Number.isFinite(lpm) ? "Ingen data" : lpm <= 0.05 ? "Der løber intet" : st.tone === "warn" ? "Løber kraftigt" : "Vandet løber");
    h.on(lpm > 0.05);
    const p = c.num("water_price");
    h.set("price", Number.isFinite(p) ? `${fmt(p, 2)} kr/m³` : "—");
    this._updateToday();
  }

  _updateToday() {
    const c = this.card, h = this.h;
    if (!h) return;
    const t = c.today("water_total", "volume"), m = this.m, p = c.num("water_price"), cost = c.num("water_cost_today");
    const pair = (v) => { const x = fmtVolume(v); return [x.v, x.u]; };
    h.set("ringV", Number.isFinite(t) ? fmt(t * 1000) : "—");
    h.stat("td", pair(t), kr(Number.isFinite(cost) ? cost : t * p), m && Number.isFinite(m.yesterday) ? `i går ${fmt(m.yesterday * 1000)} L` : "");
    if (!m) return;
    h.set("avg", Number.isFinite(m.avg) ? `${fmt(m.avg * 1000)} L` : "—");
    h.set("ringS", Number.isFinite(m.avg) ? `snit ${fmt(m.avg * 1000)} L` : "");
    const k = t / (m.avg * 1.5);
    h.ring({ k, mark: 1 / 1.5, over: t > m.avg * 1.25 });
    const used = m.before + (Number.isFinite(t) ? t : 0), e = expectMonth(m, t);
    // The day's price can hold a fixed part on top of the water itself.
    const fixed = Number.isFinite(cost) && Number.isFinite(t * p) ? Math.max(0, cost - t * p) : 0, day = new Date().getDate();
    h.stat("mo", pair(used), kr(used * p + fixed * day), Number.isFinite(e) && e > 0 ? `${fmt(used / e * 100)} % af det ventede` : "");
    h.stat("ex", WATER.total(e, "year"), kr(e * p + fixed * (day + m.left)), "som de seneste 30 dage");
  }
}
