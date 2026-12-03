import { Section } from "./base.js";
import { HeroPanel, miniBars, UsagePanel, SOURCES, monthFigures, expectMonth, monthName, cap, priceStrip, stripPlans, stripPlanKey } from "../components/premium.js";
import { pricesToday } from "./overview.js";
import { PowerDetail } from "../components/power-detail.js";
import { escapeHtml, fmt, fmtEnergy, fmtPower, icon } from "../utils/format.js";

const TODAY_KEYS = [
  ["grid_energy", "energy"],
  ["grid_cost", "monetary"],
];

/** Summerer en gruppe; manglende/ugyldige sensorer ignoreres men tælles. */
export function groupSum(card, group) {
  let sum = 0;
  let valid = 0;
  let missing = 0;
  for (const m of group.entities) {
    const w = card.wattsOf(m.entity);
    if (Number.isFinite(w)) {
      sum += Math.max(w, 0);
      valid += 1;
    } else missing += 1;
  }
  return { sum: valid ? sum : undefined, missing, total: group.entities.length };
}

/** Fasebalance ud fra strømmen (A). Små belastninger vurderes ikke som skæve. */
export function phaseBalance(currents, moderateA, highA) {
  const vals = currents.filter(Number.isFinite);
  if (vals.length < 2) return { label: "Ingen data", tone: "", flagged: [] };
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
  const devs = currents.map((v) => (Number.isFinite(v) ? v - mean : 0));
  const worst = Math.max(...devs.map(Math.abs));
  const flagged = devs.map((d) => Math.abs(d) >= moderateA && Math.abs(d) === worst);
  if (worst >= highA) return { label: "Skæv", tone: "bad", flagged, worst };
  if (worst >= moderateA) return { label: "Moderat", tone: "warn", flagged, worst };
  return { label: "God", tone: "ok", flagged: flagged.map(() => false), worst };
}

export class PowerSection extends Section {
  constructor(card) {
    super(card);
    this.hero = new HeroPanel(card, "pw");
    this.panels = [new UsagePanel(card, "pw-use", [SOURCES.el])];
    this.detail = new PowerDetail(card);
  }

  ids() {
    const c = this.card;
    const keys = ["grid_power", "grid_apparent", "meter_temperature", "grid_price", "grid_returned", "measured_power", "unmeasured_power", ...TODAY_KEYS.map(([k]) => k)];
    const ids = keys.map((k) => c.id(k));
    for (const g of c.config.groups) for (const m of g.entities) ids.push(m.entity);
    for (const p of c.config.phases) ids.push(p.power, p.apparent, p.power_factor, p.current, p.voltage, p.frequency);
    return ids.filter(Boolean);
  }

