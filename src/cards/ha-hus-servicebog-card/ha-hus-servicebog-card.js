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

function classifyTaskStatus(task) {
  const status = String(task?.status || "").toLowerCase();
  const remPct = Number(task?.remaining_pct ?? task?.remaining_percent);
  if (status === "overdue" || (Number.isFinite(remPct) && remPct <= 0)) {
    return { tone: "danger", label: "Forfalden" };
  }
  if (status === "due" || (Number.isFinite(remPct) && remPct <= 10)) {
    return { tone: "danger", label: "Snart forfalden" };
  }
  if (status === "soon" || (Number.isFinite(remPct) && remPct <= 25)) {
    return { tone: "warn", label: "Kommende" };
  }
  return { tone: "good", label: "OK" };
}

function formatRemaining(task) {
  if (task?.remaining_text) return String(task.remaining_text);
  if (task?.remaining_cycles != null && Number.isFinite(Number(task.remaining_cycles))) {
    const c = Math.round(Number(task.remaining_cycles));
    return c < 0
      ? `${Math.abs(c)} cyklusser over`
      : c === 0
        ? "0 cyklusser tilbage"
        : `${c} cyklusser tilbage`;
  }
  if (task?.remaining_days != null && Number.isFinite(Number(task.remaining_days))) {
    const d = Math.round(Number(task.remaining_days));
    if (d < 0) return `${Math.abs(d)} dage over tid`;
    if (d === 0) return "Forfalder i dag";
    if (d === 1) return "1 dag tilbage";
    return `${d} dage tilbage`;
  }
  const pct = Number(task?.remaining_pct ?? task?.remaining_percent);
  if (Number.isFinite(pct)) return `${Math.round(pct)} % tilbage`;
  return "—";
}

class HAHusServicebogCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAHusServicebogCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._onlyDue = false;
    this._feedback = new Map();
  }

  static getStubConfig() {
    return {
      title: "Husets Servicebog",
      due_entity: "sensor.hus_servicebog_forfaldne",
      next_entity: "sensor.hus_servicebog_naeste_opgave",
      required_entity: "binary_sensor.hus_servicebog_service_paakraevet",
      max_tasks: 12,
      only_due: false,
    };
  }

  static getConfigElement() {
    return document.createElement("ha-hus-servicebog-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAHusServicebogCard.getStubConfig(),
      ...(config || {}),
    };
    this._onlyDue = Boolean(this._config.only_due);
    this._sig = "";
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const ids = [
      this._config.due_entity,
      this._config.next_entity,
      this._config.required_entity,
    ].filter(Boolean);
    const sig = JSON.stringify(
      ids.map((id) => {
        const s = hass?.states?.[id];
        return [id, s?.state, s?.last_updated, s?.attributes?.tasks?.length];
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

  async _completeTask(taskId) {
    if (!this._hass || !taskId) return;
    try {
      await this._hass.callService("hus_servicebog", "complete_task", {
        task_id: taskId,
      });
      this._setFeedback(`done:${taskId}`, "Udført ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _snoozeTask(taskId, days = 7) {
    if (!this._hass || !taskId) return;
    try {
      await this._hass.callService("hus_servicebog", "snooze_task", {
        task_id: taskId,
        days,
      });
      this._setFeedback(`snooze:${taskId}`, `+${days}d ✓`);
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

  _renderTask(task) {
    const taskId = String(task.id || task.task_id || task.name || "");
    const status = classifyTaskStatus(task);
    const rawPct = Number(task.remaining_pct ?? task.remaining_percent);
    const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, Math.round(rawPct))) : (status.tone === "danger" ? 5 : status.tone === "warn" ? 25 : 80);
    const remText = formatRemaining(task);
    const doneFb = this._feedback.get(`done:${taskId}`);
    const snoozeFb = this._feedback.get(`snooze:${taskId}`);

    return `
      <div class="task-row tone-${status.tone}">
        <div class="task-top">
          <div class="task-name-wrap">
            <strong>${esc(task.name || task.title || taskId)}</strong>
            ${task.category ? `<span class="cat-tag">${esc(task.category)}</span>` : ""}
          </div>
          <span class="status-tag tone-${status.tone}">${esc(status.label)}</span>
        </div>

        <div class="bar-wrap">
          <div class="bar-track">
            <div class="bar-fill tone-${status.tone}" style="width:${pct}%"></div>
          </div>
          <span class="rem-text">${esc(remText)}</span>
        </div>

        <div class="task-actions">
          <button class="act-btn complete ${doneFb ? "saved" : ""}" data-complete="${esc(taskId)}" title="Markér serviceopgave som udført">
            <ha-icon icon="mdi:check-circle-outline"></ha-icon>
            <span>${esc(doneFb || "Udført ✓")}</span>
          </button>
          <button class="act-btn snooze ${snoozeFb ? "saved" : ""}" data-snooze="${esc(taskId)}" title="Udsæt opgave 7 dage">
            <ha-icon icon="mdi:calendar-plus"></ha-icon>
            <span>${esc(snoozeFb || "+7d")}</span>
          </button>
        </div>
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) return;
    const dueState = this._s(this._config.due_entity);
    const nextState = this._s(this._config.next_entity);
    const reqState = this._s(this._config.required_entity);

    const rawTasks = Array.isArray(dueState?.attributes?.tasks)
      ? dueState.attributes.tasks
      : [];
    const sorted = [...rawTasks].sort((a, b) => {
      const pa = Number(a?.remaining_pct ?? a?.remaining_percent ?? 999);
      const pb = Number(b?.remaining_pct ?? b?.remaining_percent ?? 999);
      return pa - pb;
    });
    const filtered = this._onlyDue
      ? sorted.filter((t) => {
          const st = classifyTaskStatus(t).tone;
          return st === "danger" || st === "warn";
        })
      : sorted;

    const maxTasks = Number(this._config.max_tasks);
    const visible =
      Number.isFinite(maxTasks) && maxTasks > 0 ? filtered.slice(0, maxTasks) : filtered;

    const dueCount =
      dueState && Number.isFinite(Number(dueState.state))
        ? Number(dueState.state)
        : sorted.filter((t) => classifyTaskStatus(t).tone === "danger").length;
    const serviceRequired = reqState?.state === "on" || dueCount > 0;
    const hasSoon = sorted.some((t) => classifyTaskStatus(t).tone === "warn");

    const cardTone = serviceRequired ? "danger" : hasSoon ? "warn" : "good";
    const statusText = serviceRequired
      ? dueCount === 1
        ? "1 forfalden"
        : `${dueCount} forfaldne`
      : hasSoon
        ? "Snart service"
        : "Alt opdateret";

    const nextName =
      nextState?.state && nextState.state !== "unknown" && nextState.state !== "unavailable"
        ? nextState.state
        : "";
    const nextRem = nextState?.attributes ? formatRemaining(nextState.attributes) : "";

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
        display: flex; align-items: center; justify-content: space-between;
        gap: 10px; flex-wrap: wrap; margin-bottom: 11px;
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
      .filter-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 5px 10px; border: 1px solid var(--edge); border-radius: 999px;
        background: rgba(255, 255, 255, .03); color: var(--muted);
        font-size: 11px; font-weight: 800; cursor: pointer;
      }
      .filter-btn.on {
        border-color: color-mix(in srgb, var(--warn) 45%, var(--edge));
        background: color-mix(in srgb, var(--warn) 15%, transparent);
        color: var(--warn);
      }
      .filter-btn ha-icon { --mdc-icon-size: 14px; }
      .next-banner {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        margin-bottom: 11px; padding: 9px 12px;
        border: 1px solid var(--edge); border-radius: 13px;
        background: rgba(255, 255, 255, .03); cursor: pointer;
      }
      .next-left { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; }
      .next-left ha-icon { --mdc-icon-size: 16px; color: var(--accent); }
      .next-rem { font-size: 11px; font-weight: 800; color: var(--muted); }
      .list { display: grid; gap: 8px; }
      .task-row {
        --row-tone: var(--good);
        display: grid; gap: 7px; padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--row-tone) 24%, var(--edge));
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--row-tone);
        border-radius: 13px;
        background: linear-gradient(135deg, color-mix(in srgb, var(--row-tone) 7%, transparent), transparent 60%);
      }
      .task-row.tone-warn { --row-tone: var(--warn); }
      .task-row.tone-danger { --row-tone: var(--danger); }
      .task-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .task-name-wrap { display: flex; align-items: center; gap: 7px; min-width: 0; flex-wrap: wrap; }
      .task-name-wrap strong { font-size: 13px; font-weight: 800; }
      .cat-tag {
        padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700;
        border: 1px solid var(--edge); color: var(--muted);
      }
      .status-tag {
        padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 800;
        background: color-mix(in srgb, var(--row-tone) 18%, transparent); color: var(--row-tone);
        white-space: nowrap;
      }
      .bar-wrap { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 9px; }
      .bar-track { height: 7px; border-radius: 999px; overflow: hidden; background: rgba(255, 255, 255, .08); }
      .bar-fill { height: 100%; border-radius: 999px; background: var(--good); transition: width .2s ease; }
      .bar-fill.tone-warn { background: var(--warn); }
      .bar-fill.tone-danger { background: var(--danger); }
      .rem-text { font-size: 11px; font-weight: 700; color: var(--muted); white-space: nowrap; }
      .task-actions { display: flex; justify-content: flex-end; gap: 7px; flex-wrap: wrap; }
      .act-btn {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 5px 10px; border: 1px solid var(--edge); border-radius: 9px;
        background: rgba(255, 255, 255, .04); font-size: 11px; font-weight: 800;
        cursor: pointer; white-space: nowrap;
      }
      .act-btn.complete {
        border-color: color-mix(in srgb, var(--good) 36%, var(--edge));
        background: color-mix(in srgb, var(--good) 12%, transparent);
        color: var(--good);
      }
      .act-btn.snooze {
        border-color: color-mix(in srgb, var(--accent) 32%, var(--edge));
        background: color-mix(in srgb, var(--accent) 10%, transparent);
        color: var(--accent);
      }
      .act-btn.saved {
        border-color: color-mix(in srgb, var(--good) 50%, var(--edge));
        background: color-mix(in srgb, var(--good) 20%, transparent);
        color: var(--good);
      }
      .act-btn ha-icon { --mdc-icon-size: 14px; }
      .empty {
        padding: 18px 12px; text-align: center; color: var(--muted);
        font-size: 12px; border: 1px dashed var(--edge); border-radius: 13px;
      }
      .more-note { margin-top: 8px; text-align: center; font-size: 11px; color: var(--muted); }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .task-actions { justify-content: stretch; }
        .act-btn { flex: 1; justify-content: center; }
      }
    </style>
    <ha-card class="${cardTone}">
      <div class="header">
        <div class="head-left" data-more="${esc(this._config.due_entity || "")}">
          <span class="head-icon"><ha-icon icon="mdi:wrench-clock"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Husets Servicebog")}</span>
          <span class="status-pill">${esc(statusText)}</span>
        </div>
        <button class="filter-btn ${this._onlyDue ? "on" : ""}" data-filter>
          <ha-icon icon="${this._onlyDue ? "mdi:filter-check" : "mdi:filter-outline"}"></ha-icon>
          <span>Kun aktuelle</span>
        </button>
      </div>

      ${nextName ? `
        <div class="next-banner" data-more="${esc(this._config.next_entity || "")}">
          <span class="next-left"><ha-icon icon="mdi:calendar-clock"></ha-icon><span>Næste: <strong>${esc(nextName)}</strong></span></span>
          ${nextRem && nextRem !== "—" ? `<span class="next-rem">${esc(nextRem)}</span>` : ""}
        </div>
      ` : ""}

      <div class="list">
        ${visible.length
          ? visible.map((t) => this._renderTask(t)).join("")
          : `<div class="empty">${this._onlyDue ? "Ingen forfaldne eller kommende serviceopgaver." : "Ingen serviceopgaver fundet."}</div>`}
      </div>
      ${filtered.length > visible.length ? `<div class="more-note">Viser ${visible.length} af ${filtered.length} opgaver</div>` : ""}
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelector("[data-filter]")?.addEventListener("click", () => {
      this._onlyDue = !this._onlyDue;
      this._render();
    });
    this.shadowRoot.querySelectorAll("[data-complete]").forEach((btn) => {
      btn.addEventListener("click", () => this._completeTask(btn.dataset.complete));
    });
    this.shadowRoot.querySelectorAll("[data-snooze]").forEach((btn) => {
      btn.addEventListener("click", () => this._snoozeTask(btn.dataset.snooze, 7));
    });
  }

  getCardSize() {
    return 6;
  }
}

class HAHusServicebogCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAHusServicebogCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HAHusServicebogCard.getStubConfig(), ...(config || {}) };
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
      .editor { display: grid; gap: 11px; padding: 8px 0; color: var(--primary-text-color); }
      .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"], input[type="number"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      .check { display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color); }
      .check input { width: 18px; height: 18px; }
      ha-entity-picker { display: block; }
      @media (max-width: 560px) { .row { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <div class="row">
        <label><span>Titel</span><input type="text" data-key="title" /></label>
        <label><span>Maks antal opgaver (0 = alle)</span><input type="number" min="0" max="100" data-key="max_tasks" /></label>
      </div>
      <label><span>Forfaldne opgaver (sensor)</span><ha-entity-picker data-entity-key="due_entity" allow-custom-entity></ha-entity-picker></label>
      <label><span>Næste opgave (sensor)</span><ha-entity-picker data-entity-key="next_entity" allow-custom-entity></ha-entity-picker></label>
      <label><span>Service påkrævet (binary_sensor)</span><ha-entity-picker data-entity-key="required_entity" allow-custom-entity></ha-entity-picker></label>
      <label class="check"><input type="checkbox" data-bool-key="only_due" /><span>Start med "Kun aktuelle" filter aktiv</span></label>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.key] =
          input.type === "number" ? Number(input.value) : input.value;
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
  }

  _sync() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      const val = this._config[input.dataset.key] ?? "";
      if (document.activeElement !== input) input.value = val;
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.checked = Boolean(this._config[input.dataset.boolKey]);
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.value = this._config[picker.dataset.entityKey] || "";
    });
  }
}

if (!customElements.get("ha-hus-servicebog-card")) {
  customElements.define("ha-hus-servicebog-card", HAHusServicebogCard);
}
if (!customElements.get("ha-hus-servicebog-card-editor")) {
  customElements.define("ha-hus-servicebog-card-editor", HAHusServicebogCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-hus-servicebog-card",
  name: "HA Husets Servicebog Card",
  description: "Overblik over husets vedligeholdelse og serviceopgaver med progressbar, Udført og +7d snooze",
  preview: true,
});
console.info(
  `%c HA-HUS-SERVICEBOG-CARD %c v${VERSION} `,
  "color:#fff;background:#10b981;font-weight:800",
  "color:#6ee7b7;background:#102030",
);
