import { Section } from "./base.js";
import { EnergyFlow } from "../components/flow.js";
import { HeroPanel, miniBars, UsagePanel, SOURCES, TONES, priceStrip, stripPlans, stripPlanKey, monthFigures } from "../components/premium.js";
import { fmt as fmtN, fmtEnergy, fmtPower, fmtVolume, icon, startOfDay, toNumber, HOUR_MS } from "../utils/format.js";

const fmt = (v, d = 0) => fmtN(v, d);

const TODAY_KEYS = [
  ["grid_energy", "energy"],
  ["grid_cost", "monetary"],
  ["heat_energy", "energy"],
  ["heat_cost", "monetary"],
  ["water_total", "volume"],
];
const kr = (v) => (Number.isFinite(v) ? `${fmt(v)} kr` : "");

/** Gennemsnitlig timepris pr. bucket ud fra Strømlignings `prices`-attribut (time- eller kvarterpriser). */
export function hourlyPrices(stateObj, buckets) {
  const raw = stateObj?.attributes?.prices;
  if (!Array.isArray(raw)) return buckets.map(() => undefined);
  const entries = [];
  for (const p of raw) {
    const price = toNumber(p?.price);
    const start = Date.parse(p?.start);
    if (price !== undefined && Number.isFinite(start)) entries.push({ start, price });
  }
  return buckets.map((b) => {
    let sum = 0;
    let n = 0;
    for (const e of entries) {
      if (e.start >= b.start && e.start < b.end) {
        sum += e.price;
        n += 1;
      }
    }
    return n ? sum / n : undefined;
  });
}

/** Today's price per hour, 24 values. */
export function pricesToday(card) {
  const sod = startOfDay();
  return hourlyPrices(card.stateObj("grid_price"), Array.from({ length: 24 }, (_, h) => ({ start: sod + h * HOUR_MS, end: sod + (h + 1) * HOUR_MS }))).map((v) => (v === undefined ? NaN : v));
}

export class OverviewSection extends Section {
  constructor(card) {
    super(card);
    this.hero = new HeroPanel(card, "ov");
    this.panels = [new UsagePanel(card, "ov-use", [SOURCES.el, SOURCES.heat, SOURCES.water, SOURCES.ev])];
  }

  ids() {
    return [
      "grid_power", "heat_power", "water_flow", "ev_power", "grid_price", "measured_power", "unmeasured_power", "ev_mode",
      "water_cost_today", "ev_energy_today", "ev_cost_today", ...TODAY_KEYS.map(([k]) => k),
    ].map((k) => this.card.id(k)).filter(Boolean);
  }

  html() {
    return `
<div class="layout ov">
  ${this.hero.html()}
  <section class="card pcard a-full" data-ref="flowCard">
    <div class="card-head">${icon("mdi:transit-connection-variant")}<div><h3>Energiflow</h3><small>Live effekt gennem huset</small></div></div>
    <div data-ref="flow"></div>
  </section>
  ${this.panels[0].html()}
</div>`;
  }

  mount(root) {
    super.mount(root);
    const c = this.card;
    this.h = this.hero.mount(root, {
      tone: "el", title: "Hjemmet lige nu", unit: "kW", sub: "Strøm lige nu", entity: c.id("grid_power"), strip: true,
      metas: [["price", "Elpris"], ["heat", "Varme"], ["water", "Vand"]],
      stats: [
        { key: "el", label: "Strøm i dag", goto: "power", dot: TONES.el[0] },
        { key: "ht", label: "Varme i dag", goto: "heat", dot: TONES.heat[0] },
        { key: "wa", label: "Vand i dag", goto: "water", dot: TONES.water[0] },
        { key: "ev", label: "Billader i dag", goto: "ev", dot: TONES.ev[0] },
      ],
    });
    this.flow = new EnergyFlow(this.refs.flow, {
      grid: c.id("grid_power"),
      heat: c.id("heat_power"),
      home: c.id("grid_power"),
      measured: c.id("measured_power"),
      ev: c.id("ev_power"),
      unmeasured: c.id("unmeasured_power"),
    });
    this.flow.connect();
  }

  shown() {
    super.shown();
    monthFigures(this.card, "grid_energy").then((m) => { if (m) this.h?.mini(miniBars(m.series, `Strøm pr. dag, seneste 30 dage · snit ${fmt(m.avg)} kWh`)); });
    this.flow?.connect();
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
  }

  hidden() {
    this.flow?.disconnect();
  }

  hourTick() {
    super.hourTick();
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
    this._price();
  }

