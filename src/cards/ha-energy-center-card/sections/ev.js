import { Section } from "./base.js";
import { HeroPanel, miniBars, UsagePanel, SOURCES, monthFigures, monthName, cap } from "../components/premium.js";
import { fmt as fmtN, fmtEnergy, startOfMonth, addDays, startOfDay } from "../utils/format.js";

const fmt = (v, d = 0) => fmtN(v, d);

const kr = (v) => (Number.isFinite(v) ? `${fmt(v)} kr` : "");

export class EvSection extends Section {
  constructor(card) {
    super(card);
    this.hero = new HeroPanel(card, "ev");
    // The day and month sensors start over each period, so their last state is that period's use. (The total counter's
    // statistics hold a false jump and are not used.)
    this.panels = [new UsagePanel(card, "ev-use", [SOURCES.ev], { kind: "month" })];
  }

  ids() {
    return ["ev_power", "ev_energy_today", "ev_energy_month", "ev_session", "ev_cost_today", "ev_mode", "grid_price"].map((k) => this.card.id(k)).filter(Boolean);
  }

  html() {
    return `<div class="layout">${this.hero.html()}${this.panels[0].html()}</div>`;
  }

  mount(root) {
    super.mount(root);
    const c = this.card, m = monthName();
    const last = new Date(); last.setDate(1); last.setMonth(last.getMonth() - 1);
    this.h = this.hero.mount(root, {
      tone: "ev", title: "Billader", unit: "kW", sub: "Ladeeffekt lige nu", entity: c.id("ev_power"), strip: true, metas: [["price", "Elpris nu"]],
      stats: [{ key: "td", label: "I dag", entity: c.id("ev_energy_today") }, { key: "mo", label: `${cap(m)} indtil nu`, entity: c.id("ev_energy_month") }, { key: "la", label: cap(last.toLocaleDateString("da-DK", { month: "long" })), entity: c.id("ev_energy_month") }, { key: "se", label: "Seneste opladning", entity: c.id("ev_session") }],
    });
    this.h?.strip(`<div class="pipe"><div class="end"><small>Fra</small><b>Elnettet</b></div><div class="tube2"><span class="flowline"></span><div class="mid"><b data-x>—</b></div></div><div class="end cold"><small>Til</small><b>Bilen</b></div></div>`);
    this.h?.set("ringU", "kWh");
  }

  shown() { super.shown(); this._load(); }
  hourTick() { super.hourTick(); this._load(); }

  _load() {
    const c = this.card;
    monthFigures(c, "ev_energy_today", "ev_cost_today", { reset: true }).then((m) => { this.m = m; if (m) this.h?.mini(miniBars(m.series, "Opladning pr. dag, seneste 30 dage")); this.update(); });
    if (!c.has("ev_energy_month")) return;
    const som = startOfMonth(Date.now()), id = c.id("ev_energy_month"), prev = new Date(som); prev.setMonth(prev.getMonth() - 1);
    c.stats.get([id], "month", prev.getTime(), addDays(startOfDay(), 1)).then((map) => {
      const r = (map.get(id) || []).find((x) => x.start < som);
      this.last = r ? Number(r.state) : NaN;
      this.update();
    });
  }

  _arrange() {
    const c = this.card;
    if (!this.setupChanged(["ev_power", "ev_energy_today", "ev_energy_month", "ev_session", "grid_price"])) return;
    this.h?.showMeta("price", c.has("grid_price"));
    this.h?.showStats([c.has("ev_energy_today") && "td", c.has("ev_energy_month") && "mo", c.has("ev_energy_month") && "la", c.has("ev_session") && "se"].filter(Boolean));
    this.show(this.panels[0].el, c.has("ev_energy_today"));
  }

  update() {
    const c = this.card, h = this.h;
    this._arrange();
    if (!h) return;
    const w = c.watts("ev_power"), st = c.evStatus(), p = c.num("grid_price");
    h.set("mega", Number.isFinite(w) ? fmt(w / 1000, 1) : "—");
    h.set("status", st.charging ? "Lader nu" : st.label);
    h.on(st.charging);
    h.set("price", Number.isFinite(p) ? `${fmt(p, 2)} kr/kWh` : "—");
    const x = h.shadowRoot?.querySelector("[data-x]"), t = st.charging ? `${fmt(w / 1000, 1)} kW` : "Lader ikke";
    if (x && x.textContent !== t) x.textContent = t;
    const day = c.kwh("ev_energy_today"), mo = c.kwh("ev_energy_month"), cost = c.num("ev_cost_today"), m = this.m;
    const pair = (v) => { const e = fmtEnergy(v); return [e.v, e.u]; };
    h.stat("td", pair(day), kr(cost), m && Number.isFinite(m.yesterday) ? `i går ${fmt(m.yesterday, 1)} kWh` : "");
    const moCost = m ? m.beforeCost + (Number.isFinite(cost) ? cost : 0) : NaN;
    h.stat("mo", pair(mo), m && m.beforeCost + (cost || 0) > 0 ? kr(moCost) : "", mo > 0 && moCost > 0 ? `snit ${fmt(moCost / mo, 2)} kr/kWh` : "");
    h.stat("la", pair(this.last), "", "hele måneden");
    h.stat("se", pair(c.kwh("ev_session")), "", st.charging ? "i gang" : "");
    h.set("ringV", Number.isFinite(mo) ? fmt(mo) : "—");
    h.set("ringS", "denne måned");
    h.ring(this.last > 0 ? { k: mo / this.last } : { k: 0 });
  }
}
