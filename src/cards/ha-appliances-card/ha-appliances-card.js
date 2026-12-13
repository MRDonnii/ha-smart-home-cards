// ha-appliances-card.js — Multi-machine Appliances Studio card (backwards compatible + full WashData integration).
import { autoEntry, setHtml } from "../../shared/entry-auto.js";
import { editorConfigChanged } from "../../shared/editor-config.js";
import {
  esc,
  formatKr,
  formatPower,
  resolveApplianceState,
  washDataBridge,
} from "./appliances-model.js";
import { APPLIANCES_STUDIO_CSS } from "./appliances-style.js";
import { renderMachineCardHtml, patchMachineCardDom } from "./appliances-render.js";
import { handleApplianceInteraction, syncThemeAttr } from "./appliances-actions.js";

const CARD_TAG = "ha-appliances-card";
const EDITOR_TAG = "ha-appliances-card-editor";

class HaAppliancesCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._models = [];
    this._ui = new Map();
    this._traces = new Map();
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
      title: "Hvidevarer",
      show_header: true,
      show_chart: true,
      show_phases: true,
      show_studio: true,
      columns: 1,
      appliances: [
        { name: "Vaskemaskine", kind: "washer", entity: "sensor.washer_state", plug_power_entity: "sensor.washer_power" },
      ],
    };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.appliances) || !config.appliances.length) {
      throw new Error("Tilføj mindst én maskine under 'appliances'.");
    }
    this._config = {
      title: config.title ?? "Hvidevarer",
      subtitle: config.subtitle ?? "",
      show_header: config.show_header !== false,
      show_chart: config.show_chart !== false,
      show_phases: config.show_phases !== false,
      show_studio: config.show_studio !== false,
      columns: Number(config.columns) === 2 ? 2 : 1,
      appliances: config.appliances,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    syncThemeAttr(this, hass);
    if (this._config?.appliances?.length) {
      washDataBridge.ensureDevices(hass);
      for (const item of this._config.appliances) {
        washDataBridge.ensureDetails(hass, item);
      }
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
    return (this._config?.appliances?.length || 1) * 5;
  }

  _recordLocalTrace(idx, m) {
    if (m.mode !== "running") return [];
    const arr = this._traces.get(idx) || [];
    const nowS = Math.floor(Date.now() / 1000);
    if (!arr.length || nowS - arr[arr.length - 1][0] >= 10) {
      const base = arr.length ? arr[0]._base : nowS;
      const pt = [nowS - base, m.powerW];
      pt._base = base;
      arr.push(pt);
      if (arr.length > 180) arr.shift();
      this._traces.set(idx, arr);
    }
    return arr;
  }

  _scheduleConfirmTick() {
    if (this._confirmTimer) return;
    this._confirmTimer = setInterval(() => {
      let any = false;
      const now = Date.now();
      for (const ui of this._ui.values()) {
        if (ui.confirmUntil && ui.confirmUntil > now) any = true;
        else if (ui.confirmUntil) ui.confirmUntil = 0;
      }
      this._render();
      if (!any) {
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
    this._models = this._config.appliances.map((item) =>
      resolveApplianceState(this._hass, item, washDataBridge.getSnapshot(item))
    );

    const totalW = this._models.reduce((acc, m) => acc + (m.powerW > 0 ? m.powerW : 0), 0);
    const activeCount = this._models.filter((m) => m.mode === "running").length;
    const doneCount = this._models.filter((m) => m.mode === "done").length;
    const activeCost = this._models
      .filter((m) => m.mode === "running" && Number.isFinite(m.estimatedCost))
      .reduce((acc, m) => acc + m.estimatedCost, 0);

    const headerHtml = this._config.show_header
      ? `<header class="ap-shell" style="margin-bottom:16px">
          <div class="ov-wrap">
            <div class="ov-top">
              <div class="ov-brand">
                <div class="ov-emblem">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3.5" y="2.5" width="17" height="19" rx="3.2"/>
                    <line x1="4" y1="7.5" x2="20" y2="7.5"/>
                    <circle cx="8" cy="5" r="0.8" fill="currentColor"/>
                    <circle cx="11" cy="5" r="0.8" fill="currentColor"/>
                    <circle cx="12" cy="14.5" r="4.6"/>
                    <path d="M9.4 14.5a2.6 2.6 0 0 1 5.2 0"/>
                  </svg>
                </div>
                <div class="ov-title-group">
                  <h2 class="ov-title">${esc(this._config.title)}</h2>
                  <div class="ov-sub">
                    <span class="live-dot ${doneCount ? "on" : activeCount ? "run" : ""}"></span>
                    ${doneCount ? `${doneCount} klar til tømning` : activeCount ? `${activeCount} maskine${activeCount > 1 ? "r" : ""} i gang` : "Alle maskiner i standby"}
                  </div>
                </div>
              </div>
              <div class="ov-kpis">
                <div class="ov-kpi kpi-gold"><span class="ov-kpi-val">${esc(formatPower(totalW))}</span><span class="ov-kpi-lbl">Effekt nu</span></div>
                <div class="ov-kpi ${activeCount ? "kpi-gold" : ""}"><span class="ov-kpi-val">${activeCount}/${this._models.length}</span><span class="ov-kpi-lbl">Aktive</span></div>
                ${activeCost > 0 ? `<div class="ov-kpi"><span class="ov-kpi-val">${esc(formatKr(activeCost))}</span><span class="ov-kpi-lbl">Est. drift</span></div>` : ""}
              </div>
            </div>
          </div>
        </header>`
      : "";

    const mountedCount = this.shadowRoot.querySelectorAll("[data-mc-idx]").length;
    if (mountedCount === this._models.length) {
      const hdrSlot = this.shadowRoot.querySelector(".ap-header-slot");
      if (hdrSlot && hdrSlot._h !== headerHtml) {
        hdrSlot._h = headerHtml;
        hdrSlot.innerHTML = headerHtml;
      }
      let allPatched = true;
      for (let idx = 0; idx < this._models.length; idx += 1) {
        const m = this._models[idx];
        const ok = patchMachineCardDom(this.shadowRoot, m, idx, `${this._uid}-${idx}`, {
          showChart: this._config.show_chart,
          showPhases: this._config.show_phases,
          showStudio: this._config.show_studio,
          uiState: this._ui.get(idx) || {},
          localTrace: this._recordLocalTrace(idx, m),
        });
        if (!ok) allPatched = false;
      }
      if (allPatched) {
        this._ae?.rendered();
        return;
      }
    }

    const cardsHtml = this._models
      .map((m, idx) =>
        renderMachineCardHtml(m, idx, `${this._uid}-${idx}`, {
          showChart: this._config.show_chart,
          showPhases: this._config.show_phases,
          showStudio: this._config.show_studio,
          uiState: this._ui.get(idx) || {},
          localTrace: this._recordLocalTrace(idx, m),
        })
      )
      .join("");

    const html = `<style>${APPLIANCES_STUDIO_CSS}</style>
      <div class="ap-header-slot">${headerHtml}</div>
      <div class="ap-stack ${this._config.columns === 2 ? "cols-2" : ""}">
        ${cardsHtml}
      </div>`;

    setHtml(this.shadowRoot, html);
    this._ae?.rendered();
  }
}

class HaAppliancesCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = { appliances: [] };
  }

  setConfig(config) {
    this._config = { ...(config || {}), appliances: Array.isArray(config?.appliances) ? config.appliances : [] };
    this._render();
  }

  _emit(next) {
    this._config = next;
    editorConfigChanged(this, next);
  }

  _render() {
    const c = this._config || {};
    this.shadowRoot.innerHTML = `<style>
      .ed{display:flex;flex-direction:column;gap:12px;font-family:inherit;color:var(--primary-text-color)}
      .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600}
      input,select{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color)}
      .chk{flex-direction:row;align-items:center;gap:8px}
      .note{font-size:12px;color:var(--secondary-text-color);line-height:1.45}
    </style>
    <div class="ed">
      <div class="row">
        <label>Titel<input data-k="title" value="${esc(c.title ?? "Hvidevarer")}"></label>
        <label>Kolonner
          <select data-k="columns">
            <option value="1"${Number(c.columns) !== 2 ? " selected" : ""}>1 kolonne (Studio)</option>
            <option value="2"${Number(c.columns) === 2 ? " selected" : ""}>2 kolonner</option>
          </select>
        </label>
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" data-b="show_header"${c.show_header !== false ? " checked" : ""}>Vis top-oversigt</label>
        <label class="chk"><input type="checkbox" data-b="show_chart"${c.show_chart !== false ? " checked" : ""}>Vis live effektkurve</label>
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" data-b="show_phases"${c.show_phases !== false ? " checked" : ""}>Vis fase-tidslinje</label>
        <label class="chk"><input type="checkbox" data-b="show_studio"${c.show_studio !== false ? " checked" : ""}>Vis WashData Studio-skuffe</label>
      </div>
      <div class="note">Konfigurerede maskiner: <b>${(c.appliances || []).length}</b>. Redigér detaljerede maskin-entiteter i YAML, eller brug det dedikerede <code>custom:ha-appliance-machine-card</code> til individuelle maskinkort.</div>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-k]").forEach((el) => {
      el.addEventListener("change", () => {
        const next = { ...this._config };
        next[el.dataset.k] = el.dataset.k === "columns" ? Number(el.value) : el.value;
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

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, HaAppliancesCard);
if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, HaAppliancesCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "HA Appliances Studio Card",
    description: "Animeret hvidevarekort med fase-reaktive maskiner, live effektkurve og WashData Studio.",
    preview: true,
  });
}

export { HaAppliancesCard };