  /** Only what is set up for this home: tiles, flow nodes and charts without entities are hidden (Claude AI). */
  _arrange() {
    const c = this.card;
    const keys = ["heat_power", "water_flow", "ev_power", "heat_energy", "heat_cost", "water_total", "water_cost_today",
      "ev_energy_today", "ev_cost_today", "measured_power", "unmeasured_power", "grid_energy", "grid_cost", "grid_price"];
    if (!this.setupChanged(keys)) return;
    const has = (k) => c.has(k);
    this.h?.showMeta("price", has("grid_price"));
    this.h?.showMeta("heat", has("heat_power"));
    this.h?.showMeta("water", has("water_flow"));
    this.h?.showStats([
      (has("grid_energy") || has("grid_cost")) && "el",
      (has("heat_energy") || has("heat_cost")) && "ht",
      (has("water_total") || has("water_cost_today")) && "wa",
      (has("ev_energy_today") || has("ev_cost_today")) && "ev",
    ].filter(Boolean));
    const nodes = new Set(["grid", "home"]);
    if (has("heat_power")) nodes.add("heat");
    if (has("measured_power")) nodes.add("measured");
    if (has("ev_power")) nodes.add("ev");
    if (has("unmeasured_power")) nodes.add("unmeasured");
    this.flow?.setNodes(nodes);
    this.show(this.panels[0].el, this.panels[0].sources.some((x) => has(x.stat)));
  }

  _price() {
    const p = this.card.stateObj("grid_price"), now = new Date().getHours(), pk = stripPlanKey(this.card);
    if (p === this._p && now === this._ph && pk === this._pk) return;
    this._p = p; this._ph = now; this._pk = pk;
    this.h?.strip(priceStrip(pricesToday(this.card), now, stripPlans(this.card)));
  }

  update() {
    const c = this.card, h = this.h;
    this._arrange();
    const grid = c.watts("grid_power"), heat = c.watts("heat_power"), ev = c.watts("ev_power"), lpm = c.flowLpm("water_flow");
    if (h) {
      const g = fmtPower(grid), w = fmtPower(heat), p = c.num("grid_price");
      h.set("mega", g.v); h.set("unit", g.u);
      h.set("price", Number.isFinite(p) ? `${fmt(p, 2)} kr/kWh` : "—");
      h.set("heat", `${w.v} ${w.u}`);
      h.set("water", Number.isFinite(lpm) ? `${fmt(lpm, lpm < 10 ? 1 : 0)} L/min` : "—");
      const busy = [c.evStatus().charging && "bilen lader", heat > 0 && "varmen kører", lpm > 0.05 && "vandet løber"].filter(Boolean);
      h.set("status", busy.length ? busy.join(", ").replace(/^./, (x) => x.toUpperCase()) : "Roligt");
      h.on(busy.length > 0);
      this._price();
    }
    const measured = c.watts("measured_power");
    this.flow?.update({
      grid,
      heat,
      home: grid,
      measured: Number.isFinite(measured) ? Math.max(measured - (ev || 0), 0) : undefined,
      ev,
      unmeasured: c.watts("unmeasured_power"),
    });
    this._updateToday();
  }

  _updateToday() {
    const c = this.card, h = this.h;
    if (!h) return;
    const el = c.today("grid_energy", "energy"), elKr = c.today("grid_cost", "monetary");
    const ht = c.today("heat_energy", "energy"), htKr = c.today("heat_cost", "monetary");
    const wa = c.today("water_total", "volume"), waKr = c.num("water_cost_today");
    const e = fmtEnergy(el), w = fmtEnergy(ht), v = fmtVolume(wa), b = fmtEnergy(c.kwh("ev_energy_today")), evKr = c.num("ev_cost_today");
    const per = (a, q) => (a > 0 && Number.isFinite(q) ? `${fmt(q / a, 2)} kr/kWh i snit` : "");
    h.stat("el", [e.v, e.u], kr(elKr), per(el, elKr));
    h.stat("ht", [w.v, w.u], kr(htKr), per(ht, htKr));
    h.stat("wa", [v.v, v.u], kr(waKr), Number.isFinite(c.num("water_price")) ? `${fmt(c.num("water_price"), 2)} kr/m³` : "");
    h.stat("ev", [b.v, b.u], kr(evKr), c.has("grid_cost") && evKr > 0 ? "er med i strøm" : c.evStatus().label);
    // What the home has cost today. Charging is part of the electricity, so it is not added again.
    const parts = [[elKr, TONES.el[0]], [htKr, TONES.heat[0]], [waKr, TONES.water[0]]].filter(([q]) => Number.isFinite(q) && q > 0);
    const sum = parts.reduce((a, [q]) => a + q, 0);
    h.set("ringV", sum > 0 ? fmt(sum) : "—");
    h.set("ringU", "kr i dag");
    h.set("ringS", parts.length > 1 ? "i alt" : "");
    h.ring(sum > 0 ? { segments: parts.map(([q, color]) => ({ k: q / sum, color })) } : { hidden: !c.has("grid_cost") });
  }
}