  html() {
    const c = this.card;
    const ent = (k) => escapeHtml(c.id(k) || "");
    const groups = c.config.groups
      .map(
        (g, i) => `
      <button type="button" class="grow clickable" data-group="${i}" data-ref="g${i}">
        <span class="badge sm">${icon(g.icon || "mdi:flash")}</span>
        <span class="gname">${escapeHtml(g.name)}<i class="gwarn" data-ref="g${i}Warn" hidden></i></span>
        <span class="gbar"><i data-ref="g${i}Bar"></i></span>
        <span class="gval num" data-ref="g${i}Val">—</span>
        <span class="gshare num" data-ref="g${i}Share">—</span>
      </button>`,
      )
      .join("");
    const phases = c.config.phases
      .map(
        (p, i) => `
      <div class="phase clickable" data-ref="ph${i}" data-entity="${escapeHtml(p.power || p.current || "")}" tabindex="0" role="button">
        <div class="ph-head"><span class="ph-name">Fase ${escapeHtml(p.name)}</span><span class="ph-flag" data-ref="ph${i}Flag" hidden>Afviger</span></div>
        ${icon("mdi:sine-wave", "tile-ic")}
        <div class="ph-val num"><b data-ref="ph${i}V">—</b><small data-ref="ph${i}U">W</small></div>
        <div class="meter"><i data-ref="ph${i}Bar"></i></div>
        <dl>
          <div><dt>Strøm</dt><dd class="num" data-ref="ph${i}A">—</dd></div>
          <div><dt>Spænding</dt><dd class="num" data-ref="ph${i}Vo">—</dd></div>
          <div><dt>Frekvens</dt><dd class="num" data-ref="ph${i}Hz">—</dd></div>
          <div><dt>PF</dt><dd class="num" data-ref="ph${i}Pf">—</dd></div>
          <div><dt>Tilsyneladende</dt><dd class="num" data-ref="ph${i}Va">—</dd></div>
        </dl>
      </div>`,
      )
      .join("");
    const cell = (ref, label, key, cls = "") => `<div class="mcell ${cls} ${key ? "clickable" : ""}" ${key ? `data-entity="${ent(key)}" tabindex="0" role="button"` : ""} data-ref="${ref}Cell"><small>${label}</small><b class="num" data-ref="${ref}">—</b></div>`;
    return `
<div class="layout pw">
  ${this.hero.html()}
  ${this.panels[0].html()}
  ${this.detail.html()}
  <section class="card pcard tone-el a-full" data-ref="meterCard">
    <div class="sect-head"><div class="card-head">${icon("mdi:scale-balance")}<div><h3>Måler og regnskab</h3><small data-ref="acctMsg">—</small></div></div></div>
    <div data-ref="acct"><div class="stack mstack"><i class="s-meas" data-ref="acctMeas"></i><i class="s-unm" data-ref="acctUnm"></i></div>
    <div class="mlegend"><span><i class="dot el"></i>Målt <b class="num" data-ref="acctMeasPct">—</b></span><span><i class="dot muted"></i>Umålt <b class="num" data-ref="acctUnmPct">—</b></span><span>Difference <b class="num" data-ref="acctDiff">—</b></span></div></div>
    <div class="mcells" data-ref="facts">
      ${cell("mMeas", "Målt i alt", "measured_power")}${cell("mUnm", "Umålt", "unmeasured_power")}${cell("mainVa", "Tilsyneladende", "grid_apparent")}${cell("mainTemp", "Målertemperatur", "meter_temperature")}${cell("mainRet", "Returneret i alt", "grid_returned")}
    </div>
  </section>
  <section class="card pcard a-full" data-ref="groupsCard">
    <div class="sect-head">
      <div class="card-head">${icon("mdi:chart-bar-stacked")}<div><h3>Fordeling pr. gruppe</h3><small data-ref="grpSum">—</small></div></div>
      <button type="button" class="pd-units" data-units>${icon("mdi:format-list-bulleted")}Pr. enhed</button>
    </div>
    <div class="groups">${groups}</div>
  </section>
  <section class="card pcard a-full" data-ref="phasesCard">
    <div class="sect-head">
      <div class="card-head">${icon("mdi:sine-wave")}<div><h3>3-faset måling</h3><small>Effekt, strøm, spænding og frekvens pr. fase</small></div></div>
      <span class="chip" data-ref="bal">Balance —</span>
    </div>
    <div class="phases">${phases}</div>
  </section>
</div>`;
  }

  mount(root) {
    super.mount(root);
    this.groupState = this.card.config.groups.map(() => ({}));
    this.detail.mount(root, this.refs);
    const c = this.card, m = monthName(), bill = c.config.bill_card?.forecast_entity;
    this.h = this.hero.mount(root, {
      tone: "el", title: "Strøm", unit: "W", sub: "Forbrug lige nu", entity: c.id("grid_power"), strip: true,
      metas: [["price", "Pris nu"], ["base", "Grundlast i nat"]],
      stats: [{ key: "td", label: "I dag", entity: c.id("grid_energy") }, { key: "mo", label: `${cap(m)} indtil nu`, entity: c.id("grid_energy") }, { key: "ex", label: `Forventet i ${m}`, entity: bill || c.id("grid_energy") }, { key: "yd", label: "I går", entity: c.id("grid_energy") }],
    });
    this.h?.set("ringU", "kWh i dag");
  }

  _month() {
    monthFigures(this.card, "grid_energy", "grid_cost").then((m) => { this.m = m; if (m) this.h?.mini(miniBars(m.series, `Strøm pr. dag, seneste 30 dage · snit ${fmt(m.avg, 0)} kWh`)); this._updateToday(); });
  }

  shown() {
    super.shown();
    this.detail.observe();
    this.detail.render();
    this._month();
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
  }

  hourTick() {
    super.hourTick();
    this.detail.refresh();
    this._month();
    this.card.loadToday(TODAY_KEYS, () => this._updateToday());
  }

