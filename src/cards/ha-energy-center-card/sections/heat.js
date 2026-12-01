import { Section } from "./base.js";
import { HistoryPanel } from "../components/history.js";
import { HostCards } from "../components/host-cards.js";
import { escapeHtml, fmt, fmtEnergy, fmtKr, fmtPower, icon } from "../utils/format.js";

const TODAY_KEYS = [
  ["heat_energy", "energy"],
  ["heat_cost", "monetary"],
];

/** Fælles markup for et nøgletal i en sektions-header. */
export const tile = (ref, label, entity = "", ic = "") => `
  <div class="tile ${entity ? "clickable" : ""}" ${entity ? `data-entity="${escapeHtml(entity)}" tabindex="0" role="button"` : ""} data-ref="${ref}Tile">
    <small>${label}</small><b class="num"><span data-ref="${ref}V">—</span> <span class="u" data-ref="${ref}U"></span></b>${ic ? icon(ic, "tile-ic") : ""}
  </div>`;

export class HeatSection extends Section {
  constructor(card) {
    super(card);
    this.panels = [
      new HistoryPanel(card, { key: "ht-hist", title: "Fjernvarmeforbrug", icon: "mdi:chart-bar", tone: "heat", stat: "heat_energy", cost: "heat_cost", kind: "energy", periods: ["day", "week", "month", "year"], period: "week" }),
    ];
    const hero = card.config.heat_hero;
    this.hero = new HostCards(card, hero ? [{ bare: true, card: hero }] : [], "hero");
    this.hosted = new HostCards(card, card.config.heat_cards);
    if (!this._ownChart()) this.panels = [];
  }

  mount(root) {
    super.mount(root);
    this.hero.mount(root);
    this.hosted.mount(root);
  }

  onHass(hass) {
    this.hero.setHass(hass);
    this.hosted.setHass(hass);
  }

  ids() {
    return ["heat_power", "heat_price", "heat_flow", "heat_supply", "heat_return", "heat_cooling", ...TODAY_KEYS.map(([k]) => k)]
      .map((k) => this.card.id(k))
      .filter(Boolean);
  }

  html() {
    const c = this.card;
    const opt = (k) => (c.stateObj(k) ? "" : "hidden");
    return `
<div class="layout">
  ${this.hero.html()}
  <section class="card utility tone-heat a-full" ${this.hero.entries.length ? "hidden" : ""}>
    <div class="hero-head"><div class="card-head">${icon("mdi:radiator")}<div><h3>Fjernvarme</h3><small data-ref="sub">${escapeHtml(this._subtitle())}</small></div></div><span class="live" data-ref="live"><i></i>Live</span></div>
    <div class="util-body" data-ref="body">
      <div class="util-main clickable" data-entity="${escapeHtml(c.id("heat_power") || "")}" tabindex="0" role="button" data-ref="main">
        <small>Aktuel effekt</small>
        <div class="mega num"><b data-ref="powV">—</b><small data-ref="powU">kW</small></div>
        <span class="status" data-ref="status">—</span>
        ${icon("mdi:radiator", "tile-ic")}
      </div>
      <div class="tiles" data-ref="tiles">
        ${tile("today", "Forbrug i dag", c.id("heat_energy"), "mdi:fire")}
        ${tile("cost", "Pris i dag", c.id("heat_cost"), "mdi:cash")}
        ${tile("price", "Aktuel pris", c.id("heat_price"), "mdi:tag-outline")}
      </div>
    </div>
    <div class="subtiles">
      <div class="subtile st-warm" ${opt("heat_supply")}><small>Fremløb</small><b class="num" data-ref="sup">—</b>${icon("mdi:thermometer-chevron-up", "tile-ic")}</div>
      <div class="subtile st-info" ${opt("heat_return")}><small>Retur</small><b class="num" data-ref="ret">—</b>${icon("mdi:thermometer-chevron-down", "tile-ic")}</div>
      <div class="subtile st-info" ${opt("heat_cooling")}><small>Afkøling (ΔT)</small><b class="num" data-ref="cool">—</b>${icon("mdi:thermometer-minus", "tile-ic")}</div>
      <div class="subtile st-info" ${opt("heat_flow")}><small>Flow</small><b class="num" data-ref="flow">—</b>${icon("mdi:waves-arrow-right", "tile-ic")}</div>
    </div>
  </section>
  ${this._ownChart() ? this.panels[0].html("a-full tall") : ""}
  ${this.hosted.html()}
</div>`;
  }

  /** `heat_history: false` leaves out the built-in chart, for a hosted card that draws its own. */
  _ownChart() { return this.card.config.heat_history !== false; }

  /** `heat_subtitle` from the config; otherwise the meter line only when there is a live heat meter. */
  _subtitle() {
    const c = this.card;
    if (typeof c.config.heat_subtitle === "string") return c.config.heat_subtitle;
    return c.has("heat_power") ? "Kamstrup MULTICAL · live" : "";
  }

  /** Without a live heat meter (heat_power) there is no "Aktuel effekt" box and no live badge (Claude AI). */
  _arrange() {
    const c = this.card;
    if (!this.setupChanged(["heat_power", "heat_energy", "heat_cost", "heat_price"])) return;
    const live = c.has("heat_power");
    this.show("main", live);
    this.show("live", live);
    const sub = this._subtitle();
    this.text("sub", sub);
    this.show("sub", Boolean(sub));
    const tiles = this.fit("tiles", [["todayTile", c.has("heat_energy")], ["costTile", c.has("heat_cost")], ["priceTile", c.has("heat_price")]]);
    this.show("tiles", tiles > 0);
    this.refs.body?.classList.toggle("solo", !live);
    this.show("body", live || tiles > 0);
    if (this.panels[0]) this.show(this.panels[0].el, c.has(this.panels[0].o.stat));
  }

  shown() {
    super.shown();
    this.hero.setHass(this.card.hass);
    this.hosted.setHass(this.card.hass);
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
  }

  hourTick() {
    super.hourTick();
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
  }

  update() {
    const c = this.card;
    this._arrange();
    const w = c.watts("heat_power");
    this.value("pow", fmtPower(w), true);
    this.text("status", !Number.isFinite(w) ? "Ingen data" : w > 0 ? "Varmer" : "Ingen varmeeffekt");
    this.tone("status", w > 0 ? "heat" : "");
    const price = c.num("heat_price");
    this.text("priceV", Number.isFinite(price) ? fmt(price, 2) : "—");
    this.text("priceU", "kr/kWh");
    const deg = (k) => (Number.isFinite(c.num(k)) ? `${fmt(c.num(k), 1)} °C` : "—");
    this.text("sup", deg("heat_supply"));
    this.text("ret", deg("heat_return"));
    this.text("cool", deg("heat_cooling"));
    const flow = c.num("heat_flow");
    const unit = c.stateObj("heat_flow")?.attributes?.unit_of_measurement || "";
    this.text("flow", Number.isFinite(flow) ? `${fmt(flow, 0)} ${unit}` : "—");
    this._updateToday();
  }

  _updateToday() {
    const c = this.card;
    this.value("today", fmtEnergy(c.today("heat_energy", "energy")));
    const cost = c.today("heat_cost", "monetary");
    this.text("costV", Number.isFinite(cost) ? fmt(cost, 2) : "—");
    this.text("costU", "kr");
  }
}
