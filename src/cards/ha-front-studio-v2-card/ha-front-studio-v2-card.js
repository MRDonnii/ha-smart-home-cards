// HA Front Studio V2 Card — Unified, animated, single-instance responsive Bento
// front page card with built-in Hero V2, live conditional & visibility engine,
// weather-synced ambient lighting, and mobile quick-jump navigation.

import "./ha-front-hero-v2-card.js";
import { collectConditionEntities, evalConditions } from "./conditions.js";
import { STUDIO_V2_CSS } from "./studio-styles.js";

const STUDIO_VERSION = "1.0.0";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

async function createChildCard(cardConfig) {
  if (!cardConfig || typeof cardConfig !== "object") return null;
  if (typeof window.loadCardHelpers === "function") {
    try {
      const helpers = await window.loadCardHelpers();
      const el = await helpers.createCardElement(cardConfig);
      return el;
    } catch (err) {
      console.warn("ha-front-studio-v2-card: loadCardHelpers fallback", cardConfig.type, err);
    }
  }
  const type = String(cardConfig.type || "");
  if (type.startsWith("custom:")) {
    const tag = type.slice(7);
    const el = document.createElement(tag);
    if (typeof el.setConfig === "function") el.setConfig(cardConfig);
    return el;
  }
  const el = document.createElement(`hui-${type}-card`);
  if (typeof el.setConfig === "function") el.setConfig(cardConfig);
  return el;
}