  /** Only what is set up: facts, meter tiles, groups, phases and history without entities are hidden (Claude AI). */
  _arrange() {
    const c = this.card;
    const phasesOn = c.phasesInUse().length > 0;
    if (!this.setupChanged(["grid_apparent", "grid_price", "meter_temperature", "grid_returned", "grid_energy", "grid_cost", "measured_power", "unmeasured_power", phasesOn])) return;
    const has = (k) => c.has(k);
    this.fit("facts", [["mMeasCell", has("measured_power")], ["mUnmCell", has("unmeasured_power")], ["mainVaCell", has("grid_apparent")], ["mainTempCell", has("meter_temperature")], ["mainRetCell", has("grid_returned")]]);
    this.show("acct", has("measured_power"));
    this.show("acctMsg", has("measured_power"));
    this.show("meterCard", ["measured_power", "unmeasured_power", "grid_apparent", "meter_temperature", "grid_returned"].some(has));
    this.h?.showMeta("price", has("grid_price"));
    this.h?.showMeta("base", this.detail.enabled());
    this.h?.showStats(has("grid_energy") ? ["td", "mo", "ex", "yd"] : []);
    this.show("groupsCard", c.config.groups.length > 0);
    this.show("phasesCard", phasesOn);
    this.show(this.panels[0].el, has(this.panels[0].o.stat));
    const pd = this.detail.enabled();
    for (const ref of ["pdMain", "pdG3", "pdTopCard"]) this.show(ref, pd);
    this.show("pdKpis", false); // the hero shows these
  }

  update() {
    const c = this.card;
    this._arrange();
    const grid = c.watts("grid_power");
    const meas = c.watts("measured_power");
    const unm = c.watts("unmeasured_power");

    // Hero
    const h = this.h;
    if (h) {
      const g = fmtPower(grid), p = c.num("grid_price"), now = new Date().getHours(), po = c.stateObj("grid_price");
      h.set("mega", g.v); h.set("unit", g.u);
      h.set("price", Number.isFinite(p) ? `${fmt(p, 2)} kr/kWh` : "—");
      const avg = this.m?.avg ? this.m.avg / 24 * 1000 : NaN;
      h.set("status", !Number.isFinite(grid) ? "Ingen data" : c.evStatus().charging ? "Bilen lader" : !Number.isFinite(avg) ? "Live" : grid > avg * 1.6 ? "Højt forbrug" : grid < avg * 0.6 ? "Lavt forbrug" : "Normalt forbrug");
      h.on(grid > 0);
      const pk = stripPlanKey(c);
      if (po !== this._po || now !== this._ph || pk !== this._pk) { this._po = po; this._ph = now; this._pk = pk; h.strip(priceStrip(pricesToday(c), now, stripPlans(c))); }
    }
    const va = c.num("grid_apparent");
    this.text("mainVa", Number.isFinite(va) ? `${fmt(va, 0)} VA` : "—");
    const temp = c.num("meter_temperature");
    this.text("mainTemp", Number.isFinite(temp) ? `${fmt(temp, 1)} °C` : "—");
    const ret = fmtEnergy(c.kwh("grid_returned"));
    this.text("mainRet", `${ret.v} ${ret.u}`);

    // Målt / umålt / regnskab
    const pw = (v) => { const x = fmtPower(v); return `${x.v} ${x.u}`; };
    this.text("mMeas", pw(meas));
    this.text("mUnm", pw(unm));
    const pct = (v) => (Number.isFinite(v) && grid > 0 ? (v / grid) * 100 : undefined);
    const measPct = pct(meas);
    const unmPct = pct(unm);
    this.text("acctMeasPct", Number.isFinite(measPct) ? `${fmt(measPct, 0)} %` : "—");
    this.text("acctUnmPct", Number.isFinite(unmPct) ? `${fmt(unmPct, 0)} %` : "—");
    this.bar("acctMeas", grid > 0 && Number.isFinite(meas) ? Math.min(meas / grid, 1) : 0);
    this.bar("acctUnm", grid > 0 && Number.isFinite(unm) ? Math.min(unm / grid, 1) : 0);
    const tol = c.config.accounting_tolerance_w;
    if (Number.isFinite(grid) && Number.isFinite(meas)) {
      const diff = (meas + (Number.isFinite(unm) ? unm : 0)) - grid;
      this.text("acctDiff", `${diff > 0 ? "+" : ""}${fmt(diff, 0)} W`);
      const off = meas - grid > tol;
      this.text("acctMsg", off ? `Kortlagt forbrug er ${fmt(meas - grid, 0)} W højere end hovedmåleren` : "Regnskabet stemmer");
      this.tone("acct", off ? "warn" : "");
    } else {
      this.text("acctDiff", "—");
      this.text("acctMsg", "Kan ikke kontrollere: mangler data");
      this.tone("acct", "");
    }

    this._updateGroups(grid);
    this._updatePhases();
    this._updateToday();
  }

