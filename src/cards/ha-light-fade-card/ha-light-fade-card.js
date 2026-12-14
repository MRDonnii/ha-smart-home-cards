const VERSION = "0.1.0";

const DEFAULTS = {
  title: "Lys-fade & gamma",
  subtitle: "Justér bløde tænd/sluk-overgange og opstartskurve i hele huset",
  entities: {
    fade_on: "input_number.lys_fade_taend",
    fade_off: "input_number.lys_fade_sluk",
    fade_ambient: "input_number.lys_fade_ambient",
    gamma_enabled: "input_boolean.lys_gamma_blod_start",
    gamma_low_pct: "input_number.lys_gamma_bund_pct",
    gamma_low_sec: "input_number.lys_gamma_bund_sek",
    fade_office: "input_number.lys_fade_kontor",
    fade_kids: "input_number.lys_fade_boern"
  },
  labels: {
    fade_on: "Fade ind (tænd)",
    fade_off: "Fade ud (sluk)",
    fade_ambient: "Fade til ambient",
    gamma: "Blød opstart (gamma)",
    fade_office: "Kontor – fade ind",
    fade_kids: "Børneværelser – fade ind"
  },
  descriptions: {
    fade_on: "Hvor blødt hele husets lys glider op, når du træder ind i et rum. Synkroniserer automatisk Adaptive Lighting.",
    fade_off: "Hvor roligt lyset dæmpes helt ned til slukket, når et rum har været tomt.",
    fade_ambient: "Overgang mellem lilla aftenlys og varm hvid. Hold på 0,0 s for rent skift uden rød/grøn mellemfarve.",
    gamma: "2-trins blød opstart (som Shelly-gamma): tænder roligt gennem bunden først, så øjnene ikke blændes.",
    fade_office: "Egen tænd-overgang til kontorets loft- og bordlampe.",
    fade_kids: "Egen hurtig men blød tænd-overgang på børneværelserne."
  }
};

const PRESETS = [
  {
    id: "fast",
    name: "Hurtig Hue",
    note: "0,4 s / 1,0 s",
    icon: "mdi:flash-outline",
    values: { fade_on: 0.4, fade_off: 1.0, fade_ambient: 0.0, gamma_enabled: false, fade_office: 0.5, fade_kids: 0.4 }
  },
  {
    id: "balanced",
    name: "Blød standard",
    note: "0,8 s / 1,5 s",
    icon: "mdi:weather-sunset-up",
    values: { fade_on: 0.8, fade_off: 1.5, fade_ambient: 0.0, gamma_enabled: false, fade_office: 0.8, fade_kids: 0.5 }
  },
  {
    id: "gamma",
    name: "Luksus gamma",
    note: "2-trins blød",
    icon: "mdi:chart-bell-curve-cumulative",
    values: { fade_on: 1.0, fade_off: 2.0, fade_ambient: 0.0, gamma_enabled: true, gamma_low_pct: 15, gamma_low_sec: 0.5, fade_office: 0.9, fade_kids: 0.6 }
  }
];

class HALightFadeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._mode = "on";
    this._loop = true;
    this._raf = null;
    this._animStart = 0;
    this._activeCard = "fade_on";
    this._draft = {};
    this._built = false;
  }

  static getStubConfig() {
    return structuredClone(DEFAULTS);
  }

  setConfig(config) {
    this._config = {
      ...DEFAULTS,
      ...config,
      entities: { ...DEFAULTS.entities, ...(config?.entities || {}) },
      labels: { ...DEFAULTS.labels, ...(config?.labels || {}) },
      descriptions: { ...DEFAULTS.descriptions, ...(config?.descriptions || {}) }
    };
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._sync();
  }

  connectedCallback() {
    if (this._built && !this._raf) this._startAnim(this._mode);
  }

  disconnectedCallback() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  _esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  _state(key) {
    const id = this._config?.entities?.[key];
    return id ? this._hass?.states?.[id] : null;
  }

  _num(key, fallback = 0) {
    if (Object.prototype.hasOwnProperty.call(this._draft, key)) return Number(this._draft[key]);
    const st = this._state(key);
    const parsed = Number(st?.state);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  _bool(key) {
    if (Object.prototype.hasOwnProperty.call(this._draft, key)) return Boolean(this._draft[key]);
    return this._state(key)?.state === "on";
  }

  _meta(key, defMin, defMax, defStep) {
    const attrs = this._state(key)?.attributes || {};
    return {
      min: Number.isFinite(Number(attrs.min)) ? Number(attrs.min) : defMin,
      max: Number.isFinite(Number(attrs.max)) ? Number(attrs.max) : defMax,
      step: Number.isFinite(Number(attrs.step)) ? Number(attrs.step) : defStep
    };
  }

  _fmtSec(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "—";
    return `${n.toFixed(1).replace(".", ",")} s`;
  }

  _fmtPct(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "—";
    return `${Math.round(n)} %`;
  }

  _call(domain, service, data) {
    return this._hass?.callService(domain, service, data);
  }

  _commitNumber(key, value) {
    const entityId = this._config?.entities?.[key];
    if (!entityId) return;
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    delete this._draft[key];
    this._call("input_number", "set_value", { entity_id: entityId, value: n });
  }

  _commitBoolean(key, on) {
    const entityId = this._config?.entities?.[key];
    if (!entityId) return;
    delete this._draft[key];
    this._call("input_boolean", on ? "turn_on" : "turn_off", { entity_id: entityId });
  }

  _applyPreset(preset) {
    const vals = preset.values;
    Object.entries(vals).forEach(([key, val]) => {
      if (key === "gamma_enabled") {
        this._draft[key] = Boolean(val);
        this._commitBoolean(key, Boolean(val));
      } else {
        this._draft[key] = Number(val);
        this._commitNumber(key, Number(val));
      }
    });
    this._sync();
    this._startAnim("on", true);
  }

  _build() {
    if (!this._config) return;
    const c = this._config;
    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --sun: #ffc247;
        --amber: #ff9f43;
        --purple: #b37cff;
        --green: var(--dashboard-success, var(--success-color, #22d3a6));
        --muted: var(--secondary-text-color, #94a3b8);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111720)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(148, 163, 184, 0.2)));
        --text: var(--primary-text-color, #f1f5f9);
      }
      * { box-sizing: border-box; }
      button, input { font: inherit; color: inherit; }

      ha-card {
        overflow: hidden;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--sun);
        border-radius: 24px;
        background:
          radial-gradient(circle at 88% -8%, color-mix(in srgb, var(--sun) 16%, transparent), transparent 34%),
          radial-gradient(circle at 8% 12%, color-mix(in srgb, var(--purple) 12%, transparent), transparent 30%),
          linear-gradient(155deg, color-mix(in srgb, var(--surface) 97%, var(--sun) 3%), var(--surface));
        box-shadow: var(--dashboard-shadow-deep, var(--ha-card-box-shadow));
      }

      .shell { padding: 20px; }

      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 16px;
      }

      .eyebrow {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--sun);
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.13em;
        text-transform: uppercase;
      }

      .pulse-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--sun);
        box-shadow: 0 0 14px var(--sun);
        animation: pulse 2.6s ease-in-out infinite;
      }

      h2 {
        margin: 5px 0 3px;
        font-size: 26px;
        line-height: 1.08;
        color: var(--text);
      }

      .sub {
        color: var(--muted);
        font-size: 13px;
      }

      .presets {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
      }

      .preset-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 12px;
        border: 1px solid var(--edge);
        border-radius: 13px;
        background: rgba(255, 255, 255, 0.035);
        cursor: pointer;
        transition: transform 0.15s ease, border-color 0.2s ease, background 0.2s ease;
        text-align: left;
      }

      .preset-btn:hover {
        transform: translateY(-1px);
        border-color: color-mix(in srgb, var(--sun) 55%, var(--edge));
        background: color-mix(in srgb, var(--sun) 10%, transparent);
      }

      .preset-btn.active {
        border-color: color-mix(in srgb, var(--sun) 70%, var(--edge));
        background: color-mix(in srgb, var(--sun) 15%, transparent);
      }

      .preset-btn ha-icon {
        --mdc-icon-size: 18px;
        color: var(--sun);
      }

      .preset-btn b {
        display: block;
        font-size: 12px;
        line-height: 1.15;
      }

      .preset-btn small {
        display: block;
        color: var(--muted);
        font-size: 10px;
      }

      /* Live simulator stage */
      .stage {
        display: grid;
        grid-template-columns: 270px minmax(0, 1fr);
        gap: 14px;
        padding: 15px;
        border: 1px solid color-mix(in srgb, var(--sun) 26%, var(--edge));
        border-radius: 20px;
        background:
          radial-gradient(circle at 18% 50%, color-mix(in srgb, var(--sun) 10%, transparent), transparent 55%),
          rgba(0, 0, 0, 0.18);
        margin-bottom: 16px;
      }

      .lamp-box {
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        min-height: 205px;
        padding: 14px;
        border: 1px solid var(--edge);
        border-radius: 16px;
        background: linear-gradient(180deg, rgba(12, 18, 28, 0.92), rgba(7, 10, 16, 0.96));
      }

      .lamp-top {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 800;
        color: var(--muted);
        z-index: 2;
      }

      .live-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.07);
        color: var(--text);
        font-size: 10px;
        letter-spacing: 0.04em;
      }

      .lamp-arena {
        position: relative;
        width: 140px;
        height: 118px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .lamp-beam {
        position: absolute;
        inset: -14px -30px -24px -30px;
        border-radius: 50%;
        pointer-events: none;
        filter: blur(26px);
        opacity: 0;
        transition: none;
      }

      .lamp-fixture {
        position: relative;
        width: 82px;
        height: 82px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.16);
        display: flex;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.18), rgba(20, 26, 36, 0.95));
        box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.65);
        z-index: 2;
      }

      .lamp-core {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.05);
      }

      .lamp-core ha-icon {
        --mdc-icon-size: 30px;
        color: rgba(255, 255, 255, 0.45);
      }

      .lamp-readout {
        width: 100%;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        z-index: 2;
      }

      .lamp-pct {
        font-size: 22px;
        font-weight: 900;
        font-variant-numeric: tabular-nums;
      }

      .lamp-phase {
        font-size: 11px;
        color: var(--muted);
        text-align: right;
      }

      .graph-box {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
      }

      .graph-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }

      .mode-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .mode-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 34px;
        padding: 0 12px;
        border: 1px solid var(--edge);
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.03);
        color: var(--muted);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
      }

      .mode-btn ha-icon { --mdc-icon-size: 16px; }

      .mode-btn.active {
        border-color: color-mix(in srgb, var(--sun) 60%, var(--edge));
        background: color-mix(in srgb, var(--sun) 15%, transparent);
        color: var(--sun);
      }

      .mode-btn[data-mode="off"].active {
        border-color: color-mix(in srgb, var(--accent) 60%, var(--edge));
        background: color-mix(in srgb, var(--accent) 15%, transparent);
        color: var(--accent);
      }

      .mode-btn[data-mode="ambient"].active {
        border-color: color-mix(in srgb, var(--purple) 65%, var(--edge));
        background: color-mix(in srgb, var(--purple) 18%, transparent);
        color: var(--purple);
      }

      .graph-actions {
        display: flex;
        gap: 6px;
      }

      .icon-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 34px;
        padding: 0 11px;
        border: 1px solid var(--edge);
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.04);
        color: var(--text);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
      }

      .icon-btn.on {
        border-color: color-mix(in srgb, var(--green) 55%, var(--edge));
        color: var(--green);
        background: color-mix(in srgb, var(--green) 11%, transparent);
      }

      .icon-btn ha-icon { --mdc-icon-size: 16px; }

      .svg-wrap {
        position: relative;
        width: 100%;
        height: 132px;
        border: 1px solid var(--edge);
        border-radius: 14px;
        background: rgba(9, 13, 20, 0.72);
        overflow: hidden;
      }

      .svg-wrap svg {
        width: 100%;
        height: 100%;
        display: block;
      }

      .graph-caption {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 11px;
        color: var(--muted);
        flex-wrap: wrap;
      }

      .graph-caption strong {
        color: var(--text);
      }

      .warn-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 800;
      }

      .warn-chip.ok {
        background: color-mix(in srgb, var(--green) 16%, transparent);
        color: var(--green);
      }

      .warn-chip.warn {
        background: color-mix(in srgb, var(--amber) 20%, transparent);
        color: var(--amber);
      }

      /* 6 feature cards grid */
      .cards-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }

      .ctrl-card {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 11px;
        padding: 15px;
        border: 1px solid var(--edge);
        border-top: 3px solid var(--card-accent, var(--sun));
        border-radius: 18px;
        background: linear-gradient(170deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.015));
        transition: border-color 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;
      }

      .ctrl-card.highlight {
        border-color: color-mix(in srgb, var(--card-accent, var(--sun)) 60%, var(--edge));
        box-shadow: 0 0 0 1px color-mix(in srgb, var(--card-accent, var(--sun)) 25%, transparent), 0 10px 26px rgba(0, 0, 0, 0.22);
      }

      .ctrl-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }

      .ctrl-title {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }

      .ctrl-icon {
        width: 38px;
        height: 38px;
        flex: 0 0 auto;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: color-mix(in srgb, var(--card-accent, var(--sun)) 16%, transparent);
        color: var(--card-accent, var(--sun));
      }

      .ctrl-icon ha-icon { --mdc-icon-size: 21px; }

      .ctrl-title h3 {
        margin: 0;
        font-size: 14px;
        line-height: 1.2;
        color: var(--text);
      }

      .ctrl-tag {
        display: inline-block;
        margin-top: 2px;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--card-accent, var(--sun));
      }

      .ctrl-val {
        font-size: 18px;
        font-weight: 900;
        font-variant-numeric: tabular-nums;
        color: var(--card-accent, var(--sun));
        white-space: nowrap;
      }

      .ctrl-desc {
        margin: 0;
        font-size: 12px;
        line-height: 1.42;
        color: var(--muted);
      }

      .mini-viz {
        height: 36px;
        border-radius: 10px;
        background: rgba(0, 0, 0, 0.24);
        border: 1px solid rgba(255, 255, 255, 0.06);
        padding: 4px 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .mini-viz svg {
        flex: 1 1 auto;
        height: 26px;
        display: block;
      }

      .play-mini {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 24px;
        padding: 0 8px;
        border: 1px solid var(--edge);
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.05);
        color: var(--text);
        font-size: 10px;
        font-weight: 800;
        cursor: pointer;
      }

      .play-mini:hover {
        border-color: var(--card-accent, var(--sun));
        color: var(--card-accent, var(--sun));
      }

      .play-mini ha-icon { --mdc-icon-size: 13px; }

      .slider-row {
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr) 28px;
        align-items: center;
        gap: 8px;
      }

      .step-btn {
        width: 28px;
        height: 28px;
        border: 1px solid var(--edge);
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.04);
        color: var(--text);
        font-size: 15px;
        font-weight: 800;
        line-height: 1;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .step-btn:hover {
        border-color: var(--card-accent, var(--sun));
        color: var(--card-accent, var(--sun));
      }

      input[type="range"] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: linear-gradient(
          90deg,
          var(--card-accent, var(--sun)) 0%,
          var(--card-accent, var(--sun)) var(--pct, 30%),
          rgba(255, 255, 255, 0.12) var(--pct, 30%),
          rgba(255, 255, 255, 0.12) 100%
        );
        outline: none;
        cursor: pointer;
      }

      input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: #fff;
        border: 3px solid var(--card-accent, var(--sun));
        box-shadow: 0 0 10px color-mix(in srgb, var(--card-accent, var(--sun)) 65%, transparent);
        cursor: pointer;
      }

      input[type="range"]::-moz-range-thumb {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: #fff;
        border: 3px solid var(--card-accent, var(--sun));
        box-shadow: 0 0 10px color-mix(in srgb, var(--card-accent, var(--sun)) 65%, transparent);
        cursor: pointer;
      }

      .range-bounds {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        color: var(--muted);
        margin-top: -5px;
      }

      /* Gamma toggle & sub-sliders */
      .gamma-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 9px 12px;
        border: 1px solid var(--edge);
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.04);
        cursor: pointer;
      }

      .gamma-toggle.on {
        border-color: color-mix(in srgb, var(--green) 55%, var(--edge));
        background: color-mix(in srgb, var(--green) 12%, transparent);
      }

      .gamma-toggle span {
        font-size: 12px;
        font-weight: 800;
      }

      .pill-switch {
        position: relative;
        width: 40px;
        height: 22px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        flex: 0 0 auto;
        transition: background 0.2s ease;
      }

      .pill-switch:after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #cbd5e1;
        transition: left 0.2s ease, background 0.2s ease;
      }

      .gamma-toggle.on .pill-switch {
        background: color-mix(in srgb, var(--green) 38%, transparent);
      }

      .gamma-toggle.on .pill-switch:after {
        left: 21px;
        background: var(--green);
        box-shadow: 0 0 9px var(--green);
      }

      .sub-sliders {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        transition: opacity 0.2s ease;
      }

      .sub-sliders.disabled {
        opacity: 0.45;
      }

      .sub-box {
        padding: 8px 9px;
        border: 1px solid var(--edge);
        border-radius: 11px;
        background: rgba(0, 0, 0, 0.18);
      }

      .sub-head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        font-size: 10px;
        color: var(--muted);
        margin-bottom: 6px;
      }

      .sub-head b {
        color: var(--text);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }

      @keyframes pulse {
        50% { opacity: 0.45; transform: scale(0.76); }
      }

      @media (max-width: 1120px) {
        .cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }

      @media (max-width: 780px) {
        .stage { grid-template-columns: 1fr; }
        .lamp-box { min-height: 175px; }
        header { flex-direction: column; }
        .presets { justify-content: flex-start; }
      }

      @media (max-width: 600px) {
        .shell { padding: 14px; }
        .cards-grid { grid-template-columns: 1fr; }
        h2 { font-size: 22px; }
      }
    </style>

    <ha-card>
      <div class="shell">
        <header>
          <div>
            <div class="eyebrow"><i class="pulse-dot"></i>Lysovergange &amp; kurve</div>
            <h2>${this._esc(c.title)}</h2>
            <div class="sub">${this._esc(c.subtitle)}</div>
          </div>
          <div class="presets">
            ${PRESETS.map((p) => `
              <button class="preset-btn" data-preset="${p.id}">
                <ha-icon icon="${p.icon}"></ha-icon>
                <span><b>${this._esc(p.name)}</b><small>${this._esc(p.note)}</small></span>
              </button>
            `).join("")}
          </div>
        </header>

        <section class="stage">
          <div class="lamp-box">
            <div class="lamp-top">
              <span data-lamp-title>Live simulering</span>
              <span class="live-pill" data-live-time>0,0 s</span>
            </div>
            <div class="lamp-arena">
              <div class="lamp-beam" data-lamp-beam></div>
              <div class="lamp-fixture" data-lamp-fixture>
                <div class="lamp-core" data-lamp-core>
                  <ha-icon icon="mdi:lightbulb-on-outline" data-lamp-icon></ha-icon>
                </div>
              </div>
            </div>
            <div class="lamp-readout">
              <span class="lamp-pct" data-lamp-pct>0 %</span>
              <span class="lamp-phase" data-lamp-phase>Klar</span>
            </div>
          </div>

          <div class="graph-box">
            <div class="graph-bar">
              <div class="mode-tabs">
                <button class="mode-btn active" data-mode="on"><ha-icon icon="mdi:weather-sunset-up"></ha-icon>Tænd</button>
                <button class="mode-btn" data-mode="off"><ha-icon icon="mdi:weather-sunset-down"></ha-icon>Sluk</button>
                <button class="mode-btn" data-mode="ambient"><ha-icon icon="mdi:palette-outline"></ha-icon>Ambient</button>
                <button class="mode-btn" data-mode="office"><ha-icon icon="mdi:desk"></ha-icon>Kontor</button>
                <button class="mode-btn" data-mode="kids"><ha-icon icon="mdi:bed-outline"></ha-icon>Værelser</button>
              </div>
              <div class="graph-actions">
                <button class="icon-btn" data-replay><ha-icon icon="mdi:play"></ha-icon>Afspil</button>
                <button class="icon-btn on" data-loop><ha-icon icon="mdi:repeat"></ha-icon>Loop</button>
              </div>
            </div>

            <div class="svg-wrap">
              <svg viewBox="0 0 460 132" preserveAspectRatio="none" data-curve-svg>
                <defs>
                  <linearGradient id="fadeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#ffc247" stop-opacity="0.38" data-grad-top></stop>
                    <stop offset="100%" stop-color="#ffc247" stop-opacity="0.02" data-grad-bot></stop>
                  </linearGradient>
                </defs>
                <g stroke="rgba(148,163,184,0.13)" stroke-width="1">
                  <line x1="28" y1="20" x2="444" y2="20"></line>
                  <line x1="28" y1="64" x2="444" y2="64" stroke-dasharray="3 4"></line>
                  <line x1="28" y1="108" x2="444" y2="108"></line>
                </g>
                <text x="6" y="24" fill="rgba(148,163,184,0.65)" font-size="9" font-family="sans-serif">100%</text>
                <text x="10" y="68" fill="rgba(148,163,184,0.5)" font-size="9" font-family="sans-serif">50%</text>
                <text x="14" y="112" fill="rgba(148,163,184,0.65)" font-size="9" font-family="sans-serif">0%</text>
                <path data-ref-path fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="1.5" stroke-dasharray="4 4"></path>
                <path data-area-path fill="url(#fadeFill)"></path>
                <path data-main-path fill="none" stroke="#ffc247" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>
                <line data-play-line x1="28" y1="16" x2="28" y2="112" stroke="rgba(255,255,255,0.25)" stroke-width="1" stroke-dasharray="2 3"></line>
                <circle data-play-halo cx="28" cy="108" r="11" fill="#ffc247" opacity="0.24"></circle>
                <circle data-play-dot cx="28" cy="108" r="5" fill="#ffffff" stroke="#ffc247" stroke-width="2.5"></circle>
              </svg>
            </div>

            <div class="graph-caption">
              <span data-curve-desc>Glider fra 0 % til 100 % på 0,8 s</span>
              <span class="warn-chip ok" data-curve-badge>Blød overgang</span>
            </div>
          </div>
        </section>

        <section class="cards-grid">
          ${this._sliderCard({
            key: "fade_on",
            mode: "on",
            accent: "#ffc247",
            icon: "mdi:weather-sunset-up",
            tag: "Hele huset",
            title: c.labels.fade_on,
            desc: c.descriptions.fade_on,
            minLabel: "0,0 s (straks)",
            maxLabel: "5,0 s (langsom)",
            miniPath: "M2 23 C18 22, 32 4, 82 3"
          })}

          ${this._sliderCard({
            key: "fade_off",
            mode: "off",
            accent: "#38bdf8",
            icon: "mdi:weather-sunset-down",
            tag: "Hele huset",
            title: c.labels.fade_off,
            desc: c.descriptions.fade_off,
            minLabel: "0,0 s (straks)",
            maxLabel: "10,0 s (blød)",
            miniPath: "M2 3 C34 4, 52 22, 82 23"
          })}

          ${this._sliderCard({
            key: "fade_ambient",
            mode: "ambient",
            accent: "#b37cff",
            icon: "mdi:palette-outline",
            tag: "Aften & lilla",
            title: c.labels.fade_ambient,
            desc: c.descriptions.fade_ambient,
            minLabel: "0,0 s (ren)",
            maxLabel: "5,0 s (glid)",
            miniPath: "M2 18 L34 18 L36 6 L82 6"
          })}

          <article class="ctrl-card" data-card="gamma" style="--card-accent:#22d3a6">
            <div>
              <div class="ctrl-head">
                <div class="ctrl-title">
                  <div class="ctrl-icon"><ha-icon icon="mdi:chart-bell-curve-cumulative"></ha-icon></div>
                  <div>
                    <h3>${this._esc(c.labels.gamma)}</h3>
                    <span class="ctrl-tag">Shelly-stil kurve</span>
                  </div>
                </div>
                <div class="ctrl-val" data-gamma-state>Fra</div>
              </div>
              <p class="ctrl-desc">${this._esc(c.descriptions.gamma)}</p>
            </div>

            <div class="mini-viz">
              <svg viewBox="0 0 86 26" preserveAspectRatio="none">
                <path d="M2 23 L82 3" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="1.4" stroke-dasharray="3 3"></path>
                <path d="M2 23 Q34 21 44 17 T82 3" fill="none" stroke="#22d3a6" stroke-width="2.4" stroke-linecap="round"></path>
              </svg>
              <button class="play-mini" data-test-mode="on"><ha-icon icon="mdi:play"></ha-icon>Vis</button>
            </div>

            <button class="gamma-toggle" data-gamma-toggle>
              <span data-gamma-toggle-text>Aktivér 2-trins blød opstart</span>
              <i class="pill-switch"></i>
            </button>

            <div class="sub-sliders" data-gamma-subs>
              <div class="sub-box">
                <div class="sub-head"><span>Startniveau</span><b data-val="gamma_low_pct">15 %</b></div>
                <input type="range" min="5" max="35" step="1" data-range="gamma_low_pct" style="--card-accent:#22d3a6">
              </div>
              <div class="sub-box">
                <div class="sub-head"><span>Starttid</span><b data-val="gamma_low_sec">0,5 s</b></div>
                <input type="range" min="0.2" max="2.0" step="0.1" data-range="gamma_low_sec" style="--card-accent:#22d3a6">
              </div>
            </div>
          </article>

          ${this._sliderCard({
            key: "fade_office",
            mode: "office",
            accent: "#fb923c",
            icon: "mdi:desk",
            tag: "Særskilt rum",
            title: c.labels.fade_office,
            desc: c.descriptions.fade_office,
            minLabel: "0,0 s",
            maxLabel: "5,0 s",
            miniPath: "M2 23 Q28 20 82 3"
          })}

          ${this._sliderCard({
            key: "fade_kids",
            mode: "kids",
            accent: "#f472b6",
            icon: "mdi:bed-outline",
            tag: "Særskilt rum",
            title: c.labels.fade_kids,
            desc: c.descriptions.fade_kids,
            minLabel: "0,0 s",
            maxLabel: "3,0 s",
            miniPath: "M2 23 Q22 14 82 3"
          })}
        </section>
      </div>
    </ha-card>`;

    this._built = true;
    this._bind();
    this._sync();
    this._startAnim(this._mode);
  }

  _sliderCard({ key, mode, accent, icon, tag, title, desc, minLabel, maxLabel, miniPath }) {
    return `
      <article class="ctrl-card" data-card="${key}" style="--card-accent:${accent}">
        <div>
          <div class="ctrl-head">
            <div class="ctrl-title">
              <div class="ctrl-icon"><ha-icon icon="${icon}"></ha-icon></div>
              <div>
                <h3>${this._esc(title)}</h3>
                <span class="ctrl-tag">${this._esc(tag)}</span>
              </div>
            </div>
            <div class="ctrl-val" data-val="${key}">—</div>
          </div>
          <p class="ctrl-desc">${this._esc(desc)}</p>
        </div>

        <div class="mini-viz">
          <svg viewBox="0 0 86 26" preserveAspectRatio="none">
            <path d="${miniPath}" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"></path>
          </svg>
          <button class="play-mini" data-test-mode="${mode}"><ha-icon icon="mdi:play"></ha-icon>Vis</button>
        </div>

        <div>
          <div class="slider-row">
            <button class="step-btn" data-step="${key}" data-dir="-1" aria-label="Mindre">−</button>
            <input type="range" data-range="${key}" style="--card-accent:${accent}">
            <button class="step-btn" data-step="${key}" data-dir="1" aria-label="Mere">+</button>
          </div>
          <div class="range-bounds">
            <span>${this._esc(minLabel)}</span>
            <span>${this._esc(maxLabel)}</span>
          </div>
        </div>
      </article>
    `;
  }

  _modeForKey(key) {
    if (key === "fade_off") return "off";
    if (key === "fade_ambient") return "ambient";
    if (key === "fade_office") return "office";
    if (key === "fade_kids") return "kids";
    return "on";
  }

  _bind() {
    const root = this.shadowRoot;

    root.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = PRESETS.find((p) => p.id === btn.dataset.preset);
        if (preset) this._applyPreset(preset);
      });
    });

    root.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => this._startAnim(btn.dataset.mode, true));
    });

    root.querySelectorAll("[data-test-mode]").forEach((btn) => {
      btn.addEventListener("click", () => this._startAnim(btn.dataset.testMode, true));
    });

    root.querySelector("[data-replay]")?.addEventListener("click", () => this._startAnim(this._mode, true));

    root.querySelector("[data-loop]")?.addEventListener("click", (ev) => {
      this._loop = !this._loop;
      ev.currentTarget.classList.toggle("on", this._loop);
      if (this._loop && !this._raf) this._startAnim(this._mode, true);
    });

    root.querySelector("[data-gamma-toggle]")?.addEventListener("click", () => {
      const next = !this._bool("gamma_enabled");
      this._draft.gamma_enabled = next;
      this._commitBoolean("gamma_enabled", next);
      this._sync();
      this._startAnim("on", true);
    });

    root.querySelectorAll("[data-range]").forEach((input) => {
      const key = input.dataset.range;
      input.addEventListener("input", () => {
        this._draft[key] = Number(input.value);
        this._updateSingleSliderVisual(key, input);
        this._renderCurve();
        this._startAnim(this._modeForKey(key), true);
      });
      input.addEventListener("change", () => {
        this._commitNumber(key, Number(input.value));
      });
    });

    root.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.step;
        const dir = Number(btn.dataset.dir);
        const input = root.querySelector(`[data-range="${key}"]`);
        if (!input) return;
        const min = Number(input.min);
        const max = Number(input.max);
        const step = Number(input.step) || 0.1;
        const next = Math.min(max, Math.max(min, Math.round((this._num(key, min) + dir * step) * 100) / 100));
        this._draft[key] = next;
        input.value = String(next);
        this._updateSingleSliderVisual(key, input);
        this._commitNumber(key, next);
        this._renderCurve();
        this._startAnim(this._modeForKey(key), true);
      });
    });
  }

  _updateSingleSliderVisual(key, input) {
    const val = this._num(key, Number(input.min) || 0);
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 1;
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    input.style.setProperty("--pct", `${pct.toFixed(1)}%`);
    const out = this.shadowRoot.querySelector(`[data-val="${key}"]`);
    if (out) out.textContent = key === "gamma_low_pct" ? this._fmtPct(val) : this._fmtSec(val);
  }

  _sync() {
    if (!this._built) return;
    const root = this.shadowRoot;
    const defaults = {
      fade_on: [0, 5, 0.1, 0.8],
      fade_off: [0, 10, 0.1, 1.5],
      fade_ambient: [0, 5, 0.1, 0.0],
      gamma_low_pct: [5, 35, 1, 15],
      gamma_low_sec: [0.2, 2.0, 0.1, 0.5],
      fade_office: [0, 5, 0.1, 0.8],
      fade_kids: [0, 3, 0.1, 0.5]
    };

    Object.entries(defaults).forEach(([key, [dMin, dMax, dStep, dVal]]) => {
      const input = root.querySelector(`[data-range="${key}"]`);
      if (!input) return;
      const meta = this._meta(key, dMin, dMax, dStep);
      input.min = String(meta.min);
      input.max = String(meta.max);
      input.step = String(meta.step);
      const val = this._num(key, dVal);
      if (root.activeElement !== input) input.value = String(val);
      this._updateSingleSliderVisual(key, input);
    });

    const gammaOn = this._bool("gamma_enabled");
    const gammaState = root.querySelector("[data-gamma-state]");
    if (gammaState) gammaState.textContent = gammaOn ? "Aktiv" : "Fra";
    const toggleBtn = root.querySelector("[data-gamma-toggle]");
    toggleBtn?.classList.toggle("on", gammaOn);
    const toggleTxt = root.querySelector("[data-gamma-toggle-text]");
    if (toggleTxt) toggleTxt.textContent = gammaOn ? "Blød gamma-opstart er aktiv" : "Aktivér 2-trins blød opstart";
    root.querySelector("[data-gamma-subs]")?.classList.toggle("disabled", !gammaOn);

    // Highlight matching preset if any
    const curOn = this._num("fade_on", 0.8);
    const curOff = this._num("fade_off", 1.5);
    root.querySelectorAll("[data-preset]").forEach((btn) => {
      const p = PRESETS.find((x) => x.id === btn.dataset.preset);
      const match = p &&
        Math.abs(curOn - p.values.fade_on) < 0.05 &&
        Math.abs(curOff - p.values.fade_off) < 0.05 &&
        gammaOn === Boolean(p.values.gamma_enabled);
      btn.classList.toggle("active", Boolean(match));
    });

    this._renderCurve();
  }

  _curveSpec(mode = this._mode) {
    const gammaOn = this._bool("gamma_enabled");
    const lowPct = Math.max(5, Math.min(35, this._num("gamma_low_pct", 15)));
    const lowSec = Math.max(0.2, Math.min(2.0, this._num("gamma_low_sec", 0.5)));

    if (mode === "off") {
      const dur = Math.max(0, this._num("fade_off", 1.5));
      return {
        mode,
        color: "#38bdf8",
        totalSec: Math.max(dur, 0.25),
        actualSec: dur,
        label: `Fade ud: 100 % → 0 % på ${this._fmtSec(dur)}`,
        badge: dur >= 1.2 ? "Blød afdæmpning" : dur === 0 ? "Øjeblikkeligt sluk" : "Hurtig sluk",
        badgeClass: "ok",
        evalAt: (t) => (dur <= 0.01 ? 0 : Math.max(0, 100 * (1 - t / dur)))
      };
    }

    if (mode === "ambient") {
      const dur = Math.max(0, this._num("fade_ambient", 0.0));
      const clean = dur <= 0.01;
      return {
        mode,
        color: "#b37cff",
        totalSec: Math.max(dur, 0.8),
        actualSec: dur,
        label: clean
          ? "Ambient-skift: 0,0 s direkte farveskift → ren overgang uden rød/grøn"
          : `Ambient-skift: farve glider over ${this._fmtSec(dur)} (kan give rødlig mellemfarve)`,
        badge: clean ? "Ingen mellemfarver" : "Farvesweep aktivt",
        badgeClass: clean ? "ok" : "warn",
        evalAt: (t) => {
          if (clean) return t < 0.32 ? 12 : 88;
          const u = Math.min(1, t / Math.max(0.05, dur));
          return 12 + u * 76;
        }
      };
    }

    if (mode === "office") {
      const dur = Math.max(0, this._num("fade_office", 0.8));
      return {
        mode,
        color: "#fb923c",
        totalSec: Math.max(dur, 0.25),
        actualSec: dur,
        label: `Kontor tænder: 0 % → 100 % på ${this._fmtSec(dur)}`,
        badge: dur >= 0.6 ? "Blød kontorstart" : "Hurtig start",
        badgeClass: "ok",
        evalAt: (t) => (dur <= 0.01 ? 100 : Math.min(100, 100 * (t / dur)))
      };
    }

    if (mode === "kids") {
      const dur = Math.max(0, this._num("fade_kids", 0.5));
      return {
        mode,
        color: "#f472b6",
        totalSec: Math.max(dur, 0.25),
        actualSec: dur,
        label: `Børneværelser tænder: 0 % → 100 % på ${this._fmtSec(dur)}`,
        badge: "Hurtig & blød",
        badgeClass: "ok",
        evalAt: (t) => (dur <= 0.01 ? 100 : Math.min(100, 100 * (t / dur)))
      };
    }

    // Default: "on" (Hele huset tænd + valgfri gamma)
    const mainDur = Math.max(0, this._num("fade_on", 0.8));
    if (gammaOn) {
      const total = lowSec + Math.max(mainDur, 0.1);
      return {
        mode: "on",
        color: "#22d3a6",
        totalSec: total,
        actualSec: total,
        gamma: true,
        lowPct,
        lowSec,
        label: `Gamma 2-trins: 0 → ${Math.round(lowPct)} % (${this._fmtSec(lowSec)}) → 100 % (${this._fmtSec(mainDur)})`,
        badge: "Gamma-kurve aktiv",
        badgeClass: "ok",
        evalAt: (t) => {
          if (t <= lowSec) {
            const u = t / Math.max(0.05, lowSec);
            return lowPct * Math.pow(u, 1.6);
          }
          const u2 = Math.min(1, (t - lowSec) / Math.max(0.05, mainDur));
          return lowPct + (100 - lowPct) * (1 - Math.pow(1 - u2, 1.35));
        }
      };
    }

    return {
      mode: "on",
      color: "#ffc247",
      totalSec: Math.max(mainDur, 0.25),
      actualSec: mainDur,
      label: `Fade ind: 0 % → 100 % på ${this._fmtSec(mainDur)}`,
      badge: mainDur >= 0.6 ? "Blød opfade" : mainDur === 0 ? "Øjeblikkeligt tænd" : "Hurtig opfade",
      badgeClass: "ok",
      evalAt: (t) => (mainDur <= 0.01 ? 100 : Math.min(100, 100 * (t / mainDur)))
    };
  }

  _renderCurve() {
    if (!this._built) return;
    const root = this.shadowRoot;
    const spec = this._curveSpec(this._mode);
    const x0 = 28, x1 = 444, yTop = 20, yBot = 108;
    const steps = 64;

    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const t = u * spec.totalSec;
      const pct = Math.max(0, Math.min(100, spec.evalAt(t)));
      const x = x0 + u * (x1 - x0);
      const y = yBot - (pct / 100) * (yBot - yTop);
      pts.push([x, y]);
    }

    const lineD = pts.map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const areaD = `${lineD} L${x1} ${yBot} L${x0} ${yBot} Z`;
    const refD = spec.mode === "off"
      ? `M${x0} ${yTop} L${x1} ${yBot}`
      : `M${x0} ${yBot} L${x1} ${yTop}`;

    root.querySelector("[data-main-path]")?.setAttribute("d", lineD);
    root.querySelector("[data-main-path]")?.setAttribute("stroke", spec.color);
    root.querySelector("[data-area-path]")?.setAttribute("d", areaD);
    root.querySelector("[data-ref-path]")?.setAttribute("d", refD);
    root.querySelector("[data-grad-top]")?.setAttribute("stop-color", spec.color);
    root.querySelector("[data-grad-bot]")?.setAttribute("stop-color", spec.color);
    root.querySelector("[data-play-halo]")?.setAttribute("fill", spec.color);
    root.querySelector("[data-play-dot]")?.setAttribute("stroke", spec.color);

    const desc = root.querySelector("[data-curve-desc]");
    if (desc) desc.textContent = spec.label;
    const badge = root.querySelector("[data-curve-badge]");
    if (badge) {
      badge.textContent = spec.badge;
      badge.className = `warn-chip ${spec.badgeClass}`;
    }

    // Highlight active mode button and corresponding card
    root.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === this._mode);
    });
    const highlightMap = {
      on: this._bool("gamma_enabled") ? "gamma" : "fade_on",
      off: "fade_off",
      ambient: "fade_ambient",
      office: "fade_office",
      kids: "fade_kids"
    };
    const activeCardKey = highlightMap[this._mode] || "fade_on";
    root.querySelectorAll("[data-card]").forEach((el) => {
      el.classList.toggle("highlight", el.dataset.card === activeCardKey);
    });
  }

  _startAnim(mode, restart = false) {
    this._mode = mode || "on";
    this._renderCurve();
    if (this._raf && restart) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    this._animStart = performance.now();
    if (!this._raf) {
      const tick = (now) => {
        if (!this.isConnected) {
          this._raf = null;
          return;
        }
        const spec = this._curveSpec(this._mode);
        const holdSec = 0.85;
        const cycleMs = (spec.totalSec + holdSec) * 1000;
        const elapsedMs = now - this._animStart;

        if (!this._loop && elapsedMs >= cycleMs) {
          this._paintFrame(spec, spec.totalSec);
          this._raf = null;
          return;
        }

        const localSec = (elapsedMs % cycleMs) / 1000;
        const clampedSec = Math.min(spec.totalSec, localSec);
        this._paintFrame(spec, clampedSec, localSec > spec.totalSec);
        this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
    }
  }

  _paintFrame(spec, tSec, holding = false) {
    const root = this.shadowRoot;
    const u = spec.totalSec > 0 ? Math.max(0, Math.min(1, tSec / spec.totalSec)) : 1;
    const pct = Math.max(0, Math.min(100, spec.evalAt(tSec)));

    // Move SVG playhead
    const x0 = 28, x1 = 444, yTop = 20, yBot = 108;
    const px = x0 + u * (x1 - x0);
    const py = yBot - (pct / 100) * (yBot - yTop);
    root.querySelector("[data-play-dot]")?.setAttribute("cx", px.toFixed(1));
    root.querySelector("[data-play-dot]")?.setAttribute("cy", py.toFixed(1));
    root.querySelector("[data-play-halo]")?.setAttribute("cx", px.toFixed(1));
    root.querySelector("[data-play-halo]")?.setAttribute("cy", py.toFixed(1));
    const pLine = root.querySelector("[data-play-line]");
    if (pLine) {
      pLine.setAttribute("x1", px.toFixed(1));
      pLine.setAttribute("x2", px.toFixed(1));
    }

    // Animate lamp glow & color
    const beam = root.querySelector("[data-lamp-beam]");
    const core = root.querySelector("[data-lamp-core]");
    const fixture = root.querySelector("[data-lamp-fixture]");
    const icon = root.querySelector("[data-lamp-icon]");
    const pctEl = root.querySelector("[data-lamp-pct]");
    const timeEl = root.querySelector("[data-live-time]");
    const phaseEl = root.querySelector("[data-lamp-phase]");

    let rgb = [255, 210, 125];
    let phaseText = holding ? "Færdig" : "Fader op…";

    if (spec.mode === "off") {
      rgb = [255, 206, 120];
      phaseText = holding ? "Slukket" : "Dæmper ned…";
    } else if (spec.mode === "ambient") {
      const clean = spec.actualSec <= 0.01;
      if (clean) {
        if (tSec < 0.32) {
          rgb = [168, 85, 247];
          phaseText = "Lilla ambient";
        } else {
          rgb = [255, 212, 130];
          phaseText = holding ? "Rent varm hvid" : "Direkte skift!";
        }
      } else {
        // Visuelt farvesweep lilla -> rødlig -> varm hvid når ambient fade > 0
        if (u < 0.5) {
          const k = u * 2;
          rgb = [
            Math.round(168 + (244 - 168) * k),
            Math.round(85 + (63 - 85) * k),
            Math.round(247 + (115 - 247) * k)
          ];
          phaseText = "Glider gennem rød…";
        } else {
          const k = (u - 0.5) * 2;
          rgb = [
            Math.round(244 + (255 - 244) * k),
            Math.round(63 + (212 - 63) * k),
            Math.round(115 + (130 - 115) * k)
          ];
          phaseText = holding ? "Varm hvid" : "Mod varm hvid…";
        }
      }
    } else if (spec.gamma) {
      phaseText = holding ? "Fuldt lys" : (tSec <= spec.lowSec ? "Trin 1: Blød bund…" : "Trin 2: Op til fuldt…");
    }

    const intensity = Math.max(0, Math.min(1, pct / 100));
    const [r, g, b] = rgb;
    if (beam) {
      beam.style.background = `radial-gradient(circle, rgba(${r},${g},${b},0.92), rgba(${r},${g},${b},0) 70%)`;
      beam.style.opacity = String((0.06 + intensity * 0.84).toFixed(2));
    }
    if (core) {
      core.style.background = `radial-gradient(circle, rgba(${r},${g},${b},${(0.14 + intensity * 0.86).toFixed(2)}), rgba(${r},${g},${b},${(0.05 + intensity * 0.45).toFixed(2)}))`;
      core.style.boxShadow = `0 0 ${Math.round(6 + intensity * 26)}px rgba(${r},${g},${b},${(0.15 + intensity * 0.7).toFixed(2)})`;
    }
    if (fixture) {
      fixture.style.borderColor = `rgba(${r},${g},${b},${(0.18 + intensity * 0.68).toFixed(2)})`;
    }
    if (icon) {
      icon.style.color = intensity > 0.45 ? "#1b1406" : `rgba(${r},${g},${b},${(0.45 + intensity * 0.55).toFixed(2)})`;
    }
    if (pctEl) {
      pctEl.textContent = `${Math.round(pct)} %`;
      pctEl.style.color = `rgb(${r},${g},${b})`;
    }
    if (timeEl) {
      timeEl.textContent = this._fmtSec(spec.actualSec === 0 ? 0 : tSec);
    }
    if (phaseEl) {
      phaseEl.textContent = phaseText;
    }
  }

  getCardSize() {
    return 8;
  }
}

if (!customElements.get("ha-light-fade-card")) {
  customElements.define("ha-light-fade-card", HALightFadeCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-light-fade-card",
  name: "HA Light Fade Card",
  description: "Visuel og animeret styring af lys-fade, ambient-overgang og blød gamma-opstart",
  preview: true
});

console.info(
  `%c HA-LIGHT-FADE-CARD %c ${VERSION} `,
  "color:#1b1300;background:#ffc247;font-weight:800",
  "color:#ffc247;background:#102030"
);
