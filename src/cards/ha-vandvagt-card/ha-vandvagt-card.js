const VERSION = "0.1.0";

const STATUS_META = {
  ok: { label: "Alt OK", tone: "good", icon: "mdi:water-check" },
  paused: { label: "Pauset", tone: "accent", icon: "mdi:pause-circle-outline" },
  warning: { label: "Advarsel", tone: "warning", icon: "mdi:water-alert-outline" },
  leak: { label: "Lækage!", tone: "danger", icon: "mdi:water-alert" },
  valve_closed: { label: "Ventil lukket", tone: "danger", icon: "mdi:valve-closed" },
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

function fmtNum(raw, decimals = 1) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("da-DK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function fmtUntil(iso) {
  if (!iso || typeof iso !== "string") return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
}

class HAVandvagtCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAVandvagtCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
  }

  static getStubConfig() {
    return {
      title: "Vandvagt",
      status_entity: "sensor.vandvagt_status",
      leak_entity: "binary_sensor.vandvagt_leak",
      abnormal_flow_entity: "binary_sensor.vandvagt_abnormal_flow",
      night_usage_binary_entity: "binary_sensor.vandvagt_night_usage",
      continuous_flow_entity: "sensor.vandvagt_continuous_flow",
      night_usage_entity: "sensor.vandvagt_night_usage",
      leak_rate_entity: "sensor.vandvagt_estimated_leak_rate",
      pause_entity: "switch.vandvagt_pause",
      auto_shutoff_entity: "switch.vandvagt_auto_shutoff",
      reset_entity: "button.vandvagt_reset_alarm",
    };
  }

  static getConfigElement() {
    return document.createElement("ha-vandvagt-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAVandvagtCard.getStubConfig(),
      ...(config || {}),
    };
    this._sig = "";
    this._render();
  }

  _watchedIds() {
    return [
      this._config.status_entity,
      this._config.leak_entity,
      this._config.abnormal_flow_entity,
      this._config.night_usage_binary_entity,
      this._config.continuous_flow_entity,
      this._config.night_usage_entity,
      this._config.leak_rate_entity,
      this._config.pause_entity,
      this._config.auto_shutoff_entity,
      this._config.reset_entity,
    ].filter(Boolean);
  }

  set hass(hass) {
    this._hass = hass;
    const sig = JSON.stringify(
      this._watchedIds().map((id) => {
        const s = hass?.states?.[id];
        return [id, s?.state, s?.last_updated, s?.attributes?.reason, s?.attributes?.pause_until];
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

  _toggle(entityId) {
    if (!this._hass || !entityId) return;
    this._hass.callService("homeassistant", "toggle", { entity_id: entityId });
  }

  _pressReset() {
    if (!this._hass) return;
    if (this._config.reset_entity) {
      this._hass.callService("button", "press", { entity_id: this._config.reset_entity });
    } else {
      this._hass.callService("vandvagt", "reset_alarm", {});
    }
  }

  _render() {
    if (!this.shadowRoot) return;
    const statusObj = this._s(this._config.status_entity);
    const leakObj = this._s(this._config.leak_entity);
    const flowBinObj = this._s(this._config.abnormal_flow_entity);
    const nightBinObj = this._s(this._config.night_usage_binary_entity);
    const contObj = this._s(this._config.continuous_flow_entity);
    const nightObj = this._s(this._config.night_usage_entity);
    const rateObj = this._s(this._config.leak_rate_entity);
    const pauseObj = this._s(this._config.pause_entity);
    const shutoffObj = this._s(this._config.auto_shutoff_entity);

    const rawStatus = String(statusObj?.state || (leakObj?.state === "on" ? "leak" : "ok")).toLowerCase();
    const meta = STATUS_META[rawStatus] || {
      label: statusObj?.state || "Ukendt",
      tone: "accent",
      icon: "mdi:water-outline",
    };

    const attrs = statusObj?.attributes || {};
    const pauseUntil = fmtUntil(attrs.pause_until);
    const reason =
      attrs.reason ||
      (rawStatus === "paused" && pauseUntil ? `Overvågning sat på pause til kl. ${pauseUntil}` : "") ||
      (rawStatus === "ok" ? "Ingen tegn på lækage eller unormalt vandforbrug" : "");

    const isPaused = pauseObj?.state === "on" || rawStatus === "paused";
    const isAutoShutoff = shutoffObj?.state === "on";
    const needsReset = ["warning", "leak", "valve_closed"].includes(rawStatus) || leakObj?.state === "on";

    const flags = [
      {
        label: "Lækage",
        on: leakObj?.state === "on",
        tone: "danger",
        icon: "mdi:water-alert",
        entity: this._config.leak_entity,
      },
      {
        label: "Unormalt flow",
        on: flowBinObj?.state === "on",
        tone: "warning",
        icon: "mdi:waves",
        entity: this._config.abnormal_flow_entity,
      },
      {
        label: "Natforbrug",
        on: nightBinObj?.state === "on",
        tone: "warning",
        icon: "mdi:weather-night",
        entity: this._config.night_usage_binary_entity,
      },
    ];

    const nightWindow = nightObj?.attributes?.night_window || "";
    const dailyLiters = rateObj?.attributes?.daily_liters;

    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --good: var(--dashboard-success, var(--success-color, #22c55e));
        --warn: var(--dashboard-warning, var(--warning-color, #f59e0b));
        --danger: var(--dashboard-danger, var(--error-color, #ef4444));
        --muted: var(--secondary-text-color, #8b99aa);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111820)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(127, 145, 165, .22)));
      }
      * { box-sizing: border-box; }
      button { font: inherit; color: inherit; }
      ha-card {
        --tone: var(--good);
        overflow: hidden;
        padding: 16px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--tone);
        border-radius: 20px;
        background:
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--tone) 14%, transparent), transparent 36%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      ha-card.accent { --tone: var(--accent); }
      ha-card.warning { --tone: var(--warn); }
      ha-card.danger { --tone: var(--danger); }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
      }
      .head-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        cursor: pointer;
      }
      .head-icon {
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: color-mix(in srgb, var(--tone) 17%, transparent);
        color: var(--tone);
        flex: 0 0 auto;
      }
      .head-icon ha-icon { --mdc-icon-size: 22px; }
      .head-copy { min-width: 0; display: grid; gap: 2px; }
      .head-copy strong { font-size: 16px; font-weight: 800; }
      .head-copy span {
        font-size: 11.5px;
        color: var(--muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .status-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 11px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--tone) 18%, transparent);
        color: var(--tone);
        font-size: 11.5px;
        font-weight: 900;
        white-space: nowrap;
      }
      .flags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }
      .flag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 9px;
        border: 1px solid var(--edge);
        border-radius: 999px;
        background: rgba(255, 255, 255, .03);
        color: var(--muted);
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .flag ha-icon { --mdc-icon-size: 13px; }
      .flag.on.danger {
        border-color: color-mix(in srgb, var(--danger) 42%, var(--edge));
        background: color-mix(in srgb, var(--danger) 16%, transparent);
        color: var(--danger);
      }
      .flag.on.warning {
        border-color: color-mix(in srgb, var(--warn) 42%, var(--edge));
        background: color-mix(in srgb, var(--warn) 16%, transparent);
        color: var(--warn);
      }
      .metrics {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin-bottom: 12px;
      }
      .metric {
        display: grid;
        gap: 3px;
        padding: 10px 11px;
        border: 1px solid var(--edge);
        border-radius: 14px;
        background: rgba(255, 255, 255, .03);
        text-align: left;
        cursor: pointer;
      }
      .metric:hover { border-color: color-mix(in srgb, var(--accent) 45%, var(--edge)); }
      .metric-head {
        display: flex;
        align-items: center;
        gap: 5px;
        color: var(--muted);
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: .04em;
      }
      .metric-head ha-icon { --mdc-icon-size: 14px; color: var(--accent); }
      .metric-val { font-size: 19px; font-weight: 900; line-height: 1.1; }
      .metric-val small { font-size: 11px; font-weight: 700; color: var(--muted); margin-left: 2px; }
      .metric-sub { font-size: 10px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .actions {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .act-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 38px;
        padding: 7px 10px;
        border: 1px solid var(--edge);
        border-radius: 12px;
        background: rgba(255, 255, 255, .035);
        color: var(--primary-text-color);
        font-size: 11.5px;
        font-weight: 800;
        cursor: pointer;
        text-align: center;
      }
      .act-btn:hover { border-color: color-mix(in srgb, var(--accent) 45%, var(--edge)); }
      .act-btn ha-icon { --mdc-icon-size: 16px; flex: 0 0 auto; }
      .act-btn.active {
        border-color: color-mix(in srgb, var(--accent) 45%, var(--edge));
        background: color-mix(in srgb, var(--accent) 16%, transparent);
        color: var(--accent);
      }
      .act-btn.good-on {
        border-color: color-mix(in srgb, var(--good) 45%, var(--edge));
        background: color-mix(in srgb, var(--good) 15%, transparent);
        color: var(--good);
      }
      .act-btn.alert {
        border-color: color-mix(in srgb, var(--danger) 50%, var(--edge));
        background: color-mix(in srgb, var(--danger) 18%, transparent);
        color: var(--danger);
      }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .metrics, .actions { grid-template-columns: 1fr; }
      }
    </style>
    <ha-card class="${meta.tone}">
      <div class="header">
        <div class="head-left" data-more="${esc(this._config.status_entity)}">
          <span class="head-icon"><ha-icon icon="${meta.icon}"></ha-icon></span>
          <div class="head-copy">
            <strong>${esc(this._config.title || "Vandvagt")}</strong>
            <span>${esc(reason)}</span>
          </div>
        </div>
        <span class="status-pill">${esc(meta.label)}</span>
      </div>

      <div class="flags">
        ${flags.map((f) => `
          <button class="flag ${f.on ? `on ${f.tone}` : ""}" data-more="${esc(f.entity)}">
            <ha-icon icon="${f.icon}"></ha-icon>
            <span>${f.label}: ${f.on ? "Aktiv" : "OK"}</span>
          </button>
        `).join("")}
      </div>

      <div class="metrics">
        <button class="metric" data-more="${esc(this._config.continuous_flow_entity)}">
          <span class="metric-head"><ha-icon icon="mdi:timer-outline"></ha-icon>Kontinuerligt</span>
          <span class="metric-val">${esc(fmtNum(contObj?.state, 0))}<small>min</small></span>
          <span class="metric-sub">Løbende flow</span>
        </button>
        <button class="metric" data-more="${esc(this._config.night_usage_entity)}">
          <span class="metric-head"><ha-icon icon="mdi:weather-night"></ha-icon>Natforbrug</span>
          <span class="metric-val">${esc(fmtNum(nightObj?.state, 1))}<small>L</small></span>
          <span class="metric-sub">${esc(nightWindow ? `Vindue ${nightWindow}` : "Natperiode")}</span>
        </button>
        <button class="metric" data-more="${esc(this._config.leak_rate_entity)}">
          <span class="metric-head"><ha-icon icon="mdi:water-pump"></ha-icon>Lækagerate</span>
          <span class="metric-val">${esc(fmtNum(rateObj?.state, 1))}<small>L/h</small></span>
          <span class="metric-sub">${dailyLiters != null ? `I dag: ${esc(fmtNum(dailyLiters, 0))} L` : "Estimeret rate"}</span>
        </button>
      </div>

      <div class="actions">
        <button class="act-btn ${isPaused ? "active" : ""}" data-toggle="${esc(this._config.pause_entity)}">
          <ha-icon icon="${isPaused ? "mdi:play-circle-outline" : "mdi:sprinkler-variant"}"></ha-icon>
          <span>${isPaused ? "Genoptag" : "Pause / Havevanding"}</span>
        </button>
        <button class="act-btn ${isAutoShutoff ? "good-on" : ""}" data-toggle="${esc(this._config.auto_shutoff_entity)}">
          <ha-icon icon="${isAutoShutoff ? "mdi:valve-closed" : "mdi:valve-open"}"></ha-icon>
          <span>Auto-luk: ${isAutoShutoff ? "Til" : "Fra"}</span>
        </button>
        <button class="act-btn ${needsReset ? "alert" : ""}" data-reset>
          <ha-icon icon="mdi:restore-alert"></ha-icon>
          <span>Nulstil alarm</span>
        </button>
      </div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => this._toggle(btn.dataset.toggle));
    });
    this.shadowRoot.querySelector("[data-reset]")?.addEventListener("click", () => this._pressReset());
  }

  getCardSize() {
    return 4;
  }
}

class HAVandvagtCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAVandvagtCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HAVandvagtCard.getStubConfig(), ...(config || {}) };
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
    const entityFields = [
      ["status_entity", "Status-sensor"],
      ["leak_entity", "Lækage (binary_sensor)"],
      ["abnormal_flow_entity", "Unormalt flow (binary_sensor)"],
      ["night_usage_binary_entity", "Natforbrug-alarm (binary_sensor)"],
      ["continuous_flow_entity", "Kontinuerligt flow (sensor)"],
      ["night_usage_entity", "Natforbrug (sensor)"],
      ["leak_rate_entity", "Estimeret lækagerate (sensor)"],
      ["pause_entity", "Pause / Havevanding (switch)"],
      ["auto_shutoff_entity", "Auto-luk ventil (switch)"],
      ["reset_entity", "Nulstil alarm (button)"],
    ];

    this.shadowRoot.innerHTML = `<style>
      * { box-sizing: border-box; }
      .editor { display: grid; gap: 11px; padding: 8px 0; color: var(--primary-text-color); }
      .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      ha-entity-picker { display: block; }
      @media (max-width: 600px) { .grid { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <label><span>Titel</span><input type="text" data-key="title" /></label>
      <div class="grid">
        ${entityFields.map(([key, label]) => `
          <label><span>${label}</span><ha-entity-picker data-entity-key="${key}" allow-custom-entity></ha-entity-picker></label>
        `).join("")}
      </div>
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

if (!customElements.get("ha-vandvagt-card")) {
  customElements.define("ha-vandvagt-card", HAVandvagtCard);
}
if (!customElements.get("ha-vandvagt-card-editor")) {
  customElements.define("ha-vandvagt-card-editor", HAVandvagtCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-vandvagt-card",
  name: "HA Vandvagt Card",
  description: "Sikkerhedsstatus, nøgletal og hurtigknapper til Vandvagt lækageovervågning",
  preview: true,
});
console.info(
  `%c HA-VANDVAGT-CARD %c v${VERSION} `,
  "color:#fff;background:#0284c7;font-weight:800",
  "color:#38bdf8;background:#102030",
);
