const VERSION = "0.1.0";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

function fmtNum(value, decimals = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("da-DK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtDuration(minutes) {
  const num = Number(minutes);
  if (!Number.isFinite(num) || num <= 0) return "—";
  const rounded = Math.round(num);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return h > 0 ? `${h}t ${m}m` : `${m} min`;
}

const PHASES = [
  { key: "off", label: "Slukket", tone: "muted", icon: "mdi:fireplace-off" },
  { key: "ignition", label: "Optænding", tone: "warn", icon: "mdi:fire-alert" },
  { key: "burning", label: "Brænder", tone: "fire", icon: "mdi:fire" },
  { key: "refuel", label: "Læg brænde på", tone: "danger", icon: "mdi:pine-tree-fire" },
  { key: "cooldown", label: "Afkøling", tone: "accent", icon: "mdi:snowflake-thermometer" },
];

function resolvePhase(rawState) {
  const s = String(rawState ?? "").trim().toLowerCase();
  if (!s || s === "unknown" || s === "unavailable" || s.includes("sluk") || s === "off" || s === "idle") {
    return PHASES[0];
  }
  if (s.includes("optænd") || s.includes("optaend") || s.includes("ignit") || s.includes("start")) {
    return PHASES[1];
  }
  if (s.includes("læg") || s.includes("laeg") || s.includes("refuel") || s.includes("brænde på")) {
    return PHASES[3];
  }
  if (s.includes("afkøl") || s.includes("afkoel") || s.includes("cool")) {
    return PHASES[4];
  }
  if (s.includes("brænd") || s.includes("braend") || s.includes("burn") || s.includes("active")) {
    return PHASES[2];
  }
  return { key: "custom", label: String(rawState), tone: "fire", icon: "mdi:fire" };
}

class HABraendeovnAssistentCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HABraendeovnAssistentCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._feedback = new Map();
  }

  static getStubConfig() {
    return {
      title: "Brændeovn Assistent",
      state_entity: "sensor.braendeovn_assistent_tilstand",
      refuel_entity: "binary_sensor.braendeovn_assistent_tid_til_braende",
      heat_dist_entity: "binary_sensor.braendeovn_assistent_varmefordeling",
      auto_entity: "switch.braendeovn_assistent_auto_styring",
      reminders_entity: "switch.braendeovn_assistent_paamindelser",
      temp_entity: "",
    };
  }

  static getConfigElement() {
    return document.createElement("ha-braendeovn-assistent-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HABraendeovnAssistentCard.getStubConfig(),
      ...(config || {}),
    };
    this._sig = "";
    this._render();
  }

  _watchedIds() {
    return [
      this._config.state_entity,
      this._config.refuel_entity,
      this._config.heat_dist_entity,
      this._config.auto_entity,
      this._config.reminders_entity,
      this._config.temp_entity,
    ].filter(Boolean);
  }

  set hass(hass) {
    this._hass = hass;
    const sig = JSON.stringify(
      this._watchedIds().map((id) => {
        const s = hass?.states?.[id];
        return [id, s?.state, s?.last_updated];
      }),
    );
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  _s(id) {
    return id ? this._hass?.states?.[id] : undefined;
  }

  _setFeedback(key, text) {
    this._feedback.set(key, text);
    this._render();
    window.setTimeout(() => {
      this._feedback.delete(key);
      this._render();
    }, 2400);
  }

  async _logRefuel() {
    if (!this._hass) return;
    try {
      await this._hass.callService("braendeovn_assistent", "log_refuel", {});
      this._setFeedback("refuel", "Logget ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _stopSession() {
    if (!this._hass) return;
    try {
      await this._hass.callService("braendeovn_assistent", "stop_session", {});
      this._setFeedback("stop", "Afsluttet ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _toggleEntity(entityId) {
    if (!this._hass || !entityId) return;
    try {
      await this._hass.callService("homeassistant", "toggle", { entity_id: entityId });
    } catch (_) {
      // Ignorér fejl
    }
  }

  _moreInfo(entityId) {
    if (!entityId || !this._hass?.states?.[entityId]) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _render() {
    if (!this.shadowRoot) return;
    const stateObj = this._s(this._config.state_entity);
    const attrs = stateObj?.attributes || {};
    const phase = resolvePhase(stateObj?.state);
    const refuelState = this._s(this._config.refuel_entity);
    const heatDistState = this._s(this._config.heat_dist_entity);
    const autoState = this._s(this._config.auto_entity);
    const remState = this._s(this._config.reminders_entity);
    const tempState = this._s(this._config.temp_entity);

    const refuelOn = refuelState?.state === "on" || phase.key === "refuel";
    const heatDistOn = heatDistState?.state === "on";
    const autoOn = autoState?.state === "on";
    const remOn = remState?.state === "on";

    const rate =
      attrs.temp_rate_c_per_h ??
      attrs.rate_c_per_hour ??
      attrs.temp_rise_rate ??
      attrs.temperature_rate;
    const peakTemp = attrs.peak_temp ?? attrs.max_temp ?? attrs.peak_temperature;
    const duration =
      attrs.duration_minutes ?? attrs.session_duration_minutes ?? attrs.duration;
    const currentTemp =
      tempState && Number.isFinite(Number(tempState.state))
        ? Number(tempState.state)
        : attrs.current_temp ?? attrs.temperature;

    const rateNum = Number(rate);
    const rateText = Number.isFinite(rateNum)
      ? `${rateNum > 0 ? "+" : ""}${fmtNum(rateNum, 1)} °C/t`
      : "—";

    const refuelFb = this._feedback.get("refuel");
    const stopFb = this._feedback.get("stop");

    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --good: var(--dashboard-success, var(--success-color, #22c55e));
        --warn: var(--dashboard-warning, var(--warning-color, #f59e0b));
        --fire: #f97316;
        --danger: var(--dashboard-danger, var(--error-color, #ef4444));
        --muted: var(--secondary-text-color, #8b99aa);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111820)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(127, 145, 165, .22)));
      }
      * { box-sizing: border-box; }
      button { font: inherit; color: inherit; }
      ha-card {
        --tone: var(--muted);
        overflow: hidden;
        padding: 16px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--tone);
        border-radius: 20px;
        background:
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--tone) 15%, transparent), transparent 36%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      ha-card.tone-warn { --tone: var(--warn); }
      ha-card.tone-fire { --tone: var(--fire); }
      ha-card.tone-danger { --tone: var(--danger); }
      ha-card.tone-accent { --tone: var(--accent); }
      .header {
        display: flex; align-items: center; justify-content: space-between;
        gap: 10px; flex-wrap: wrap; margin-bottom: 12px;
      }
      .head-left { display: flex; align-items: center; gap: 9px; min-width: 0; cursor: pointer; }
      .head-icon {
        display: grid; place-items: center; width: 34px; height: 34px; border-radius: 11px;
        background: color-mix(in srgb, var(--tone) 16%, transparent); color: var(--tone);
        flex: 0 0 auto;
      }
      .head-icon ha-icon { --mdc-icon-size: 20px; }
      .title { font-size: 16px; font-weight: 800; }
      .phase-pill {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
        background: color-mix(in srgb, var(--tone) 18%, transparent); color: var(--tone);
      }
      .phase-pill ha-icon { --mdc-icon-size: 15px; }
      .stepper {
        display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 5px; margin-bottom: 12px;
      }
      .step {
        padding: 5px 4px; border-radius: 9px; text-align: center;
        font-size: 10px; font-weight: 700; color: var(--muted);
        border: 1px solid var(--edge); background: rgba(255, 255, 255, .02);
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .step.active {
        border-color: color-mix(in srgb, var(--tone) 48%, var(--edge));
        background: color-mix(in srgb, var(--tone) 18%, transparent);
        color: var(--tone);
        font-weight: 900;
      }
      .kpis {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
        gap: 8px;
        margin-bottom: 11px;
      }
      .kpi {
        padding: 9px 10px; border: 1px solid var(--edge); border-radius: 12px;
        background: rgba(255, 255, 255, .025); display: grid; gap: 3px;
      }
      .kpi span { font-size: 10px; color: var(--muted); font-weight: 700; }
      .kpi strong { font-size: 14px; font-weight: 900; }
      .indicators {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px; margin-bottom: 11px;
      }
      .ind {
        display: flex; align-items: center; gap: 8px;
        padding: 9px 11px; border: 1px solid var(--edge); border-radius: 12px;
        background: rgba(255, 255, 255, .025); font-size: 12px; font-weight: 700;
        color: var(--muted); cursor: pointer;
      }
      .ind ha-icon { --mdc-icon-size: 18px; flex: 0 0 auto; }
      .ind.refuel-on {
        border-color: color-mix(in srgb, var(--danger) 48%, var(--edge));
        background: color-mix(in srgb, var(--danger) 14%, transparent);
        color: var(--danger);
      }
      .ind.heat-on {
        border-color: color-mix(in srgb, var(--good) 45%, var(--edge));
        background: color-mix(in srgb, var(--good) 14%, transparent);
        color: var(--good);
      }
      .toggles {
        display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;
      }
      .tog-btn {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 6px 11px; border: 1px solid var(--edge); border-radius: 999px;
        background: rgba(255, 255, 255, .03); color: var(--muted);
        font-size: 11px; font-weight: 800; cursor: pointer;
      }
      .tog-btn.on {
        border-color: color-mix(in srgb, var(--accent) 42%, var(--edge));
        background: color-mix(in srgb, var(--accent) 15%, transparent);
        color: var(--accent);
      }
      .tog-btn ha-icon { --mdc-icon-size: 14px; }
      .actions {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
      }
      .act-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        min-height: 40px; padding: 8px 12px; border-radius: 12px;
        border: 1px solid var(--edge); font-size: 12px; font-weight: 800;
        cursor: pointer; white-space: nowrap;
      }
      .act-btn.primary {
        border-color: color-mix(in srgb, var(--fire) 48%, var(--edge));
        background: color-mix(in srgb, var(--fire) 18%, transparent);
        color: var(--fire);
      }
      .act-btn.stop {
        border-color: color-mix(in srgb, var(--muted) 35%, var(--edge));
        background: rgba(255, 255, 255, .04);
        color: var(--primary-text-color);
      }
      .act-btn.done {
        border-color: color-mix(in srgb, var(--good) 48%, var(--edge));
        background: color-mix(in srgb, var(--good) 16%, transparent);
        color: var(--good);
      }
      .act-btn ha-icon { --mdc-icon-size: 16px; }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .stepper { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .indicators, .actions { grid-template-columns: 1fr; }
      }
    </style>
    <ha-card class="tone-${phase.tone}">
      <div class="header">
        <div class="head-left" data-more="${esc(this._config.state_entity || "")}">
          <span class="head-icon"><ha-icon icon="${phase.icon}"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Brændeovn Assistent")}</span>
        </div>
        <span class="phase-pill">
          <ha-icon icon="${phase.icon}"></ha-icon>
          <span>${esc(phase.label)}</span>
        </span>
      </div>

      <div class="stepper">
        ${PHASES.map((p) => `<span class="step ${phase.key === p.key ? "active" : ""}">${esc(p.label)}</span>`).join("")}
      </div>

      <div class="kpis">
        <div class="kpi">
          <span>Temp.stigning</span>
          <strong>${esc(rateText)}</strong>
        </div>
        <div class="kpi">
          <span>Toptemperatur</span>
          <strong>${peakTemp != null ? `${esc(fmtNum(peakTemp, 1))} °C` : "—"}</strong>
        </div>
        <div class="kpi">
          <span>Varighed</span>
          <strong>${esc(fmtDuration(duration))}</strong>
        </div>
        ${currentTemp != null ? `
          <div class="kpi">
            <span>Aktuel temp.</span>
            <strong>${esc(fmtNum(currentTemp, 1))} °C</strong>
          </div>
        ` : ""}
      </div>

      <div class="indicators">
        <div class="ind ${refuelOn ? "refuel-on" : ""}" data-more="${esc(this._config.refuel_entity || "")}">
          <ha-icon icon="${refuelOn ? "mdi:pine-tree-fire" : "mdi:wood-outline"}"></ha-icon>
          <span>Tid til brænde: ${refuelOn ? "Ja" : "Nej"}</span>
        </div>
        <div class="ind ${heatDistOn ? "heat-on" : ""}" data-more="${esc(this._config.heat_dist_entity || "")}">
          <ha-icon icon="${heatDistOn ? "mdi:fan" : "mdi:fan-off"}"></ha-icon>
          <span>Varmefordeling: ${heatDistOn ? "Aktiv" : "Slukket"}</span>
        </div>
      </div>

      ${(autoState || remState) ? `
        <div class="toggles">
          ${autoState ? `
            <button class="tog-btn ${autoOn ? "on" : ""}" data-toggle="${esc(this._config.auto_entity)}">
              <ha-icon icon="${autoOn ? "mdi:auto-fix" : "mdi:auto-fix-off"}"></ha-icon>
              <span>Auto-styring: ${autoOn ? "Til" : "Fra"}</span>
            </button>
          ` : ""}
          ${remState ? `
            <button class="tog-btn ${remOn ? "on" : ""}" data-toggle="${esc(this._config.reminders_entity)}">
              <ha-icon icon="${remOn ? "mdi:bell-ring-outline" : "mdi:bell-off-outline"}"></ha-icon>
              <span>Påmindelser: ${remOn ? "Til" : "Fra"}</span>
            </button>
          ` : ""}
        </div>
      ` : ""}

      <div class="actions">
        <button class="act-btn primary ${refuelFb ? "done" : ""}" data-refuel>
          <ha-icon icon="${refuelFb ? "mdi:check" : "mdi:fire-circle"}"></ha-icon>
          <span>${esc(refuelFb || "Lagt brænde på")}</span>
        </button>
        <button class="act-btn stop ${stopFb ? "done" : ""}" data-stop>
          <ha-icon icon="${stopFb ? "mdi:check" : "mdi:stop-circle-outline"}"></ha-icon>
          <span>${esc(stopFb || "Afslut fyring")}</span>
        </button>
      </div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => this._toggleEntity(btn.dataset.toggle));
    });
    this.shadowRoot.querySelector("[data-refuel]")?.addEventListener("click", () => this._logRefuel());
    this.shadowRoot.querySelector("[data-stop]")?.addEventListener("click", () => this._stopSession());
  }

  getCardSize() {
    return 5;
  }
}

class HABraendeovnAssistentCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HABraendeovnAssistentCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HABraendeovnAssistentCard.getStubConfig(), ...(config || {}) };
    if (!this._built) this._build();
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot?.querySelectorAll("ha-entity-picker").forEach((el) => {
      el.hass = hass;
    });
  }

  _emit() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: structuredClone(this._config) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _build() {
    if (!this.shadowRoot) return;
    this._built = true;
    const fields = [
      ["state_entity", "Tilstand / fase (sensor)"],
      ["refuel_entity", "Tid til brænde (binary_sensor)"],
      ["heat_dist_entity", "Varmefordeling (binary_sensor)"],
      ["auto_entity", "Auto-styring (switch)"],
      ["reminders_entity", "Påmindelser (switch)"],
      ["temp_entity", "Aktuel temperatur (valgfri sensor)"],
    ];
    this.shadowRoot.innerHTML = `<style>
      * { box-sizing: border-box; }
      .editor { display: grid; gap: 11px; padding: 8px 0; color: var(--primary-text-color); }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      ha-entity-picker { display: block; }
    </style>
    <div class="editor">
      <label><span>Titel</span><input type="text" data-key="title" /></label>
      ${fields.map(([key, label]) => `
        <label><span>${label}</span><ha-entity-picker data-entity-key="${key}" allow-custom-entity></ha-entity-picker></label>
      `).join("")}
    </div>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.key] = input.value;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.addEventListener("value-changed", (ev) => {
        const val = ev.detail?.value ?? "";
        if (this._config[picker.dataset.entityKey] !== val) {
          this._config[picker.dataset.entityKey] = val;
          this._emit();
        }
      });
    });
  }

  _sync() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      const val = this._config[input.dataset.key] ?? "";
      if (document.activeElement !== input) input.value = val;
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.value = this._config[picker.dataset.entityKey] || "";
    });
  }
}

if (!customElements.get("ha-braendeovn-assistent-card")) {
  customElements.define("ha-braendeovn-assistent-card", HABraendeovnAssistentCard);
}
if (!customElements.get("ha-braendeovn-assistent-card-editor")) {
  customElements.define("ha-braendeovn-assistent-card-editor", HABraendeovnAssistentCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-braendeovn-assistent-card",
  name: "HA Brændeovn Assistent Card",
  description: "Overblik over fyringstilstand, temperaturstigning, varmefordeling og hurtig brænde-logning",
  preview: true,
});
console.info(
  `%c HA-BRAENDEOVN-ASSISTENT-CARD %c v${VERSION} `,
  "color:#fff;background:#ea580c;font-weight:800",
  "color:#fb923c;background:#102030",
);
