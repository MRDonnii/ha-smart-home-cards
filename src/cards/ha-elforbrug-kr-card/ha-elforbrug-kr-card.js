/*
 * ha-elforbrug-kr-card – elforbruget i kroner, måned for måned og år for år (Claude AI, 2026-11-13).
 * Brugeren: "Der skal laves en graf mere som den med elforbrug, men forbrug i kr., så jeg kan se måneds- og årsforbrug."
 * Samme udseende som ha-elforbrug-historik-card. Kilder pr. måned, i denne rækkefølge:
 *   1. Regningerne fra Elregning (fordelt på kalendermåneder efter dage) – fuld søjle.
 *   2. HA's egen måling (omkostningssensoren fra energi-dashboardet) × forholdet regning/måling – skraveret.
 *   3. Anslået: målt kWh (historiksensoren, netselskabets data) × den gennemsnitlige pris på regningerne – lys og skraveret.
 * Gas (Elregning 0.2.0's gasregninger) kan vælges, når der er gasregninger.
 */
import { PRICE_HERO_STYLE } from "../shared/price-hero.js";
import { entryConnect, entryDisconnect, entryRendered } from "../shared/count-up.js";
import { buildCostSeries, key, sumYear, heatMonths, heatingSeries, heatingCompare, DEFAULT_HEAT_TARIFFS } from "./cost-series.js";

const CARD_TAG = "ha-elforbrug-kr-card";
const VERSION = "2.0.0"; // 2.0.0: samme design som fjernvarmefanen (hero, paneler, år for år). // 1.2.0: naturgas alt inkl. – Evida + afgifter efter officielle satser pr. periode. // 1.1.0: "Opvarmning" – naturgas og fjernvarme på én tidslinje + sammenligning. // 1.0.1: "Naturgas" – energy-fjernvarme-labels.js omdøber ordet "Gas" på energi-siden
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_LONG = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const PALETTE = ["var(--h)", "var(--g)", "var(--ok)", "#a78bfa", "var(--c-price)", "var(--ec-muted)"];
const KIND = { bill: "faktureret", measured: "målt i HA", estimate: "anslået" };
const nf = (d = 0) => new Intl.NumberFormat("da-DK", { maximumFractionDigits: d, minimumFractionDigits: d });
const fmt = (n, d = 0) => (n == null || !Number.isFinite(n) ? "–" : nf(d).format(n));
const pct = (a, b) => (b > 0 && a != null ? ((a - b) / b) * 100 : null);
const fmtPct = (p) => (p == null ? "–" : `${p > 0 ? "+" : p < 0 ? "−" : ""}${nf(0).format(Math.abs(p))} %`);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);


function niceMax(v) {
  if (!(v > 0)) return 100;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  for (const s of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= s * e) return s * e;
  return 10 * e;
}


