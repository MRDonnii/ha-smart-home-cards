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

function deriveApplianceId(entityId, attrs) {
  if (attrs?.appliance_id) return String(attrs.appliance_id);
  if (attrs?.id) return String(attrs.id);
  const match = String(entityId || "").match(/^sensor\.apparat_helbred_(.+)_status$/);
  return match ? match[1] : String(entityId || "");
}

function classifyStatus(rawState) {
  const s = String(rawState ?? "").trim();
  const low = s.toLowerCase();
  if (!s || low === "unknown" || low === "unavailable") {
    return { label: "Ukendt", tone: "muted", icon: "mdi:help-circle-outline" };
  }
  if (low === "ok" || low === "normal" || low === "healthy") {
    return { label: "OK", tone: "good", icon: "mdi:check-circle-outline" };
  }
  if (low.includes("lær") || low.includes("laer") || low.includes("learn") || low.includes("calibrat")) {
    return { label: "Lærer", tone: "accent", icon: "mdi:school-outline" };
  }
  if (low.includes("dør") || low.includes("dor") || low.includes("door")) {
    return { label: "Dør på klem", tone: "warn", icon: "mdi:door-open" };
  }
  if (low.includes("starter ikke") || low.includes("not_start") || low.includes("no_start") || low.includes("fault") || low.includes("fejl") || low.includes("kritisk")) {
    return { label: "Starter ikke", tone: "danger", icon: "mdi:alert-octagon-outline" };
  }
  if (low.includes("højt") || low.includes("hoejt") || low.includes("high") || low.includes("forbrug") || low.includes("warn") || low.includes("advarsel")) {
    return { label: "Højt forbrug", tone: "warn", icon: "mdi:flash-alert-outline" };
  }
  return { label: s, tone: "warn", icon: "mdi:alert-circle-outline" };
}

class HAApparatHelbredCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAApparatHelbredCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._feedback = new Map();
  }

  static getStubConfig() {
    return {
      title: "Apparat Helbred",
      problem_entity: "binary_sensor.apparat_helbred_problem",
      total_entity: "sensor.apparat_helbred_problemer",
      auto_discover: true,
      appliances: [],
    };
  }

  static getConfigElement() {
    return document.createElement("ha-apparat-helbred-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAApparatHelbredCard.getStubConfig(),
      ...(config || {}),
      appliances: Array.isArray(config?.appliances) ? config.appliances : [],
    };
    this._sig = "";
    this._render();
  }

  _resolveAppliances(hass) {
    const list = [];
    const seen = new Set();
    const configured = Array.isArray(this._config.appliances) ? this._config.appliances : [];

    for (const entry of configured) {
      const entityId = typeof entry === "string" ? entry : entry?.status_entity || entry?.entity || "";
      if (!entityId || seen.has(entityId)) continue;
      seen.add(entityId);
      list.push({
        entityId,
        name: typeof entry === "object" ? entry.name || "" : "",
        applianceId: typeof entry === "object" ? entry.appliance_id || "" : "",
        icon: typeof entry === "object" ? entry.icon || "" : "",
      });
    }

    if (this._config.auto_discover !== false && hass?.states) {
      const discovered = Object.keys(hass.states)
        .filter((id) => /^sensor\.apparat_helbred_.+_status$/.test(id) && !seen.has(id))
        .sort((a, b) => a.localeCompare(b, "da"));
      for (const entityId of discovered) {
        seen.add(entityId);
        list.push({ entityId, name: "", applianceId: "", icon: "" });
      }
    }

    return list;
  }

  set hass(hass) {
    this._hass = hass;
    const appliances = this._resolveAppliances(hass);
    const ids = [
      this._config.problem_entity,
      this._config.total_entity,
      ...appliances.map((a) => a.entityId),
    ].filter(Boolean);
    const sig = JSON.stringify(
      ids.map((id) => {
        const s = hass?.states?.[id];
        return [
          id,
          s?.state,
          s?.last_updated,
          s?.attributes?.active_alarms?.length,
          s?.attributes?.duty_cycle_pct ?? s?.attributes?.duty_cycle,
          s?.attributes?.daily_kwh ?? s?.attributes?.kwh_per_day,
          s?.attributes?.baseline_deviation_pct ?? s?.attributes?.deviation_pct,
        ];
      }),
    );
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  _setFeedback(key, text) {
    this._feedback.set(key, text);
    this._render();
    window.setTimeout(() => {
      this._feedback.delete(key);
      this._render();
    }, 2400);
  }

  async _snooze(applianceId, entityId) {
    if (!this._hass || (!applianceId && !entityId)) return;
    const payload = { hours: 24 };
    if (applianceId) payload.appliance_id = applianceId;
    if (entityId) payload.entity_id = entityId;
    try {
      await this._hass.callService("apparat_helbred", "snooze_appliance", payload);
      this._setFeedback(`snooze:${entityId || applianceId}`, "Snoozet 24t ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _resetBaseline(applianceId, entityId) {
    if (!this._hass || (!applianceId && !entityId)) return;
    const payload = {};
    if (applianceId) payload.appliance_id = applianceId;
    if (entityId) payload.entity_id = entityId;
    try {
      await this._hass.callService("apparat_helbred", "reset_baseline", payload);
      this._setFeedback(`reset:${entityId || applianceId}`, "Nulstillet ✓");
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

  _renderAppliance(item) {
    const stateObj = this._hass?.states?.[item.entityId];
    const attrs = stateObj?.attributes || {};
    const status = classifyStatus(stateObj?.state);
    const applianceId = item.applianceId || deriveApplianceId(item.entityId, attrs);
    const displayName =
      item.name ||
      attrs.appliance_name ||
      attrs.friendly_name?.replace(/^Apparat Helbred\s*/i, "").replace(/\s*Status$/i, "") ||
      applianceId;
    const icon = item.icon || attrs.icon || "mdi:fridge-outline";

    const duty = attrs.duty_cycle_pct ?? attrs.duty_cycle;
    const dailyKwh = attrs.daily_kwh ?? attrs.kwh_per_day ?? attrs.energy_24h;
    const deviation = attrs.baseline_deviation_pct ?? attrs.deviation_pct ?? attrs.baseline_diff_pct;
    const devNum = Number(deviation);
    const devText = Number.isFinite(devNum)
      ? `${devNum > 0 ? "+" : ""}${fmtNum(devNum, 0)} %`
      : "—";
    const devTone = Number.isFinite(devNum)
      ? Math.abs(devNum) >= 35
        ? "danger"
        : Math.abs(devNum) >= 18
          ? "warn"
          : "good"
      : "muted";

    const snoozeFb = this._feedback.get(`snooze:${item.entityId || applianceId}`);
    const resetFb = this._feedback.get(`reset:${item.entityId || applianceId}`);
    const clickable = Boolean(stateObj);

    return `
      <div class="app-row tone-${status.tone}">
        <div class="app-top">
          <div class="app-title ${clickable ? "clickable" : ""}" ${clickable ? `data-more="${esc(item.entityId)}"` : ""}>
            <span class="app-icon"><ha-icon icon="${esc(icon)}"></ha-icon></span>
            <div class="app-names">
              <strong>${esc(displayName)}</strong>
              ${attrs.message || attrs.reason ? `<span class="app-note">${esc(attrs.message || attrs.reason)}</span>` : ""}
            </div>
          </div>
          <span class="badge tone-${status.tone}">
            <ha-icon icon="${status.icon}"></ha-icon>
            <span>${esc(status.label)}</span>
          </span>
        </div>

        <div class="metrics">
          <div class="metric">
            <span class="m-label">Duty cycle</span>
            <strong>${duty != null ? `${esc(fmtNum(duty, 0))} %` : "—"}</strong>
          </div>
          <div class="metric">
            <span class="m-label">Forbrug / døgn</span>
            <strong>${dailyKwh != null ? `${esc(fmtNum(dailyKwh, 2))} kWh` : "—"}</strong>
          </div>
          <div class="metric">
            <span class="m-label">Baseline-afvigelse</span>
            <strong class="dev-${devTone}">${esc(devText)}</strong>
          </div>
        </div>

        <div class="app-actions">
          <button class="act-btn ${snoozeFb ? "done" : ""}" data-snooze-id="${esc(applianceId)}" data-snooze-ent="${esc(item.entityId)}" title="Snooze alarmer for dette apparat i 24 timer">
            <ha-icon icon="${snoozeFb ? "mdi:check" : "mdi:bell-sleep-outline"}"></ha-icon>
            <span>${esc(snoozeFb || "Snooze 24t")}</span>
          </button>
          <button class="act-btn ${resetFb ? "done" : ""}" data-reset-id="${esc(applianceId)}" data-reset-ent="${esc(item.entityId)}" title="Nulstil indlært baseline for dette apparat">
            <ha-icon icon="${resetFb ? "mdi:check" : "mdi:restart"}"></ha-icon>
            <span>${esc(resetFb || "Nulstil baseline")}</span>
          </button>
        </div>
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) return;
    const problemState = this._config.problem_entity
      ? this._hass?.states?.[this._config.problem_entity]
      : undefined;
    const totalState = this._config.total_entity
      ? this._hass?.states?.[this._config.total_entity]
      : undefined;
    const activeAlarms = Array.isArray(totalState?.attributes?.active_alarms)
      ? totalState.attributes.active_alarms
      : [];
    const problemCount =
      totalState && Number.isFinite(Number(totalState.state))
        ? Number(totalState.state)
        : activeAlarms.length;
    const hasProblem = problemState?.state === "on" || problemCount > 0;
    const appliances = this._resolveAppliances(this._hass);

    const hasDanger = appliances.some((a) => {
      const s = this._hass?.states?.[a.entityId]?.state;
      return classifyStatus(s).tone === "danger";
    });
    const cardTone = hasDanger ? "danger" : hasProblem ? "warn" : "good";
    const statusText = !hasProblem
      ? "Alt OK"
      : problemCount === 1
        ? "1 problem"
        : `${problemCount} problemer`;
    const statusIcon = hasDanger
      ? "mdi:heart-broken"
      : hasProblem
        ? "mdi:heart-pulse"
        : "mdi:heart-check-outline";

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
      ha-card.warn { --tone: var(--warn); }
      ha-card.danger { --tone: var(--danger); }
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
        cursor: pointer;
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
      .count-chip {
        padding: 4px 9px;
        border: 1px solid var(--edge);
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        color: var(--muted);
        background: rgba(255, 255, 255, .03);
      }
      .alarms {
        display: grid;
        gap: 6px;
        margin-bottom: 11px;
        padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--danger) 35%, var(--edge));
        border-radius: 13px;
        background: color-mix(in srgb, var(--danger) 10%, transparent);
      }
      .alarm-head {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 800;
        color: var(--danger);
        text-transform: uppercase;
        letter-spacing: .04em;
      }
      .alarm-head ha-icon { --mdc-icon-size: 15px; }
      .alarm-item {
        font-size: 12px;
        color: var(--primary-text-color);
      }
      .list { display: grid; gap: 9px; }
      .app-row {
        --row-tone: var(--good);
        display: grid;
        gap: 9px;
        padding: 11px 12px;
        border: 1px solid color-mix(in srgb, var(--row-tone) 24%, var(--edge));
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--row-tone);
        border-radius: 14px;
        background: linear-gradient(135deg, color-mix(in srgb, var(--row-tone) 7%, transparent), transparent 60%);
      }
      .app-row.tone-accent { --row-tone: var(--accent); }
      .app-row.tone-warn { --row-tone: var(--warn); }
      .app-row.tone-danger { --row-tone: var(--danger); }
      .app-row.tone-muted { --row-tone: var(--muted); }
      .app-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .app-title {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1;
      }
      .app-title.clickable { cursor: pointer; }
      .app-icon {
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        border-radius: 9px;
        background: color-mix(in srgb, var(--row-tone) 15%, transparent);
        color: var(--row-tone);
        flex: 0 0 auto;
      }
      .app-icon ha-icon { --mdc-icon-size: 17px; }
      .app-names { min-width: 0; display: grid; gap: 1px; }
      .app-names strong {
        font-size: 13px;
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .app-note {
        font-size: 11px;
        color: var(--muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 800;
        white-space: nowrap;
        background: color-mix(in srgb, var(--row-tone) 18%, transparent);
        color: var(--row-tone);
      }
      .badge ha-icon { --mdc-icon-size: 13px; }
      .metrics {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 7px;
      }
      .metric {
        padding: 7px 9px;
        border: 1px solid var(--edge);
        border-radius: 10px;
        background: rgba(255, 255, 255, .025);
        display: grid;
        gap: 2px;
      }
      .m-label { font-size: 10px; color: var(--muted); font-weight: 700; }
      .metric strong { font-size: 12.5px; font-weight: 800; }
      .dev-good { color: var(--good); }
      .dev-warn { color: var(--warn); }
      .dev-danger { color: var(--danger); }
      .dev-muted { color: var(--muted); }
      .app-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 7px;
        flex-wrap: wrap;
      }
      .act-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border: 1px solid var(--edge);
        border-radius: 9px;
        background: rgba(255, 255, 255, .04);
        color: var(--primary-text-color);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .act-btn:hover { border-color: var(--accent); color: var(--accent); }
      .act-btn.done {
        border-color: color-mix(in srgb, var(--good) 45%, var(--edge));
        background: color-mix(in srgb, var(--good) 16%, transparent);
        color: var(--good);
      }
      .act-btn ha-icon { --mdc-icon-size: 14px; }
      .empty {
        padding: 20px 12px;
        text-align: center;
        color: var(--muted);
        font-size: 12.5px;
        border: 1px dashed var(--edge);
        border-radius: 13px;
      }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .metrics { grid-template-columns: 1fr; }
        .app-actions { justify-content: stretch; }
        .act-btn { flex: 1; justify-content: center; }
      }
    </style>
    <ha-card class="${cardTone}">
      <div class="header">
        <div class="head-left" data-more="${esc(this._config.total_entity || this._config.problem_entity || "")}">
          <span class="head-icon"><ha-icon icon="${statusIcon}"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Apparat Helbred")}</span>
          <span class="status-pill">${esc(statusText)}</span>
        </div>
        <span class="count-chip">${appliances.length} apparater</span>
      </div>

      ${activeAlarms.length ? `
        <div class="alarms">
          <div class="alarm-head"><ha-icon icon="mdi:alert"></ha-icon><span>Aktive alarmer (${activeAlarms.length})</span></div>
          ${activeAlarms.map((alarm) => {
            const text = typeof alarm === "string"
              ? alarm
              : `${alarm.appliance || alarm.name || alarm.appliance_id || "Apparat"}: ${alarm.message || alarm.status || alarm.reason || "Alarm"}`;
            return `<div class="alarm-item">• ${esc(text)}</div>`;
          }).join("")}
        </div>
      ` : ""}

      <div class="list">
        ${appliances.length
          ? appliances.map((item) => this._renderAppliance(item)).join("")
          : `<div class="empty">Ingen apparater fundet endnu. Aktivér auto-opdagelse eller tilføj apparater i editoren.</div>`}
      </div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-snooze-id]").forEach((btn) => {
      btn.addEventListener("click", () => this._snooze(btn.dataset.snoozeId, btn.dataset.snoozeEnt));
    });
    this.shadowRoot.querySelectorAll("[data-reset-id]").forEach((btn) => {
      btn.addEventListener("click", () => this._resetBaseline(btn.dataset.resetId, btn.dataset.resetEnt));
    });
  }

  getCardSize() {
    return 5;
  }
}

class HAApparatHelbredCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAApparatHelbredCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
    this._listCount = -1;
  }

  setConfig(config) {
    this._config = {
      ...HAApparatHelbredCard.getStubConfig(),
      ...(config || {}),
      appliances: Array.isArray(config?.appliances) ? structuredClone(config.appliances) : [],
    };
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
    this.shadowRoot.innerHTML = `<style>
      * { box-sizing: border-box; }
      .editor { display: grid; gap: 12px; padding: 8px 0; color: var(--primary-text-color); }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      .check { display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color); }
      .check input { width: 18px; height: 18px; }
      .section { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--divider-color); }
      .section-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .section-title { font-size: 12px; font-weight: 700; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .04em; }
      .item-box { display: grid; gap: 8px; padding: 10px; border: 1px solid var(--divider-color); border-radius: 10px; background: rgba(255, 255, 255, .02); }
      .item-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .btn {
        padding: 6px 11px; border: 1px solid var(--divider-color); border-radius: 8px;
        background: rgba(255, 255, 255, .05); color: var(--primary-text-color);
        font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .btn.danger { color: var(--error-color, #ef4444); }
      ha-entity-picker { display: block; }
      @media (max-width: 560px) { .item-row { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <label><span>Titel</span><input type="text" data-key="title" /></label>
      <label><span>Problem-sensor (binary_sensor)</span><ha-entity-picker data-entity-key="problem_entity" allow-custom-entity></ha-entity-picker></label>
      <label><span>Samlede problemer (sensor)</span><ha-entity-picker data-entity-key="total_entity" allow-custom-entity></ha-entity-picker></label>
      <label class="check"><input type="checkbox" data-bool-key="auto_discover" /><span>Auto-opdag sensor.apparat_helbred_*_status</span></label>
      <div class="section">
        <div class="section-top">
          <span class="section-title">Manuelle apparater (valgfrit)</span>
          <button type="button" class="btn" data-add-app>+ Tilføj apparat</button>
        </div>
        <div data-app-list></div>
      </div>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.key] = input.value;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.boolKey] = input.checked;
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
    this.shadowRoot.querySelector("[data-add-app]")?.addEventListener("click", () => {
      this._config.appliances = [
        ...(this._config.appliances || []),
        { name: "", status_entity: "", appliance_id: "" },
      ];
      this._rebuildList();
      this._emit();
    });
  }

  _rebuildList() {
    const host = this.shadowRoot?.querySelector("[data-app-list]");
    if (!host) return;
    const apps = Array.isArray(this._config.appliances) ? this._config.appliances : [];
    this._listCount = apps.length;
    host.innerHTML = apps.map((_, idx) => `
      <div class="item-box" data-idx="${idx}">
        <div class="item-row">
          <label><span>Visningsnavn</span><input type="text" data-app-field="name" data-idx="${idx}" placeholder="Fx Fryser" /></label>
          <label><span>Apparat-ID (valgfri)</span><input type="text" data-app-field="appliance_id" data-idx="${idx}" placeholder="Fx fryser" /></label>
        </div>
        <label><span>Status-entitet</span><ha-entity-picker data-app-entity="${idx}" allow-custom-entity></ha-entity-picker></label>
        <div><button type="button" class="btn danger" data-remove-app="${idx}">Fjern</button></div>
      </div>
    `).join("");

    host.querySelectorAll("[data-app-field]").forEach((input) => {
      const idx = Number(input.dataset.idx);
      const field = input.dataset.appField;
      input.addEventListener("change", () => {
        if (!this._config.appliances[idx] || typeof this._config.appliances[idx] === "string") {
          this._config.appliances[idx] = { status_entity: String(this._config.appliances[idx] || "") };
        }
        this._config.appliances[idx][field] = input.value;
        this._emit();
      });
    });
    host.querySelectorAll("[data-app-entity]").forEach((picker) => {
      const idx = Number(picker.dataset.appEntity);
      picker.hass = this._hass;
      picker.addEventListener("value-changed", (ev) => {
        const val = ev.detail?.value ?? "";
        if (!this._config.appliances[idx] || typeof this._config.appliances[idx] === "string") {
          this._config.appliances[idx] = { status_entity: val };
        } else {
          this._config.appliances[idx].status_entity = val;
        }
        this._emit();
      });
    });
    host.querySelectorAll("[data-remove-app]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.removeApp);
        this._config.appliances.splice(idx, 1);
        this._rebuildList();
        this._emit();
      });
    });
    this._syncListValues();
  }

  _syncListValues() {
    const host = this.shadowRoot?.querySelector("[data-app-list]");
    if (!host) return;
    const apps = Array.isArray(this._config.appliances) ? this._config.appliances : [];
    apps.forEach((raw, idx) => {
      const item = typeof raw === "string" ? { status_entity: raw } : (raw || {});
      const nameInput = host.querySelector(`[data-app-field="name"][data-idx="${idx}"]`);
      const idInput = host.querySelector(`[data-app-field="appliance_id"][data-idx="${idx}"]`);
      const picker = host.querySelector(`[data-app-entity="${idx}"]`);
      if (nameInput && document.activeElement !== nameInput) nameInput.value = item.name || "";
      if (idInput && document.activeElement !== idInput) idInput.value = item.appliance_id || "";
      if (picker) {
        picker.hass = this._hass;
        picker.value = item.status_entity || item.entity || "";
      }
    });
  }

  _sync() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      const val = this._config[input.dataset.key] ?? "";
      if (document.activeElement !== input) input.value = val;
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.checked = this._config[input.dataset.boolKey] !== false;
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.value = this._config[picker.dataset.entityKey] || "";
    });
    const apps = Array.isArray(this._config.appliances) ? this._config.appliances : [];
    if (apps.length !== this._listCount) {
      this._rebuildList();
    } else {
      this._syncListValues();
    }
  }
}

if (!customElements.get("ha-apparat-helbred-card")) {
  customElements.define("ha-apparat-helbred-card", HAApparatHelbredCard);
}
if (!customElements.get("ha-apparat-helbred-card-editor")) {
  customElements.define("ha-apparat-helbred-card-editor", HAApparatHelbredCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-apparat-helbred-card",
  name: "HA Apparat Helbred Card",
  description: "Overvågning af hårde hvidevarers helbred, duty cycle, baseline-afvigelse og 1-kliks snooze",
  preview: true,
});
console.info(
  `%c HA-APPARAT-HELBRED-CARD %c v${VERSION} `,
  "color:#fff;background:#0ea5e9;font-weight:800",
  "color:#38bdf8;background:#102030",
);
