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

function fmtWindowTime(win) {
  if (!win) return "—";
  if (typeof win === "string") return win;
  const start = win.start_time || win.start || "";
  const end = win.end_time || win.end || "";
  const fmtIso = (v) => {
    const s = String(v);
    const m = s.match(/(\d{2}:\d{2})/);
    return m ? m[1] : s;
  };
  if (start && end) return `${fmtIso(start)}–${fmtIso(end)}`;
  if (start) return fmtIso(start);
  if (win.label) return String(win.label);
  return "—";
}

class HASpidslastVagtCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HASpidslastVagtCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._restoredFeedback = false;
  }

  static getStubConfig() {
    return {
      title: "Spidslast Vagt",
      status_entity: "sensor.spidslast_vagt_status",
      utilization_entity: "sensor.spidslast_vagt_effekt_udnyttelse",
      peak_entity: "binary_sensor.spidslast_vagt_spidslast",
      cooking_peak_entity: "binary_sensor.spidslast_vagt_kogespids",
      paused_entity: "binary_sensor.spidslast_vagt_belastning_pauset",
      cheapest_window_entity: "sensor.spidslast_vagt_billigste_vindue_2t",
      jobs_entity: "sensor.spidslast_vagt_planlagte_jobs",
      auto_entity: "switch.spidslast_vagt_auto_styring",
      override_entity: "switch.spidslast_vagt_tilsidesaettelse",
    };
  }

  static getConfigElement() {
    return document.createElement("ha-spidslast-vagt-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HASpidslastVagtCard.getStubConfig(),
      ...(config || {}),
    };
    this._sig = "";
    this._render();
  }

  _watchedIds() {
    return [
      this._config.status_entity,
      this._config.utilization_entity,
      this._config.peak_entity,
      this._config.cooking_peak_entity,
      this._config.paused_entity,
      this._config.cheapest_window_entity,
      "sensor.spidslast_vagt_billigste_vindue_1t",
      "sensor.spidslast_vagt_billigste_vindue_2t",
      "sensor.spidslast_vagt_billigste_vindue_3t",
      "sensor.spidslast_vagt_billigste_vindue_4t",
      this._config.jobs_entity,
      this._config.auto_entity,
      this._config.override_entity,
    ].filter(Boolean);
  }

  set hass(hass) {
    this._hass = hass;
    const sig = JSON.stringify(
      this._watchedIds().map((id) => {
        const s = hass?.states?.[id];
        return [id, s?.state, s?.last_updated, s?.attributes?.jobs?.length];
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

  async _toggleEntity(entityId) {
    if (!this._hass || !entityId) return;
    try {
      await this._hass.callService("homeassistant", "toggle", { entity_id: entityId });
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _restoreAll() {
    if (!this._hass) return;
    try {
      await this._hass.callService("spidslast_vagt", "restore_all", {});
      this._restoredFeedback = true;
      this._render();
      window.setTimeout(() => {
        this._restoredFeedback = false;
        this._render();
      }, 2400);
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

  _resolveWindows() {
    const baseState = this._s(this._config.cheapest_window_entity);
    const statusState = this._s(this._config.status_entity);
    const attrWindows =
      baseState?.attributes?.windows || statusState?.attributes?.windows || {};

    return [1, 2, 3, 4].map((hours) => {
      const entId = `sensor.spidslast_vagt_billigste_vindue_${hours}t`;
      const ent = this._s(entId) || (hours === 2 ? baseState : undefined);
      const fromAttr =
        attrWindows[`${hours}t`] ||
        attrWindows[`${hours}h`] ||
        attrWindows[String(hours)] ||
        baseState?.attributes?.[`window_${hours}h`];
      const time = ent && ent.state && ent.state !== "unknown" && ent.state !== "unavailable"
        ? fmtWindowTime(ent.attributes?.start_time ? ent.attributes : ent.state)
        : fmtWindowTime(fromAttr);
      const avgPrice =
        ent?.attributes?.avg_price ??
        ent?.attributes?.price ??
        fromAttr?.avg_price ??
        fromAttr?.price;
      return {
        hours,
        entityId: ent ? entId : this._config.cheapest_window_entity,
        time,
        avgPrice,
        highlight: hours === 2,
      };
    });
  }

  _render() {
    if (!this.shadowRoot) return;
    const statusState = this._s(this._config.status_entity);
    const utilState = this._s(this._config.utilization_entity);
    const peakState = this._s(this._config.peak_entity);
    const cookState = this._s(this._config.cooking_peak_entity);
    const pausedState = this._s(this._config.paused_entity);
    const jobsState = this._s(this._config.jobs_entity);
    const autoState = this._s(this._config.auto_entity);
    const overrideState = this._s(this._config.override_entity);

    const statusAttrs = statusState?.attributes || {};
    const utilAttrs = utilState?.attributes || {};
    const utilNum = Number(utilState?.state ?? statusAttrs.utilization_pct ?? 0);
    const pct = Number.isFinite(utilNum) ? Math.min(100, Math.max(0, Math.round(utilNum))) : 0;

    const isPeak = peakState?.state === "on" || Boolean(statusAttrs.is_peak);
    const isCooking = cookState?.state === "on" || Boolean(statusAttrs.is_cooking_peak);
    const isPaused = pausedState?.state === "on" || Boolean(statusAttrs.load_paused);

    const cardTone =
      isPeak || pct >= 90
        ? "danger"
        : isCooking || isPaused || pct >= 70
          ? "warn"
          : "good";
    const statusLabel =
      statusState?.state && statusState.state !== "unknown" && statusState.state !== "unavailable"
        ? statusState.state
        : isPeak
          ? "Spidslast"
          : "Normal";

    const currentPower =
      utilAttrs.current_kw != null
        ? `${fmtNum(utilAttrs.current_kw, 2)} kW`
        : utilAttrs.current_w != null
          ? `${fmtNum(utilAttrs.current_w, 0)} W`
          : "";
    const limitPower =
      utilAttrs.limit_kw != null
        ? `${fmtNum(utilAttrs.limit_kw, 1)} kW`
        : utilAttrs.limit_w != null
          ? `${fmtNum(utilAttrs.limit_w, 0)} W`
          : "";

    const windows = this._resolveWindows();
    const jobs = Array.isArray(jobsState?.attributes?.jobs)
      ? jobsState.attributes.jobs
      : Array.isArray(statusAttrs.scheduled_jobs)
        ? statusAttrs.scheduled_jobs
        : [];
    const autoOn = autoState?.state === "on";
    const overrideOn = overrideState?.state === "on";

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
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--tone) 14%, transparent), transparent 35%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      ha-card.warn { --tone: var(--warn); }
      ha-card.danger { --tone: var(--danger); }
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
      .status-pill {
        padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800;
        background: color-mix(in srgb, var(--tone) 18%, transparent); color: var(--tone);
      }
      .gauge-box {
        padding: 11px 12px; margin-bottom: 11px;
        border: 1px solid var(--edge); border-radius: 14px;
        background: rgba(255, 255, 255, .025);
        display: grid; gap: 7px; cursor: pointer;
      }
      .gauge-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
      .gauge-label { font-size: 11px; font-weight: 700; color: var(--muted); }
      .gauge-val { font-size: 20px; font-weight: 900; color: var(--tone); }
      .gauge-sub { font-size: 11px; color: var(--muted); }
      .bar-track { height: 10px; border-radius: 999px; overflow: hidden; background: rgba(255, 255, 255, .08); }
      .bar-fill { height: 100%; border-radius: 999px; background: var(--tone); transition: width .25s ease; }
      .badges {
        display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 12px;
      }
      .flag {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 5px 10px; border: 1px solid var(--edge); border-radius: 999px;
        background: rgba(255, 255, 255, .03); color: var(--muted);
        font-size: 11px; font-weight: 800; cursor: pointer;
      }
      .flag ha-icon { --mdc-icon-size: 14px; }
      .flag.danger {
        border-color: color-mix(in srgb, var(--danger) 45%, var(--edge));
        background: color-mix(in srgb, var(--danger) 16%, transparent);
        color: var(--danger);
      }
      .flag.warn {
        border-color: color-mix(in srgb, var(--warn) 45%, var(--edge));
        background: color-mix(in srgb, var(--warn) 16%, transparent);
        color: var(--warn);
      }
      .section-title {
        display: flex; align-items: center; gap: 6px; margin-bottom: 7px;
        font-size: 10.5px; font-weight: 800; text-transform: uppercase;
        letter-spacing: .05em; color: var(--muted);
      }
      .section-title ha-icon { --mdc-icon-size: 14px; color: var(--accent); }
      .windows {
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 7px; margin-bottom: 12px;
      }
      .win-tile {
        padding: 8px 7px; border: 1px solid var(--edge); border-radius: 12px;
        background: rgba(255, 255, 255, .025); text-align: center;
        display: grid; gap: 2px; cursor: pointer;
      }
      .win-tile.hl {
        border-color: color-mix(in srgb, var(--accent) 42%, var(--edge));
        background: color-mix(in srgb, var(--accent) 10%, transparent);
      }
      .win-h { font-size: 10px; font-weight: 800; color: var(--accent); }
      .win-t { font-size: 11.5px; font-weight: 800; white-space: nowrap; }
      .win-p { font-size: 10px; color: var(--muted); }
      .jobs { display: grid; gap: 6px; margin-bottom: 12px; }
      .job-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 10px; border: 1px solid var(--edge); border-radius: 11px;
        background: rgba(255, 255, 255, .025); font-size: 12px;
      }
      .job-info { min-width: 0; display: grid; gap: 2px; }
      .job-info strong { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .job-info span { font-size: 11px; color: var(--muted); }
      .job-pill {
        padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 800;
        background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent);
        white-space: nowrap;
      }
      .empty-jobs {
        padding: 11px 10px; border: 1px dashed var(--edge); border-radius: 11px;
        text-align: center; font-size: 11.5px; color: var(--muted); margin-bottom: 12px;
      }
      .footer {
        display: flex; align-items: center; justify-content: space-between;
        gap: 8px; flex-wrap: wrap;
      }
      .toggles { display: flex; gap: 7px; flex-wrap: wrap; }
      .tog-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 6px 10px; border: 1px solid var(--edge); border-radius: 999px;
        background: rgba(255, 255, 255, .03); color: var(--muted);
        font-size: 11px; font-weight: 800; cursor: pointer;
      }
      .tog-btn.on {
        border-color: color-mix(in srgb, var(--accent) 42%, var(--edge));
        background: color-mix(in srgb, var(--accent) 15%, transparent);
        color: var(--accent);
      }
      .tog-btn.override.on {
        border-color: color-mix(in srgb, var(--warn) 45%, var(--edge));
        background: color-mix(in srgb, var(--warn) 16%, transparent);
        color: var(--warn);
      }
      .tog-btn ha-icon { --mdc-icon-size: 14px; }
      .restore-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 7px 12px; border-radius: 10px;
        border: 1px solid color-mix(in srgb, var(--good) 40%, var(--edge));
        background: color-mix(in srgb, var(--good) 14%, transparent);
        color: var(--good); font-size: 11.5px; font-weight: 800; cursor: pointer;
      }
      .restore-btn ha-icon { --mdc-icon-size: 15px; }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .windows { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .restore-btn { width: 100%; justify-content: center; }
      }
    </style>
    <ha-card class="${cardTone}">
      <div class="header">
        <div class="head-left" data-more="${esc(this._config.status_entity || "")}">
          <span class="head-icon"><ha-icon icon="mdi:transmission-tower"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Spidslast Vagt")}</span>
        </div>
        <span class="status-pill">${esc(statusLabel)}</span>
      </div>

      <div class="gauge-box" data-more="${esc(this._config.utilization_entity || "")}">
        <div class="gauge-top">
          <div>
            <div class="gauge-label">Effektudnyttelse</div>
            ${(currentPower || limitPower) ? `<div class="gauge-sub">${esc(currentPower)}${currentPower && limitPower ? " / " : ""}${esc(limitPower)}</div>` : ""}
          </div>
          <div class="gauge-val">${pct} %</div>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="badges">
        <span class="flag ${isPeak ? "danger" : ""}" data-more="${esc(this._config.peak_entity || "")}">
          <ha-icon icon="mdi:flash-alert"></ha-icon>
          <span>Spidslast${isPeak ? ": Aktiv" : ""}</span>
        </span>
        <span class="flag ${isCooking ? "warn" : ""}" data-more="${esc(this._config.cooking_peak_entity || "")}">
          <ha-icon icon="mdi:stove"></ha-icon>
          <span>Kogespids${isCooking ? ": Aktiv" : ""}</span>
        </span>
        <span class="flag ${isPaused ? "warn" : ""}" data-more="${esc(this._config.paused_entity || "")}">
          <ha-icon icon="mdi:pause-octagon-outline"></ha-icon>
          <span>Belastning pauset${isPaused ? ": Ja" : ""}</span>
        </span>
      </div>

      <div class="section-title"><ha-icon icon="mdi:clock-check-outline"></ha-icon><span>Billigste el-vinduer</span></div>
      <div class="windows">
        ${windows.map((w) => `
          <div class="win-tile ${w.highlight ? "hl" : ""}" data-more="${esc(w.entityId || "")}">
            <span class="win-h">${w.hours}t</span>
            <span class="win-t">${esc(w.time)}</span>
            ${w.avgPrice != null ? `<span class="win-p">${esc(fmtNum(w.avgPrice, 2))} kr</span>` : ""}
          </div>
        `).join("")}
      </div>

      <div class="section-title"><ha-icon icon="mdi:calendar-clock-outline"></ha-icon><span>Planlagte jobs (${jobs.length})</span></div>
      ${jobs.length ? `
        <div class="jobs">
          ${jobs.map((job) => `
            <div class="job-row">
              <div class="job-info">
                <strong>${esc(job.name || job.entity_id || job.id || "Job")}</strong>
                <span>${esc(fmtWindowTime(job))}${job.estimated_price != null ? ` · ${fmtNum(job.estimated_price, 2)} kr` : ""}</span>
              </div>
              <span class="job-pill">${esc(job.status || "Planlagt")}</span>
            </div>
          `).join("")}
        </div>
      ` : `<div class="empty-jobs">Ingen aktive planlagte jobs lige nu.</div>`}

      <div class="footer">
        <div class="toggles">
          ${autoState ? `
            <button class="tog-btn ${autoOn ? "on" : ""}" data-toggle="${esc(this._config.auto_entity)}">
              <ha-icon icon="${autoOn ? "mdi:auto-fix" : "mdi:auto-fix-off"}"></ha-icon>
              <span>Auto-styring: ${autoOn ? "Til" : "Fra"}</span>
            </button>
          ` : ""}
          ${overrideState ? `
            <button class="tog-btn override ${overrideOn ? "on" : ""}" data-toggle="${esc(this._config.override_entity)}">
              <ha-icon icon="${overrideOn ? "mdi:shield-off-outline" : "mdi:shield-check-outline"}"></ha-icon>
              <span>Tilsidesættelse: ${overrideOn ? "Til" : "Fra"}</span>
            </button>
          ` : ""}
        </div>
        <button class="restore-btn" data-restore title="Gendan alle pausede belastninger med det samme">
          <ha-icon icon="${this._restoredFeedback ? "mdi:check" : "mdi:restore"}"></ha-icon>
          <span>${this._restoredFeedback ? "Gendannet ✓" : "Gendan alle"}</span>
        </button>
      </div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => this._toggleEntity(btn.dataset.toggle));
    });
    this.shadowRoot.querySelector("[data-restore]")?.addEventListener("click", () => this._restoreAll());
  }

  getCardSize() {
    return 6;
  }
}

class HASpidslastVagtCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HASpidslastVagtCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HASpidslastVagtCard.getStubConfig(), ...(config || {}) };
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
      ["status_entity", "Status (sensor)"],
      ["utilization_entity", "Effektudnyttelse % (sensor)"],
      ["peak_entity", "Spidslast (binary_sensor)"],
      ["cooking_peak_entity", "Kogespids (binary_sensor)"],
      ["paused_entity", "Belastning pauset (binary_sensor)"],
      ["cheapest_window_entity", "Billigste vindue 2t (sensor)"],
      ["jobs_entity", "Planlagte jobs (sensor)"],
      ["auto_entity", "Auto-styring (switch)"],
      ["override_entity", "Tilsidesættelse (switch)"],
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

if (!customElements.get("ha-spidslast-vagt-card")) {
  customElements.define("ha-spidslast-vagt-card", HASpidslastVagtCard);
}
if (!customElements.get("ha-spidslast-vagt-card-editor")) {
  customElements.define("ha-spidslast-vagt-card-editor", HASpidslastVagtCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-spidslast-vagt-card",
  name: "HA Spidslast Vagt Card",
  description: "Effektudnyttelse, spidslast/kogespids-status, billigste el-vinduer og planlagte jobs",
  preview: true,
});
console.info(
  `%c HA-SPIDSLAST-VAGT-CARD %c v${VERSION} `,
  "color:#fff;background:#0284c7;font-weight:800",
  "color:#7dd3fc;background:#102030",
);