// 2.0.0 (Claude AI, 2026-12-03; bruger: "samme design som det, der er bygget inde i fjernvarmefanen"): samme udseende som
// ha-gas-savings-card – hero med tal og ring, paneler med ikon-overskrift, og "År for år" som vandrette søjler.
const STYLE = `
:host{--g:#ff8a3d;--h:#4cc9ff;--ok:var(--dashboard-success,#4fe0a6);--bad:var(--dashboard-danger,#ff667a);--s:var(--surface,var(--ha-card-background,var(--card-background-color,#141c27)));--l:color-mix(in srgb,var(--primary-text-color) 9%,transparent);--xa:var(--h);
  --c-gas:var(--amber,#f59e0b);--c-fv:var(--deep-orange,#ef5350);--ec-text:var(--primary-text-color,#e8eef8);--ec-muted:var(--secondary-text-color,#8e9cb4);--ec-line:color-mix(in srgb,var(--ec-text) 8%,transparent);--ec-accent:var(--h);--ec-shadow:var(--dashboard-shadow-strong,0 12px 32px rgba(0,0,0,.22));
  --c-el:var(--h);--c-heat:var(--g);--c-ev:var(--ok);--c-warn:var(--dashboard-warning,#f4b740);--c-ok:var(--ok);--c-bad:var(--bad);--c-price:var(--yellow,#ffd400);
  display:block;container-type:inline-size;color:var(--ec-text);-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}[hidden]{display:none!important}
button{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:inherit;cursor:pointer}button:focus-visible{outline:2px solid var(--h);outline-offset:2px}
.ek{display:grid;gap:14px}
.hero,.panel{position:relative;border-radius:24px;background:var(--s);border:1px solid var(--l);border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid var(--ok);box-shadow:var(--ec-shadow);animation:rise .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(8px)}}
.hero{isolation:isolate;overflow:hidden}
.aurora{position:absolute;inset:-40%;z-index:-1;background:radial-gradient(38% 34% at 18% 35%,color-mix(in srgb,var(--xa) 22%,transparent),transparent 70%),radial-gradient(34% 30% at 78% 28%,color-mix(in srgb,var(--h) 18%,transparent),transparent 70%),radial-gradient(36% 36% at 60% 90%,color-mix(in srgb,var(--g) 14%,transparent),transparent 70%);filter:blur(10px);animation:au 24s ease-in-out infinite alternate}
@keyframes au{50%{transform:translate(4%,-3%) rotate(8deg)}100%{transform:translate(-3%,4%) rotate(-6deg)}}
.ring{position:relative;width:150px;height:150px}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring .bg{fill:none;stroke:color-mix(in srgb,var(--primary-text-color) 8%,transparent);stroke-width:11}
.ring .arc{fill:none;stroke:var(--xa);stroke-width:11;stroke-linecap:round;animation:arc0 1.4s cubic-bezier(.2,.8,.2,1) both}@keyframes arc0{from{stroke-dasharray:0 999}}
.ring-in{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1.05}.ring-in b{font-size:32px;font-weight:850}.ring-in span{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--secondary-text-color)}.ring-in small{margin-top:5px;font-size:12px;font-weight:800;color:var(--xa)}
.panel{padding:18px}
.head{display:flex;align-items:center;gap:12px;margin-bottom:12px}.head>div{flex:1;min-width:0}.head>.seg{flex:0 0 auto}.head h3{margin:0;font-size:16px;font-weight:800}.head p{margin:2px 0 0;font-size:12.5px;color:var(--secondary-text-color)}
.hicon{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:color-mix(in srgb,var(--ok) 15%,transparent);color:var(--ok)}.hicon.blue{background:color-mix(in srgb,var(--h) 15%,transparent);color:var(--h)}
.fsum{font-size:22px;font-weight:850;white-space:nowrap}
.seg{flex:none;display:flex;gap:2px;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);border:1px solid var(--l)}
.seg button{padding:6px 12px;border-radius:9px;font-size:12.5px;font-weight:750;color:var(--secondary-text-color);transition:color .15s ease,background-color .15s ease}.seg button:hover{color:var(--ec-text)}
.seg button.on{color:var(--ec-text);background:color-mix(in srgb,var(--h) 22%,transparent)}
.ctrl{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}.ctrl:empty{display:none}
.years{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;max-width:100%}.years::-webkit-scrollbar{display:none}
.yr{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:999px;font-size:12.5px;font-weight:750;color:var(--secondary-text-color);background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);border:1px solid var(--l);white-space:nowrap;transition:color .15s ease,background-color .15s ease,border-color .15s ease}
.yr i{width:9px;height:9px;border-radius:50%;background:var(--yc);opacity:.35}.yr.on{color:var(--ec-text);background:color-mix(in srgb,var(--yc) 14%,transparent);border-color:color-mix(in srgb,var(--yc) 50%,transparent)}.yr.on i{opacity:1}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.hero-item{display:flex;flex-direction:column;gap:3px;min-width:0;padding:12px 14px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--l)}
.hi-label{font-size:12px;color:var(--secondary-text-color)}.hi-val{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}.hi-val b{font-size:21px;font-weight:850;line-height:1.2}.hi-val small{font-size:12px;font-weight:700;color:var(--secondary-text-color)}
.hi-sub{font-size:12px;line-height:1.35;color:var(--secondary-text-color)}.hi-sub .d{font-weight:800;color:var(--tone,var(--ec-muted))}
.tone-ok{--tone:var(--ok)}.tone-bad{--tone:var(--bad)}.tone-muted{--tone:var(--ec-muted)}.tone-el,.tone-heat,.tone-ev,.tone-warn{--tone:var(--ec-muted)}
.num{font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.chart{position:relative;min-width:0}.chart svg{display:block;width:100%;height:auto;overflow:visible}
.gl line{stroke:var(--ec-line);stroke-width:1}.ax text{fill:var(--ec-muted);font-size:11px;font-weight:700}
.sb{transition:opacity .15s ease}.hit{fill:transparent;cursor:pointer}.hit:hover,.hit.sel{fill:color-mix(in srgb,var(--ec-text) 5%,transparent)}
.vlabel{fill:var(--ec-text);font-size:11.5px;font-weight:800}
.tip{position:absolute;z-index:2;min-width:150px;max-width:230px;padding:10px 12px;border-radius:14px;background:var(--s);border:1px solid var(--l);box-shadow:var(--ec-shadow);font-size:12.5px;pointer-events:none}
.tip h4{margin:0 0 6px;font-size:13px;font-weight:800}.tip .row{display:flex;align-items:center;gap:8px;padding:2px 0}.tip .row i{width:9px;height:9px;border-radius:50%;background:var(--yc)}
.tip .row .nm{color:var(--ec-muted)}.tip .row .v{margin-left:auto;font-weight:750}.tip .kinds{margin-top:4px;font-size:11.5px;color:var(--ec-muted)}
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px;font-size:12px;color:var(--secondary-text-color)}.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--lc,var(--h))}.legend i.m{background:repeating-linear-gradient(45deg,var(--lc,var(--h)) 0 2px,color-mix(in srgb,var(--lc,var(--h)) 40%,transparent) 2px 5px)}.legend i.e{background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--lc,var(--h)) 55%,transparent) 0 2px,transparent 2px 5px);outline:1px dashed var(--lc,var(--h));outline-offset:-1px}
.foot{margin:10px 2px 0;font-size:11.5px;line-height:1.5;color:var(--secondary-text-color)}
.state{padding:28px 8px;text-align:center;color:var(--ec-muted);font-size:13.5px}
.months{display:grid;gap:10px}
.mrow{display:grid;grid-template-columns:70px minmax(0,1fr) 86px;gap:12px;align-items:center;padding-bottom:10px;border-bottom:1px solid var(--l);animation:rise .45s both;animation-delay:calc(var(--i) * 60ms)}.mrow:last-child{border-bottom:0;padding-bottom:0}
.mrow .m{font-weight:850;font-size:14px;display:flex;flex-direction:column}.mrow .m em{font-style:normal;font-size:9.5px;font-weight:850;letter-spacing:.08em;text-transform:uppercase;color:var(--h)}
.bars{display:grid;gap:4px}.bar{position:relative;height:24px;border-radius:8px;background:color-mix(in srgb,var(--primary-text-color) 4%,transparent);overflow:hidden;display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums}
.bar i{position:absolute;inset:0 auto 0 0;border-radius:8px;animation:grow .9s cubic-bezier(.2,.8,.2,1) both}@keyframes grow{from{width:0}}
.bar.k i{background:linear-gradient(90deg,color-mix(in srgb,var(--h) 30%,transparent),color-mix(in srgb,var(--h) 75%,transparent))}.bar.w i{background:linear-gradient(90deg,color-mix(in srgb,var(--ok) 22%,transparent),color-mix(in srgb,var(--ok) 55%,transparent))}
.bar i.ghost{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--h) 22%,transparent) 0 6px,color-mix(in srgb,var(--h) 8%,transparent) 6px 11px);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--h) 35%,transparent)}
.bar b,.bar small{position:relative;white-space:nowrap}.bar b{padding-left:9px;font-size:12.5px;font-weight:850}.bar small{font-size:11px;font-weight:700;color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis}
.mrow .s{text-align:right;font-weight:850;font-size:15px;font-variant-numeric:tabular-nums}.mrow .s small{display:block;font-size:11px;font-weight:700;color:var(--secondary-text-color)}.s.pos{color:var(--ok)}.s.neg{color:var(--bad)}.s.na{color:var(--secondary-text-color)}
.yrs .now .m em{color:var(--ok)}
@container (max-width:720px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.mrow{grid-template-columns:52px minmax(0,1fr) 70px;gap:8px}.bar small{display:none}.head{flex-wrap:wrap}.fsum{font-size:18px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
:host([ea-still]) :is(.hero,.panel,.ring .arc,.mrow,.bar i){animation:none}
`;

