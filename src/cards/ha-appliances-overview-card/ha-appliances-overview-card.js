// ha-appliances-overview-card.js — Top cockpit hero card for appliances with total live load,
// animated quick-status chips that scroll to individual machine cards, and WashData health summary.
import { autoEntry, setHtml } from "../../shared/entry-auto.js";
import { editorConfigChanged } from "../../shared/editor-config.js";
import {
  esc,
  formatKr,
  formatPower,
  resolveApplianceState,
  washDataBridge,
} from "../ha-appliances-card/appliances-model.js";
import { renderMiniMachineSvg } from "../ha-appliances-card/appliances-svg.js";
import { APPLIANCES_STUDIO_CSS } from "../ha-appliances-card/appliances-style.js";
import { fireMoreInfo, syncThemeAttr } from "../ha-appliances-card/appliances-actions.js";

const CARD_TAG = "ha-appliances-overview-card";
const EDITOR_TAG = "ha-appliances-overview-card-editor";

function findMachineCardInDom(anchor, root = document, depth = 0) {
  if (!root || depth > 14) return null;
  const hit = root.querySelector?.(`[data-machine-anchor="${CSS.escape(anchor)}"]`);
  if (hit) return hit;
  const nodes = root.querySelectorAll?.("*") || [];
  for (const el of nodes) {
    if (el.shadowRoot) {
      const found = findMachineCardInDom(anchor, el.shadowRoot, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

class HaAppliancesOverviewCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._models = [];
    this._uid = Math.random().toString(36).slice(2, 8);
    this._unsubWs = null;
    this._wired = false;
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig() {
    return {
      title: "Hvidevarer Studio",
      subtitle: "Live overblik & WashData",
      show_health: true,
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
      subtitle: config.subtitle ?? "WashData live-overblik",
      show_health: config.show_health !== false,
      appliances: config.appliances,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    syncThemeAttr(this, hass);
    washDataBridge.ensureDevices(hass);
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
  }

  getCardSize() {
    return 3;
  }

  _wire() {
    if (this._wired) return;
    this._wired = true;
    this.shadowRoot.addEventListener("click", (ev) => {
      const chip = ev.target?.closest?.("[data-chip-idx]");
      if (!chip) return;
      const m = this._models[Number(chip.dataset.chipIdx)];
      if (!m) return;
      const anchor = m.rawItem?.entity || m.name;
      const targetEl = findMachineCardInDom(anchor);
      if (targetEl?.scrollIntoView) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        fireMoreInfo(this, m.rawItem?.entity || m.rawItem?.plug_power_entity);
      }
    });
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    this._wire();

    this._models = this._config.appliances.map((item) =>
      resolveApplianceState(this._hass, item, washDataBridge.getSnapshot(item))
    );

    const totalW = this._models.reduce((a, m) => a + (m.powerW > 0 ? m.powerW : 0), 0);
    const running = this._models.filter((m) => m.mode === "running");
    const done = this._models.filter((m) => m.mode === "done");
    const activeCost = running
      .filter((m) => Number.isFinite(m.estimatedCost))
      .reduce((a, m) => a + m.estimatedCost, 0);
    const totalSuggestions = this._models.reduce((a, m) => a + (m.suggestionsCount || 0), 0);
    const maintCount = this._models.filter((m) => m.maintenanceDue).length;
    const ambigCount = running.filter((m) => m.isAmbiguous).length;

    const statusLine = done.length
      ? `${done.length} maskine${done.length > 1 ? "r" : ""} klar til tømning`
      : running.length
        ? `${running.length} af ${this._models.length} maskiner kører lige nu`
        : this._config.subtitle || "Alle maskiner i standby";

    const chipsHtml = this._models
      .map((m, idx) => {
        const rightText =
          m.mode === "done"
            ? "Færdig"
            : m.mode === "running"
              ? m.endTime
                ? `Kl. ${m.endTime}`
                : formatPower(m.powerW)
              : formatPower(m.powerW);
        const subText =
          m.mode === "running"
            ? `${m.program || "Analyserer…"} · ${Math.round(m.progress)} %`
            : m.mode === "done"
              ? "Klar til tømning"
              : m.lastStartRel
                ? `Sidst ${m.lastStartRel}`
                : "Standby";
        const pct = m.mode === "done" ? 100 : m.mode === "running" ? Math.max(4, Math.round(m.progress)) : 0;
        const accent = m.mode === "done" ? "#34d399" : m.accent;

        return `<button class="ov-chip ${m.mode === "running" ? "running" : m.mode === "done" ? "done" : ""}" style="--chip-accent:${esc(accent)}" data-chip-idx="${idx}" type="button">
          <div class="ov-chip-icon">${renderMiniMachineSvg(m, `${this._uid}-${idx}`)}</div>
          <div class="ov-chip-body">
            <div class="ov-chip-row">
              <span class="ov-chip-name">${esc(m.name)}</span>
              <span class="ov-chip-right">${esc(rightText)}</span>
            </div>
            <div class="ov-chip-sub">${esc(subText)}</div>
          </div>
          ${pct > 0 ? `<div class="ov-chip-bar"><i style="width:${pct}%"></i></div>` : ""}
        </button>`;
      })
      .join("");

    const healthParts = [];
    if (ambigCount > 0) healthParts.push(`${ambigCount} tvetydigt program-match`);
    if (totalSuggestions > 0) healthParts.push(`${totalSuggestions} WashData-optimeringsforslag`);
    if (maintCount > 0) healthParts.push(`${maintCount} vedligeholdelse forfalden`);

    const healthHtml =
      this._config.show_health && healthParts.length
        ? `<div class="ov-health-strip">
            <span><strong>WashData bemærkning:</strong> ${esc(healthParts.join(" · "))}</span>
            <span style="color:var(--ap-muted)">Åbn WashData Studio på maskinkortet nedenfor</span>
          </div>`
        : "";

    const html = `<style>${APPLIANCES_STUDIO_CSS}</style>
      <section class="ap-shell ${running.length ? "is-running" : done.length ? "is-done" : ""}">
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
                  <span class="live-dot ${done.length ? "on" : running.length ? "run" : ""}"></span>
                  ${esc(statusLine)}
                </div>
              </div>
            </div>

            <div class="ov-kpis">
              <div class="ov-kpi kpi-gold">
                <span class="ov-kpi-val">${esc(formatPower(totalW))}</span>
                <span class="ov-kpi-lbl">Samlet effekt</span>
              </div>
              <div class="ov-kpi ${running.length ? "kpi-gold" : ""}">
                <span class="ov-kpi-val">${running.length}/${this._models.length}</span>
                <span class="ov-kpi-lbl">I gang</span>
              </div>
              ${done.length ? `<div class="ov-kpi kpi-ok"><span class="ov-kpi-val">${done.length}</span><span class="ov-kpi-lbl">Klar</span></div>` : ""}
              ${activeCost > 0 ? `<div class="ov-kpi"><span class="ov-kpi-val">${esc(formatKr(activeCost))}</span><span class="ov-kpi-lbl">Est. drift</span></div>` : ""}
              ${totalSuggestions > 0 ? `<div class="ov-kpi kpi-warn"><span class="ov-kpi-val">${totalSuggestions}</span><span class="ov-kpi-lbl">Forslag</span></div>` : ""}
            </div>
          </div>

          <div class="ov-chips">${chipsHtml}</div>
          ${healthHtml}
        </div>
      </section>`;

    setHtml(this.shadowRoot, html);
    this._ae?.rendered();
  }
}

class HaAppliancesOverviewCardEditor extends HTMLElement {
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
      input{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color)}
      .chk{flex-direction:row;align-items:center;gap:8px}
    </style>
    <div class="ed">
      <div class="row">
        <label>Titel<input data-k="title" value="${esc(c.title ?? "Hvidevarer")}"></label>
        <label>Undertitel<input data-k="subtitle" value="${esc(c.subtitle ?? "WashData live-overblik")}"></label>
      </div>
      <label class="chk"><input type="checkbox" data-b="show_health"${c.show_health !== false ? " checked" : ""}>Vis WashData sundheds-linje</label>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-k]").forEach((el) => {
      el.addEventListener("change", () => this._emit({ ...this._config, [el.dataset.k]: el.value }));
    });
    this.shadowRoot.querySelectorAll("[data-b]").forEach((el) => {
      el.addEventListener("change", () => this._emit({ ...this._config, [el.dataset.b]: el.checked }));
    });
  }
}

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, HaAppliancesOverviewCard);
if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, HaAppliancesOverviewCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "HA Appliances Overview Card",
    description: "Cockpit-oversigtskort til hvidevarer med samlet effekt, animerede maskin-chips og WashData sundhedsstatus.",
    preview: true,
  });
}

export { HaAppliancesOverviewCard };
