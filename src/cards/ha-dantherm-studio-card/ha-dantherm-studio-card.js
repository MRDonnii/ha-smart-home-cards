// ha-dantherm-studio-card.js — Precision animated Dantherm V2 Studio Card
// with High-DPI 60 FPS Canvas fluid engine, architectural leader lines, unified before/after
// coil readout, frost-locked thermostat, command bridge, usage chart, air quality & monthly ledger.

import {
  AFTERHEAT_MAX,
  AFTERHEAT_MIN,
  BONFIRE_CHOICES,
  COOL_CHOICES,
  FROST_LOCK_BLOCKED,
  FROST_LOCK_NOTE,
  MODE_LABELS,
  STANDBY_CHOICES,
  airColour,
  airRange,
  buildSnapshot,
  canStepDown,
  clamp,
  clampSetpoint,
  coolBlocked,
  dayKey,
  esc,
  fmt,
  fmtDeg,
  fmtDegShort,
  fmtKr,
  formatRemaining,
  frostRefusal,
  hasEntity,
  normalizeEntities,
  numOf,
  snap,
  stateObj,
  stepDown,
  stepUp,
  txtOf,
  ventilationValue,
  waterPath,
} from "./dantherm-studio-model.js";
import { CARTOON_ICONS, buildUnitCutawaySvg } from "./dantherm-studio-svg.js";
import { DanthermFluidEngine } from "./dantherm-studio-fluid.js";
import {
  renderAirSparkline,
  renderHeroSkyline,
  renderMonthsPanel,
  renderTempsChart,
  renderUsagePanel,
} from "./dantherm-studio-charts.js";
import { DANTHERM_STUDIO_CSS } from "./dantherm-studio-style.js";

const VERSION = "2.14.0";
const CARD_TAG = "ha-dantherm-studio-card";
const STATS_CACHE = new Map();

const EAQI_DA = {
  good_air_quality: "God",
  fair_air_quality: "Rimelig",
  moderate_air_quality: "Moderat",
  poor_air_quality: "Dårlig",
  very_poor_air_quality: "Meget dårlig",
  extremely_poor_air_quality: "Ekstremt dårlig",
};

function rowsOf(st, ids) {
  const by = new Map();
  for (const [k, id] of Object.entries(ids)) {
    for (const r of (id && st?.[id]) || []) {
      const o = by.get(r.start) || { start: r.start };
      if (Number.isFinite(r.change)) o[k] = Math.max(0, r.change);
      else if (Number.isFinite(r.mean)) o[k] = r.mean;
      by.set(r.start, o);
    }
  }
  return [...by.values()].sort((a, b) => a.start - b.start);
}

function loadStatistics(hass, e) {
  const key = [e.recovered_energy, e.unit_energy, e.supply_temperature].join("|");
  const hit = STATS_CACHE.get(key);
  if (hit && Date.now() - hit.at < 480000) return hit.data;

  const at = (daysBack, monthsBack = 0) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (monthsBack) {
      d.setDate(1);
      d.setMonth(d.getMonth() - monthsBack);
    } else {
      d.setDate(d.getDate() - daysBack);
    }
    return d;
  };

  const ask = (start, period, ids) => {
    const statIds = Object.values(ids).filter(Boolean);
    if (!statIds.length) return Promise.resolve([]);
    return hass
      .callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(),
        statistic_ids: statIds,
        period,
        types: ["change", "mean"],
        units: { energy: "kWh" },
      })
      .then((st) => rowsOf(st, ids));
  };

  const eIds = { rec: e.recovered_energy, aft: e.afterheat_energy, el: e.unit_energy };
  const data = Promise.all([
    ask(at(29), "day", eIds),
    ask(at(0, 11), "month", eIds),
    ask(at(1), "hour", { co2: e.highest_co2 || e.co2, rh: e.highest_humidity || e.humidity }),
    ask(at(6), "hour", {
      outdoor: e.outdoor_temperature,
      before: e.afterheat_before,
      supply: e.supply_temperature,
      extract: e.extract_temperature,
    }),
  ]).then(([days, months, air, temps]) => ({
    days,
    months: months.filter((r) => (r.rec || 0) > 0 || (r.el || 0) > 0),
    air,
    temps,
  }));

  STATS_CACHE.set(key, { at: Date.now(), data });
  data.catch(() => STATS_CACHE.delete(key));
  return data;
}

class HaDanthermStudioCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._uid = `dt${Math.random().toString(36).slice(2, 7)}`;
    this._config = null;
    this._watchedIds = [];
    this._lastStateSig = "";
    this._hass = null;
    this._snap = null;
    this._stats = null;
    this._statsAt = 0;
    this._statsBusy = false;
    this._shellBuilt = false;
    this._fluid = null;
    this._editMode = false;
    this._lastSyncAt = 0;
    this._syncTimer = null;
    this._ui = {
      activeTab: "unit", // "unit" | "heat" | "air" | "energy"
      usageMetric: "rec",
      usageRange: "week",
      thermoDraft: null, // number | "off" | null
      busy: false,
      modal: null, // "standby" | "cool" | null
      xray: false,
      simMode: null, // null | "bypass" | "fireplace"
      simFilter: null, // null | "warn" | "bad"
    };
    this._xrayTimer = null;
    this._toastTimer = null;
    this._draggingDial = false;

    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("pointerdown", (ev) => this._onPointerDown(ev));
    this._boundPointerMove = (ev) => this._onPointerMove(ev);
    this._boundPointerUp = () => this._onPointerUp();
  }

  static getStubConfig() {
    return {
      title: "Dantherm",
      unit_name: "DANTHERM · HCH5",
      afterheat_coil: "water",
      entities: {
        outdoor_temperature: "sensor.example_outdoor_temperature",
        supply_temperature: "sensor.example_supply_temperature",
        extract_temperature: "sensor.example_extract_temperature",
        exhaust_temperature: "sensor.example_exhaust_temperature",
      },
    };
  }

  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    const next = {
      title: "Dantherm",
      unit_name: "DANTHERM · HCH5",
      afterheat_coil: "water",
      co2_limit: 800,
      humidity_limit: 55,
      ...config,
    };
    const sig = JSON.stringify(next);
    if (sig === this._sig) return;
    this._sig = sig;
    this._config = next;
    const ent = normalizeEntities(next);
    const idSet = new Set(Object.values(ent).filter(Boolean));
    for (const ex of next.extra || []) {
      if (ex?.entity) idSet.add(ex.entity);
    }
    this._watchedIds = [...idSet];
    this._lastStateSig = "";
    this._shellBuilt = false;
    this._statsAt = 0;
    if (this.isConnected) {
      this._renderShell();
      if (this._hass) this._syncAll();
    }
  }

  _hassSig(hass) {
    if (!hass?.states) return "";
    let out = String(hass.themes?.darkMode ?? "");
    const st = hass.states;
    const ids = this._watchedIds;
    for (let i = 0; i < ids.length; i += 1) {
      const o = st[ids[i]];
      if (o) out += `|${o.state}@${o.last_updated || ""}`;
      else out += "|";
    }
    // Keep countdown ticking smoothly while bypass damper is physically travelling
    if (this._snap?.bypass?.travel) {
      out += `|t:${Math.floor(Date.now() / 1000)}`;
    }
    return out;
  }

  set editMode(val) {
    const next = Boolean(val);
    if (this._editMode === next) return;
    this._editMode = next;
  }

  get editMode() {
    return this._editMode;
  }

  set hass(hass) {
    this._hass = hass;
    this._syncTheme();
    if (!this._config) return;
    if (!this._shellBuilt) {
      this._renderShell();
      this._lastStateSig = "";
    }
    const sig = this._hassSig(hass);
    if (sig !== this._lastStateSig) {
      this._lastStateSig = sig;
      const now = Date.now();
      const minGap = this._editMode ? 1500 : 250;
      const elapsed = now - this._lastSyncAt;
      if (elapsed >= minGap || this._lastSyncAt === 0) {
        clearTimeout(this._syncTimer);
        this._syncTimer = null;
        this._lastSyncAt = now;
        this._syncAll();
      } else if (!this._syncTimer) {
        this._syncTimer = setTimeout(() => {
          this._syncTimer = null;
          this._lastSyncAt = Date.now();
          if (this._hass && this._config && this.isConnected) this._syncAll();
        }, minGap - elapsed);
      }
    }
    if (!this._editMode && !this._statsBusy && Date.now() - this._statsAt > 480000) {
      this._fetchStats();
    }
  }

  connectedCallback() {
    window.addEventListener("pointermove", this._boundPointerMove);
    window.addEventListener("pointerup", this._boundPointerUp);
    if (this._config && !this._shellBuilt) this._renderShell();
    if (this._hass && this._config) {
      this._lastStateSig = "";
      this._lastSyncAt = Date.now();
      this._syncAll();
    }
  }

  disconnectedCallback() {
    window.removeEventListener("pointermove", this._boundPointerMove);
    window.removeEventListener("pointerup", this._boundPointerUp);
    clearTimeout(this._toastTimer);
    clearTimeout(this._xrayTimer);
    clearTimeout(this._syncTimer);
    this._syncTimer = null;
    this._fluid?.destroy();
    this._fluid = null;
  }

  getCardSize() {
    return 14;
  }

  getGridOptions() {
    return { rows: "auto", columns: "full" };
  }

  _hasSection(name) {
    const s = this._config?.sections;
    return !Array.isArray(s) || s.includes(name);
  }

  _syncTheme() {
    const dark = this._hass?.themes?.darkMode;
    const isLight = dark === false || (dark === undefined && window.matchMedia?.("(prefers-color-scheme: light)")?.matches);
    this.setAttribute("data-theme", isLight ? "light" : "dark");
  }

  async _fetchStats() {
    if (!this._hass || !this._config) return;
    this._statsBusy = true;
    this._statsAt = Date.now();
    try {
      const snap = this._snap || buildSnapshot(this._hass, this._config);
      this._stats = await loadStatistics(this._hass, snap.entities);
    } catch {
      // Keep UI functional even if recorder statistics are unavailable.
    }
    this._statsBusy = false;
    this._renderCharts();
    this._renderAirPanel();
    this._renderNavDeck();
  }

  /** Build the persistent shadow DOM shell ONCE so SVG animations never reset on HA state ticks. */
  _renderShell() {
    const c = this._config;
    const showAfterheat = c.afterheat !== false;
    const showWater = c.afterheat_coil !== "electric";
    const showBus = c.integration !== "dantherm";

    const sections = [];

    if (this._hasSection("hero")) {
      sections.push(`
      <section class="dt-panel dt-hero" data-el="hero" data-mood="mild">
        <div class="dt-hero-top">
          <div class="dt-hero-main">
            <div class="dt-eyebrow">
              <span>${esc(c.title)}</span>
              <span class="dt-status-pill" data-entity-slot="effective_reason">
                <i class="dt-status-dot"></i>
                <span data-live="hero_status">—</span>
              </span>
            </div>
            <div class="dt-mega" data-entity-slot="supply_airflow">
              <b data-live="hero_mega">—</b>
              <span data-live="hero_mega_unit">m³/h</span>
            </div>
            <div class="dt-mega-sub" data-live="hero_sub">Frisk luft ind i huset lige nu</div>
            <div class="dt-hero-meta">
              <span class="dt-meta-chip" data-entity-slot="supply_fan_percent"><small>Indblæsning</small><b data-live="hero_su">—</b></span>
              <span class="dt-meta-chip" data-entity-slot="extract_fan_percent"><small>Udsugning</small><b data-live="hero_ex">—</b></span>
              <span class="dt-meta-chip" data-entity-slot="power"><small>Strøm</small><b data-live="hero_w">—</b></span>
              <span class="dt-meta-chip" data-entity-slot="attic_temperature"><small>Loftrum</small><b data-live="hero_attic">—</b></span>
            </div>
          </div>

          <div class="dt-skyline-box" data-slot="skyline">
            <div class="dt-skyline-empty">Henter 30 dages genvinding…</div>
          </div>

          <div class="dt-hero-gauge" data-entity-slot="supply_recovery" title="Varmegenvinding på indblæsningssiden">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="dt-gauge-track" cx="60" cy="60" r="50"/>
              <circle class="dt-gauge-arc" data-el="hero_arc" cx="60" cy="60" r="50" stroke-dasharray="0 340"/>
            </svg>
            <div class="dt-gauge-inner">
              <b><span data-live="hero_eff">—</span><small>%</small></b>
              <span>Genvinding</span>
              <em data-live="hero_rec_w">— W</em>
            </div>
          </div>
        </div>
      </section>`);
    }

    // 4 Large Live-Data Interactive Section Deck Buttons
    sections.push(`<nav class="dt-nav-deck" data-slot="nav_deck" aria-label="Dantherm sektioner"></nav>`);

    // Pane 1: Anlæg & Drift (Precision Exchanger Cutaway + Full-Width Command Bridge)
    sections.push(`
      <div class="dt-view-pane" data-pane="unit">
        ${this._hasSection("unit") ? `
        <section class="dt-panel dt-unit-panel">
          <div class="dt-stage-toolbar">
            <div class="dt-stage-title">
              <span>${esc(c.unit_name || "DANTHERM · HCH5")} · Varmeveksler &amp; Luftveje</span>
              <span class="dt-sim-badge" data-el="sim_badge" hidden>Forhåndsvisning · rører ikke anlægget</span>
            </div>
            <div class="dt-stage-tools">
              <button type="button" class="dt-tool-btn" data-act="toggle-xray" data-el="btn_xray">Røntgen</button>
              <button type="button" class="dt-tool-btn" data-act="sim-mode" data-val="bypass" data-el="btn_sim_bypass">Prøv Bypass</button>
              <button type="button" class="dt-tool-btn" data-act="sim-mode" data-val="fireplace" data-el="btn_sim_fire">Prøv Pejs</button>
              <button type="button" class="dt-tool-btn" data-act="sim-filter" data-el="btn_sim_filter">Prøv Filter</button>
            </div>
          </div>
          <div class="dt-alert-strip" data-el="alert_strip" hidden></div>
          <div class="dt-blueprint-deck dt-stage" data-el="stage" data-weather="mild">
            <div class="dt-callouts-top">
              <div class="dt-callout-slot" data-slot="ports_house_top"></div>
              <div class="dt-callout-slot" data-slot="ports_fans_top"></div>
              <div class="dt-callout-slot" data-slot="ports_out_top"></div>
            </div>
            <div class="dt-stage-viewport">
              ${buildUnitCutawaySvg(this._uid, { showAfterheat, showWater })}
              <canvas class="dt-fluid-canvas" data-el="fluid_canvas" aria-hidden="true"></canvas>
            </div>
            <div class="dt-callouts-bot">
              <div class="dt-callout-slot" data-slot="ports_house_after"></div>
              <div class="dt-callout-slot" data-slot="ports_house_before"></div>
              <div class="dt-callout-slot" data-slot="ports_out_bot"></div>
            </div>
          </div>
        </section>` : ""}
        ${this._hasSection("controls") ? `<section class="dt-panel" data-slot="command_bridge"></section>` : ""}
      </div>`);

    // Pane 2: Eftervarme & Vand (Dedicated Thermostat + Valve + HAC1 + Water Telemetry)
    if (showAfterheat && this._hasSection("controls")) {
      sections.push(`
      <div class="dt-view-pane" data-pane="heat" hidden>
        <section class="dt-panel" data-slot="thermostat"></section>
      </div>`);
    }

    // Pane 3: Luft & Historik (CO2/Humidity/PM2.5 + 7-Day Thermal Ribbon)
    if (this._hasSection("air_temps")) {
      sections.push(`
      <div class="dt-view-pane" data-pane="air" hidden>
        <div class="dt-dual-grid">
          <section class="dt-panel" data-slot="air_panel"></section>
          <section class="dt-panel" data-slot="temps_panel"></section>
        </div>
      </div>`);
    }

    // Pane 4: Energi & Tilstand (Usage Chart + Health Tiles + Month-by-Month Ledger)
    sections.push(`
      <div class="dt-view-pane" data-pane="energy" hidden>
        ${this._hasSection("usage") ? `<section class="dt-panel" data-slot="usage"></section>` : ""}
        ${this._hasSection("condition") ? `<section class="dt-panel" data-slot="condition_panel"></section>` : ""}
        ${this._hasSection("months") ? `<section class="dt-panel" data-slot="months_panel"></section>` : ""}
      </div>`);

    this._fluid?.destroy();
    this._fluid = null;

    this.shadowRoot.innerHTML = `
      <style>${DANTHERM_STUDIO_CSS}</style>
      <div class="dt-root">${sections.join("")}</div>
      <div class="dt-modal-backdrop" data-el="modal_backdrop" hidden>
        <div class="dt-modal" data-el="modal_box" role="dialog" aria-modal="true"></div>
      </div>
      <div class="dt-toast" data-el="toast" role="status" aria-live="polite"></div>
    `;

    const fluidCanvas = this.shadowRoot.querySelector('[data-el="fluid_canvas"]');
    if (fluidCanvas) {
      this._fluid = new DanthermFluidEngine(fluidCanvas, this);
    }

    this._shellBuilt = true;
  }

  _setHtml(el, html) {
    if (!el || el._dtHtml === html) return;
    el._dtHtml = html;
    el.innerHTML = html;
  }

  _syncAll() {
    if (!this._hass || !this._config) return;
    this._snap = buildSnapshot(this._hass, this._config);
    const active = this._ui.activeTab || "unit";
    this._patchHero();
    this._renderNavDeck();
    this._syncActivePane(true);
    if (active === "unit") {
      this._patchUnitSvg();
      this._renderControls();
    } else if (active === "heat") {
      this._renderThermostat();
    } else if (active === "air") {
      this._renderAirPanel();
    } else if (active === "energy") {
      this._renderConditionPanel();
    }
    this._renderCharts();
    if (this._ui.modal) this._renderModal();
  }

  _syncActivePane(skipRender = false) {
    const active = this._ui.activeTab || "unit";
    for (const pane of this.shadowRoot.querySelectorAll("[data-pane]")) {
      pane.hidden = pane.dataset.pane !== active;
    }
    if (this._fluid) {
      this._fluid._visible = active === "unit";
      this._fluid._syncRunning();
    }
    if (!skipRender && this._snap) {
      if (active === "unit") {
        this._patchUnitSvg();
        this._renderControls();
      } else if (active === "heat") {
        this._renderThermostat();
      } else if (active === "air") {
        this._renderAirPanel();
        this._renderCharts();
      } else if (active === "energy") {
        this._renderConditionPanel();
        this._renderCharts();
      }
    }
  }

  /** Render the 4 large, live-data interactive section buttons right beneath the hero. */
  _renderNavDeck() {
    const slot = this.shadowRoot.querySelector('[data-slot="nav_deck"]');
    if (!slot || !this._snap) return;
    const s = this._snap;
    const ah = s.afterheat;
    const active = this._ui.activeTab || "unit";
    const showAfterheat = this._config?.afterheat !== false;

    const now = new Date();
    const days = this._stats?.days || [];
    const months = this._stats?.months || [];
    const todayRow = days.find((r) => dayKey(r.start) === dayKey(now));
    const recToday = Number.isFinite(s.recovery.recoveredToday) ? s.recovery.recoveredToday : todayRow?.rec;
    const lastM = months.length ? months[months.length - 1] : null;
    const curM = lastM && new Date(lastM.start).getMonth() === now.getMonth() ? lastM : null;
    const mv = ventilationValue(curM, s.recovery.heatPrice, s.recovery.elPrice);
    const todayKr = Number.isFinite(recToday) && Number.isFinite(s.recovery.heatPrice) ? fmtKr(recToday * s.recovery.heatPrice) : "";

    const unitBadge = s.controls.standbyActive
      ? { txt: "Slukket", cls: "is-warn" }
      : s.controls.fireplaceActive
        ? { txt: "Pejs", cls: "is-hot" }
        : s.bypass.open
          ? { txt: "Bypass åben", cls: "is-cold" }
          : { txt: "Genvinder", cls: "is-good" };

    const vPct = ah.valvePercent;
    const heatBadge = ah.lock.locked
      ? { txt: `❄ Lås ${fmt(ah.lock.floor, 0)}°`, cls: "is-cold" }
      : ah.active
        ? { txt: ah.pulseActive ? "Shelly puls" : "Varmer", cls: "is-hot" }
        : { txt: "Standby", cls: "" };

    const airBadge = s.air.co2Level === "bad" || s.air.rhLevel === "bad"
      ? { txt: "Tung luft", cls: "is-warn" }
      : s.air.co2Level === "warn" || s.air.rhLevel === "warn"
        ? { txt: "Lidt tung", cls: "is-warn" }
        : { txt: "Frisk luft", cls: "is-good" };

    const healthBadge = s.health.diagStatus === "alarm" || s.health.diagStatus === "error"
      ? { txt: "Alarm", cls: "is-warn" }
      : Number.isFinite(s.health.filter)
        ? { txt: `Filter ${fmt(s.health.filter)}%`, cls: s.health.filter > 20 ? "is-good" : "is-warn" }
        : { txt: "Status", cls: "" };

    const cards = [
      {
        key: "unit",
        color: "#38bdf8",
        icon: CARTOON_ICONS.unit,
        title: "Anlæg & Drift",
        badge: unitBadge,
        val: `${s.controls.standbyActive ? "OFF" : Number.isFinite(s.controls.effectiveLevel) ? `Trin ${fmt(s.controls.effectiveLevel)}` : "Aktiv"} <small>${Number.isFinite(s.fans.airflow) ? `${fmt(s.fans.airflow)} m³/h` : ""}</small>`,
        sub: `Ind ${fmt(s.fans.supplyPct)}% · Ud ${fmt(s.fans.extractPct)}% · ${s.bypass.open ? "Bypass åben" : "Bypass lukket"}`,
      },
      showAfterheat
        ? {
            key: "heat",
            color: "#f97316",
            icon: CARTOON_ICONS.heat,
            title: "Eftervarme & Vand",
            badge: heatBadge,
            val: `${ah.pulseActive ? `<i class="dt-pulse-dot"></i>` : ""}${ah.hasPulseBand && Number.isFinite(ah.valveEffective) ? `Ventil ${fmt(ah.valveEffective, 1)}%` : Number.isFinite(vPct) ? `Ventil ${fmt(vPct, 1)}%` : ah.active ? "Aktiv" : "Fra"} <small>${ah.hasPulseBand ? `${Math.round(ah.pulseLow)}–${Math.round(ah.pulseHigh)}%` : ah.target ? `mål ${fmt(ah.target, 1)}°` : ""}</small>`,
            bar: Number.isFinite(ah.hasPulseBand ? ah.valveEffective : vPct) ? clamp(((ah.hasPulseBand ? ah.valveEffective : vPct) / ah.valveZTop) * 100, 0, 100) : null,
            sub: `Luft ${fmtDegShort(Number.isFinite(ah.after) ? ah.after : s.temps.supply, 1)} · Frem ${fmtDegShort(ah.waterFlow, 1)} / Retur ${fmtDegShort(ah.waterReturn, 1)}`,
          }
        : null,
      {
        key: "air",
        color: "#22c55e",
        icon: CARTOON_ICONS.air,
        title: "Luft & Historik",
        badge: airBadge,
        val: `${Number.isFinite(s.air.co2) ? `${fmt(s.air.co2)} <small>ppm</small>` : "—"}`,
        sub: `${[s.air.co2Room, Number.isFinite(s.air.rh) ? `Fugt ${fmt(s.air.rh, 0)}%` : "", `Ude ${fmtDegShort(s.temps.outdoor, 1)}`].filter(Boolean).join(" · ")}`,
      },
      {
        key: "energy",
        color: "#a855f7",
        icon: CARTOON_ICONS.energy,
        title: "Energi & Tilstand",
        badge: healthBadge,
        val: `${fmt(recToday, 1)} <small>kWh${todayKr ? ` · ${todayKr}` : ""}</small>`,
        sub: `${Number.isFinite(mv.net) ? `Måned ${mv.net >= 0 ? "+" : ""}${fmtKr(mv.net)}` : "Månedlig gevinst"} · ${s.controls.rs485Healthy ? "RS485 Sund" : "Afventer bus"}`,
      },
    ].filter(Boolean);

    this._setHtml(
      slot,
      cards
        .map(
          (c) => `
      <button type="button" class="dt-nav-card${active === c.key ? " is-active" : ""}" data-act="switch-tab" data-val="${c.key}" style="--nav-c:${c.color}" aria-pressed="${active === c.key}">
        <div class="dt-nav-top">
          <span class="dt-nav-label">
            <span class="dt-nav-ico">${c.icon}</span>
            <span class="dt-nav-title">${esc(c.title)}</span>
          </span>
          <span class="dt-nav-badge ${c.badge.cls}">${esc(c.badge.txt)}</span>
        </div>
        <div class="dt-nav-val">${c.val}</div>
        ${c.bar !== undefined && c.bar !== null ? `<div class="dt-nav-mini-bar"><i style="width:${c.bar.toFixed(1)}%"></i></div>` : ""}
        <div class="dt-nav-sub">${esc(c.sub)}</div>
      </button>`
        )
        .join("")
    );
  }

  _setLive(key, text) {
    for (const el of this.shadowRoot.querySelectorAll(`[data-live="${key}"]`)) {
      if (el.textContent !== text) el.textContent = text;
    }
  }

  _setSvgText(key, text) {
    for (const el of this.shadowRoot.querySelectorAll(`[data-svg-text="${key}"]`)) {
      if (el.textContent !== text) el.textContent = text;
    }
  }

  _patchHero() {
    const s = this._snap;
    const hero = this.shadowRoot.querySelector('[data-el="hero"]');
    if (!hero) return;

    hero.dataset.mood = s.sceneMood;
    hero.classList.toggle("is-standby", s.controls.standbyActive);

    const statusBits = [
      s.controls.standbyActive ? "Slukket" : Number.isFinite(s.controls.effectiveLevel) ? `Trin ${fmt(s.controls.effectiveLevel)}` : "",
      s.controls.summary.reason || s.controls.summary.title,
    ].filter(Boolean);
    this._setLive("hero_status", statusBits.join(" · ") || "Kører");

    const hasFlow = Number.isFinite(s.fans.airflow);
    this._setLive("hero_mega", hasFlow ? fmt(s.fans.airflow) : fmt(s.fans.supplyPct));
    this._setLive("hero_mega_unit", hasFlow ? "m³/h" : "%");
    this._setLive("hero_sub", hasFlow ? "Frisk luft ind i huset lige nu" : "Indblæsning lige nu");

    this._setLive("hero_su", Number.isFinite(s.fans.supplyPct) ? `${fmt(s.fans.supplyPct)} %` : "—");
    this._setLive("hero_ex", Number.isFinite(s.fans.extractPct) ? `${fmt(s.fans.extractPct)} %` : "—");
    this._setLive("hero_w", Number.isFinite(s.fans.power) ? `${fmt(s.fans.power, 1)} W` : "—");
    this._setLive("hero_attic", fmtDegShort(s.temps.attic, 1));

    const eff = s.recovery.efficiency;
    this._setLive("hero_eff", fmt(eff, 0));
    this._setLive("hero_rec_w", Number.isFinite(s.recovery.recoveredW) ? `${fmt(s.recovery.recoveredW)} W gratis` : "af varmen");
    const arc = this.shadowRoot.querySelector('[data-el="hero_arc"]');
    if (arc) {
      const circ = 2 * Math.PI * 50;
      const len = circ * clamp((eff || 0) / 100, 0, 1);
      arc.setAttribute("stroke-dasharray", `${len.toFixed(1)} 340`);
    }
  }

  /** DOM-stable live patch of the 1240x520 architectural SVG + 60 FPS Canvas fluid engine. */
  _patchUnitSvg() {
    const s = this._snap;
    const stage = this.shadowRoot.querySelector('[data-el="stage"]');
    if (!stage) return;

    const sim = this._ui.simMode;
    const simBypass = sim === "bypass";
    const simFire = sim === "fireplace";

    const effBypassShare = simBypass ? 1 : simFire ? 0 : s.bypass.share;
    const effBypassOpen = effBypassShare >= 0.5;
    const effBypassMoving = !sim && Boolean(s.bypass.travel);
    const effFireplace = simFire || s.controls.fireplaceActive;

    // Toolbar state sync
    const simFilter = this._ui.simFilter;
    const simBadge = this.shadowRoot.querySelector('[data-el="sim_badge"]');
    if (simBadge) simBadge.hidden = !sim && !simFilter;
    this.shadowRoot.querySelector('[data-el="btn_xray"]')?.classList.toggle("is-on", this._ui.xray);
    this.shadowRoot.querySelector('[data-el="btn_sim_bypass"]')?.classList.toggle("is-sim", simBypass);
    this.shadowRoot.querySelector('[data-el="btn_sim_fire"]')?.classList.toggle("is-sim", simFire);
    const btnFilter = this.shadowRoot.querySelector('[data-el="btn_sim_filter"]');
    if (btnFilter) {
      btnFilter.classList.toggle("is-sim", Boolean(simFilter));
      btnFilter.textContent =
        simFilter === "warn" ? "Filter: Snart" : simFilter === "bad" ? "Filter: Skift!" : "Prøv Filter";
    }

    // Alert strip (active alarm or frost lock banner)
    const alertEl = this.shadowRoot.querySelector('[data-el="alert_strip"]');
    if (alertEl) {
      const st = s.health.diagStatus;
      if (st === "alarm" || st === "error") {
        alertEl.hidden = false;
        alertEl.className = "dt-alert-strip is-bad";
        alertEl.textContent = `⚠ Alarm: ${s.health.diagText || st}`;
      } else if (s.afterheat.lock.locked) {
        alertEl.hidden = false;
        alertEl.className = "dt-alert-strip is-frost";
        alertEl.textContent = `❄ Frostsikring aktiv (min. ${fmt(s.afterheat.lock.floor, 0)} °C) · ${s.afterheat.lock.reason || "Beskytter vandvarmefladen mod frost"}`;
      } else if (s.health.frostState && s.health.frostState !== "ok") {
        alertEl.hidden = false;
        alertEl.className = "dt-alert-strip is-warn";
        alertEl.textContent = `❄ Frostrisiko i varmeveksler (${s.health.frostState}) · anlægget overvåger afkastet`;
      } else {
        alertEl.hidden = true;
      }
    }

    // Weather backdrop
    const weather =
      Number.isFinite(s.temps.outdoor) && s.temps.outdoor <= 3
        ? "frost"
        : Number.isFinite(s.temps.outdoor) && s.temps.outdoor >= 20
          ? "summer"
          : "mild";
    stage.dataset.weather = weather;

    // Authentic HCH5 bypass damper physics:
    // 90 deg (vertical) = closed, blocking the lower bypass channel.
    // 0 deg (horizontal) = open, letting extract air flow through the lower bypass channel under the exchanger!
    const bladeAngle = 90 * (1 - effBypassShare);
    stage.style.setProperty("--dt-bypass-deg", `${bladeAngle.toFixed(1)}deg`);
    stage.style.setProperty("--dt-bypass-open", effBypassShare.toFixed(2));
    stage.style.setProperty("--dt-core-share", (1 - effBypassShare).toFixed(2));

    // Smooth GPU Web Animations playbackRate on the 9-blade CNC rotors only (airflow runs on 60 FPS Canvas!)
    const lvl = clamp(Math.round(Number.isFinite(s.controls.effectiveLevel) ? s.controls.effectiveLevel : 3), 1, 6);
    const rate = [0.58, 0.76, 0.96, 1.18, 1.42, 1.7][lvl - 1];
    try {
      for (const node of stage.querySelectorAll(".dt-rotor")) {
        for (const anim of node.getAnimations?.() || []) {
          if (Math.abs(anim.playbackRate - rate) > 0.02) anim.updatePlaybackRate(rate);
        }
      }
    } catch {
      // Fallback: CSS defaults still animate smoothly.
    }

    const heatGlow = s.afterheat.active && !simBypass
      ? clamp(0.32 + ((Number.isFinite(s.afterheat.valvePercent) ? s.afterheat.valvePercent : 35) / 100) * 0.68, 0.3, 1)
      : 0;
    stage.style.setProperty("--dt-heat-glow", heatGlow.toFixed(2));

    // Dynamic thermal air & water gradient colors
    const tOut = s.temps.outdoor;
    const tExt = s.temps.extract;
    const tExh = simBypass ? tExt : s.temps.exhaust;
    const tBef = simBypass ? tOut : s.temps.before;
    const tSup = simBypass ? tOut : s.temps.supply;
    const range = airRange([tOut, tExt, tExh, tBef, tSup]);
    const cOut = airColour(tOut, "#38bdf8", range);
    const cBef = airColour(tBef, "#22c55e", range);
    const cSup = airColour(tSup, "#f97316", range);
    const cExt = airColour(tExt, "#ec4899", range);
    const cExh = airColour(tExh, "#6366f1", range);
    const wp = waterPath(s.afterheat.waterFlow, s.afterheat.waterReturn);

    const setStop = (key, col) => {
      const el = stage.querySelector(`[data-grad-stop="${key}"]`);
      if (el && el.getAttribute("stop-color") !== col) el.setAttribute("stop-color", col);
    };
    setStop("sup-0", cOut);
    setStop("sup-1", cOut);
    setStop("sup-2", cBef);
    setStop("sup-3", cSup);
    setStop("sup-4", cSup);
    setStop("ext-0", cExt);
    setStop("ext-1", cExt);
    setStop("ext-2", cExh);
    setStop("ext-3", cExh);
    setStop("byp-0", cExt);
    setStop("byp-1", cExt);
    setStop("byp-2", cExt);
    setStop("hx-0", cOut);
    setStop("hx-1", effBypassOpen ? cOut : cBef);
    setStop("hx-2", effBypassOpen ? cOut : cExt);
    setStop("hx-3", effBypassOpen ? cOut : cSup);

    // Live 4-Port Thermal Heat Map on the classic HCH5 exchanger core!
    // Each quadrant glows with the real port temperature (P3 extract, P1 outdoor, P2 supply-after-core, P4 exhaust),
    // and cools down smoothly to outdoor temperature when bypass opens.
    const hmP3 = effBypassOpen ? cOut : cExt;
    const hmP1 = cOut;
    const hmP2 = effBypassOpen ? cOut : cBef;
    const hmP4 = effBypassOpen ? cOut : cExh;
    const setHm = (key, col) => {
      setStop(key, col);
      setStop(`${key}-mid`, col);
      setStop(`${key}-end`, col);
    };
    setHm("hm-p3", hmP3);
    setHm("hm-p1", hmP1);
    setHm("hm-p2", hmP2);
    setHm("hm-p4", hmP4);
    setStop("hm-base-l", effBypassOpen ? cOut : cExt);
    setStop("hm-base-m", effBypassOpen ? cOut : cBef);
    setStop("hm-base-r", cOut);

    // Scale heat map intensity smoothly by actual recovery efficiency & temperature spread (delta-T)
    const dtSpread = Number.isFinite(tExt) && Number.isFinite(tOut) ? Math.abs(tExt - tOut) : 12;
    const effFactor = Number.isFinite(s.recovery.efficiency) ? clamp(s.recovery.efficiency / 100, 0.25, 1) : 0.78;
    const spreadFactor = clamp(dtSpread / 14, 0.32, 1);
    const heatMapOp = effBypassOpen
      ? 0.26
      : clamp(0.36 + effFactor * spreadFactor * 0.56, 0.36, 0.94);
    stage.style.setProperty("--dt-hx-heat-op", heatMapOp.toFixed(2));

    setStop("w-flow", wp.flow);
    setStop("w-mid", wp.mid);
    setStop("w-ret", wp.ret);

    // State classes (classic bypass + filter wear color & pulse!)
    const fPct = s.health.filter;
    const fHrs = s.health.filterHours;
    const realFilterBad = (Number.isFinite(fPct) && fPct <= 10) || (Number.isFinite(fHrs) && fHrs <= 168);
    const realFilterWarn = !realFilterBad && ((Number.isFinite(fPct) && fPct <= 30) || (Number.isFinite(fHrs) && fHrs <= 720));
    const isFilterBad = simFilter ? simFilter === "bad" : realFilterBad;
    const isFilterWarn = simFilter ? simFilter === "warn" : realFilterWarn;

    stage.classList.toggle("is-stopped", !s.running);
    stage.classList.toggle("is-xray", this._ui.xray);
    stage.classList.toggle("is-bypass-open", effBypassOpen);
    stage.classList.toggle("is-bypass-moving", effBypassMoving);
    stage.classList.toggle("is-fireplace", effFireplace);
    stage.classList.toggle("is-hx-frost", !effBypassOpen && Boolean(s.health.frostState && s.health.frostState !== "ok"));
    stage.classList.toggle("is-heating", s.afterheat.active && !simBypass);
    stage.classList.toggle("is-pulse", s.afterheat.pulseActive && !simBypass);
    stage.classList.toggle("is-frost-lock", s.afterheat.lock.locked);
    stage.classList.toggle("is-bus-active", Boolean(s.controls.rs485Healthy));
    stage.classList.toggle("is-bus-warn", !s.controls.rs485Healthy);
    stage.classList.toggle("is-filter-warn", isFilterWarn);
    stage.classList.toggle("is-filter-bad", isFilterBad);

    const lockoutBadge = stage.querySelector('[data-el="lockout_badge"]');
    if (lockoutBadge) lockoutBadge.hidden = !s.afterheat.lockout;

    // Update hardware-accelerated 60 FPS Canvas fluid engine
    if (this._fluid) {
      this._fluid.update({
        running: s.running,
        speed: rate,
        bypassShare: effBypassShare,
        xray: this._ui.xray,
        heating: s.afterheat.active && !simBypass && this._config?.afterheat !== false,
        heatIntensity: heatGlow,
        lightMode: this.getAttribute("data-theme") === "light",
        colors: {
          out: cOut,
          bef: cBef,
          sup: cSup,
          ext: cExt,
          exh: cExh,
          wFlow: wp.flow,
          wMid: wp.mid,
          wRet: wp.ret,
        },
      });
    }

    // Classic lower bypass channel label
    const chLbl = effBypassMoving
      ? s.bypass.travel.direction === "opening"
        ? `Bypass · åbner ${s.bypass.travel.percent ?? ""} %`
        : `Bypass · lukker ${s.bypass.travel.percent ?? ""} %`
      : effBypassOpen
        ? "Bypass-kanal · åben"
        : "Bypass-kanal";
    this._setSvgText("bypass_channel_lbl", chLbl);

    // Circular recovery medallion in center of the classic heat exchanger (r = 61)
    const hxRing = stage.querySelector(".dt-hx-ring");
    const c = 2 * Math.PI * 61;
    if (effBypassMoving) {
      const pct = s.bypass.travel.percent ?? 50;
      this._setSvgText("hx_eff", `${pct}%`);
      this._setSvgText("hx_watts", s.bypass.travel.direction === "opening" ? "ÅBNER BYPASS" : "LUKKER BYPASS");
      this._setSvgText("hx_micro", s.bypass.travel.remainingSeconds !== null ? `CA. ${formatRemaining(s.bypass.travel.remainingSeconds)}` : "SPJÆLD KØRER");
      if (hxRing) {
        hxRing.setAttribute("stroke", "#38bdf8");
        hxRing.setAttribute("stroke-dasharray", `${(c * (pct / 100)).toFixed(1)} 400`);
      }
    } else if (effBypassOpen) {
      this._setSvgText("hx_eff", "BYPASS");
      this._setSvgText("hx_watts", "FRALUFT UDENOM");
      this._setSvgText("hx_micro", this._ui.xray ? "RØNTGEN PÅ" : "RØNTGEN");
      if (hxRing) {
        hxRing.setAttribute("stroke", "#38bdf8");
        hxRing.setAttribute("stroke-dasharray", `${c.toFixed(1)} 400`);
      }
    } else {
      this._setSvgText("hx_eff", Number.isFinite(s.recovery.efficiency) ? `${fmt(s.recovery.efficiency, 0)}%` : "—%");
      this._setSvgText("hx_watts", Number.isFinite(s.recovery.recoveredW) ? `${fmt(s.recovery.recoveredW)} W` : "GENVINDING");
      this._setSvgText("hx_micro", this._ui.xray ? "RØNTGEN PÅ" : "RØNTGEN");
      if (hxRing) {
        hxRing.setAttribute("stroke", "#22c55e");
        hxRing.setAttribute("stroke-dasharray", `${(c * clamp((s.recovery.efficiency || 0) / 100, 0, 1)).toFixed(1)} 400`);
      }
    }

    // Extra-large, crystal-clear Animated Afterheat Motor Valve overlaid on faded coil (r = 42, C = 263.89)
    // Shows active pulse span (low–high %) on a zoomed ring scale + effective average + live "now" dot, matching Dantherm Web-UI!
    const ah = s.afterheat;
    const vActual = simBypass ? 0 : ah.valvePercent;
    const vEff = simBypass ? 0 : ah.valveEffective;
    const hasBand = !simBypass && ah.hasPulseBand;
    const zTop = hasBand ? ah.valveZTop : 100;
    const vMain = hasBand && Number.isFinite(vEff) ? vEff : vActual;
    const vFrac = Number.isFinite(vMain) ? clamp(vMain / zTop, 0, 1) : ah.active && !simBypass ? 0.35 : 0;
    const vMainTxt = hasBand && Number.isFinite(vEff)
      ? `${fmt(vEff, 1)}%`
      : Number.isFinite(vActual)
        ? `${fmt(vActual, 0)}%`
        : ah.active && !simBypass
          ? "PÅ"
          : "0%";
    this._setSvgText("valve_mini", vMainTxt);
    const pctEl = stage.querySelector('[data-el="valve_pct_txt"]');
    if (pctEl) pctEl.classList.toggle("is-dec", vMainTxt.includes(","));

    const capEl = stage.querySelector('[data-el="valve_cap_txt"]');
    const capTxt = hasBand
      ? `${Math.round(ah.pulseLow)}–${Math.round(ah.pulseHigh)}%`
      : ah.valveController === "shelly"
        ? "SHELLY"
        : ah.valveController === "hac1"
          ? "HAC1"
          : "VENTIL";
    this._setSvgText("valve_cap", capTxt);
    if (capEl) capEl.classList.toggle("is-band", hasBand);

    stage.style.setProperty("--dt-valve-deg", `${(clamp((Number.isFinite(vActual) ? vActual : 0) / 100, 0, 1) * 90).toFixed(1)}deg`);
    const vc = 2 * Math.PI * 42;
    const vArc = stage.querySelector(".dt-valve-arc");
    if (vArc) {
      vArc.setAttribute("stroke-dasharray", `${(vc * vFrac).toFixed(1)} 280`);
      vArc.setAttribute("stroke", vFrac <= 0.01 ? "#475569" : (vMain || 0) >= 60 ? "#ef4444" : "#f97316");
    }
    const vBand = stage.querySelector('[data-el="valve_band"]');
    if (vBand) {
      if (hasBand) {
        const loFrac = clamp(ah.pulseLow / zTop, 0, 1);
        const hiFrac = clamp(ah.pulseHigh / zTop, 0, 1);
        const spanLen = Math.max(6, (hiFrac - loFrac) * vc);
        vBand.setAttribute("stroke-dasharray", `${spanLen.toFixed(1)} 280`);
        vBand.setAttribute("stroke-dashoffset", `${(-loFrac * vc).toFixed(1)}`);
        vBand.setAttribute("opacity", "0.78");
      } else {
        vBand.setAttribute("opacity", "0");
      }
    }
    const vNow = stage.querySelector('[data-el="valve_now_wrap"]');
    if (vNow) {
      if (hasBand && Number.isFinite(vActual)) {
        const nowDeg = clamp(vActual / zTop, 0, 1) * 360;
        vNow.style.transform = `rotate(${nowDeg.toFixed(1)}deg)`;
        vNow.setAttribute("opacity", "1");
      } else {
        vNow.setAttribute("opacity", "0");
      }
    }
    const ahInfoParts = [];
    if (simBypass) {
      ahInfoParts.push("Bypass åben · Ikke aktiv");
    } else {
      if (hasBand && Number.isFinite(vActual)) ahInfoParts.push(`nu ${fmt(vActual, 0)}%`);
      if (Number.isFinite(ah.lift) && ah.lift > 0.05) ahInfoParts.push(`+${fmt(ah.lift, 1)}°`);
      if (Number.isFinite(ah.powerW) && ah.powerW > 0) ahInfoParts.push(`${fmt(ah.powerW)} W`);
      if (Number.isFinite(ah.waterFlow) && Number.isFinite(ah.waterReturn)) {
        ahInfoParts.push(`${fmtDegShort(ah.waterFlow, 0)}/${fmtDegShort(ah.waterReturn, 0)}`);
      }
      if (!ahInfoParts.length) ahInfoParts.push(ah.active ? "Eftervarme aktiv" : "Eftervarme standby");
    }
    this._setSvgText("afterheat_info", ahInfoParts.join(" · "));
    this._setSvgText(
      "frost_pin",
      s.afterheat.lock.locked
        ? `❄ LÅS · ${fmtDegShort(s.afterheat.frostSensor, 1)}`
        : `❄ ${fmtDegShort(s.afterheat.frostSensor, 1)}`
    );

    // ===== LARGE, CRISP SYMMETRIC 3x3 TOP & BOTTOM CARDS ALIGNED ON HORIZONTAL ROWS WITH LEADER LINES =====

    // Top Left (1/3): Extract T3
    const ltSlot = this.shadowRoot.querySelector('[data-slot="ports_house_top"]');
    if (ltSlot) {
      this._setHtml(
        ltSlot,
        `
        <div class="dt-tcard dt-tcard-wide" style="--tc-accent:#c084fc" data-entity-slot="extract_temperature">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Udsugning · <b>T3</b></span>
            <span class="dt-tcard-dir">Fra huset →</span>
          </div>
          <div class="dt-tcard-body">
            <div class="dt-tcard-val">${fmtDeg(tExt, 1)}</div>
            <div class="dt-tcard-meta">
              <div class="dt-tcard-sub">${effBypassOpen ? "Gennem bund-bypass" : "Afgiver varme i veksler"}</div>
              <div class="dt-tcard-pills">
                ${Number.isFinite(s.air.co2) ? `<span class="dt-tcard-pill" data-entity-slot="highest_co2">CO₂ ${fmt(s.air.co2)}</span>` : ""}
                ${Number.isFinite(s.air.rh) ? `<span class="dt-tcard-pill" data-entity-slot="highest_humidity">Fugt ${fmt(s.air.rh, 0)}%</span>` : ""}
              </div>
            </div>
          </div>
        </div>`
      );
    }

    // Top Center (2/3): Animated Fan Speeds Card (DOM-stable so spinning impellers NEVER jump on RPM ticks!)
    const fanSlot = this.shadowRoot.querySelector('[data-slot="ports_fans_top"]');
    if (fanSlot) {
      const fanDur = s.running ? `${(2.0 / rate).toFixed(2)}s` : "0s";
      if (!fanSlot.querySelector(".dt-fans-card")) {
        const miniFanSvg = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12c0-3.6 2.8-6.4 5.5-4.7 2.2 1.4.4 5.5-5.5 4.7zm0 0c3.6 0 6.4 2.8 4.7 5.5-1.4 2.2-5.5.4-4.7-5.5zm0 0c0 3.6-2.8 6.4-5.5 4.7-2.2-1.4-.4-5.5 5.5-4.7zm0 0c-3.6 0-6.4-2.8-4.7-5.5 1.4-2.2 5.5-.4 4.7 5.5z"/><circle cx="12" cy="12" r="2.2" fill="var(--dt-panel)"/></svg>`;
        fanSlot.innerHTML = `
        <div class="dt-tcard dt-fans-card" style="--tc-accent:#38bdf8;--fan-dur:${fanDur}">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Ventilatorer</span>
            <span class="dt-tcard-dir" data-entity-slot="supply_airflow" data-fan-live="flow">—</span>
          </div>
          <div class="dt-fans-pair">
            <div class="dt-fan-chip" style="--fc:#38bdf8" data-entity-slot="supply_fan_rpm">
              <span class="dt-fan-spin-ico is-cw">${miniFanSvg}</span>
              <div class="dt-fan-chip-txt">
                <small>Tilluft</small>
                <strong><span data-fan-live="su_rpm">—</span><em>RPM</em></strong>
              </div>
              <span class="dt-fan-pct" data-fan-live="su_pct">—</span>
            </div>
            <div class="dt-fan-chip" style="--fc:#c084fc" data-entity-slot="extract_fan_rpm">
              <span class="dt-fan-spin-ico is-ccw">${miniFanSvg}</span>
              <div class="dt-fan-chip-txt">
                <small>Fraluft</small>
                <strong><span data-fan-live="ex_rpm">—</span><em>RPM</em></strong>
              </div>
              <span class="dt-fan-pct" data-fan-live="ex_pct">—</span>
            </div>
          </div>
        </div>`;
      }
      const fCard = fanSlot.querySelector(".dt-fans-card");
      fCard.classList.toggle("is-stopped", !s.running);
      fCard.style.setProperty("--fan-dur", fanDur);
      const setF = (k, v) => {
        const el = fCard.querySelector(`[data-fan-live="${k}"]`);
        if (el && el.textContent !== v) el.textContent = v;
      };
      setF("flow", Number.isFinite(s.fans.airflow) ? `${fmt(s.fans.airflow)} m³/h` : `Trin ${fmt(lvl)}`);
      setF("su_rpm", Number.isFinite(s.fans.supplyRpm) ? `${fmt(s.fans.supplyRpm)}` : "—");
      setF("su_pct", Number.isFinite(s.fans.supplyPct) ? `${fmt(s.fans.supplyPct)}%` : "—");
      setF("ex_rpm", Number.isFinite(s.fans.extractRpm) ? `${fmt(s.fans.extractRpm)}` : "—");
      setF("ex_pct", Number.isFinite(s.fans.extractPct) ? `${fmt(s.fans.extractPct)}%` : "—");
    }

    // Top Right (3/3): Outdoor T1
    const rtSlot = this.shadowRoot.querySelector('[data-slot="ports_out_top"]');
    if (rtSlot) {
      const eaqiTxt = EAQI_DA[s.air.eaqi] || s.air.eaqi || "";
      this._setHtml(
        rtSlot,
        `
        <div class="dt-tcard dt-tcard-wide" style="--tc-accent:#38bdf8" data-entity-slot="outdoor_temperature">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Udeluft · <b>T1</b></span>
            <span class="dt-tcard-dir">← Udefra ind</span>
          </div>
          <div class="dt-tcard-body">
            <div class="dt-tcard-val">${fmtDeg(tOut, 1)}</div>
            <div class="dt-tcard-meta">
              <div class="dt-tcard-sub">Altid gennem veksler (P1 → P2)</div>
              <div class="dt-tcard-pills">
                ${Number.isFinite(s.temps.attic) ? `<span class="dt-tcard-pill" data-entity-slot="attic_temperature">Loft ${fmtDegShort(s.temps.attic, 1)}</span>` : ""}
                ${eaqiTxt ? `<span class="dt-tcard-pill" data-entity-slot="outdoor_air_quality">${esc(eaqiTxt)}</span>` : ""}
              </div>
            </div>
          </div>
        </div>`
      );
    }

    // Bottom Left (1/3): Supply AFTER coil T2AH (large card on horizontal row -> straight orange leader up!)
    const lbAfterSlot = this.shadowRoot.querySelector('[data-slot="ports_house_after"]');
    if (lbAfterSlot) {
      const showAh = this._config?.afterheat !== false;
      const liftLine = !simBypass && Number.isFinite(s.afterheat.lift)
        ? `Efter flade · <b>+${fmt(s.afterheat.lift, 1)} °C</b>`
        : simBypass
          ? "Bypass åben · direkte udeluft"
          : "Frisk luft ind i huset";
      this._setHtml(
        lbAfterSlot,
        `
        <div class="dt-tcard dt-tcard-wide" style="--tc-accent:${simBypass ? "#38bdf8" : "#f97316"}" data-entity-slot="supply_temperature">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Indblæsning · <b>${showAh ? "T2AH" : "T2"}</b></span>
            <span class="dt-tcard-dir">← Ind i huset</span>
          </div>
          <div class="dt-tcard-body">
            <div class="dt-tcard-val">${fmtDeg(tSup, 1)}</div>
            <div class="dt-tcard-meta">
              <div class="dt-tcard-sub">${liftLine}</div>
              <div class="dt-tcard-pills">
                ${!simBypass && Number.isFinite(s.afterheat.powerW) ? `<span class="dt-tcard-pill" data-entity-slot="afterheat_power">${fmt(s.afterheat.powerW)} W</span>` : ""}
                ${Number.isFinite(s.health.filter) ? `<span class="dt-tcard-pill" data-entity-slot="filter_life">Filter ${fmt(s.health.filter)}%</span>` : ""}
              </div>
            </div>
          </div>
        </div>`
      );
    }

    // Bottom Center (2/3): Supply BEFORE coil T2 (large card on horizontal row -> teal leader up!)
    const lbBeforeSlot = this.shadowRoot.querySelector('[data-slot="ports_house_before"]');
    if (lbBeforeSlot) {
      const showAh = this._config?.afterheat !== false;
      const hxLift = Number.isFinite(tBef) && Number.isFinite(tOut) ? Math.max(0, tBef - tOut) : NaN;
      this._setHtml(
        lbBeforeSlot,
        showAh
          ? `
        <div class="dt-tcard dt-tcard-wide" style="--tc-accent:#14b8a6" data-entity-slot="afterheat_before">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Før eftervarme · <b>T2</b></span>
            <span class="dt-tcard-dir">Efter veksler</span>
          </div>
          <div class="dt-tcard-body">
            <div class="dt-tcard-val">${fmtDeg(tBef, 1)}</div>
            <div class="dt-tcard-meta">
              <div class="dt-tcard-sub">${simBypass ? "Bypass åben · ingen genvinding" : Number.isFinite(hxLift) ? `Hævet <b>+${fmt(hxLift, 1)} °C</b> i veksler` : "Fra varmeveksler (P2)"}</div>
              <div class="dt-tcard-pills">
                ${Number.isFinite(s.recovery.efficiency) && !simBypass ? `<span class="dt-tcard-pill" data-entity-slot="supply_recovery">Genv. ${fmt(s.recovery.efficiency, 0)}%</span>` : ""}
                ${Number.isFinite(s.recovery.recoveredW) && !simBypass ? `<span class="dt-tcard-pill" data-entity-slot="recovered_heat">${fmt(s.recovery.recoveredW)} W</span>` : ""}
              </div>
            </div>
          </div>
        </div>`
          : ""
      );
    }

    // Bottom Right (3/3): Exhaust T4 (large card on horizontal row -> straight indigo leader up!)
    const rbOutSlot = this.shadowRoot.querySelector('[data-slot="ports_out_bot"]');
    if (rbOutSlot) {
      this._setHtml(
        rbOutSlot,
        `
        <div class="dt-tcard dt-tcard-wide" style="--tc-accent:#818cf8" data-entity-slot="exhaust_temperature">
          <div class="dt-tcard-head">
            <span class="dt-tcard-name"><i class="dt-tcard-dot"></i>Afkast · <b>T4</b></span>
            <span class="dt-tcard-dir">Ud i det fri →</span>
          </div>
          <div class="dt-tcard-body">
            <div class="dt-tcard-val">${fmtDeg(tExh, 1)}</div>
            <div class="dt-tcard-meta">
              <div class="dt-tcard-sub">${Number.isFinite(tExt) && Number.isFinite(tExh) ? `Kølet <b>${fmt(Math.max(0, tExt - tExh), 1)} °C</b> før afkast` : "Brugt luft ud i det fri"}</div>
              <div class="dt-tcard-pills">
                ${Number.isFinite(s.air.pm25) ? `<span class="dt-tcard-pill" data-entity-slot="outdoor_pm25">PM2,5 ${fmt(s.air.pm25, 0)}</span>` : ""}
                ${Number.isFinite(s.fans.power) ? `<span class="dt-tcard-pill" data-entity-slot="power">${fmt(s.fans.power, 1)} W</span>` : ""}
              </div>
            </div>
          </div>
        </div>`
      );
    }
  }

  /** Render the interactive Command Bridge controls (full V1 parity). */
  _renderControls() {
    const slot = this.shadowRoot.querySelector('[data-slot="command_bridge"]');
    if (!slot) return;
    const s = this._snap;
    const e = s.entities;
    const c = s.controls;
    const busy = this._ui.busy;

    const boosts = [15, 30, 60].filter((m) => hasEntity(this._hass, e[`boost_${m}`]));
    const hasCoolBtns = COOL_CHOICES.some(([k]) => hasEntity(this._hass, e[k]));
    const coolAllBlocked = COOL_CHOICES.every(([k]) => !hasEntity(this._hass, e[k]) || coolBlocked(s.afterheat.lock, stateObj(this._hass, e[k])?.state));
    const isManual = c.modeSelected === "manual";
    const normalLevel = !isManual && hasEntity(this._hass, e.auto_normal) ? Math.round(c.autoNormal) : null;
    const effStep = Number.isFinite(c.effectiveLevel) ? Math.round(c.effectiveLevel) : null;

    const statusTone = c.standbyActive ? "danger" : c.summary.tone || "normal";
    const statusParts = [
      c.summary.title,
      c.summary.level !== null ? `Trin ${c.summary.level}` : c.summary.footer,
    ].filter(Boolean);

    const hasBypass = hasEntity(this._hass, e.bypass_control);
    const hasCooling = hasEntity(this._hass, e.cooling_control) || hasCoolBtns;
    const coolCardActive = s.bypass.open || c.coolActive || c.coolingEnabled;
    const coolStatusBadge = c.coolActive
      ? `${formatRemaining(c.coolRemaining)}`
      : s.bypass.travel
        ? "Arbejder…"
        : s.bypass.open
          ? "Åben"
          : c.coolingEnabled
            ? "Frikøling til"
            : "Lukket";
    const coolSubtitle = c.coolActive
      ? "Aktiv køling med udeluft"
      : s.afterheat.lock.locked
        ? FROST_LOCK_BLOCKED
        : s.bypass.travel
          ? "Bypass-spjældet flytter sig"
          : s.bypass.open
            ? "Køler med udeluft uden om veksleren"
            : "Genvinder varme · klar til køling";

    const html = `
      <div class="dt-panel-head dt-ctrl-head">
        <div>
          <h3>Styring &amp; Drift</h3>
          <p class="dt-panel-sub">${esc(c.summary.reason || "Driftstilstand, luftskifte og specialtilstande")}</p>
        </div>
        <span class="dt-ctrl-status" data-tone="${esc(statusTone)}">
          <i class="dt-ctrl-dot"></i>
          <span>${esc(statusParts.join(" · "))}</span>
        </span>
      </div>

      <div class="dt-ctrl-primary">
      ${hasEntity(this._hass, e.mode_control) ? `
      <div class="dt-ctrl-group">
        <div class="dt-ctrl-lbl">
          <span>Driftstilstand</span>
          <em>${esc(MODE_LABELS[c.modeSelected] || c.modeSelected || "—")}</em>
        </div>
        <div class="dt-seg-track">
          ${c.modeOptions
            .map((opt) => {
              const lbl = MODE_LABELS[opt] || opt;
              return `<button type="button" class="dt-seg-opt${c.modeSelected === opt ? " is-active" : ""}" data-act="mode" data-val="${esc(opt)}" ${busy ? "disabled" : ""}>${esc(lbl)}</button>`;
            })
            .join("")}
        </div>
      </div>` : ""}

      ${(hasEntity(this._hass, e.level_control) || hasEntity(this._hass, e.auto_normal)) ? `
      <div class="dt-ctrl-group">
        <div class="dt-ctrl-lbl">
          <span>${isManual ? "Ventilationstrin" : "Normaltrin (Auto)"}</span>
          <em>${c.standbyActive ? `Slukket${c.standbyRemaining > 0 ? ` · ${formatRemaining(c.standbyRemaining)}` : ""}` : effStep ? `Aktuelt trin ${effStep}` : "—"}</em>
        </div>
        <div class="dt-seg-track is-steps">
          ${c.fanLevels
            .map((lvl) => {
              const active = !c.standbyActive && effStep === lvl;
              const isNorm = normalLevel === lvl && !active;
              return `<button type="button" class="dt-seg-opt is-num${active ? " is-active" : ""}${isNorm ? " is-normal" : ""}" data-act="level" data-val="${lvl}" title="${isNorm ? "Valgt normaltrin" : `Trin ${lvl}`}" ${busy ? "disabled" : ""}>${lvl}</button>`;
            })
            .join("")}
          ${hasEntity(this._hass, e.standby_control)
            ? `<span class="dt-seg-sep" aria-hidden="true"></span><button type="button" class="dt-seg-opt is-power${c.standbyActive ? " is-danger is-active" : ""}" data-act="open-standby" title="Sluk anlæg midlertidigt" ${busy ? "disabled" : ""}>${CARTOON_ICONS.power}<span>Sluk</span></button>`
            : ""}
        </div>
      </div>` : ""}
      </div>

      <div class="dt-ctrl-divider" aria-hidden="true"></div>

      <div class="dt-modes-grid">
        ${boosts.length ? `
        <div class="dt-mode-card${c.boostRemaining > 0 ? " is-active is-warm" : ""}">
          <div class="dt-mode-head">
            <span class="dt-mode-ico">${CARTOON_ICONS.boost}</span>
            <div class="dt-mode-meta">
              <strong>Hurtig Boost</strong>
              <small>${c.boostRemaining > 0 ? "Kører med fuld kapacitet" : "Midlertidigt maksimalt luftskifte"}</small>
            </div>
            <span class="dt-mode-pill">${c.boostRemaining > 0 ? esc(formatRemaining(c.boostRemaining)) : "Klar"}</span>
          </div>
          <div class="dt-seg-track">
            ${c.boostRemaining > 0 && hasEntity(this._hass, e.boost_stop)
              ? `<button type="button" class="dt-seg-opt is-active is-warm" data-act="boost-stop" ${busy ? "disabled" : ""}>Stop boost</button>`
              : boosts
                  .map((m) => `<button type="button" class="dt-seg-opt" data-act="boost" data-val="${m}" ${busy || c.fireplaceActive ? "disabled" : ""}>${m} min</button>`)
                  .join("")}
          </div>
        </div>` : ""}

        ${(hasBypass || hasCooling) ? `
        <div class="dt-mode-card${coolCardActive ? " is-active is-cool" : ""}">
          <div class="dt-mode-head">
            <span class="dt-mode-ico">${CARTOON_ICONS.bypass}</span>
            <div class="dt-mode-meta">
              <strong>Bypass &amp; Frikøling</strong>
              <small>${esc(coolSubtitle)}</small>
            </div>
            <span class="dt-mode-pill">${esc(coolStatusBadge)}</span>
          </div>
          <div class="dt-inline-stack">
            ${hasBypass ? `
            <div class="dt-inline-ctrl">
              <span class="dt-inline-lbl">Spjæld</span>
              <div class="dt-seg-track is-compact">
                <button type="button" class="dt-seg-opt${s.bypass.control !== "on" ? " is-active" : ""}" data-act="bypass" data-val="off" ${busy || Boolean(s.bypass.travel) ? "disabled" : ""}>Auto</button>
                <button type="button" class="dt-seg-opt${s.bypass.control === "on" ? " is-active is-cool" : ""}" data-act="bypass" data-val="on" ${busy || Boolean(s.bypass.travel) || c.fireplaceActive ? "disabled" : ""}>Åbn</button>
              </div>
            </div>` : ""}
            ${hasCooling ? `
            <div class="dt-inline-ctrl">
              <span class="dt-inline-lbl">Frikøling</span>
              <div class="dt-inline-actions">
                ${hasEntity(this._hass, e.cooling_control) ? `
                <div class="dt-seg-track is-compact">
                  <button type="button" class="dt-seg-opt${!c.coolingEnabled ? " is-active" : ""}" data-act="cooling" data-val="off" ${busy ? "disabled" : ""}>Fra</button>
                  <button type="button" class="dt-seg-opt${c.coolingEnabled ? " is-active is-cool" : ""}" data-act="cooling" data-val="on" ${busy ? "disabled" : ""}>Til</button>
                </div>` : ""}
                ${hasCoolBtns ? (c.coolActive && hasEntity(this._hass, e.cool_stop)
                  ? `<button type="button" class="dt-action-chip is-danger" data-act="cool-stop" ${busy ? "disabled" : ""}>Stop køl</button>`
                  : `<button type="button" class="dt-action-chip" data-act="open-cool" title="${coolAllBlocked ? FROST_LOCK_BLOCKED : "Start midlertidig køl"}" ${busy || coolAllBlocked ? "disabled" : ""}>Køl nu…</button>`) : ""}
              </div>
            </div>` : ""}
          </div>
        </div>` : ""}

        ${hasEntity(this._hass, e.fireplace_control) ? `
        <div class="dt-mode-card${c.fireplaceActive ? " is-active is-warm" : ""}">
          <div class="dt-mode-head">
            <span class="dt-mode-ico">${CARTOON_ICONS.fireplace}</span>
            <div class="dt-mode-meta">
              <strong>Pejsefunktion</strong>
              <small>${c.fireplaceAuto ? "Holdt aktiv af automatik-signal" : "Skaber let overtryk ved optænding"}</small>
            </div>
            <span class="dt-mode-pill">${c.fireplaceRemaining > 0 ? esc(formatRemaining(c.fireplaceRemaining)) : c.fireplaceActive ? "Aktiv" : "Klar"}</span>
          </div>
          <div class="dt-seg-track">
            ${c.fireplaceActive
              ? `<button type="button" class="dt-seg-opt is-active is-warm" data-act="fireplace" data-val="Slukket" ${busy ? "disabled" : ""}>Stop pejsefunktion</button>`
              : `<button type="button" class="dt-seg-opt" data-act="fireplace" data-val="15 min" ${busy ? "disabled" : ""}>15 min</button><button type="button" class="dt-seg-opt" data-act="fireplace" data-val="30 min" ${busy ? "disabled" : ""}>30 min</button>`}
          </div>
        </div>` : ""}

        ${hasEntity(this._hass, e.bonfire_control) ? `
        <div class="dt-mode-card${c.bonfireActive ? " is-active is-warm" : ""}">
          <div class="dt-mode-head">
            <span class="dt-mode-ico">${CARTOON_ICONS.bonfire}</span>
            <div class="dt-mode-meta">
              <strong>Bål i haven</strong>
              <small>${c.bonfireActive ? "Dæmper friskluft mod røg udefra" : "Minimal indblæsning mod røg udefra"}</small>
            </div>
            <span class="dt-mode-pill">${c.bonfireRemaining > 0 ? esc(formatRemaining(c.bonfireRemaining)) : "Klar"}</span>
          </div>
          <div class="dt-seg-track">
            ${c.bonfireActive
              ? `<button type="button" class="dt-seg-opt is-active is-warm" data-act="bonfire" data-val="Slukket" ${busy ? "disabled" : ""}>Stop bål-tilstand</button>`
              : BONFIRE_CHOICES.slice(0, 4)
                  .map(([opt, lbl]) => `<button type="button" class="dt-seg-opt" data-act="bonfire" data-val="${esc(opt)}" ${busy || c.fireplaceActive || c.standbyActive ? "disabled" : ""}>${lbl}</button>`)
                  .join("")}
          </div>
        </div>` : ""}
      </div>
    `;
    this._setHtml(slot, html);
  }

  /** Render the interactive Afterheat Thermostat & Water/T2 telemetry panel. */
  _renderThermostat() {
    const slot = this.shadowRoot.querySelector('[data-slot="thermostat"]');
    if (!slot) return;
    const s = this._snap;
    const ah = s.afterheat;
    const lock = ah.lock;

    const liveVal = ah.isOff ? "off" : (ah.target ?? lock.floor);
    const shown = this._ui.thermoDraft !== null ? this._ui.thermoDraft : liveVal;
    const isDirty = this._ui.thermoDraft !== null && this._ui.thermoDraft !== liveVal;
    const refusal = isDirty ? frostRefusal(shown, lock) : null;

    // Circular dial geometry (240 deg sweep from -210 deg to +30 deg)
    const R = 84;
    const CX = 107;
    const CY = 107;
    const startDeg = 150;
    const sweepDeg = 240;
    const frac = shown === "off" ? 0 : clamp((shown - AFTERHEAT_MIN) / (AFTERHEAT_MAX - AFTERHEAT_MIN), 0, 1);
    const floorFrac = lock.locked ? clamp((lock.floor - AFTERHEAT_MIN) / (AFTERHEAT_MAX - AFTERHEAT_MIN), 0, 1) : 0;

    const polar = (deg) => {
      const rad = (deg * Math.PI) / 180;
      return [CX + R * Math.cos(rad), CY + R * Math.sin(rad)];
    };
    const arcPath = (a0, a1) => {
      const [x0, y0] = polar(a0);
      const [x1, y1] = polar(a1);
      const large = a1 - a0 > 180 ? 1 : 0;
      return `M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 ${large},1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
    };

    const valDeg = startDeg + frac * sweepDeg;
    const [kx, ky] = polar(valDeg);
    const floorDeg = startDeg + floorFrac * sweepDeg;

    const valvePct = Number.isFinite(ah.valvePercent) ? ah.valvePercent : NaN;
    const effValve = Number.isFinite(ah.valveEffective) ? ah.valveEffective : NaN;

    const recToday = s.recovery.recoveredToday;
    const elToday = s.recovery.unitEnergyToday;
    const aftToday = s.recovery.afterheatToday;
    const hp = s.recovery.heatPrice;
    const ep = s.recovery.elPrice;

    const html = `
      <div class="dt-panel-head">
        <div>
          <h3>Eftervarme &amp; Vandkreds</h3>
          <p class="dt-panel-sub">${ah.active ? "Varmer indblæsningsluften med fjernvarmevand" : ah.lockout ? "Sommerstop aktivt" : "Klar til eftervarme"}</p>
        </div>
      </div>

      <div class="dt-heat-split">
      ${ah.climateEntity ? `
      <div class="dt-thermo-stage">
        <div class="dt-dial-wrap" data-el="dial_wrap">
          <svg class="dt-dial-svg" viewBox="0 0 214 214" aria-label="Eftervarme termostat">
            <path d="${arcPath(startDeg, startDeg + sweepDeg)}" fill="none" stroke="var(--dt-border)" stroke-width="14" stroke-linecap="round"/>
            ${lock.locked && floorFrac > 0.01 ? `<path d="${arcPath(startDeg, floorDeg)}" fill="none" stroke="#38bdf8" stroke-width="14" stroke-linecap="round" opacity="0.42"/>` : ""}
            ${shown !== "off" && frac > 0.01 ? `<path d="${arcPath(startDeg, valDeg)}" fill="none" stroke="${ah.active ? "#f97316" : "#38bdf8"}" stroke-width="14" stroke-linecap="round"/>` : ""}
            ${shown !== "off" ? `<circle cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="10.5" fill="#ffffff" stroke="${ah.active ? "#f97316" : "#38bdf8"}" stroke-width="3"/>` : ""}
          </svg>
          <div class="dt-dial-center">
            <span class="dt-dial-mode">${shown === "off" ? "SLUKKET" : lock.locked ? "❄ FROSTLÅS" : ah.active ? "VARMER" : "SETPUNKT"}</span>
            <strong class="dt-dial-temp">${shown === "off" ? "OFF" : `${fmt(shown, ah.step === 0.5 ? 1 : 0)}°`}</strong>
            <span class="dt-dial-actual">Luft nu: ${fmtDeg(Number.isFinite(ah.after) ? ah.after : (Number.isFinite(ah.current) ? ah.current : s.temps.supply), 1)}</span>
          </div>
        </div>

        <div class="dt-thermo-actions">
          <button type="button" class="dt-btn" data-act="thermo-down" ${!canStepDown(shown, lock) ? "disabled" : ""} aria-label="Sænk temperatur">−</button>
          <button type="button" class="dt-btn${shown === "off" ? " is-danger is-active" : ""}" data-act="thermo-power" title="${lock.locked ? FROST_LOCK_NOTE : "Tænd eller sluk eftervarme"}" ${lock.locked ? "disabled" : ""}>${shown === "off" ? "Tænd" : "Sluk"}</button>
          <button type="button" class="dt-btn" data-act="thermo-up" ${shown !== "off" && shown >= AFTERHEAT_MAX ? "disabled" : ""} aria-label="Hæv temperatur">+</button>
        </div>

        ${isDirty ? `
        <div class="dt-confirm-bar">
          <button type="button" class="dt-btn is-green is-active" data-act="thermo-apply" ${refusal || this._ui.busy ? "disabled" : ""}>Anvend ${shown === "off" ? "OFF" : `${fmt(shown, ah.step === 0.5 ? 1 : 0)} °C`}</button>
          <button type="button" class="dt-btn" data-act="thermo-cancel">Fortryd</button>
        </div>` : ""}

        ${refusal ? `<div class="dt-frost-note">❄ ${esc(refusal)}</div>` : lock.locked ? `<div class="dt-frost-note">❄ ${esc(FROST_LOCK_NOTE)} (min. ${fmt(lock.floor, 0)} °C)</div>` : ""}
      </div>` : ""}

      <div>
      <div class="dt-valve-box" data-entity-slot="${ah.valveEntity ? "afterheat_valve" : "afterheat_active"}" style="cursor:pointer">
        <div class="dt-valve-top">
          <strong>${ah.pulseActive ? `<i class="dt-pulse-dot"></i>` : ""}${ah.hasPulseBand && Number.isFinite(effValve) ? `Ventil ${fmt(effValve, 1)} %` : Number.isFinite(valvePct) ? `Ventil ${fmt(valvePct, 1)} %` : ah.active ? "Eftervarme aktiv" : "Eftervarme i hvile"}</strong>
          <span>${[ah.hasPulseBand ? `Skifter ${Math.round(ah.pulseLow)}–${Math.round(ah.pulseHigh)} % (0–${ah.valveZTop} %)` : Number.isFinite(effValve) && Math.abs(effValve - valvePct) >= 0.4 ? `Effektiv ${fmt(effValve, 1)} %` : "", ah.valveController === "shelly" ? "0–10 V Shelly" : ah.hac1Level !== null ? `HAC1 trin ${ah.hac1Level}/10` : ""].filter(Boolean).join(" · ")}</span>
        </div>
        ${Number.isFinite(valvePct) ? `
        <div class="dt-bar-track" style="overflow:visible">
          <div class="dt-bar-fill" style="width:${clamp(((ah.hasPulseBand && Number.isFinite(effValve) ? effValve : valvePct) / ah.valveZTop) * 100, 0, 100).toFixed(1)}%"></div>
          ${ah.hasPulseBand ? `<div class="dt-bar-band" style="left:${clamp((ah.pulseLow / ah.valveZTop) * 100, 0, 100).toFixed(1)}%;width:${clamp(((ah.pulseHigh - ah.pulseLow) / ah.valveZTop) * 100, 1, 100).toFixed(1)}%"></div>` : ""}
          ${ah.hasPulseBand && Number.isFinite(effValve) ? `<span class="dt-bar-marker" style="left:${clamp((effValve / ah.valveZTop) * 100, 0, 100).toFixed(1)}%"></span>` : ""}
          ${ah.hasPulseBand ? `<span class="dt-bar-now" style="left:${clamp((valvePct / ah.valveZTop) * 100, 0, 100).toFixed(1)}%"></span>` : ""}
        </div>` : ""}
        ${ah.hasPulseBand && Number.isFinite(effValve) ? `
        <div class="dt-valve-legend">
          <span><i class="lg-eff"></i>virker som ${fmt(effValve, 1)} %</span>
          <span><i class="lg-band"></i>skifter ${Math.round(ah.pulseLow)}–${Math.round(ah.pulseHigh)} %</span>
          <span><i class="lg-now"></i>lige nu ${fmt(valvePct, 0)} %</span>
        </div>` : ""}
        ${ah.hac1Level !== null ? `
        <div class="dt-hac1-steps" title="HAC1 0–10 V trin (${ah.hac1Level}/10)">
          ${Array.from({ length: 10 }, (_, i) => `<i class="${i < ah.hac1Level ? "is-on" : ""}${ah.levelWanted === i + 1 ? " is-want" : ""}"></i>`).join("")}
        </div>` : ""}
        ${(ah.valveReason || ah.controlReason) ? `<div class="dt-valve-reason">${esc(ah.valveReason || ah.controlReason)}</div>` : ""}
        ${ah.model ? `
        <div class="dt-learn-line">
          <span class="dt-learn-badge is-${ah.model.state}">${esc(ah.model.word)}${ah.model.progress !== null ? ` ${ah.model.progress}%` : ""}</span>
          <span>${esc(ah.model.text)}</span>
        </div>` : ""}
      </div>

      <div class="dt-tele-grid">
        <div class="dt-tele" data-entity-slot="water_flow">
          <small>Vand frem / retur</small>
          <strong>${fmtDegShort(ah.waterFlow, 1)} / ${fmtDegShort(ah.waterReturn, 1)}</strong>
          <em>${Number.isFinite(ah.waterDelta) ? `ΔT ${fmt(ah.waterDelta, 1)} °C · Frost ${fmtDegShort(ah.frostSensor, 1)}` : `Frostføler ${fmtDegShort(ah.frostSensor, 1)}`}</em>
        </div>
        <div class="dt-tele" data-entity-slot="afterheat_power">
          <small>Luft-løft (målt T2)</small>
          <strong>${Number.isFinite(ah.lift) ? `+${fmt(ah.lift, 1)} °C` : "—"} · ${Number.isFinite(ah.powerW) ? `${fmt(ah.powerW)} W` : "—"}</strong>
          <em>${fmtDegShort(ah.before, 1)} → ${fmtDegShort(Number.isFinite(ah.after) ? ah.after : (Number.isFinite(ah.current) ? ah.current : s.temps.supply), 1)}</em>
        </div>
        <div class="dt-tele" data-entity-slot="recovered_today">
          <small>Genvundet / Strøm i dag</small>
          <strong>${fmt(recToday, 1)} / ${fmt(elToday, 2)} kWh</strong>
          <em>${[Number.isFinite(s.recovery.recoveryFactor) ? `${fmt(s.recovery.recoveryFactor, 1)}× strømmen` : "", Number.isFinite(elToday) && Number.isFinite(ep) ? `El ~${fmtKr(elToday * ep)}` : ""].filter(Boolean).join(" · ") || "—"}</em>
        </div>
        <div class="dt-tele" data-entity-slot="afterheat_today">
          <small>Eftervarme i dag</small>
          <strong>${fmt(aftToday, 1)} kWh</strong>
          <em>${Number.isFinite(aftToday) && Number.isFinite(hp) ? `ca. ${fmtKr(aftToday * hp)} ved dagens varmepris` : "Tilført luftvarme"}</em>
        </div>
      </div>
      </div>
      </div>
    `;
    this._setHtml(slot, html);
  }

  /** Render the Air Quality panel (CO2, Humidity, PM2.5 + 48h sparklines). */
  _renderAirPanel() {
    const slot = this.shadowRoot.querySelector('[data-slot="air_panel"]');
    if (!slot) return;
    const s = this._snap;
    const a = s.air;
    const airRows = this._stats?.air || [];

    const co2Pct = clamp(((a.co2 - 400) / (1500 - 400)) * 100, 0, 100) || 0;
    const co2Mark = clamp(((a.co2Limit - 400) / (1500 - 400)) * 100, 0, 100);
    const co2Word = { good: "Frisk luft", warn: "Lidt tung luft", bad: "Tung luft", "": "—" }[a.co2Level];

    const rhPct = clamp(((a.rh - 20) / (80 - 20)) * 100, 0, 100) || 0;
    const rhMark = clamp(((a.rhLimit - 20) / (80 - 20)) * 100, 0, 100);
    const rhWord = !Number.isFinite(a.rh) ? "—" : a.rh < 30 ? "Tør luft" : { good: "Fin fugtighed", warn: "Lidt fugtigt", bad: "For fugtigt" }[a.rhLevel];

    const pmPct = clamp((a.pm25 / 50) * 100, 0, 100) || 0;
    const pmMark = clamp((15 / 50) * 100, 0, 100);

    const html = `
      <div class="dt-panel-head">
        <div>
          <h3>Luften i huset</h3>
          <p class="dt-panel-sub">Det rum med højest CO₂ eller fugt styrer anlæggets behovsregulering.</p>
        </div>
      </div>
      <div class="dt-air-list">
        <div class="dt-air-item is-${a.co2Level || "good"}" data-entity-slot="highest_co2">
          <div class="dt-air-head">
            <span class="dt-air-ico">${CARTOON_ICONS.co2}</span>
            <div><span class="dt-air-title">CO₂</span><span class="dt-air-room">${esc(a.co2Room)}</span></div>
            <strong class="dt-air-val">${Number.isFinite(a.co2) ? `${fmt(a.co2)} ppm` : "—"}</strong>
          </div>
          <div class="dt-scale"><span class="dt-scale-fill" style="width:${co2Pct.toFixed(1)}%"></span><span class="dt-scale-mark" style="left:${co2Mark.toFixed(1)}%"></span></div>
          <div class="dt-air-hint">${co2Word} · skruer op ved ${fmt(a.co2Limit)} ppm</div>
          ${renderAirSparkline(airRows, "co2", a.co2Limit, "#38bdf8", "ppm")}
        </div>

        <div class="dt-air-item is-${a.rhLevel || "good"}" data-entity-slot="highest_humidity">
          <div class="dt-air-head">
            <span class="dt-air-ico">${CARTOON_ICONS.drop}</span>
            <div><span class="dt-air-title">Fugtighed</span><span class="dt-air-room">${esc(a.rhRoom)}</span></div>
            <strong class="dt-air-val">${Number.isFinite(a.rh) ? `${fmt(a.rh, 0)} %` : "—"}</strong>
          </div>
          <div class="dt-scale"><span class="dt-scale-fill" style="width:${rhPct.toFixed(1)}%"></span><span class="dt-scale-mark" style="left:${rhMark.toFixed(1)}%"></span></div>
          <div class="dt-air-hint">${rhWord} · skruer op ved ${fmt(a.rhLimit)} %</div>
          ${renderAirSparkline(airRows, "rh", a.rhLimit, "#22c55e", "%")}
        </div>

        ${hasEntity(this._hass, s.entities.outdoor_pm25) ? `
        <div class="dt-air-item is-${a.pmLevel || "good"}" data-entity-slot="outdoor_pm25">
          <div class="dt-air-head">
            <span class="dt-air-ico">${CARTOON_ICONS.leaf}</span>
            <div><span class="dt-air-title">Partikler ude (PM2,5)</span><span class="dt-air-room">${esc(EAQI_DA[a.eaqi] || "")}</span></div>
            <strong class="dt-air-val">${Number.isFinite(a.pm25) ? `${fmt(a.pm25, 1)} µg/m³` : "—"}</strong>
          </div>
          <div class="dt-scale"><span class="dt-scale-fill" style="width:${pmPct.toFixed(1)}%"></span><span class="dt-scale-mark" style="left:${pmMark.toFixed(1)}%"></span></div>
          <div class="dt-air-hint">WHO's døgngrænse er 15 µg/m³${Number.isFinite(a.pm10) ? ` · PM10: ${fmt(a.pm10, 1)} µg/m³` : ""}</div>
        </div>` : ""}
      </div>
    `;
    this._setHtml(slot, html);
  }

  /** Render the Condition & Health tiles (including all configured `extra` items). */
  _renderConditionPanel() {
    const slot = this.shadowRoot.querySelector('[data-slot="condition_panel"]');
    if (!slot) return;
    const s = this._snap;
    const e = s.entities;
    const items = [];

    if (hasEntity(this._hass, e.diagnostics_status)) {
      const st = s.health.diagStatus;
      items.push([
        st === "ok" ? "good" : st === "alarm" || st === "error" ? "bad" : "warn",
        "Diagnose",
        st === "ok" ? "Alt i orden" : s.health.diagText || st || "—",
        e.diagnostics_status,
      ]);
    }
    if (hasEntity(this._hass, e.filter_life)) {
      const v = s.health.filter;
      items.push([v > 20 ? "good" : v > 5 ? "warn" : "bad", "Filter", `${fmt(v)} % tilbage`, e.filter_life]);
    }
    if (hasEntity(this._hass, e.frost_state)) {
      const st = s.health.frostState;
      items.push([st === "ok" ? "good" : "warn", "Frost i veksleren", st === "ok" ? "Ingen" : st || "—", e.frost_state]);
    }
    if (hasEntity(this._hass, e.bypass)) {
      items.push(["good", "Bypass", s.bypass.open ? "Åben: køler med udeluft" : "Lukket: varmen genvindes", e.bypass]);
    }
    if (hasEntity(this._hass, e.air_balance)) {
      const v = s.fans.airBalance;
      items.push([
        !Number.isFinite(v) || Math.abs(v) <= 12 ? "good" : "warn",
        "Luftbalance",
        Number.isFinite(v) ? `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v), 1)} % udsugning` : "—",
        e.air_balance,
      ]);
    }
    if (hasEntity(this._hass, e.sfp)) {
      const v = s.fans.sfp;
      items.push([v <= 1200 ? "good" : "warn", "Strøm til luften (SFP)", Number.isFinite(v) ? `${fmt(v)} W/(m³/s)` : "—", e.sfp]);
    }

    for (const x of Array.isArray(this._config.extra) ? this._config.extra : []) {
      const o = stateObj(this._hass, x.entity);
      if (!o) continue;
      const v = numOf(this._hass, x.entity);
      const u = o.attributes?.unit_of_measurement || "";
      const bad = x.ok !== undefined && o.state !== x.ok;
      const val =
        x.ok !== undefined && (x.ok_text || x.bad_text)
          ? (bad ? x.bad_text : x.ok_text) || o.state
          : Number.isFinite(v) && u
            ? `${fmt(v, x.digits ?? 0)} ${u}`
            : x.map?.[o.state] || txtOf(this._hass, x.entity) || "—";
      items.push([bad ? "warn" : "good", x.name, val, x.entity]);
    }

    if (!items.length) {
      slot.hidden = true;
      return;
    }
    slot.hidden = false;
    this._setHtml(
      slot,
      `
      <div class="dt-panel-head">
        <div>
          <h3>Anlæggets tilstand &amp; helbred</h3>
          <p class="dt-panel-sub">Tryk på enhver flise for at åbne detaljeret historik i Home Assistant.</p>
        </div>
      </div>
      <div class="dt-cond-grid">
        ${items
          .map(
            ([lv, lbl, val, id]) => `
          <div class="dt-cond-tile is-${lv}" data-entity="${esc(id)}">
            <span class="dt-cond-dot">${lv === "good" ? "✓" : lv === "bad" ? "!" : "•"}</span>
            <div><small>${esc(lbl)}</small><strong>${esc(val)}</strong></div>
          </div>`
          )
          .join("")}
      </div>`
    );
  }

  /** Render statistics-backed charts into their dedicated slots (never touches the live SVG!). */
  _renderCharts() {
    const s = this._snap;
    if (!s) return;
    const active = this._ui.activeTab || "unit";

    const skySlot = this.shadowRoot.querySelector('[data-slot="skyline"]');
    if (skySlot) this._setHtml(skySlot, renderHeroSkyline(this._stats?.days));

    if (active === "energy") {
      const usageSlot = this.shadowRoot.querySelector('[data-slot="usage"]');
      if (usageSlot) this._setHtml(usageSlot, renderUsagePanel(this._stats, s, this._ui));

      const monthsSlot = this.shadowRoot.querySelector('[data-slot="months_panel"]');
      if (monthsSlot) this._setHtml(monthsSlot, renderMonthsPanel(this._stats?.months, s.recovery.heatPrice, s.recovery.elPrice));
    }

    if (active === "air") {
      const tempsSlot = this.shadowRoot.querySelector('[data-slot="temps_panel"]');
      if (tempsSlot) this._setHtml(tempsSlot, renderTempsChart(this._stats?.temps, s.temps));
    }
  }

  _renderModal() {
    const backdrop = this.shadowRoot.querySelector('[data-el="modal_backdrop"]');
    const box = this.shadowRoot.querySelector('[data-el="modal_box"]');
    if (!backdrop || !box) return;
    if (!this._ui.modal) {
      backdrop.hidden = true;
      return;
    }
    const s = this._snap;
    const e = s.entities;
    backdrop.hidden = false;

    if (this._ui.modal === "standby") {
      box.innerHTML = `
        <h4>Sluk anlæg midlertidigt</h4>
        <p>Vælg hvor længe ventilationen skal være på pause. Du kan altid trykke på et trin for at tænde igen.</p>
        <div class="dt-modal-list">
          ${STANDBY_CHOICES.map(
            ([opt, lbl, hint]) => `
            <button type="button" class="dt-btn dt-modal-opt${s.controls.standbySelected === opt ? " is-danger is-active" : ""}" data-act="standby-pick" data-val="${esc(opt)}">
              <span>${esc(lbl)}</span><small>${esc(hint)}</small>
            </button>`
          ).join("")}
          ${s.controls.standbyActive
            ? `<button type="button" class="dt-btn is-green is-active" data-act="standby-pick" data-val="Tændt">Tænd anlægget igen</button>`
            : ""}
        </div>
        <div class="dt-modal-foot"><button type="button" class="dt-btn" data-act="close-modal">Luk</button></div>`;
    } else if (this._ui.modal === "cool") {
      box.innerHTML = `
        <h4>Aktiv Køl</h4>
        <p>Åbner bypass og øger luftskiftet for at køle huset ned med køligere udeluft.</p>
        <div class="dt-modal-list">
          ${COOL_CHOICES.map(([k, lbl]) => {
            const blocked = !hasEntity(this._hass, e[k]) || coolBlocked(s.afterheat.lock, stateObj(this._hass, e[k])?.state);
            return `<button type="button" class="dt-btn dt-modal-opt" data-act="cool-pick" data-val="${k}" ${blocked ? "disabled" : ""}>
              <span>${esc(lbl)}</span><small>${blocked ? FROST_LOCK_BLOCKED : "Bypass åben og boost"}</small>
            </button>`;
          }).join("")}
          ${s.controls.coolActive && hasEntity(this._hass, e.cool_stop)
            ? `<button type="button" class="dt-btn is-danger is-active" data-act="cool-stop">Stop køl</button>`
            : ""}
        </div>
        <div class="dt-modal-foot"><button type="button" class="dt-btn" data-act="close-modal">Luk</button></div>`;
    }
  }

  _toast(msg) {
    const el = this.shadowRoot.querySelector('[data-el="toast"]');
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("is-show"), 2600);
  }

  async _call(domain, service, entityId, data = {}, okMsg = "") {
    if (!this._hass || !entityId) return false;
    this._ui.busy = true;
    this._renderControls();
    try {
      await this._hass.callService(domain, service, { entity_id: entityId, ...data });
      if (okMsg) this._toast(okMsg);
      return true;
    } catch (err) {
      this._toast(`Fejl: ${err?.message || "kunne ikke sende kommando"}`);
      return false;
    } finally {
      this._ui.busy = false;
      this._renderControls();
      this._renderThermostat();
    }
  }

  /** Interactive pointer drag on the circular thermostat dial. */
  _onPointerDown(ev) {
    const dial = ev.target.closest?.('[data-el="dial_wrap"]');
    if (!dial) return;
    this._draggingDial = true;
    this._updateDialFromEvent(ev, dial);
  }

  _onPointerMove(ev) {
    if (!this._draggingDial) return;
    const dial = this.shadowRoot.querySelector('[data-el="dial_wrap"]');
    if (dial) this._updateDialFromEvent(ev, dial);
  }

  _onPointerUp() {
    this._draggingDial = false;
  }

  _updateDialFromEvent(ev, dial) {
    const ah = this._snap?.afterheat;
    if (!ah || !ah.climateEntity) return;
    const rect = dial.getBoundingClientRect();
    const dx = ev.clientX - (rect.left + rect.width / 2);
    const dy = ev.clientY - (rect.top + rect.height / 2);
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    // Map [150..360, 0..30] onto 0..240 deg sweep
    let rel = deg - 150;
    if (rel < -60) rel += 360;
    const frac = clamp(rel / 240, 0, 1);
    const raw = AFTERHEAT_MIN + frac * (AFTERHEAT_MAX - AFTERHEAT_MIN);
    const next = clampSetpoint(snap(raw, ah.step), ah.lock);
    if (this._ui.thermoDraft !== next) {
      this._ui.thermoDraft = next;
      this._renderThermostat();
    }
  }

  async _onClick(ev) {
    const backdrop = this.shadowRoot.querySelector('[data-el="modal_backdrop"]');
    if (ev.target === backdrop) {
      this._ui.modal = null;
      this._renderModal();
      return;
    }

    const actBtn = ev.target.closest?.("[data-act]");
    if (actBtn) {
      ev.stopPropagation();
      const act = actBtn.dataset.act;
      const val = actBtn.dataset.val;
      const s = this._snap;
      const e = s?.entities || {};
      if (!s) return;

      if (act === "switch-tab") {
        this._ui.activeTab = val || "unit";
        this._renderNavDeck();
        this._syncActivePane();
        return;
      }
      if (act === "toggle-xray") {
        this._ui.xray = !this._ui.xray;
        clearTimeout(this._xrayTimer);
        if (this._ui.xray) {
          this._xrayTimer = setTimeout(() => {
            this._ui.xray = false;
            this._patchUnitSvg();
          }, 60000);
        }
        this._patchUnitSvg();
        return;
      }
      if (act === "sim-mode") {
        this._ui.simMode = this._ui.simMode === val ? null : val;
        this._patchUnitSvg();
        return;
      }
      if (act === "sim-filter") {
        this._ui.simFilter = this._ui.simFilter === null ? "warn" : this._ui.simFilter === "warn" ? "bad" : null;
        this._patchUnitSvg();
        return;
      }
      if (act === "usage-metric") {
        this._ui.usageMetric = val;
        this._renderCharts();
        return;
      }
      if (act === "usage-range") {
        this._ui.usageRange = val;
        this._renderCharts();
        return;
      }
      if (act === "close-modal") {
        this._ui.modal = null;
        this._renderModal();
        return;
      }
      if (act === "open-standby") {
        this._ui.modal = "standby";
        this._renderModal();
        return;
      }
      if (act === "open-cool") {
        this._ui.modal = "cool";
        this._renderModal();
        return;
      }

      if (act === "mode") {
        await this._call("select", "select_option", e.mode_control, { option: val }, `Drift sat til ${MODE_LABELS[val] || val}`);
        return;
      }
      if (act === "level") {
        const lvl = Number(val);
        if (s.controls.standbyActive && e.standby_control) {
          await this._call("select", "select_option", e.standby_control, { option: "Tændt" });
        }
        const isManual = s.controls.modeSelected === "manual" || !hasEntity(this._hass, e.auto_normal);
        if (isManual && e.level_control) {
          await this._call("select", "select_option", e.level_control, { option: String(lvl) }, `Ventilation sat til trin ${lvl}`);
        } else if (e.auto_normal) {
          await this._call("number", "set_value", e.auto_normal, { value: lvl }, `Normaltrin sat til ${lvl}`);
        }
        return;
      }
      if (act === "boost") {
        await this._call("button", "press", e[`boost_${val}`], {}, `Hurtig boost ${val} min startet`);
        return;
      }
      if (act === "boost-stop") {
        await this._call("button", "press", e.boost_stop, {}, "Hurtig boost stoppet");
        return;
      }
      if (act === "bypass") {
        const isSwitch = e.bypass_control?.startsWith("switch.");
        await this._call(
          isSwitch ? "switch" : "select",
          isSwitch ? (val === "on" ? "turn_on" : "turn_off") : "select_option",
          e.bypass_control,
          isSwitch ? {} : { option: val },
          val === "on" ? "Bypass åbnes" : "Bypass sat til Auto"
        );
        return;
      }
      if (act === "fireplace") {
        await this._call("select", "select_option", e.fireplace_control, { option: val }, val === "Slukket" ? "Pejsefunktion stoppet" : `Pejsefunktion startet (${val})`);
        return;
      }
      if (act === "bonfire") {
        await this._call("select", "select_option", e.bonfire_control, { option: val }, val === "Slukket" ? "Bål-tilstand stoppet" : `Bål-tilstand startet (${val})`);
        return;
      }
      if (act === "cooling") {
        await this._call("switch", val === "on" ? "turn_on" : "turn_off", e.cooling_control, {}, val === "on" ? "Frikøling aktiveret" : "Frikøling slået fra");
        return;
      }
      if (act === "standby-pick") {
        this._ui.modal = null;
        this._renderModal();
        await this._call("select", "select_option", e.standby_control, { option: val }, val === "Tændt" ? "Anlægget er tændt igen" : `Anlæg slukket (${val})`);
        return;
      }
      if (act === "cool-pick") {
        this._ui.modal = null;
        this._renderModal();
        await this._call("button", "press", e[val], {}, "Aktiv køl startet");
        return;
      }
      if (act === "cool-stop") {
        this._ui.modal = null;
        this._renderModal();
        await this._call("button", "press", e.cool_stop, {}, "Aktiv køl stoppet");
        return;
      }

      // Thermostat buttons
      const ah = s.afterheat;
      const cur = this._ui.thermoDraft !== null ? this._ui.thermoDraft : (ah.isOff ? "off" : (ah.target ?? ah.lock.floor));
      if (act === "thermo-down") {
        this._ui.thermoDraft = stepDown(cur, ah.lock, ah.step);
        this._renderThermostat();
        return;
      }
      if (act === "thermo-up") {
        this._ui.thermoDraft = stepUp(cur, ah.lock, ah.step);
        this._renderThermostat();
        return;
      }
      if (act === "thermo-power") {
        if (ah.lock.locked) {
          this._toast(FROST_LOCK_NOTE);
          return;
        }
        this._ui.thermoDraft = cur === "off" ? (ah.target ?? 20) : "off";
        this._renderThermostat();
        return;
      }
      if (act === "thermo-cancel") {
        this._ui.thermoDraft = null;
        this._renderThermostat();
        return;
      }
      if (act === "thermo-apply") {
        const draft = this._ui.thermoDraft;
        const refusal = frostRefusal(draft, ah.lock);
        if (refusal) {
          this._toast(refusal);
          return;
        }
        const ok =
          draft === "off"
            ? await this._call("climate", "set_hvac_mode", ah.climateEntity, { hvac_mode: "off" }, "Eftervarme slukket")
            : await this._call("climate", "set_temperature", ah.climateEntity, { temperature: draft }, `Eftervarme sat til ${fmt(draft, ah.step === 0.5 ? 1 : 0)} °C`);
        if (ok) {
          this._ui.thermoDraft = null;
          this._renderThermostat();
        }
        return;
      }
      return;
    }

    // Open Home Assistant more-info dialog when tapping any clickable sensor/tile/SVG pill
    const entityEl = ev.target.closest?.("[data-entity], [data-entity-slot]");
    if (entityEl && this._snap) {
      let id = entityEl.dataset.entity;
      if (!id && entityEl.dataset.entitySlot) {
        const slotKey = entityEl.dataset.entitySlot;
        id = slotKey === "afterheat_valve"
          ? this._snap.afterheat.valveEntity || this._snap.entities.afterheat_active
          : this._snap.entities[slotKey];
      }
      if (id && hasEntity(this._hass, id)) {
        this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
      }
    }
  }
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, HaDanthermStudioCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD_TAG,
  name: "HA Dantherm Studio Card (V2)",
  description: "Over-engineered cartoon-illustreret Dantherm V2-side med animeret cutaway-anlæg, eftervarme-termostat, grafer og fuld styring",
  preview: true,
});

console.info(`%c HA-DANTHERM-STUDIO-CARD %c v${VERSION} `, "color:#09101d;background:#38bdf8;font-weight:900", "color:#38bdf8;background:#09101d");
