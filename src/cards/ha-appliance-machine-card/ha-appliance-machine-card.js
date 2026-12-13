// ha-appliance-machine-card.js — Bespoke single-machine studio card with animated SVG appliance,
// WashData live + reference power curve, phase timeline, match intelligence and 1-click cycle labeling.
import { autoEntry, setHtml } from "../../shared/entry-auto.js";
import { editorConfigChanged } from "../../shared/editor-config.js";
import {
  esc,
  resolveApplianceState,
  washDataBridge,
} from "../ha-appliances-card/appliances-model.js";
import { APPLIANCES_STUDIO_CSS } from "../ha-appliances-card/appliances-style.js";
import { renderMachineCardHtml, patchMachineCardDom } from "../ha-appliances-card/appliances-render.js";
import { handleApplianceInteraction, syncThemeAttr } from "../ha-appliances-card/appliances-actions.js";

const CARD_TAG = "ha-appliance-machine-card";
const EDITOR_TAG = "ha-appliance-machine-card-editor";

class HaApplianceMachineCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._models = [];
    this._ui = new Map();
    this._trace = [];
    this._uid = Math.random().toString(36).slice(2, 8);
    this._unsubWs = null;
    this._confirmTimer = null;
    this._wired = false;
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig() {
    return {
      name: "Vaskemaskine",
      subtitle: "Bryggers",
      kind: "washer",
      entity: "sensor.washer_state",
      plug_power_entity: "sensor.washer_power",
      show_chart: true,
      show_phases: true,
      show_studio: true,
    };
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Angiv mindst 'entity' (f.eks. WashData state-sensor).");
    }
    this._config = {
      show_chart: config.show_chart !== false,
      show_phases: config.show_phases !== false,
      show_studio: config.show_studio !== false,
      ...config,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    syncThemeAttr(this, hass);
    if (this._config) {
      washDataBridge.ensureDevices(hass);
      washDataBridge.ensureDetails(hass, this._config);
    }
    this._render();
  }

  connectedCallback() {
    this._unsubWs = washDataBridge.subscribe(() => this._render());
    (this._ae ||= autoEntry(this, { blocks: ".ap-shell" })).connect();
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    this._ae?.disconnect();
    if (this._unsubWs) {
      this._unsubWs();
      this._unsubWs = null;
    }
    if (this._confirmTimer) {
      clearInterval(this._confirmTimer);
      this._confirmTimer = null;
    }
  }

  getCardSize() {
    return this._config?.show_chart !== false ? 6 : 4;
  }

  _recordTrace(m) {
    if (m.mode !== "running") return [];
    const nowS = Math.floor(Date.now() / 1000);
    if (!this._trace.length || nowS - this._trace[this._trace.length - 1][0] >= 10) {
      const base = this._trace.length ? this._trace[0]._base : nowS;
      const pt = [nowS - base, m.powerW];
      pt._base = base;
      this._trace.push(pt);
      if (this._trace.length > 180) this._trace.shift();
    }
    return this._trace;
  }

  _scheduleConfirmTick() {
    if (this._confirmTimer) return;
    this._confirmTimer = setInterval(() => {
      const ui = this._ui.get(0);
      const active = ui?.confirmUntil && ui.confirmUntil > Date.now();
      if (!active && ui) ui.confirmUntil = 0;
      this._render();
      if (!active) {
        clearInterval(this._confirmTimer);
        this._confirmTimer = null;
      }
    }, 500);
  }

  _wire() {
    if (this._wired) return;
    this._wired = true;
    const handler = (event) =>
      handleApplianceInteraction({
        event,
        host: this,
        hass: this._hass,
        models: this._models,
        uiMap: this._ui,
        rerender: () => this._render(),
        scheduleConfirmTick: () => this._scheduleConfirmTick(),
      });
    this.shadowRoot.addEventListener("click", handler);
    this.shadowRoot.addEventListener("change", handler);
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    this._wire();
    const model = resolveApplianceState(this._hass, this._config, washDataBridge.getSnapshot(this._config));
    this._models = [model];

    const opts = {
      showChart: this._config.show_chart !== false,
      showPhases: this._config.show_phases !== false,
      showStudio: this._config.show_studio !== false,
      uiState: this._ui.get(0) || {},
      localTrace: this._recordTrace(model),
    };

    if (!patchMachineCardDom(this.shadowRoot, model, 0, this._uid, opts)) {
      const html = `<style>${APPLIANCES_STUDIO_CSS}</style>
        ${renderMachineCardHtml(model, 0, this._uid, opts)}`;
      setHtml(this.shadowRoot, html);
    }
    this._ae?.rendered();
  }
}

class HaApplianceMachineCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
  }

  setConfig(config) {
    this._config = { ...(config || {}) };
    this._render();
  }

  _emit(next) {
    this._config = next;
    editorConfigChanged(this, next);
  }

  _render() {
    const c = this._config || {};
    const fields = [
      ["name", "Navn", "Vaskemaskine"],
      ["subtitle", "Undertitel / rum", "Bryggers"],
      ["entity", "WashData State-entity", "sensor.washer_state"],
      ["plug_power_entity", "Effekt-sensor (W)", "sensor.washer_power"],
      ["program_entity", "Program-sensor", "sensor.washer_program"],
      ["program_select_entity", "Programvælger (select)", "select.washer_cycle_program"],
      ["progress_entity", "Fremdrift (%)", "sensor.washer_progress"],
      ["time_remaining_entity", "Tid tilbage", "sensor.washer_time_remaining"],
      ["end_time_entity", "Estimeret sluttid", "sensor.washer_end_time"],
      ["estimated_cost_entity", "Estimeret pris", "sensor.washer_estimated_cost"],
    ];

    this.shadowRoot.innerHTML = `<style>
      .ed{display:flex;flex-direction:column;gap:10px;font-family:inherit;color:var(--primary-text-color)}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600}
      input,select{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color)}
      .chk{flex-direction:row;align-items:center;gap:8px}
    </style>
    <div class="ed">
      <div class="grid">
        <label>Maskintype
          <select data-k="kind">
            <option value="washer"${c.kind === "washer" ? " selected" : ""}>Vaskemaskine</option>
            <option value="dryer"${c.kind === "dryer" ? " selected" : ""}>Tørretumbler</option>
            <option value="dishwasher"${c.kind === "dishwasher" ? " selected" : ""}>Opvaskemaskine</option>
            <option value="generic"${c.kind === "generic" ? " selected" : ""}>Generisk maskine</option>
          </select>
        </label>
        <label>Accentfarve (valgfri)<input data-k="accent" value="${esc(c.accent || "")}" placeholder="#4ea1ff"></label>
      </div>
      <div class="grid">
        ${fields.map(([k, lbl, ph]) => `<label>${esc(lbl)}<input data-k="${esc(k)}" value="${esc(c[k] || "")}" placeholder="${esc(ph)}"></label>`).join("")}
      </div>
      <div class="grid">
        <label class="chk"><input type="checkbox" data-b="show_chart"${c.show_chart !== false ? " checked" : ""}>Vis live effektkurve</label>
        <label class="chk"><input type="checkbox" data-b="show_phases"${c.show_phases !== false ? " checked" : ""}>Vis fase-tidslinje</label>
      </div>
      <label class="chk"><input type="checkbox" data-b="show_studio"${c.show_studio !== false ? " checked" : ""}>Vis WashData Studio-panel</label>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-k]").forEach((el) => {
      el.addEventListener("change", () => {
        const next = { ...this._config };
        const v = el.value.trim();
        if (v) next[el.dataset.k] = v;
        else delete next[el.dataset.k];
        this._emit(next);
      });
    });
    this.shadowRoot.querySelectorAll("[data-b]").forEach((el) => {
      el.addEventListener("change", () => {
        this._emit({ ...this._config, [el.dataset.b]: el.checked });
      });
    });
  }
}

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, HaApplianceMachineCard);
if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, HaApplianceMachineCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "HA Appliance Machine Card",
    description: "Specialdesignet maskinkort med animeret SVG-maskine, live WashData-kurve, faser og 1-kliks program-mærkning.",
    preview: true,
  });
}

export { HaApplianceMachineCard };
