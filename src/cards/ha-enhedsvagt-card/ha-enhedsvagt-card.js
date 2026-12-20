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

function formatUntil(iso) {
  if (!iso || typeof iso !== "string") return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("da-DK", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

class HAEnhedsvagtCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAEnhedsvagtCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._tab = "battery";
    this._scanning = false;
  }

  static getStubConfig() {
    return {
      title: "Enhedsvagt",
      problem_entity: "binary_sensor.enhedsvagt_problem",
      total_entity: "sensor.enhedsvagt_problemer",
      battery_entity: "sensor.enhedsvagt_batteriadvarsler",
      silent_entity: "sensor.enhedsvagt_tavse_sensorer",
      radar_entity: "sensor.enhedsvagt_fastlaaste_radarer",
    };
  }

  static getConfigElement() {
    return document.createElement("ha-enhedsvagt-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAEnhedsvagtCard.getStubConfig(),
      ...(config || {}),
    };
    this._sig = "";
    this._render();
  }

  _watchedIds() {
    return [
      this._config.problem_entity,
      this._config.total_entity,
      this._config.battery_entity,
      this._config.silent_entity,
      this._config.radar_entity,
    ].filter(Boolean);
  }

  set hass(hass) {
    this._hass = hass;
    const sig = JSON.stringify(
      this._watchedIds().map((id) => {
        const s = hass?.states?.[id];
        return [
          id,
          s?.state,
          s?.last_updated,
          s?.attributes?.last_scan,
          s?.attributes?.snoozed_count,
          s?.attributes?.items?.length,
        ];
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

  async _scanNow() {
    if (!this._hass || this._scanning) return;
    this._scanning = true;
    this._render();
    try {
      await this._hass.callService("enhedsvagt", "scan_now", {});
    } catch (_) {
      // Ignorér fejl
    } finally {
      window.setTimeout(() => {
        this._scanning = false;
        this._render();
      }, 900);
    }
  }

  async _snooze(entityId, hours) {
    if (!this._hass || !entityId) return;
    try {
      await this._hass.callService("enhedsvagt", "snooze_entity", {
        entity_id: entityId,
        hours,
      });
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

  _friendlyName(entityId) {
    return this._hass?.states?.[entityId]?.attributes?.friendly_name || entityId;
  }

  _renderItem(item) {
    const sev = item.severity === "critical" ? "critical" : "warning";
    const badgeLabel = sev === "critical" ? "Kritisk" : "Advarsel";
    const valueText =
      item.value != null
        ? `${item.value}${item.unit ? ` ${item.unit}` : ""}`
        : item.age_hours != null
          ? `${item.age_hours} t`
          : "";
    const clickable = Boolean(this._hass?.states?.[item.entity_id]);

    return `
      <div class="issue-row ${sev}">
        <div class="issue-info ${clickable ? "clickable" : ""}" ${clickable ? `data-more="${esc(item.entity_id)}"` : ""}>
          <div class="issue-top">
            <span class="sev-badge ${sev}">${badgeLabel}</span>
            <strong class="issue-name">${esc(item.name || item.entity_id)}</strong>
            ${valueText ? `<span class="issue-val">${esc(valueText)}</span>` : ""}
          </div>
          <div class="issue-msg">${esc(item.message || item.reason || "")}</div>
        </div>
        <button class="snooze-btn" data-snooze="${esc(item.entity_id)}" title="Udsæt advarsler for denne enhed i 24 timer">
          <ha-icon icon="mdi:bell-sleep-outline"></ha-icon>
          <span>Snooze 24t</span>
        </button>
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) return;
    const problemState = this._s(this._config.problem_entity);
    const totalState = this._s(this._config.total_entity);
    const batteryState = this._s(this._config.battery_entity);
    const silentState = this._s(this._config.silent_entity);
    const radarState = this._s(this._config.radar_entity);

    const batteryItems = Array.isArray(batteryState?.attributes?.items) ? batteryState.attributes.items : [];
    const silentItems = Array.isArray(silentState?.attributes?.items) ? silentState.attributes.items : [];
    const radarItems = Array.isArray(radarState?.attributes?.items) ? radarState.attributes.items : [];

    const totalCount =
      totalState && Number.isFinite(Number(totalState.state))
        ? Number(totalState.state)
        : batteryItems.length + silentItems.length + radarItems.length;
    const criticalCount = Number(totalState?.attributes?.critical_count || 0);
    const paused = Boolean(totalState?.attributes?.paused);
    const hasProblem = problemState?.state === "on" || totalCount > 0;

    const statusTone = paused
      ? "muted"
      : criticalCount > 0
        ? "critical"
        : hasProblem
          ? "warning"
          : "good";
    const statusText = paused
      ? "Pauset"
      : !hasProblem
        ? "Alt OK"
        : totalCount === 1
          ? "1 problem"
          : `${totalCount} problemer`;
    const statusIcon = paused
      ? "mdi:shield-off-outline"
      : !hasProblem
        ? "mdi:shield-check"
        : criticalCount > 0
          ? "mdi:shield-alert"
          : "mdi:shield-alert-outline";

    const tabs = [
      { id: "battery", label: "Batteri", icon: "mdi:battery-alert-variant-outline", items: batteryItems },
      { id: "silent", label: "Tavse sensorer", icon: "mdi:lan-disconnect", items: silentItems },
      { id: "radar", label: "Radarer", icon: "mdi:motion-sensor-off", items: radarItems },
    ];
    const currentTab = tabs.find((t) => t.id === this._tab) || tabs[0];

    const snoozedRaw = totalState?.attributes?.snoozed_entities;
    const snoozedEntries =
      snoozedRaw && typeof snoozedRaw === "object" ? Object.entries(snoozedRaw) : [];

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
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--tone) 13%, transparent), transparent 34%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      ha-card.warning { --tone: var(--warn); }
      ha-card.critical { --tone: var(--danger); }
      ha-card.muted { --tone: var(--muted); }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .head-left {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
      }
      .head-icon {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        background: color-mix(in srgb, var(--tone) 16%, transparent);
        color: var(--tone);
        flex: 0 0 auto;
      }
      .head-icon ha-icon { --mdc-icon-size: 20px; }
      .title { font-size: 16px; font-weight: 800; }
      .status-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 800;
        background: color-mix(in srgb, var(--tone) 18%, transparent);
        color: var(--tone);
      }
      .scan-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 6px 11px;
        border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--edge));
        border-radius: 999px;
        background: color-mix(in srgb, var(--accent) 12%, transparent);
        color: var(--accent);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
      }
      .scan-btn:hover { filter: brightness(1.1); }
      .scan-btn ha-icon { --mdc-icon-size: 15px; }
      .scan-btn.spinning ha-icon { animation: spin 1s linear infinite; }
      .tabs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        margin-bottom: 11px;
        padding: 4px;
        border: 1px solid var(--edge);
        border-radius: 14px;
        background: rgba(0, 0, 0, .12);
      }
      .tab {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: 36px;
        padding: 6px 8px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--muted);
        font-size: 11.5px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      .tab ha-icon { --mdc-icon-size: 15px; flex: 0 0 auto; }
      .tab.active {
        background: color-mix(in srgb, var(--accent) 16%, transparent);
        color: var(--primary-text-color);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
      }
      .tab-count {
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 900;
        background: rgba(255, 255, 255, .08);
        color: var(--muted);
      }
      .tab-count.has {
        background: color-mix(in srgb, var(--warn) 22%, transparent);
        color: var(--warn);
      }
      .tab-count.crit {
        background: color-mix(in srgb, var(--danger) 22%, transparent);
        color: var(--danger);
      }
      .list { display: grid; gap: 8px; }
      .issue-row {
        --row-tone: var(--warn);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--row-tone) 26%, var(--edge));
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--row-tone);
        border-radius: 13px;
        background: linear-gradient(135deg, color-mix(in srgb, var(--row-tone) 8%, transparent), transparent 60%);
      }
      .issue-row.critical { --row-tone: var(--danger); }
      .issue-info { min-width: 0; flex: 1; display: grid; gap: 3px; }
      .issue-info.clickable { cursor: pointer; }
      .issue-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .sev-badge {
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: .04em;
        background: color-mix(in srgb, var(--row-tone) 20%, transparent);
        color: var(--row-tone);
      }
      .issue-name {
        font-size: 12.5px;
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .issue-val {
        margin-left: auto;
        font-size: 11px;
        font-weight: 800;
        color: var(--row-tone);
      }
      .issue-msg {
        font-size: 11px;
        color: var(--muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .snooze-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 6px 10px;
        border: 1px solid var(--edge);
        border-radius: 10px;
        background: rgba(255, 255, 255, .04);
        color: var(--primary-text-color);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        flex: 0 0 auto;
      }
      .snooze-btn:hover {
        border-color: var(--accent);
        color: var(--accent);
      }
      .snooze-btn ha-icon { --mdc-icon-size: 14px; }
      .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 18px 12px;
        border: 1px dashed var(--edge);
        border-radius: 13px;
        color: var(--good);
        font-size: 12.5px;
        font-weight: 700;
      }
      .empty ha-icon { --mdc-icon-size: 18px; }
      .snoozed-section {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid var(--edge);
      }
      .section-head {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
        color: var(--muted);
        font-size: 10.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: .06em;
      }
      .section-head ha-icon { --mdc-icon-size: 14px; }
      .snoozed-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border: 1px solid var(--edge);
        border-radius: 11px;
        background: rgba(255, 255, 255, .025);
        font-size: 11.5px;
      }
      .snoozed-meta { min-width: 0; display: grid; gap: 2px; }
      .snoozed-meta strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
      .snoozed-meta span { color: var(--muted); font-size: 10.5px; }
      .unsnooze-btn {
        padding: 5px 9px;
        border: 1px solid color-mix(in srgb, var(--warn) 38%, var(--edge));
        border-radius: 9px;
        background: color-mix(in srgb, var(--warn) 12%, transparent);
        color: var(--warn);
        font-size: 10.5px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .tabs { grid-template-columns: 1fr; }
        .issue-row { flex-direction: column; align-items: stretch; }
        .snooze-btn { justify-content: center; }
      }
    </style>
    <ha-card class="${statusTone}">
      <div class="header">
        <div class="head-left">
          <span class="head-icon"><ha-icon icon="${statusIcon}"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Enhedsvagt")}</span>
          <span class="status-pill">${esc(statusText)}</span>
        </div>
        <button class="scan-btn ${this._scanning ? "spinning" : ""}" data-scan>
          <ha-icon icon="mdi:radar"></ha-icon>
          <span>Scan nu</span>
        </button>
      </div>

      <div class="tabs">
        ${tabs.map((t) => {
          const hasCrit = t.items.some((i) => i.severity === "critical");
          const countClass = hasCrit ? "crit" : t.items.length > 0 ? "has" : "";
          return `
            <button class="tab ${currentTab.id === t.id ? "active" : ""}" data-tab="${t.id}">
              <ha-icon icon="${t.icon}"></ha-icon>
              <span>${t.label}</span>
              <span class="tab-count ${countClass}">${t.items.length}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="list">
        ${currentTab.items.length
          ? currentTab.items.map((item) => this._renderItem(item)).join("")
          : `<div class="empty"><ha-icon icon="mdi:check-circle-outline"></ha-icon><span>Ingen problemer i ${esc(currentTab.label.toLowerCase())}</span></div>`}
      </div>

      ${snoozedEntries.length ? `
        <div class="snoozed-section">
          <div class="section-head"><ha-icon icon="mdi:bell-sleep"></ha-icon><span>Snoozede enheder (${snoozedEntries.length})</span></div>
          <div class="list">
            ${snoozedEntries.map(([entityId, until]) => `
              <div class="snoozed-row">
                <div class="snoozed-meta">
                  <strong>${esc(this._friendlyName(entityId))}</strong>
                  <span>Udløber ${esc(formatUntil(until))}</span>
                </div>
                <button class="unsnooze-btn" data-unsnooze="${esc(entityId)}">Ophæv snooze</button>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </ha-card>`;

    this.shadowRoot.querySelector("[data-scan]")?.addEventListener("click", () => this._scanNow());
    this.shadowRoot.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._tab = btn.dataset.tab;
        this._render();
      });
    });
    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-snooze]").forEach((btn) => {
      btn.addEventListener("click", () => this._snooze(btn.dataset.snooze, 24));
    });
    this.shadowRoot.querySelectorAll("[data-unsnooze]").forEach((btn) => {
      btn.addEventListener("click", () => this._snooze(btn.dataset.unsnooze, 0));
    });
  }

  getCardSize() {
    return 5;
  }
}

class HAEnhedsvagtCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAEnhedsvagtCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HAEnhedsvagtCard.getStubConfig(), ...(config || {}) };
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
      ["problem_entity", "Problem-sensor (binary_sensor)"],
      ["total_entity", "Samlede problemer (sensor)"],
      ["battery_entity", "Batteriadvarsler (sensor)"],
      ["silent_entity", "Tavse sensorer (sensor)"],
      ["radar_entity", "Fastlåste radarer (sensor)"],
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
      ${entityFields.map(([key, label]) => `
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

if (!customElements.get("ha-enhedsvagt-card")) {
  customElements.define("ha-enhedsvagt-card", HAEnhedsvagtCard);
}
if (!customElements.get("ha-enhedsvagt-card-editor")) {
  customElements.define("ha-enhedsvagt-card-editor", HAEnhedsvagtCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-enhedsvagt-card",
  name: "HA Enhedsvagt Card",
  description: "Overvågning af batterier, tavse sensorer og presence-radarer med direkte snooze",
  preview: true,
});
console.info(
  `%c HA-ENHEDSVAGT-CARD %c v${VERSION} `,
  "color:#fff;background:#0ea5e9;font-weight:800",
  "color:#38bdf8;background:#102030",
);