const TEMPLATE = `
<style>${STYLE}${PRICE_HERO_STYLE}</style>
<div class="ek" part="shell">
  <section class="hero" data-ref="hero" hidden></section>
  <section class="panel">
    <div class="head"><span class="hicon blue"><ha-icon data-ref="icon" icon="mdi:chart-bar"></ha-icon></span><div><h3 data-ref="title"></h3><p data-ref="subtitle"></p></div>
      <div class="seg" data-ref="util" role="tablist" aria-label="Forsyning" hidden><button type="button" data-util="el" class="on">El</button><button type="button" data-util="heat">Opvarmning</button></div></div>
    <div class="kpis" data-ref="kpis" hidden></div>
    <div class="ctrl">
      <div class="seg" data-ref="view" role="tablist" aria-label="Visning" hidden><button type="button" data-view="month" class="on">Måned for måned</button><button type="button" data-view="year">År for år</button></div>
      <div class="years" data-ref="years" role="group" aria-label="Vælg år"></div>
    </div>
    <div class="chart" data-ref="chart"><div class="state">Henter …</div></div>
    <div class="legend" data-ref="legend"></div>
    <p class="foot" data-ref="note"></p>
  </section>
  <section class="panel yrs" data-ref="yrs" hidden></section>
</div>`;

class HaElforbrugKrCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = TEMPLATE;
    this._ref = (n) => this.shadowRoot.querySelector(`[data-ref="${n}"]`);
    this._view = "month";
    this._util = "el";
    this._sel = null;
    this._stats = null;
    this._pinned = null;
    this._sig = "";
    this.shadowRoot.addEventListener("click", (e) => this._onClick(e));
    this._ro = new ResizeObserver(() => this._drawChart());
  }

  static getStubConfig() {
    return { type: `custom:${CARD_TAG}`, bills_entity: "sensor.elregning_seneste_regning", forecast_entity: "sensor.elregning_prognose_denne_maned", cost_entity: "sensor.teknikrum_hovedmaler_energy_cost", history_entity: "sensor.elforbrug_historik",
      heat_entity: "sensor.kamstrup_multical_total_energi", heat_start: "2026-04-27", heat_meter_start: 0, heat_m2: 179, heat_tariffs: DEFAULT_HEAT_TARIFFS, gas_kwh_per_m3: 11, gas_efficiency: 0.9 };
  }

  setConfig(config) {
    this.config = { ...HaElforbrugKrCard.getStubConfig(), title: "Elforbrug i kr", subtitle: "Måned for måned og år for år", ...config };
    this._ref("title").textContent = this.config.title;
    this._ref("subtitle").textContent = this.config.subtitle;
    this._stats = null;
    if (this._hass) this._load();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first && this.config) { this._load(); return; }
    const b = hass.states[this.config?.bills_entity];
    const sig = b ? b.last_updated : "";
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  connectedCallback() {
    this._ro.observe(this._ref("chart"));
    this._timer = setInterval(() => { if (!document.hidden) this._load(); }, 30 * 60 * 1000);
    if (this._hass && this.config && !this._stats) this._load();
    entryConnect(this);
  }

  disconnectedCallback() {
    this._ro.disconnect();
    clearInterval(this._timer);
    entryDisconnect(this);
  }

  async _load() {
    if (this._loading || !this._hass || !this.config) return;
    this._loading = true;
    const ids = [this.config.cost_entity, this.config.history_entity].filter(Boolean);
    try {
      const res = ids.length ? await this._hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: "2015-01-01T00:00:00Z",
        end_time: new Date(Date.now() + 36e5).toISOString(),
        statistic_ids: ids,
        period: "month",
        types: ["change"],
      }) : {};
      const toMap = (rows) => Object.fromEntries((rows || []).filter((r) => Number.isFinite(Number(r.change))).map((r) => { const d = new Date(r.start); return [key(d.getFullYear(), d.getMonth()), Number(r.change)]; }));
      this._stats = { cost: toMap(res?.[this.config.cost_entity]), kwh: toMap(res?.[this.config.history_entity]), heat: null };
      const he = this.config.heat_entity;
      if (he) {
        const ws = (period, types, start) => this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start, end_time: new Date(Date.now() + 36e5).toISOString(), statistic_ids: [he], period, types });
        const start = new Date(`${this.config.heat_start || "2015-01-01"}T00:00:00`).toISOString();
        const [mon, day] = await Promise.all([ws("month", ["change", "state"], start), ws("day", ["change"], start)]);
        const rows = (mon?.[he] || []).filter((r) => Number.isFinite(Number(r.change)));
        const first = rows[0];
        // Målerstand før statistikken: slutstand i første måned − ændringen i den måned − målerstanden ved start
        const pre = first && Number.isFinite(Number(first.state)) ? Number(first.state) - Number(first.change) - Number(this.config.heat_meter_start || 0) : 0;
        const firstDay = (day?.[he] || [])[0];
        this._stats.heat = heatMonths({ change: toMap(rows), pre, start: this.config.heat_start, statsStart: firstDay ? new Date(firstDay.start).toISOString() : null, tariffs: this.config.heat_tariffs, m2: this.config.heat_m2 });
        this._stats.heatPre = pre;
      }
      this._error = null;
    } catch (err) {
      this._stats = this._stats || { cost: {}, kwh: {} };
      this._error = err?.message || String(err);
    } finally {
      this._loading = false;
      this._render();
    }
  }

  _series() {
    const h = this._hass;
    const b = h?.states[this.config.bills_entity];
    const el = b?.attributes?.regninger || [];
    const gas = b?.attributes?.gasregninger || [];
    const heatBills = b?.attributes?.fjernvarmeregninger || [];
    const canHeat = gas.length || heatBills.length || this._stats?.heat;
    this._ref("util").hidden = !canHeat;
    if (!canHeat) this._util = "el";
    if (this._util === "heat") {
      const c = this.config;
      const opts = { kwhPerM3: Number(c.gas_kwh_per_m3) || 11, efficiency: Number(c.gas_efficiency) || 0.9 };
      const months = heatingSeries({ gasBills: gas, heatBills, heat: this._stats?.heat || {}, opts });
      this._heat = { months, cmp: heatingCompare(months, { tariffs: c.heat_tariffs, m2: c.heat_m2 }), opts };
      const years = {};
      for (const [k, cell] of Object.entries(months)) { const [y, m] = k.split("-").map(Number); (years[y] ||= Array(12).fill(null))[m - 1] = cell; }
      return { years };
    }
    this._heat = null;
    const ratio = Number(h?.states[this.config.forecast_entity]?.attributes?.forhold_regning_maaling) || null;
    const s = this._stats || { cost: {}, kwh: {} };
    return buildCostSeries({ bills: el, cost: s.cost, kwh: s.kwh, ratio });
  }

  _yearsAvailable() { return Object.keys(this._data?.years || {}).map(Number).sort((a, b) => a - b); }

  _render() {
    if (!this.config || !this._hass) return;
    this._data = this._series();
    const chart = this._ref("chart");
    const years = this._yearsAvailable();
    if (!years.length) {
      this._ref("hero").hidden = true;
      this._ref("yrs").hidden = true;
      this._ref("kpis").hidden = true;
      this._ref("years").innerHTML = "";
      this._ref("legend").innerHTML = "";
      this._ref("title").textContent = this.config.title;
      this._ref("subtitle").textContent = this.config.subtitle;
      chart.innerHTML = `<div class="state">${this._stats ? `Ingen regninger endnu i <b>${esc(this.config.bills_entity)}</b>.` : "Henter …"}</div>`;
      return;
    }
    if (!this._sel || ![...this._sel].some((y) => years.includes(y))) this._sel = new Set(years.slice(-3));
    if (this._heat) { this._renderHeat(); return; }
    this._ref("icon").setAttribute("icon", "mdi:chart-bar");
    this._ref("title").textContent = "Måned for måned";
    this._ref("subtitle").textContent = "Hvad strømmen har kostet hver måned – vælg de år, der skal sammenlignes";
    this._ref("kpis").hidden = true;
    this._ref("view").hidden = true;
    this._renderHero();
    this._renderYears(years);
    this._drawChart();
    this._renderYearRows(years);
    this._ref("legend").innerHTML = `<span><i></i>Faktureret</span><span><i class="m"></i>Målt i HA</span><span><i class="e"></i>Anslået</span>`;
    this._ref("note").textContent = `Faktureret = regningerne i Elregning, fordelt på måneder efter dage. Målt = HA's egen måling × forholdet regning/måling. Anslået = netselskabets kWh × kr/kWh lagt mellem de nærmeste regninger før og efter, for måneder uden regning eller måling. Den igangværende måned er foreløbig.`;
  }

  // Nøgletal til hero og år for år (2.0.0).
  _figures() {
    const now = new Date();
    const cy = now.getFullYear(), cm = now.getMonth();
    const yrs = this._data.years;
    const cells = [];
    for (const y of this._yearsAvailable()) (yrs[y] || []).forEach((c, m) => { if (c && !(y === cy && m === cm)) cells.push({ y, m, ...c }); });
    const last12 = cells.slice(-12);
    const s12 = last12.length === 12 ? last12.reduce((s, c) => s + c.v, 0) : null;
    const ytd = sumYear(yrs[cy], cm), ytdPrev = sumYear(yrs[cy - 1], cm), prevFull = sumYear(yrs[cy - 1]);
    const dYtd = ytd && ytdPrev && ytdPrev.n === ytd.n ? pct(ytd.v, ytdPrev.v) : null;
    const peak = last12.length ? last12.reduce((a, b) => (b.v > a.v ? b : a)) : null;
    // Bud på hele året: resten af året som sidste år, justeret til årets niveau.
    const fc = ytd && ytdPrev && prevFull && ytdPrev.n === ytd.n && prevFull.n === 12 && ytdPrev.v > 0 ? ytd.v + (prevFull.v - ytdPrev.v) * (ytd.v / ytdPrev.v) : null;
    const kw = this._stats?.kwh || {};
    const kwh12 = last12.length === 12 && last12.every((c) => kw[key(c.y, c.m)] > 0) ? last12.reduce((s, c) => s + kw[key(c.y, c.m)], 0) : null;
    const cur = yrs[cy]?.[cm] || null;
    return { cy, cm, yrs, last12, s12, ytd, ytdPrev, prevFull, dYtd, peak, fc, price12: s12 && kwh12 ? s12 / kwh12 : null, cur };
  }

  _renderHero() {
    const hero = this._ref("hero");
    const f = this._figures();
    const { cy, cm, ytd, ytdPrev, prevFull, dYtd, s12, peak, fc, cur } = f;
    const main = ytd || (s12 != null ? { v: s12, n: 12 } : null);
    if (!main) { hero.hidden = true; return; }
    hero.hidden = false;
    hero.style.setProperty("--xa", dYtd == null ? "var(--h)" : dYtd <= 0 ? "var(--ok)" : "var(--bad)");
    const period = ytd ? `${cm > 1 ? `januar–${MONTHS_LONG[cm - 1]}` : "januar"} ${cy}` : "de seneste 12 måneder";
    const share = ytd && prevFull ? (ytd.v / prevFull.v) * 100 : null;
    const R = 62, C = 2 * Math.PI * R;
    const prevNote = prevFull ? `${prevFull.n} måneder${prevFull.measured + prevFull.estimate > 1 ? ` · ${fmt(((prevFull.measured + prevFull.estimate) / prevFull.v) * 100)} % målt/anslået` : " · alt faktureret"}` : "&nbsp;";
    hero.innerHTML = `<div class="aurora"></div>
    <div class="xtop"><div>
      <div class="xeye">${esc(this.config.title)}${dYtd != null ? `<span class="xpill"><i></i>${dYtd <= 0 ? "Billigere" : "Dyrere"} end sidste år</span>` : ""}</div>
      <div class="xmega"><b data-count="${Math.round(main.v)}">${fmt(main.v)}</b><span>${ytd ? "kr i år" : "kr på 12 mdr."}</span></div>
      <div class="xsub">${period}${dYtd != null ? ` · samme periode sidste år ${fmt(ytdPrev.v)} kr (${fmtPct(dYtd)})` : ""}</div>
      <div class="xmeta"><span><small>I snit pr. måned</small><b>${fmt(main.v / main.n)} kr</b></span>${f.price12 ? `<span><small>Pr. kWh (12 mdr.)</small><b>${fmt(f.price12, 2)} kr</b></span>` : ""}${cur ? `<span><small>${MONTHS_LONG[cm][0].toUpperCase()}${MONTHS_LONG[cm].slice(1)} indtil nu</small><b>${fmt(cur.v)} kr</b></span>` : ""}</div></div>
      ${share != null ? `<div class="ring"><svg viewBox="0 0 150 150"><circle class="bg" cx="75" cy="75" r="${R}"/><circle class="arc" cx="75" cy="75" r="${R}" stroke-dasharray="${((C * Math.min(100, share)) / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>
      <div class="ring-in"><b data-count="${Math.round(share)}" data-suf="%">${fmt(share)}%</b><span>af hele ${cy - 1}</span><small>${fmt(prevFull.v)} kr</small></div></div>` : ""}</div>
    <div class="xstats">
      <div class="xstat"><small>Seneste 12 mdr.</small><b data-count="${Math.round(s12 || 0)}" data-suf=" kr">${fmt(s12)} kr</b><em>${s12 != null ? `ca. ${fmt(s12 / 12)} kr pr. måned` : "Under 12 måneder"}</em></div>
      <div class="xstat"><small>Hele ${cy - 1}</small><b data-count="${Math.round(prevFull?.v || 0)}" data-suf=" kr">${fmt(prevFull?.v)} kr</b><em>${prevNote}</em></div>
      <div class="xstat"><small>Dyreste måned (12 mdr.)</small><b>${fmt(peak?.v)} kr</b><em>${peak ? `${MONTHS_LONG[peak.m]} ${peak.y}` : "&nbsp;"}</em></div>
      <div class="xstat ${fc != null && prevFull ? (fc <= prevFull.v ? "ok" : "bad") : ""}"><small>Bud på hele ${cy}</small><b>${fc != null ? `ca. ${fmt(fc)} kr` : "–"}</b><em>${fc != null && prevFull ? `${fc <= prevFull.v ? "−" : "+"}${fmt(Math.abs(fc - prevFull.v))} kr mod ${cy - 1}` : "&nbsp;"}</em></div>
    </div>`;
    entryRendered(this, hero);
  }

  // kWh for et år fra netselskabets historik, kun for de måneder der også har kroner.
  _kwhYear(y, cy) {
    const kw = this._stats?.kwh || {};
    const arr = this._data.years[y] || [];
    let n = 0, cover = 0, kwh = 0, cost = 0;
    arr.forEach((c, m) => { if (!c) return; n++; const k = kw[key(y, m)]; if (k > 0) { cover++; kwh += k; cost += c.v; } });
    if (!cover || (cover < n && !(y === cy && cover >= n - 1))) return null;
    return { kwh, price: cost / kwh };
  }

  _renderYearRows(years) {
    const box = this._ref("yrs");
    const f = this._figures();
    const { cy, cm, yrs } = f;
    const rows = years.map((y) => {
      const t = sumYear(yrs[y]); if (!t) return null;
      let a = null, b = null;
      if (y === cy) { a = sumYear(yrs[cy], cm); b = sumYear(yrs[cy - 1], cm); if (!(a && b && a.n === b.n)) a = b = null; }
      else { const p = sumYear(yrs[y - 1]); if (t.n === 12 && p && p.n === 12) { a = t; b = p; } }
      return { y, ...t, kw: this._kwhYear(y, cy), d: a && b ? a.v - b.v : null, dp: a && b ? pct(a.v, b.v) : null, fc: y === cy ? f.fc : null };
    }).filter(Boolean);
    if (!rows.length) { box.hidden = true; return; }
    box.hidden = false;
    const max = Math.max(1, ...rows.map((r) => Math.max(r.v, r.fc || 0)));
    const kwMax = Math.max(1, ...rows.map((r) => r.kw?.kwh || 0));
    const full = rows.filter((r) => r.y < cy && r.n === 12);
    const avg = full.length ? full.reduce((s, r) => s + r.v, 0) / full.length : null;
    const w = (v, m) => ((v / m) * 100).toFixed(1);
    box.innerHTML = `<div class="head"><span class="hicon"><ha-icon icon="mdi:calendar-multiple"></ha-icon></span><div><h3>År for år</h3><p>Hvad strømmen har kostet hvert år – og hvor mange kWh det var</p></div>${avg != null ? `<span class="fsum">ca. ${fmt(avg)} kr om året</span>` : ""}</div>
    <div class="months">${rows.map((r, i) => `<div class="mrow${r.y === cy ? " now" : ""}" style="--i:${i}">
      <span class="m">${r.y}${r.y === cy ? "<em>indtil nu</em>" : r.n < 12 ? `<em>${r.n} mdr.</em>` : ""}</span>
      <div class="bars"><div class="bar k">${r.fc ? `<i class="ghost" style="width:${w(r.fc, max)}%"></i>` : ""}<i style="width:${w(r.v, max)}%"></i><b>${fmt(r.v)} kr</b><small>${r.fc ? `bud ca. ${fmt(r.fc)} kr for hele året` : r.measured + r.estimate > 1 ? `${fmt(((r.measured + r.estimate) / r.v) * 100)} % målt/anslået` : "faktureret"}</small></div>
      ${r.kw ? `<div class="bar w"><i style="width:${w(r.kw.kwh, kwMax)}%"></i><b>${fmt(r.kw.kwh)} kWh</b><small>${fmt(r.kw.price, 2)} kr/kWh</small></div>` : ""}</div>
      <span class="s ${r.d == null ? "na" : r.d <= 0 ? "pos" : "neg"}">${r.d == null ? "–" : `${r.d > 0 ? "+" : "−"}${fmt(Math.abs(r.d))}<small>${fmtPct(r.dp)}</small>`}</span></div>`).join("")}</div>
    <div class="legend"><span><i></i>Kroner</span><span><i style="--lc:var(--ok)"></i>kWh</span>${f.fc ? `<span><i class="e"></i>Bud for resten af året</span>` : ""}</div>
    <p class="foot">Tallet til højre er forskellen til året før – grøn er billigere, rød er dyrere. I år sammenlignes med de samme måneder sidste år. Buddet regner resten af året som sidste år, justeret til årets niveau.</p>`;
  }

  _color(year) {
    const maxY = Math.max(...this._yearsAvailable());
    return PALETTE[Math.min(maxY - year, PALETTE.length - 1)];
  }

  _renderYears(years) {
    const box = this._ref("years");
    box.hidden = !!this._heat; // Opvarmning er én tidslinje uden år-valg
    box.innerHTML = [...years].reverse().map((y) => `<button type="button" class="yr ${this._sel.has(y) ? "on" : ""}" data-year="${y}" style="--yc:${this._color(y)}" aria-pressed="${this._sel.has(y)}"><i></i>${y}</button>`).join("");
  }

  _onClick(e) {
    const u = e.target.closest("[data-util]");
    if (u) {
      this._util = u.dataset.util;
      this.shadowRoot.querySelectorAll("[data-util]").forEach((b) => b.classList.toggle("on", b === u));
      this._pinned = null; this._sel = null;
      this._render();
      return;
    }
    const seg = e.target.closest("[data-view]");
    if (seg) {
      this._view = seg.dataset.view;
      this.shadowRoot.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("on", b === seg));
      this._pinned = null;
      this._renderYears(this._yearsAvailable());
      this._drawChart();
      return;
    }
    const yr = e.target.closest("[data-year]");
    if (yr) {
      const y = Number(yr.dataset.year);
      if (this._sel.has(y)) { if (this._sel.size > 1) this._sel.delete(y); } else this._sel.add(y);
      this._pinned = null;
      this._renderYears(this._yearsAvailable());
      this._drawChart();
    }
  }

  _drawChart() {
    const host = this._ref("chart");
    if (!this._data || !host.isConnected) return;
    if (this._heat) { this._drawHeat(host); return; }
    const years = this._yearsAvailable();
    if (!years.length) return;
    const w = Math.max(280, Math.round(host.clientWidth || 600));
    const h = w < 520 ? 240 : 290;
    const pad = { l: 52, r: 6, t: 20, b: 26 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const now = new Date();
    const cy = now.getFullYear();
    const month = true; // 2.0.0: år for år har sit eget panel
    const sel = month ? [...this._sel].sort((a, b) => a - b) : years;
    const groups = month ? 12 : years.length;
    const values = month
      ? Array.from({ length: 12 }, (_, m) => sel.map((y) => ({ y, ...(this._data.years[y]?.[m] || { v: null }) })))
      : years.map((y) => { const t = sumYear(this._data.years[y]); return [{ y, ...(t || { v: null }), partial: y === cy }]; });
    const max = niceMax(Math.max(1, ...values.flat().map((x) => x.v || 0)) * 1.08);
    const gw = pw / groups;
    const per = values[0].length;
    const bw = Math.max(3, Math.min(34, (gw * 0.78) / per));
    const y = (v) => pad.t + ph - (v / max) * ph;
    let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${month ? "Elforbrug i kr pr. måned" : "Elforbrug i kr pr. år"}">`;
    s += `<defs><pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none"/><line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-width="2" opacity=".5"/></pattern>${sel.map((yy) => `<linearGradient id="gy${yy}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${this._color(yy)}"/><stop offset="1" style="stop-color:${this._color(yy)};stop-opacity:.45"/></linearGradient>`).join("")}</defs>`;
    s += `<g class="gl ax">`;
    for (let i = 0; i <= 4; i++) {
      const gv = (max / 4) * i;
      const gy = y(gv);
      s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${gy}" y2="${gy}"/><text x="${pad.l - 8}" y="${gy + 4}" text-anchor="end">${fmt(gv)}</text>`;
    }
    s += `</g><g class="ax">`;
    for (let g = 0; g < groups; g++) {
      const cx = pad.l + gw * g + gw / 2;
      const label = month ? MONTHS[g] : `${years[g]}${years[g] === cy ? "*" : ""}`;
      s += `<text x="${cx}" y="${h - 7}" text-anchor="middle">${label}</text>`;
    }
    s += `</g>`;
    for (let g = 0; g < groups; g++) {
      const x0 = pad.l + gw * g + (gw - bw * per) / 2;
      values[g].forEach((d, i) => {
        if (d.v == null) return;
        const col = this._color(d.y);
        const x = x0 + i * bw;
        const bwx = (bw - 2).toFixed(1);
        // Stablet: faktureret (fuld) nederst, så målt (skraveret) og anslået (lys + skraveret)
        let base = 0;
        const open = month && d.partial; // kun den igangværende måned er foreløbig; året har "*" ved navnet
        for (const [k, op, hatch] of [["bill", open ? 0.55 : 1, open], ["measured", 0.8, true], ["estimate", 0.4, true]]) {
          const v = d[k] || 0;
          if (!(v > 0)) continue;
          const top = y(base + v);
          const bh = Math.max(1, (v / max) * ph);
          s += `<rect class="sb" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bwx}" height="${bh.toFixed(1)}" rx="4" style="fill:url(#gy${d.y});color:${col};opacity:${op}"/>`;
          if (hatch) s += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bwx}" height="${bh.toFixed(1)}" rx="3" fill="url(#hatch)" style="color:var(--ec-text)" opacity="${k === "estimate" ? 0.5 : 0.35}"/>`;
          base += v;
        }
        if (!month || (per === 1 && gw > 44)) s += `<text class="vlabel" x="${(x + (bw - 2) / 2).toFixed(1)}" y="${(y(d.v) - 6).toFixed(1)}" text-anchor="middle">${fmt(d.v)}</text>`;
      });
      s += `<rect class="hit ${this._pinned === g ? "sel" : ""}" data-g="${g}" x="${(pad.l + gw * g).toFixed(1)}" y="${pad.t}" width="${gw.toFixed(1)}" height="${ph}"/>`;
    }
    s += `</svg><div class="tip" hidden></div>`;
    host.innerHTML = s;
    host.querySelectorAll(".hit").forEach((r) => {
      const show = () => this._tip(host, Number(r.dataset.g), values, month, gw, pad);
      r.addEventListener("pointerenter", show);
      r.addEventListener("click", () => { this._pinned = this._pinned === Number(r.dataset.g) ? null : Number(r.dataset.g); show(); });
      r.addEventListener("pointerleave", () => { if (this._pinned == null) host.querySelector(".tip").hidden = true; });
    });
    if (this._pinned != null) this._tip(host, this._pinned, values, month, gw, pad);
  }

  /* ---------- Opvarmning ---------- */
  _renderHeat() {
    const { cmp, opts } = this._heat;
    this._ref("hero").hidden = true;
    this._ref("yrs").hidden = true;
    this._ref("kpis").hidden = false;
    this._ref("view").hidden = false;
    this._ref("icon").setAttribute("icon", "mdi:fire");
    this._ref("title").textContent = "Opvarmning i kr";
    this._ref("subtitle").textContent = "Naturgas og fjernvarme på samme skala";
    const kr0 = (v) => (v == null ? "–" : `${fmt(v)} kr`);
    const kr2 = (v) => (v == null ? "–" : `${fmt(v, 2)} kr`);
    const items = [];
    items.push(`<div class="hero-item tone-heat"><span class="hi-label">Pris pr. kWh varme</span><span class="hi-val num"><b>${fmt(cmp.heatPerKwh, 2)}</b><small>kr fjernvarme</small></span><span class="hi-sub">Naturgas alt inkl. <span class="d">${kr2(cmp.gasPerKwhEvida)}</span> · kun Norlys-delen ${kr2(cmp.gasPerKwh)}</span></div>`);
    const sm = cmp.same;
    if (sm) {
      const names = sm.months.map((k) => MONTHS[Number(k.slice(5)) - 1]);
      const label = names.length > 1 ? `${names[0]}–${names[names.length - 1]}` : names[0];
      const d = pct(sm.heat, sm.gas + sm.gasEvida);
      items.push(`<div class="hero-item tone-el"><span class="hi-label">Samme måneder (${label})</span><span class="hi-val num"><b>${fmt(sm.heat)}</b><small>kr fjernvarme ${sm.months[0].slice(0, 4)}</small></span><span class="hi-sub">Naturgas året før alt inkl. ${kr0(sm.gas + sm.gasEvida)} <span class="d">${fmtPct(d)}</span> (Norlys-delen ${kr0(sm.gas)})</span></div>`);
    }
    const yr = cmp.year;
    if (yr) items.push(`<div class="hero-item tone-ev"><span class="hi-label">Et helt år (varmen fra ${yr.gasYear})</span><span class="hi-val num"><b>${fmt(yr.heatNow)}</b><small>kr fjernvarme</small></span><span class="hi-sub">Fra feb. 2027: ${kr0(yr.heat2027)} · naturgassen kostede alt inkl. ${kr0(yr.gasBill + yr.gasEvida)} (Norlys ${kr0(yr.gasBill)} + Evida/afgifter ${kr0(yr.gasEvida)})</span></div>`);
    const ks = cmp.acontoMonths;
    if (ks.length) {
      const m = this._heat.months;
      const paid = ks.reduce((s, k) => s + m[k].aconto, 0), used = ks.reduce((s, k) => s + m[k].heatMeasured + m[k].heatEstimate, 0);
      const diff = paid - used;
      items.push(`<div class="hero-item ${diff >= 0 ? "tone-ok" : "tone-bad"}"><span class="hi-label">A conto mod målt (${ks.length} mdr)</span><span class="hi-val num"><b>${fmt(Math.abs(diff))}</b><small>kr ${diff >= 0 ? "tilbage" : "efterbetaling"}</small></span><span class="hi-sub">Betalt ${kr0(paid)} · målt ${kr0(used)} – ved årsopgørelsen</span></div>`);
    } else {
      items.push(`<div class="hero-item tone-muted"><span class="hi-label">A conto mod målt</span><span class="hi-val num"><b>–</b></span><span class="hi-sub">Ingen fjernvarmeregninger i Elregning endnu</span></div>`);
    }
    this._ref("kpis").innerHTML = items.join("");
    this._ref("years").innerHTML = "";
    this._ref("years").hidden = true;
    this._drawChart();
    this._ref("legend").innerHTML = `<span><i style="background:var(--c-gas)"></i>Naturgas (regning)</span><span><i class="m" style="--lc:var(--c-gas)"></i>Evida + afgifter</span><span><i class="m" style="--lc:var(--c-fv)"></i>Fjernvarme målt</span><span><i class="e" style="--lc:var(--c-fv)"></i>Fjernvarme skønnet</span><span><i style="background:none;border:2px solid var(--ec-text);height:2px;border-radius:0"></i>A conto</span>`;
    this._ref("note").textContent = `Alle beløb er inkl. moms og alle afgifter og tillæg. Naturgas: Norlys-regningerne (gaspris, transmission, abonnement) + den del, Evida fakturerer selv fra maj 2023 – distribution, fast grundpris/kapacitet/måler, nødforsyningstarif og statens energi-, CO2- og NOx-afgift – fra Evidas egne regninger; kun hvor en Evida-regning mangler, beregnet ud fra officielle satser for perioden (kilder: Skattestyrelsen, Juridisk vejledning E.A.4.4.7.1, E.A.4.5.6 og E.A.7.20.6; Evida "Historiske tariffer" Evida Nord og tarifblad 01.01.2025; administrationsbidrag 2023–24 fra husets egen Evida-regning). Varmen = m³ × ${fmt(opts.kwhPerM3)} kWh × ${fmt(opts.efficiency * 100)} % kedelvirkningsgrad (antagelse). Fjernvarme: HA's varmemåler × Verdos takst inkl. moms + abonnement, m²-bidrag og konverteringstillæg pr. dag (2027-taksten fra 1. februar 2027; konverteringstillægget antaget uændret). Dagene før HA's statistik er skønnet ud fra målerstanden. Ingen graddagekorrektion – HA har ingen udetemperatur fra før 30.05.2026.`
  }

  _drawHeat(host) {
    const months = this._heat.months;
    const keys = Object.keys(months).sort();
    if (!keys.length) { host.innerHTML = `<div class="state">Ingen data</div>`; return; }
    const month = this._view === "month";
    const w = Math.max(280, Math.round(host.clientWidth || 600));
    const h = w < 520 ? 240 : 290;
    const pad = { l: 52, r: 6, t: 20, b: 26 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    let groups;
    if (month) groups = keys.map((k) => ({ k, ...months[k] }));
    else {
      const by = {};
      for (const k of keys) { const y = k.slice(0, 4); const c = months[k]; const o = by[y] || (by[y] = { k: y, gasBill: 0, gasEvida: 0, gasEvidaEst: 0, heatMeasured: 0, heatEstimate: 0, aconto: 0, partial: false }); for (const f of ["gasBill", "gasEvida", "gasEvidaEst", "heatMeasured", "heatEstimate", "aconto"]) o[f] += c[f]; o.partial ||= c.partial; }
      groups = Object.values(by);
    }
    groups.forEach((g) => { g.v = g.gasBill + g.gasEvida + g.heatMeasured + g.heatEstimate; });
    const max = niceMax(Math.max(1, ...groups.map((g) => Math.max(g.v, g.aconto))) * 1.08);
    const gw = pw / groups.length;
    const bw = Math.max(3, Math.min(34, gw * 0.72));
    const y = (v) => pad.t + ph - (v / max) * ph;
    let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Opvarmning i kr"><defs><pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none"/><line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-width="2" opacity=".5"/></pattern></defs><g class="gl ax">`;
    for (let i = 0; i <= 4; i++) { const gv = (max / 4) * i; s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(gv)}" y2="${y(gv)}"/><text x="${pad.l - 8}" y="${y(gv) + 4}" text-anchor="end">${fmt(gv)}</text>`; }
    s += `</g><g class="ax">`;
    const every = month ? Math.max(1, Math.ceil(groups.length / (w < 520 ? 7 : 14))) : 1;
    groups.forEach((g, i) => {
      if (i % every) return;
      const label = month ? `${MONTHS[Number(g.k.slice(5)) - 1]} ${g.k.slice(2, 4)}` : `${g.k}${g.partial ? "*" : ""}`;
      s += `<text x="${pad.l + gw * i + gw / 2}" y="${h - 7}" text-anchor="middle">${label}</text>`;
    });
    s += `</g>`;
    groups.forEach((g, i) => {
      const x = pad.l + gw * i + (gw - bw) / 2;
      let base = 0;
      for (const [f, col, op, hatch] of [["gasBill", "var(--c-gas)", 1, false], ["gasEvida", "var(--c-gas)", 0.35, true], ["heatMeasured", "var(--c-fv)", 0.85, true], ["heatEstimate", "var(--c-fv)", 0.4, true]]) {
        const v = g[f]; if (!(v > 0)) continue;
        const top = y(base + v), bh = Math.max(1, (v / max) * ph);
        s += `<rect class="sb" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" style="fill:${col};color:${col};opacity:${g.partial && month ? op * 0.6 : op}"/>`;
        if (hatch) s += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="url(#hatch)" style="color:var(--ec-text)" opacity=".35"/>`;
        base += v;
      }
      if (g.aconto > 0) s += `<line x1="${(x - 2).toFixed(1)}" x2="${(x + bw + 2).toFixed(1)}" y1="${y(g.aconto).toFixed(1)}" y2="${y(g.aconto).toFixed(1)}" stroke="var(--ec-text)" stroke-width="2"/>`;
      if (!month) s += `<text class="vlabel" x="${(x + bw / 2).toFixed(1)}" y="${(y(g.v) - 6).toFixed(1)}" text-anchor="middle">${fmt(g.v)}</text>`;
      s += `<rect class="hit ${this._pinned === i ? "sel" : ""}" data-g="${i}" x="${(pad.l + gw * i).toFixed(1)}" y="${pad.t}" width="${gw.toFixed(1)}" height="${ph}"/>`;
    });
    s += `</svg><div class="tip" hidden></div>`;
    host.innerHTML = s;
    const tip = host.querySelector(".tip");
    const show = (i) => {
      const g = groups[i];
      const title = month ? `${MONTHS_LONG[Number(g.k.slice(5)) - 1]} ${g.k.slice(0, 4)}` : `${g.k}${g.partial ? " (indtil nu)" : ""}`;
      const row = (c, n, v) => (v > 0.5 ? `<div class="row" style="--yc:${c}"><i></i><span class="nm">${n}</span><span class="v num">${fmt(v)} kr</span></div>` : "");
      tip.innerHTML = `<h4>${esc(title)}</h4>${row("var(--c-gas)", "Naturgas (Norlys)", g.gasBill)}${row("var(--c-gas)", g.gasEvidaEst > 1 ? "Evida + afgifter (delvis beregnet)" : "Evida + afgifter", g.gasEvida)}${row("var(--c-fv)", "Fjernvarme målt", g.heatMeasured)}${row("var(--c-fv)", "Fjernvarme skønnet", g.heatEstimate)}${row("var(--ec-text)", "A conto", g.aconto)}`;
      tip.hidden = false;
      const cx = pad.l + gw * i + gw / 2, tw = tip.offsetWidth || 180;
      tip.style.left = `${Math.max(0, Math.min(host.clientWidth - tw, cx - tw / 2))}px`; tip.style.top = "0px";
    };
    host.querySelectorAll(".hit").forEach((r) => {
      const i = Number(r.dataset.g);
      r.addEventListener("pointerenter", () => show(i));
      r.addEventListener("click", () => { this._pinned = this._pinned === i ? null : i; show(i); });
      r.addEventListener("pointerleave", () => { if (this._pinned == null) tip.hidden = true; });
    });
    if (this._pinned != null && groups[this._pinned]) show(this._pinned);
  }

  _tip(host, g, values, month, gw, pad) {
    const tip = host.querySelector(".tip");
    const rows = values[g].filter((d) => d.v != null);
    if (!rows.length) { tip.hidden = true; return; }
    const title = month ? MONTHS_LONG[g] : `${rows[0].y}${rows[0].partial ? " (indtil nu)" : ""}`;
    const kinds = (d) => Object.keys(KIND).filter((k) => d[k] > 0.5).map((k) => `${KIND[k]} ${fmt(d[k])}`).join(" · ");
    tip.innerHTML = `<h4>${esc(title)}</h4>` + [...rows].reverse().map((d) => `<div class="row" style="--yc:${this._color(d.y)}"><i></i><span class="nm">${d.y}${d.partial ? "*" : ""}</span><span class="v num">${fmt(d.v)} kr</span></div>${Object.keys(KIND).filter((k) => d[k] > 0.5).length > 1 || !(d.bill > 0.5) ? `<div class="kinds">${kinds(d)}</div>` : ""}`).join("") + (rows.some((d) => d.partial) ? `<div class="note" style="margin-top:4px">* foreløbig</div>` : "");
    tip.hidden = false;
    const cx = pad.l + gw * g + gw / 2;
    const tw = tip.offsetWidth || 180;
    tip.style.left = `${Math.max(0, Math.min(host.clientWidth - tw, cx - tw / 2))}px`;
    tip.style.top = "0px";
  }
}

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, HaElforbrugKrCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({ type: CARD_TAG, name: "Elforbrug i kr", description: `Elforbruget i kroner måned for måned og år for år, fra regningerne og HA's måling (v${VERSION}).`, preview: false });
}
