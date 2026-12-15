// HA Front Studio V2 Card (v2.0.0) — Complete, unified, redesigned front page
// built from the ground up with bespoke animated V2 modules for BOTH iPhone and PC:
//   - Cinematic Weather Hero V2 (WebGL clouds, 2D physics, SVG icons, PC+mobile menu button, 6h forecast, alerts, next)
//   - Live Camera Hub V2 (3 auto-groups, 12 cameras, <ha-camera-stream>, AI detection glow, iPhone tabs)
//   - Live Vitals Cockpit V2 (3-phase power, price, district heating, spinning ventilation, pool waves, pet meals, security, power save, settings)
//   - Family Avatars V2 (animated SVG battery rings, live location & Waze travel time)
//   - EV Cockpit V2 (animated charging cable power pulses + 5 direct 1-tap controls)
//   - Interactive Electricity Price & EV Charge Plan V2 (24/48h bars, rising EV bolts, cheap bubbles, power-save bands)
//   - Home Overview V2 (Monthly Elec/Heat/Water + CO2/NVR, 12 Living Room tiles, 7-Calendar Family Timeline)
// All native conditionals & visibility rules evaluated live with zero duplicate card instances.

import "./ha-front-hero-v2-card.js";
import "./v2-standalone-cards.js";
import "./v2-viewport-layout-card.js";
import { collectConditionEntities, evalConditions } from "./conditions.js";
import { CameraHubV2Controller } from "./module-cameras.js";
import { VitalsRowV2Controller } from "./module-vitals.js";
import { FamilyV2Controller, EvCockpitV2Controller } from "./module-family-ev.js";
import { EnergyPriceV2Controller } from "./module-energy-price.js";
import { ConsumptionV2Controller, RoomsV2Controller, CalendarV2Controller } from "./module-home-overview.js";
import { STUDIO_V2_CSS } from "./studio-styles.js";

const STUDIO_VERSION = "2.0.0";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

