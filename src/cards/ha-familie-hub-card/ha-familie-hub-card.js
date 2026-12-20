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

function fmtMin(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  const rounded = Math.max(0, Math.round(num));
  if (rounded >= 60) {
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    return m ? `${h}t ${m}m` : `${h}t`;
  }
  return `${rounded} min`;
}

function normalizeChecklist(briefingAttrs) {
  if (!briefingAttrs || typeof briefingAttrs !== "object") return [];
  const raw =
    briefingAttrs.children ||
    briefingAttrs.checklists ||
    briefingAttrs.briefings ||
    briefingAttrs.per_child;
  const groups = [];

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const items = Array.isArray(entry.items)
        ? entry.items
        : Array.isArray(entry.tasks)
          ? entry.tasks
          : Array.isArray(entry.checklist)
            ? entry.checklist
            : [];
      groups.push({
        name: entry.name || entry.child || entry.slug || "Barn",
        items,
      });
    }
  } else if (raw && typeof raw === "object") {
    for (const [key, val] of Object.entries(raw)) {
      if (Array.isArray(val)) {
        groups.push({ name: key, items: val });
      } else if (val && typeof val === "object") {
        const items = Array.isArray(val.items)
          ? val.items
          : Array.isArray(val.tasks)
            ? val.tasks
            : Array.isArray(val.checklist)
              ? val.checklist
              : [];
        groups.push({ name: val.name || key, items });
      }
    }
  } else if (Array.isArray(briefingAttrs.items)) {
    groups.push({ name: "Morgen-tjekliste", items: briefingAttrs.items });
  }

  return groups;
}

class HAFamilieHubCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAFamilieHubCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._feedback = new Map();
  }

  static getStubConfig() {
    return {
      title: "Familie Hub",
      briefing_entity: "sensor.familie_hub_morgenbriefing",
      bedtime_entity: "binary_sensor.familie_hub_sengetid_aktiv",
      children: [
        { slug: "barn_1", name: "Barn 1", icon: "mdi:account-child" },
      ],
    };
  }

  static getConfigElement() {
    return document.createElement("ha-familie-hub-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAFamilieHubCard.getStubConfig(),
      ...(config || {}),
      children: Array.isArray(config?.children)
        ? config.children
        : HAFamilieHubCard.getStubConfig().children,
    };
    this._sig = "";
    this._render();
  }

  _childEntities(child) {
    const slug = String(child?.slug || "").trim();
    const used =
      child?.used_entity ||
      (slug ? `sensor.familie_hub_${slug}_skaermtid_brugt` : "");
    const altUsed = slug ? `sensor.familie_hub_${slug}_skaermtid` : "";
    const remaining =
      child?.remaining_entity ||
      (slug ? `sensor.familie_hub_${slug}_skaermtid_tilbage` : "");
    const pause =
      child?.pause_entity ||
      (slug ? `switch.familie_hub_${slug}_pause` : "");
    const pauseBin = slug ? `binary_sensor.familie_hub_${slug}_pauset` : "";
    return { slug, used, altUsed, remaining, pause, pauseBin };
  }

  set hass(hass) {
    this._hass = hass;
    const ids = [this._config.briefing_entity, this._config.bedtime_entity];
    for (const child of this._config.children || []) {
      const e = this._childEntities(child);
      ids.push(e.used, e.altUsed, e.remaining, e.pause, e.pauseBin);
    }
    const sig = JSON.stringify(
      ids.filter(Boolean).map((id) => {
        const s = hass?.states?.[id];
        return [id, s?.state, s?.last_updated];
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
    }, 2200);
  }

  async _addBonus(slug) {
    if (!this._hass || !slug) return;
    try {
      await this._hass.callService("familie_hub", "add_bonus_time", {
        child: slug,
        minutes: 15,
      });
      this._setFeedback(`bonus:${slug}`, "+15 min ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _togglePause(slug, nextPaused) {
    if (!this._hass || !slug) return;
    try {
      await this._hass.callService("familie_hub", "set_pause", {
        child: slug,
        paused: Boolean(nextPaused),
      });
      this._setFeedback(`pause:${slug}`, nextPaused ? "Pauset ✓" : "Genoptaget ✓");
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

  _renderChild(child) {
    const e = this._childEntities(child);
    const states = this._hass?.states || {};
    const usedState = states[e.used] || states[e.altUsed];
    const remState = states[e.remaining];
    const pauseState = states[e.pause] || states[e.pauseBin];
    const usedAttrs = usedState?.attributes || {};
    const remAttrs = remState?.attributes || {};

    const usedMin = Number(
      usedAttrs.used_minutes ?? (usedState ? usedState.state : NaN),
    );
    const remMin = Number(
      remAttrs.remaining_minutes ??
        usedAttrs.remaining_minutes ??
        (remState ? remState.state : NaN),
    );
    const limitMin = Number(
      usedAttrs.limit_minutes ??
        usedAttrs.daily_limit_minutes ??
        remAttrs.limit_minutes ??
        (Number.isFinite(usedMin) && Number.isFinite(remMin) ? usedMin + remMin : NaN),
    );

    const pct =
      Number.isFinite(usedMin) && Number.isFinite(limitMin) && limitMin > 0
        ? Math.min(100, Math.max(0, Math.round((usedMin / limitMin) * 100)))
        : 0;
    const isPaused =
      pauseState?.state === "on" ||
      Boolean(usedAttrs.paused) ||
      Boolean(remAttrs.paused);
    const barTone = isPaused
      ? "muted"
      : pct >= 95
        ? "danger"
        : pct >= 75
          ? "warn"
          : "good";

    const bonusFb = this._feedback.get(`bonus:${e.slug}`);
    const pauseFb = this._feedback.get(`pause:${e.slug}`);
    const infoEntity = usedState ? (states[e.used] ? e.used : e.altUsed) : e.remaining;

    return `
      <div class="child-card tone-${barTone}">
        <div class="child-top">
          <div class="child-id ${infoEntity && states[infoEntity] ? "clickable" : ""}" ${infoEntity && states[infoEntity] ? `data-more="${esc(infoEntity)}"` : ""}>
            <span class="child-avatar"><ha-icon icon="${esc(child.icon || "mdi:account-child")}"></ha-icon></span>
            <div>
              <strong>${esc(child.name || e.slug || "Barn")}</strong>
              <span class="child-sub">
                ${Number.isFinite(usedMin) ? `${esc(fmtMin(usedMin))} brugt` : "Ingen data"}
                ${Number.isFinite(remMin) ? ` · ${esc(fmtMin(remMin))} tilbage` : ""}
              </span>
            </div>
          </div>
          ${isPaused ? `<span class="pause-badge"><ha-icon icon="mdi:pause-circle-outline"></ha-icon>Pauset</span>` : `<span class="pct-pill">${pct} %</span>`}
        </div>

        <div class="bar-track">
          <div class="bar-fill tone-${barTone}" style="width:${pct}%"></div>
        </div>

        <div class="child-actions">
          <button class="act-btn bonus ${bonusFb ? "done" : ""}" data-bonus="${esc(e.slug)}" title="Giv 15 minutters bonus-skærmtid">
            <ha-icon icon="${bonusFb ? "mdi:check" : "mdi:clock-plus-outline"}"></ha-icon>
            <span>${esc(bonusFb || "+15 min bonus")}</span>
          </button>
          <button class="act-btn ${isPaused ? "resume" : "pause"} ${pauseFb ? "done" : ""}" data-pause="${esc(e.slug)}" data-next-paused="${isPaused ? "0" : "1"}">
            <ha-icon icon="${pauseFb ? "mdi:check" : isPaused ? "mdi:play-circle-outline" : "mdi:pause-circle-outline"}"></ha-icon>
            <span>${esc(pauseFb || (isPaused ? "Genoptag" : "Pause"))}</span>
          </button>
        </div>
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) return;
    const briefingState = this._config.briefing_entity
      ? this._hass?.states?.[this._config.briefing_entity]
      : undefined;
    const bedtimeState = this._config.bedtime_entity
      ? this._hass?.states?.[this._config.bedtime_entity]
      : undefined;

    const bedtimeOn = bedtimeState?.state === "on";
    const briefingGroups = normalizeChecklist(briefingState?.attributes);
    const briefingSummary =
      briefingState?.attributes?.summary ||
      (briefingState?.state && briefingState.state !== "unknown" && briefingState.state !== "unavailable"
        ? briefingState.state
        : "");
    const children = Array.isArray(this._config.children) ? this._config.children : [];

    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --good: var(--dashboard-success, var(--success-color, #22c55e));
        --warn: var(--dashboard-warning, var(--warning-color, #f59e0b));
        --danger: var(--dashboard-danger, var(--error-color, #ef4444));
        --bed: #a855f7;
        --muted: var(--secondary-text-color, #8b99aa);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111820)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(127, 145, 165, .22)));
      }
      * { box-sizing: border-box; }
      button { font: inherit; color: inherit; }
      ha-card {
        --tone: var(--accent);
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
      ha-card.bedtime { --tone: var(--bed); }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .head-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
      .head-icon {
        display: grid; place-items: center; width: 34px; height: 34px; border-radius: 11px;
        background: color-mix(in srgb, var(--tone) 16%, transparent); color: var(--tone);
        flex: 0 0 auto;
      }
      .head-icon ha-icon { --mdc-icon-size: 20px; }
      .title { font-size: 16px; font-weight: 800; }
      .bed-pill {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 800;
        border: 1px solid var(--edge); background: rgba(255, 255, 255, .035); color: var(--muted);
        cursor: pointer;
      }
      .bed-pill.on {
        border-color: color-mix(in srgb, var(--bed) 45%, var(--edge));
        background: color-mix(in srgb, var(--bed) 18%, transparent);
        color: var(--bed);
      }
      .bed-pill ha-icon { --mdc-icon-size: 14px; }
      .briefing {
        margin-bottom: 12px;
        padding: 11px 12px;
        border: 1px solid var(--edge);
        border-radius: 14px;
        background: rgba(255, 255, 255, .025);
        display: grid;
        gap: 8px;
      }
      .brief-head {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 11.5px; font-weight: 800; color: var(--accent); cursor: pointer;
      }
      .brief-head span { display: inline-flex; align-items: center; gap: 6px; }
      .brief-head ha-icon { --mdc-icon-size: 15px; }
      .brief-summary { font-size: 12px; color: var(--primary-text-color); line-height: 1.4; }
      .check-groups { display: grid; gap: 7px; }
      .check-group { display: grid; gap: 4px; }
      .check-group strong { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
      .check-items { display: flex; flex-wrap: wrap; gap: 5px; }
      .check-chip {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700;
        border: 1px solid var(--edge); background: rgba(255, 255, 255, .03);
      }
      .check-chip.done {
        border-color: color-mix(in srgb, var(--good) 35%, var(--edge));
        color: var(--good);
        background: color-mix(in srgb, var(--good) 12%, transparent);
      }
      .check-chip ha-icon { --mdc-icon-size: 13px; }
      .children { display: grid; gap: 9px; }
      .child-card {
        --c-tone: var(--good);
        display: grid; gap: 9px; padding: 11px 12px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--c-tone);
        border-radius: 14px;
        background: rgba(255, 255, 255, .025);
      }
      .child-card.tone-warn { --c-tone: var(--warn); }
      .child-card.tone-danger { --c-tone: var(--danger); }
      .child-card.tone-muted { --c-tone: var(--muted); }
      .child-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .child-id { display: flex; align-items: center; gap: 9px; min-width: 0; }
      .child-id.clickable { cursor: pointer; }
      .child-avatar {
        display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px;
        background: color-mix(in srgb, var(--c-tone) 16%, transparent); color: var(--c-tone);
        flex: 0 0 auto;
      }
      .child-avatar ha-icon { --mdc-icon-size: 18px; }
      .child-id strong { display: block; font-size: 13.5px; font-weight: 800; }
      .child-sub { display: block; font-size: 11px; color: var(--muted); }
      .pct-pill {
        padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 800;
        background: color-mix(in srgb, var(--c-tone) 16%, transparent); color: var(--c-tone);
      }
      .pause-badge {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 800;
        background: color-mix(in srgb, var(--warn) 18%, transparent); color: var(--warn);
      }
      .pause-badge ha-icon { --mdc-icon-size: 13px; }
      .bar-track {
        height: 8px; border-radius: 999px; overflow: hidden;
        background: rgba(255, 255, 255, .08);
      }
      .bar-fill {
        height: 100%; border-radius: 999px; background: var(--good);
        transition: width .25s ease;
      }
      .bar-fill.tone-warn { background: var(--warn); }
      .bar-fill.tone-danger { background: var(--danger); }
      .bar-fill.tone-muted { background: var(--muted); }
      .child-actions { display: flex; gap: 7px; flex-wrap: wrap; justify-content: flex-end; }
      .act-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 6px 11px; border: 1px solid var(--edge); border-radius: 10px;
        background: rgba(255, 255, 255, .04); color: var(--primary-text-color);
        font-size: 11px; font-weight: 800; cursor: pointer; white-space: nowrap;
      }
      .act-btn.bonus {
        border-color: color-mix(in srgb, var(--accent) 34%, var(--edge));
        background: color-mix(in srgb, var(--accent) 12%, transparent);
        color: var(--accent);
      }
      .act-btn.pause {
        border-color: color-mix(in srgb, var(--warn) 34%, var(--edge));
        background: color-mix(in srgb, var(--warn) 10%, transparent);
        color: var(--warn);
      }
      .act-btn.resume, .act-btn.done {
        border-color: color-mix(in srgb, var(--good) 40%, var(--edge));
        background: color-mix(in srgb, var(--good) 14%, transparent);
        color: var(--good);
      }
      .act-btn ha-icon { --mdc-icon-size: 14px; }
      .empty {
        padding: 18px 12px; text-align: center; color: var(--muted);
        font-size: 12px; border: 1px dashed var(--edge); border-radius: 13px;
      }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .child-actions { justify-content: stretch; }
        .act-btn { flex: 1; justify-content: center; }
      }
    </style>
    <ha-card class="${bedtimeOn ? "bedtime" : ""}">
      <div class="header">
        <div class="head-left">
          <span class="head-icon"><ha-icon icon="mdi:home-heart"></ha-icon></span>
          <span class="title">${esc(this._config.title || "Familie Hub")}</span>
        </div>
        <span class="bed-pill ${bedtimeOn ? "on" : ""}" data-more="${esc(this._config.bedtime_entity || "")}">
          <ha-icon icon="${bedtimeOn ? "mdi:weather-night" : "mdi:weather-sunny"}"></ha-icon>
          <span>${bedtimeOn ? "Sengetid aktiv" : "Dagtid"}</span>
        </span>
      </div>

      ${(briefingSummary || briefingGroups.length) ? `
        <div class="briefing">
          <div class="brief-head" data-more="${esc(this._config.briefing_entity || "")}">
            <span><ha-icon icon="mdi:clipboard-check-outline"></ha-icon>Morgenbriefing</span>
          </div>
          ${briefingSummary ? `<div class="brief-summary">${esc(briefingSummary)}</div>` : ""}
          ${briefingGroups.length ? `
            <div class="check-groups">
              ${briefingGroups.map((g) => `
                <div class="check-group">
                  <strong>${esc(g.name)}</strong>
                  <div class="check-items">
                    ${g.items.map((it) => {
                      const label = typeof it === "string" ? it : (it.label || it.text || it.title || it.name || "");
                      const done = typeof it === "object" && Boolean(it.done ?? it.checked ?? it.completed);
                      return `<span class="check-chip ${done ? "done" : ""}">
                        <ha-icon icon="${done ? "mdi:check-circle" : "mdi:checkbox-blank-circle-outline"}"></ha-icon>
                        <span>${esc(label)}</span>
                      </span>`;
                    }).join("")}
                  </div>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      ` : ""}

      <div class="children">
        ${children.length
          ? children.map((c) => this._renderChild(c)).join("")
          : `<div class="empty">Tilføj børneprofiler i kortets editor for at vise skærmtid og styring.</div>`}
      </div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-bonus]").forEach((btn) => {
      btn.addEventListener("click", () => this._addBonus(btn.dataset.bonus));
    });
    this.shadowRoot.querySelectorAll("[data-pause]").forEach((btn) => {
      btn.addEventListener("click", () =>
        this._togglePause(btn.dataset.pause, btn.dataset.nextPaused === "1"),
      );
    });
  }

  getCardSize() {
    return 6;
  }
}

class HAFamilieHubCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAFamilieHubCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
    this._childCount = -1;
  }

  setConfig(config) {
    this._config = {
      ...HAFamilieHubCard.getStubConfig(),
      ...(config || {}),
      children: Array.isArray(config?.children)
        ? structuredClone(config.children)
        : structuredClone(HAFamilieHubCard.getStubConfig().children),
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
      .section { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--divider-color); }
      .section-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .section-title { font-size: 12px; font-weight: 700; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .04em; }
      .item-box { display: grid; gap: 8px; padding: 10px; border: 1px solid var(--divider-color); border-radius: 10px; background: rgba(255, 255, 255, .02); }
      .row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .btn {
        padding: 6px 11px; border: 1px solid var(--divider-color); border-radius: 8px;
        background: rgba(255, 255, 255, .05); color: var(--primary-text-color);
        font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .btn.danger { color: var(--error-color, #ef4444); }
      ha-entity-picker { display: block; }
      @media (max-width: 560px) { .row { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <label><span>Titel</span><input type="text" data-key="title" /></label>
      <label><span>Morgenbriefing (sensor)</span><ha-entity-picker data-entity-key="briefing_entity" allow-custom-entity></ha-entity-picker></label>
      <label><span>Sengetid aktiv (binary_sensor)</span><ha-entity-picker data-entity-key="bedtime_entity" allow-custom-entity></ha-entity-picker></label>
      <div class="section">
        <div class="section-top">
          <span class="section-title">Børneprofiler</span>
          <button type="button" class="btn" data-add-child>+ Tilføj barn</button>
        </div>
        <div data-child-list></div>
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
    this.shadowRoot.querySelector("[data-add-child]")?.addEventListener("click", () => {
      const nextNum = (this._config.children?.length || 0) + 1;
      this._config.children = [
        ...(this._config.children || []),
        { slug: `barn_${nextNum}`, name: `Barn ${nextNum}`, icon: "mdi:account-child" },
      ];
      this._rebuildChildren();
      this._emit();
    });
  }

  _rebuildChildren() {
    const host = this.shadowRoot?.querySelector("[data-child-list]");
    if (!host) return;
    const list = Array.isArray(this._config.children) ? this._config.children : [];
    this._childCount = list.length;
    host.innerHTML = list.map((_, idx) => `
      <div class="item-box">
        <div class="row">
          <label><span>Slug</span><input type="text" data-c-field="slug" data-idx="${idx}" placeholder="barn_1" /></label>
          <label><span>Navn</span><input type="text" data-c-field="name" data-idx="${idx}" placeholder="Barn 1" /></label>
          <label><span>Ikon</span><input type="text" data-c-field="icon" data-idx="${idx}" placeholder="mdi:account-child" /></label>
        </div>
        <div><button type="button" class="btn danger" data-rm-child="${idx}">Fjern</button></div>
      </div>
    `).join("");

    host.querySelectorAll("[data-c-field]").forEach((input) => {
      const idx = Number(input.dataset.idx);
      const field = input.dataset.cField;
      input.addEventListener("change", () => {
        this._config.children[idx][field] = input.value;
        this._emit();
      });
    });
    host.querySelectorAll("[data-rm-child]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._config.children.splice(Number(btn.dataset.rmChild), 1);
        this._rebuildChildren();
        this._emit();
      });
    });
    this._syncChildValues();
  }

  _syncChildValues() {
    const host = this.shadowRoot?.querySelector("[data-child-list]");
    if (!host) return;
    const list = Array.isArray(this._config.children) ? this._config.children : [];
    list.forEach((child, idx) => {
      for (const field of ["slug", "name", "icon"]) {
        const input = host.querySelector(`[data-c-field="${field}"][data-idx="${idx}"]`);
        if (input && document.activeElement !== input) {
          input.value = child?.[field] || "";
        }
      }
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
    const list = Array.isArray(this._config.children) ? this._config.children : [];
    if (list.length !== this._childCount) {
      this._rebuildChildren();
    } else {
      this._syncChildValues();
    }
  }
}

if (!customElements.get("ha-familie-hub-card")) {
  customElements.define("ha-familie-hub-card", HAFamilieHubCard);
}
if (!customElements.get("ha-familie-hub-card-editor")) {
  customElements.define("ha-familie-hub-card-editor", HAFamilieHubCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-familie-hub-card",
  name: "HA Familie Hub Card",
  description: "Morgenbriefing, sengetid og skærmtidsstyring med bonus og pause pr. barn",
  preview: true,
});
console.info(
  `%c HA-FAMILIE-HUB-CARD %c v${VERSION} `,
  "color:#fff;background:#8b5cf6;font-weight:800",
  "color:#c4b5fd;background:#102030",
);