  _updateToday() {
    const c = this.card;
    const h = this.h, m = this.m;
    const t = c.today("grid_energy", "energy"), q = c.today("grid_cost", "monetary"), kr = (v) => (Number.isFinite(v) ? `${fmt(v, 0)} kr` : "");
    const pair = (v) => { const x = fmtEnergy(v); return [x.v, x.u]; };
    if (h) {
      h.set("ringV", Number.isFinite(t) ? fmt(t, t < 100 ? 1 : 0) : "—");
      h.stat("td", pair(t), kr(q), t > 0 && Number.isFinite(q) ? `snit ${fmt(q / t, 2)} kr/kWh` : "");
      h.set("base", Number.isFinite(this.detail.baseNow) ? `${fmt(this.detail.baseNow, 0)} W` : "—");
    }
    if (h && m) {
      h.set("ringS", Number.isFinite(m.avg) ? `snit ${fmt(m.avg, 0)} kWh` : "");
      h.ring({ k: t / (m.avg * 1.5), mark: 1 / 1.5, over: t > m.avg * 1.25 });
      const used = m.before + (t || 0), e = expectMonth(m, t), bill = c.hass?.states?.[c.config.bill_card?.forecast_entity];
      const bk = Number(bill?.attributes?.forventet_kwh), bq = Number(bill?.state);
      h.stat("mo", pair(used), kr(m.beforeCost + (Number.isFinite(q) ? q : 0)), Number.isFinite(e) ? `${fmt(used / (bk > 0 ? bk : e) * 100, 0)} % af det ventede` : "");
      if (bq > 0) h.stat("ex", pair(bk > 0 ? bk : e), kr(bq), "samme tal som i Regninger");
      else h.stat("ex", pair(e), kr(e * m.unitCost), "som de seneste 30 dage");
      h.stat("yd", pair(m.yesterday), "", Number.isFinite(m.avg) && m.yesterday > 0 ? `${Math.abs(Math.round((m.yesterday / m.avg - 1) * 100))} % ${m.yesterday >= m.avg ? "over" : "under"} snit` : "");
    }
    this.detail.updateKpis();
  }

  _updateGroups(grid) {
    const c = this.card;
    const sums = c.config.groups.map((g) => groupSum(c, g));
    const max = Math.max(1, ...sums.map((s) => s.sum || 0));
    const order = sums.map((s, i) => [s.sum ?? -1, i]).sort((a, b) => b[0] - a[0]);
    order.forEach(([, i], rank) => this.style(`g${i}`, "order", String(rank)));
    let total = 0;
    sums.forEach((s, i) => {
      total += s.sum || 0;
      const p = fmtPower(s.sum);
      this.text(`g${i}Val`, `${p.v} ${p.u}`);
      this.text(`g${i}Share`, Number.isFinite(s.sum) && grid > 0 ? `${fmt((s.sum / grid) * 100, 0)} %` : "—");
      this.bar(`g${i}Bar`, (s.sum || 0) / max);
      const warn = this.refs[`g${i}Warn`];
      this.show(warn, s.missing > 0);
      if (s.missing > 0 && warn.__t !== s.missing) {
        warn.__t = s.missing;
        warn.title = `${s.missing} af ${s.total} sensorer mangler data`;
      }
    });
    const p = fmtPower(total);
    this.text("grpSum", `${p.v} ${p.u} målt i ${sums.length} grupper${Number.isFinite(grid) && grid > 0 ? ` · ${fmt((total / grid) * 100, 0)} % af hovedmåler` : ""}`);
  }

  _updatePhases() {
    const c = this.card;
    const phases = c.config.phases;
    const currents = phases.map((p) => c.numOf(p.current));
    const maxI = Math.max(1, ...currents.filter(Number.isFinite));
    const bal = phaseBalance(currents, c.config.phase_moderate_a, c.config.phase_high_a);
    this.text("bal", `Balance: ${bal.label}`);
    this.tone("bal", bal.tone);
    phases.forEach((p, i) => {
      this.value(`ph${i}`, fmtPower(c.wattsOf(p.power)), true);
      const cur = currents[i];
      this.text(`ph${i}A`, Number.isFinite(cur) ? `${fmt(cur, 2)} A` : "—");
      const v = c.numOf(p.voltage);
      this.text(`ph${i}Vo`, Number.isFinite(v) ? `${fmt(v, 1)} V` : "—");
      const hz = c.numOf(p.frequency);
      this.text(`ph${i}Hz`, Number.isFinite(hz) ? `${fmt(hz, 2)} Hz` : "—");
      const pf = c.numOf(p.power_factor);
      this.text(`ph${i}Pf`, Number.isFinite(pf) ? fmt(pf, 2) : "—");
      const va = c.numOf(p.apparent);
      this.text(`ph${i}Va`, Number.isFinite(va) ? `${fmt(va, 0)} VA` : "—");
      this.bar(`ph${i}Bar`, Number.isFinite(cur) ? cur / maxI : 0);
      this.show(`ph${i}Flag`, Boolean(bal.flagged[i]));
      this.tone(`ph${i}`, bal.flagged[i] ? bal.tone : "");
    });
  }
}