class HaFrontStudioV2Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._buildSeq = 0;
    this._heroEl = null;
    this._sections = []; // [{ id, cfg, secEl, jumpEl, bodyEl, slots: [{ el, conditions, wrapEl }] }]
    this._condEntities = new Set();
    this._condSig = "";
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
      sections: [],
    };
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { rows: 12, columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Ugyldig konfiguration til ha-front-studio-v2-card");
    this._config = {
      columns_left: "minmax(0, 0.94fr)",
      columns_right: "minmax(440px, 1.06fr)",
      gap: "12px",
      ambient_glow: true,
      mobile_jump_bar: true,
      hero: null,
      sections: [],
      ...config,
    };
    this._collectAllConditionEntities();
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

    // Re-evaluate section & tile visibility only when a relevant entity changes (or first tick)
    const condSig = this._computeCondSig(hass);
    if (condSig !== this._condSig) {
      this._condSig = condSig;
      this._applyVisibility();
    }

    // Only push hass to currently visible child cards (saves CPU & stops hidden re-renders)
    for (const sec of this._sections) {
      if (sec.hidden) continue;
      for (const slot of sec.slots) {
        if (!slot.hidden && slot.el) slot.el.hass = hass;
      }
    }
  }

  _collectAllConditionEntities() {
    this._condEntities = new Set();
    for (const sec of this._config?.sections || []) {
      collectConditionEntities(sec.conditions || sec.visibility, this._condEntities);
      const list = Array.isArray(sec.cards) ? sec.cards : sec.card ? [sec.card] : [];
      for (const c of list) {
        if (c?.type === "conditional") {
          collectConditionEntities(c.conditions, this._condEntities);
        } else {
          collectConditionEntities(c?.visibility || c?.conditions, this._condEntities);
        }
      }
    }
  }

  _computeCondSig(hass) {
    if (!this._condEntities.size) return "static";
    const states = hass?.states || {};
    let out = "";
    for (const id of this._condEntities) {
      out += `${id}=${states[id]?.state ?? ""};`;
    }
    return out;
  }

  _syncNavbarSpace() {
    const pad = this._config?.bottom_gap ? `${Number(this._config.bottom_gap)}px` : "96px";
    this.style.setProperty("--v2-bottom-pad", pad);
  }

  _navigate(path) {
    if (!path) return;
    history.pushState(null, "", path);
    window.dispatchEvent(new Event("location-changed"));
  }

  async _build() {
    const seq = ++this._buildSeq;
    const cfg = this._config;
    this._sections = [];
    this._condSig = "";

    this.style.setProperty("--v2-col-left", cfg.columns_left || "minmax(0, 0.94fr)");
    this.style.setProperty("--v2-col-right", cfg.columns_right || "minmax(440px, 1.06fr)");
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
      const heroCfg = cfg.hero.type ? cfg.hero : { type: "custom:ha-front-hero-v2-card", ...cfg.hero };
      const heroEl = await createChildCard(heroCfg);
      if (seq !== this._buildSeq) return;
      if (heroEl) {
        this._heroEl = heroEl;
        heroSlot.appendChild(heroEl);
        if (this._hass) heroEl.hass = this._hass;
      }
    }

    // 2. Build Bento Sections (single instance per card!)
    const colLeft = this.shadowRoot.querySelector(".col-left");
    const colRight = this.shadowRoot.querySelector(".col-right");
    const jumpBar = this.shadowRoot.querySelector(".jump-bar");

    const sectionsCfg = Array.isArray(cfg.sections) ? cfg.sections : [];
    let idx = 0;

    for (const secCfg of sectionsCfg) {
      if (seq !== this._buildSeq) return;
      const id = secCfg.id || `sec-${idx}`;
      const col = secCfg.column === "left" ? colLeft : colRight;
      const mobileOrder = Number.isFinite(Number(secCfg.mobile_order)) ? Number(secCfg.mobile_order) : idx + 1;
      const isStatusRow = secCfg.kind === "status-row";

      const secEl = document.createElement("section");
      secEl.className = `bento-sec${secCfg.fill_height ? " fill-height" : ""}${secCfg.frameless ? " frameless" : ""}`;
      secEl.dataset.secId = id;
      secEl.style.setProperty("--v2-mobile-order", String(mobileOrder));
      secEl.style.setProperty("--v2-stagger", `${Math.min(360, (idx + 1) * 55)}ms`);

      if (secCfg.label) {
        const head = document.createElement("div");
        head.className = "sec-head";
        head.innerHTML = `
          <div class="sec-head-left">
            ${secCfg.icon ? `<span class="sec-ic"><ha-icon icon="${esc(secCfg.icon)}"></ha-icon></span>` : ""}
            <span class="sec-title">${esc(secCfg.label)}</span>
          </div>
          ${
            secCfg.nav_path
              ? `<button class="sec-nav" type="button"><span>${esc(secCfg.nav_label || "Åbn")}</span><ha-icon icon="mdi:chevron-right"></ha-icon></button>`
              : ""
          }
        `;
        head.querySelector(".sec-nav")?.addEventListener("click", () => this._navigate(secCfg.nav_path));
        secEl.appendChild(head);
      }

      const bodyEl = document.createElement("div");
      bodyEl.className = `sec-body${isStatusRow ? " status-row" : ""}`;
      secEl.appendChild(bodyEl);
      col?.appendChild(secEl);

      // Mobile jump chip
      let jumpEl = null;
      if (jumpBar && cfg.mobile_jump_bar !== false && (secCfg.jump_label || secCfg.label)) {
        jumpEl = document.createElement("button");
        jumpEl.type = "button";
        jumpEl.className = "jump-chip";
        jumpEl.innerHTML = `${secCfg.icon ? `<ha-icon icon="${esc(secCfg.icon)}"></ha-icon>` : ""}<span>${esc(secCfg.jump_label || secCfg.label)}</span>`;
        jumpEl.addEventListener("click", () => {
          secEl.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        jumpBar.appendChild(jumpEl);
      }

      // Instantiate child cards inside this section
      const rawCards = Array.isArray(secCfg.cards) ? secCfg.cards : secCfg.card ? [secCfg.card] : [];
      const slots = [];

      for (const raw of rawCards) {
        if (seq !== this._buildSeq) return;
        let cardCfg = raw;
        let cardConds = raw?.visibility || raw?.conditions || null;

        // Unwrap native HA conditional cards seamlessly so our visibility & grid column engine controls them!
        if (raw?.type === "conditional" && raw.card) {
          cardCfg = raw.card;
          cardConds = raw.conditions || null;
        }

        // Strip Lovelace-level `visibility` before passing to child card if needed? Keep it intact
        // except when we manage visibility on the wrapper so status-row columns reflow cleanly.
        const cleanCfg = { ...cardCfg };
        if (isStatusRow && cleanCfg.visibility) delete cleanCfg.visibility;

        const el = await createChildCard(cleanCfg);
        if (seq !== this._buildSeq) return;
        if (!el) continue;

        const wrapEl = document.createElement("div");
        wrapEl.className = isStatusRow ? "status-slot" : "card-slot";
        wrapEl.appendChild(el);
        bodyEl.appendChild(wrapEl);

        slots.push({ el, wrapEl, conditions: cardConds, hidden: false });
      }

      this._sections.push({
        id,
        cfg: secCfg,
        secEl,
        jumpEl,
        bodyEl,
        isStatusRow,
        conditions: secCfg.conditions || secCfg.visibility || null,
        slots,
        hidden: false,
      });

      idx++;
    }

    this._built = true;
    this._syncNavbarSpace();
    if (this._hass) {
      this._condSig = this._computeCondSig(this._hass);
      this._applyVisibility();
      for (const sec of this._sections) {
        if (sec.hidden) continue;
        for (const slot of sec.slots) {
          if (!slot.hidden && slot.el) slot.el.hass = this._hass;
        }
      }
    }
  }

  _applyVisibility() {
    const hass = this._hass;
    for (const sec of this._sections) {
      const secVisible = evalConditions(hass, sec.conditions);
      let visibleSlots = 0;

      for (const slot of sec.slots) {
        const slotVisible = secVisible && evalConditions(hass, slot.conditions);
        const changed = slot.hidden === slotVisible;
        slot.hidden = !slotVisible;
        slot.wrapEl.hidden = !slotVisible;
        if (slotVisible) {
          visibleSlots++;
          if (changed && hass && slot.el) slot.el.hass = hass;
        }
      }

      const finalVisible = secVisible && visibleSlots > 0;
      sec.hidden = !finalVisible;
      sec.secEl.hidden = !finalVisible;
      if (sec.jumpEl) sec.jumpEl.hidden = !finalVisible;

      if (sec.isStatusRow && finalVisible) {
        const maxCols = Number(sec.cfg.max_columns) || 5;
        const cols = Math.max(1, Math.min(maxCols, visibleSlots));
        sec.bodyEl.style.setProperty("--v2-cols", String(cols));
        let lastVisible = null;
        for (const slot of sec.slots) {
          slot.wrapEl.classList.remove("span-mobile");
          if (!slot.hidden) lastVisible = slot;
        }
        if (lastVisible && visibleSlots % 2 === 1 && visibleSlots > 1) {
          lastVisible.wrapEl.classList.add("span-mobile");
        }
      }
    }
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
    description: "Samlet animeret Forside V2 Bento-kort med vejr-hero, menu-knap (mobil & PC) og indbygget conditional-motor",
    preview: true,
  });
}

console.info(`%c HA FRONT STUDIO V2 %c v${STUDIO_VERSION} `, "color:#fff;background:#0284c7;font-weight:700", "color:#e0f2fe;background:#0f172a");