class HaFrontStudioV2Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._heroEl = null;
    this._panels = []; // [{ id, cfg, el, jumpEl, ctrl, conditions, hidden }]
    this._condEntities = new Set();
    this._onTheme = (e) => {
      const accent = e?.detail?.accent;
      if (accent) this.style.setProperty("--v2-shell-accent", accent);
    };
    this._onNavbar = () => this._syncNavbarSpace();
  }

  static getStubConfig() {
    return {
      hero: {
        title: "Hjemmet lige nu",
        weather: "weather.home",
        sun_entity: "sun.sun",
        desktop_sidebar: "drawer",
      },
      modules: [],
    };
  }

  getCardSize() {
    return 14;
  }

  getGridOptions() {
    return { rows: 14, columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Ugyldig konfiguration til ha-front-studio-v2-card");
    this._config = {
      columns_left: "minmax(0, 1.02fr)",
      columns_right: "minmax(0, 0.98fr)",
      gap: "12px",
      ambient_glow: true,
      mobile_jump_bar: true,
      hero: null,
      modules: [],
      ...config,
    };
    this._collectConditionEntities();
    this._build();
  }

  connectedCallback() {
    this.shadowRoot?.addEventListener("front-v2-theme", this._onTheme);
    window.addEventListener("th-navbar-connected", this._onNavbar);
    this._syncNavbarSpace();
  }

  disconnectedCallback() {
    this.shadowRoot?.removeEventListener("front-v2-theme", this._onTheme);
    window.removeEventListener("th-navbar-connected", this._onNavbar);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) return;
    if (this._heroEl) this._heroEl.hass = hass;

    for (const p of this._panels) {
      const visible = evalConditions(hass, p.conditions);
      let hasContent = true;
      if (visible && p.ctrl) {
        const res = p.ctrl.update(hass);
        if (typeof res === "number" && res === 0) hasContent = false;
      }
      const show = visible && hasContent;
      if (p.hidden !== !show) {
        p.hidden = !show;
        p.el.hidden = !show;
        if (p.jumpEl) p.jumpEl.hidden = !show;
      }
    }
  }

  _collectConditionEntities() {
    this._condEntities = new Set();
    for (const m of this._config?.modules || []) {
      collectConditionEntities(m.conditions || m.visibility, this._condEntities);
      for (const t of m.tiles || []) {
        collectConditionEntities(t.conditions || t.visibility, this._condEntities);
      }
    }
  }

  _syncNavbarSpace() {
    const pad = this._config?.bottom_gap ? `${Number(this._config.bottom_gap)}px` : "102px";
    this.style.setProperty("--v2-bottom-pad", pad);
  }

  _navigate(path) {
    if (!path) return;
    history.pushState(null, "", path);
    window.dispatchEvent(new Event("location-changed"));
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _build() {
    const cfg = this._config;
    this._panels = [];

    this.style.setProperty("--v2-col-left", cfg.columns_left || "minmax(0, 1.02fr)");
    this.style.setProperty("--v2-col-right", cfg.columns_right || "minmax(0, 0.98fr)");
    this.style.setProperty("--v2-gap", cfg.gap || "12px");

    this.shadowRoot.innerHTML = `
      <style>${STUDIO_V2_CSS}</style>
      <div class="studio-root">
        ${cfg.ambient_glow !== false ? `<div class="studio-aura" aria-hidden="true"></div>` : ""}
        <div class="hero-slot"></div>
        <div class="jump-bar" ${cfg.mobile_jump_bar === false ? "hidden" : ""}></div>
        <div class="bento-grid">
          <div class="bento-col col-left"></div>
          <div class="bento-col col-right"></div>
        </div>
      </div>
    `;

    // 1. Mount Hero V2
    const heroSlot = this.shadowRoot.querySelector(".hero-slot");
    if (cfg.hero && heroSlot) {
      const heroEl = document.createElement("ha-front-hero-v2-card");
      heroEl.setConfig(cfg.hero);
      this._heroEl = heroEl;
      heroSlot.appendChild(heroEl);
      if (this._hass) heroEl.hass = this._hass;
    }

    // 2. Mount all bespoke V2 modules
    const colLeft = this.shadowRoot.querySelector(".col-left");
    const colRight = this.shadowRoot.querySelector(".col-right");
    const jumpBar = this.shadowRoot.querySelector(".jump-bar");
    const onNav = (path) => this._navigate(path);
    const onMore = (entityId) => this._moreInfo(entityId);

    const modules = Array.isArray(cfg.modules) ? cfg.modules : [];
    modules.forEach((m, idx) => {
      const col = m.column === "left" ? colLeft : colRight;
      const mobileOrder = Number.isFinite(Number(m.mobile_order)) ? Number(m.mobile_order) : idx + 1;

      const panel = document.createElement("section");
      panel.className = "v2-panel";
      panel.dataset.modId = m.id || `mod-${idx}`;
      panel.style.setProperty("--v2-mobile-order", String(mobileOrder));
      panel.style.setProperty("--v2-stagger", `${Math.min(420, (idx + 1) * 50)}ms`);

      if (m.label) {
        const head = document.createElement("div");
        head.className = "panel-head";
        head.innerHTML = `
          <div class="panel-head-l">
            ${m.icon ? `<span class="panel-ic"><ha-icon icon="${esc(m.icon)}"></ha-icon></span>` : ""}
            <span class="panel-title">${esc(m.label)}</span>
          </div>
          ${
            m.nav_path
              ? `<button class="panel-nav" type="button"><span>${esc(m.nav_label || "Åbn")}</span><ha-icon icon="mdi:chevron-right"></ha-icon></button>`
              : ""
          }
        `;
        head.querySelector(".panel-nav")?.addEventListener("click", () => onNav(m.nav_path));
        panel.appendChild(head);
      }

      const body = document.createElement("div");
      body.className = "panel-body";
      panel.appendChild(body);
      col?.appendChild(panel);

      let jumpEl = null;
      if (jumpBar && cfg.mobile_jump_bar !== false && (m.jump_label || m.label)) {
        jumpEl = document.createElement("button");
        jumpEl.type = "button";
        jumpEl.className = "jump-chip";
        jumpEl.innerHTML = `${m.icon ? `<ha-icon icon="${esc(m.icon)}"></ha-icon>` : ""}<span>${esc(m.jump_label || m.label)}</span>`;
        jumpEl.addEventListener("click", () => panel.scrollIntoView({ behavior: "smooth", block: "start" }));
        jumpBar.appendChild(jumpEl);
      }

      let ctrl = null;
      const kind = m.kind;
      if (kind === "cameras") ctrl = new CameraHubV2Controller(body, m.config, onNav);
      else if (kind === "vitals") ctrl = new VitalsRowV2Controller(body, m.tiles, m.max_columns || 4, onNav, onMore);
      else if (kind === "family") ctrl = new FamilyV2Controller(body, m.config, onNav, onMore);
      else if (kind === "ev") ctrl = new EvCockpitV2Controller(body, m.config, onNav);
      else if (kind === "electricity_price") ctrl = new EnergyPriceV2Controller(body, m.config, onNav);
      else if (kind === "consumption") ctrl = new ConsumptionV2Controller(body, m.config, onNav);
      else if (kind === "rooms") ctrl = new RoomsV2Controller(body, m.config, onNav, onMore);
      else if (kind === "calendar") ctrl = new CalendarV2Controller(body, m.config, onNav);

      ctrl?.mount();

      this._panels.push({
        id: m.id || `mod-${idx}`,
        cfg: m,
        el: panel,
        jumpEl,
        ctrl,
        conditions: m.conditions || m.visibility || null,
        hidden: false,
      });
    });

    this._built = true;
    this._syncNavbarSpace();
    if (this._hass) this.hass = this._hass;
  }
}

if (!customElements.get("ha-front-studio-v2-card")) {
  customElements.define("ha-front-studio-v2-card", HaFrontStudioV2Card);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-front-studio-v2-card")) {
  window.customCards.push({
    type: "ha-front-studio-v2-card",
    name: "HA Front Studio V2 Card",
    description: "Komplet nydesignet, animeret Forside V2 til iPhone og PC med vejr-hero, live kameraer, vital-kort, familie, elbil, elprisgraf, forbrug, rum og kalender",
    preview: true,
  });
}

console.info(`%c HA FRONT STUDIO V2 %c v${STUDIO_VERSION} `, "color:#fff;background:#0284c7;font-weight:700", "color:#e0f2fe;background:#0f172a");
