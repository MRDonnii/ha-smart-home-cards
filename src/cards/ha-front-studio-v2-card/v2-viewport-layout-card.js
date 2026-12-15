// HA V2 Viewport Layout Card (`custom:ha-v2-viewport-layout-card`)
// Zero-scroll viewport-locked container for the standalone V2 cards on BOTH PC and iPhone:
// - Measures the exact free height above ha-navbar-card (visualViewport/innerHeight - top - navbar)
// - Desktop (>1020px): Header + 2 columns locked to exact viewport height, last card in each column grows to fill 100%
// - iPhone (<=1020px): Header + stacked compact V2 cards + a flexible bottom dock with 3 instant tabs
//   (Elpris | Forbrug & Rum | Kalender) that auto-fills the exact remaining height above the navbar — ZERO SCROLL!

import { evalConditions } from "./conditions.js";

const LAYOUT_CSS = `
  :host {
    display: block;
    position: relative;
    width: 100%;
    --v2-shell-accent: #38bdf8;
    --v2-gap: 7px;
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }

  .v2-aura {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background:
      radial-gradient(60% 40% at 15% 4%, color-mix(in srgb, var(--v2-shell-accent) 18%, transparent) 0%, transparent 72%),
      radial-gradient(50% 35% at 88% 10%, color-mix(in srgb, var(--v2-shell-accent) 12%, transparent) 0%, transparent 74%);
    transition: background 1.4s ease;
  }

  .v2-shell {
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    height: var(--v2-fit-h, calc(100dvh - 96px));
    min-height: 0;
    overflow: hidden;
  }

  .v2-header {
    flex: 0 0 auto;
    min-width: 0;
  }

  /* Desktop 2-column zero-scroll cockpit */
  .v2-desktop {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: var(--v2-cols, minmax(0, 0.94fr) minmax(440px, 1.06fr));
    gap: var(--v2-gap);
    overflow: hidden;
  }
  .v2-col {
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .v2-slot {
    flex: 0 0 auto;
    min-width: 0;
  }
  .v2-slot.grow {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .v2-slot.grow > * {
    flex: 1 1 0;
    min-height: 0;
  }

  /* iPhone zero-scroll stack + bottom switcher dock */
  .v2-mobile {
    display: none;
    flex: 1 1 0;
    min-height: 0;
    flex-direction: column;
    gap: 5px;
    overflow: hidden;
  }
  .v2-mob-top {
    display: flex;
    flex-direction: column;
    gap: 5px;
    flex: 0 0 auto;
    min-width: 0;
  }
  .v2-mob-dock {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    overflow: hidden;
  }
  .v2-dock-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    flex: 0 0 auto;
  }
  .v2-dock-tab {
    height: 26px;
    border-radius: 9px;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: rgba(13, 19, 32, 0.72);
    color: rgba(203, 213, 225, 0.78);
    font: inherit;
    font-size: 10.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }
  .v2-dock-tab.active {
    background: color-mix(in srgb, var(--v2-shell-accent) 26%, rgba(15, 23, 42, 0.9));
    border-color: color-mix(in srgb, var(--v2-shell-accent) 55%, rgba(255, 255, 255, 0.2));
    color: #fff;
  }
  .v2-dock-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .v2-dock-pane {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .v2-dock-pane > * {
    flex: 1 1 0;
    min-height: 0;
  }

  @media (max-width: 1020px) {
    :host { --v2-gap: 5px; }
    .v2-desktop { display: none; }
    .v2-mobile { display: flex; }
  }
`;

async function createEl(cfg) {
  if (!cfg || typeof cfg !== "object") return null;
  if (typeof window.loadCardHelpers === "function") {
    try {
      const h = await window.loadCardHelpers();
      return await h.createCardElement(cfg);
    } catch (_) {}
  }
  const t = String(cfg.type || "");
  const tag = t.startsWith("custom:") ? t.slice(7) : `hui-${t}-card`;
  const el = document.createElement(tag);
  if (typeof el.setConfig === "function") el.setConfig(cfg);
  return el;
}

class HaV2ViewportLayoutCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._buildSeq = 0;
    this._headerItems = [];
    this._desktopItems = [];
    this._mobileItems = [];
    this._dockItems = []; // [{ key, label, items: [...] }]
    this._dockTab = 0;
    this._navEl = null;
    this._onTheme = (e) => {
      if (e?.detail?.accent) this.style.setProperty("--v2-shell-accent", e.detail.accent);
    };
    this._onResize = () => requestAnimationFrame(() => this._fitViewport());
  }

  setConfig(config) {
    this._config = {
      columns: "minmax(0, 0.94fr) minmax(440px, 1.06fr)",
      bottom_gap: 96,
      mobile_bottom_gap: 96,
      header_cards: [],
      left_cards: [],
      right_cards: [],
      mobile_cards: [],
      mobile_dock_tabs: [],
      ...config,
    };
    this._build();
  }

  connectedCallback() {
    this.shadowRoot?.addEventListener("front-v2-theme", this._onTheme);
    window.addEventListener("resize", this._onResize);
    window.visualViewport?.addEventListener("resize", this._onResize);
    window.addEventListener("th-navbar-connected", this._onResize);
    this._onResize();
  }

  disconnectedCallback() {
    this.shadowRoot?.removeEventListener("front-v2-theme", this._onTheme);
    window.removeEventListener("resize", this._onResize);
    window.visualViewport?.removeEventListener("resize", this._onResize);
    window.removeEventListener("th-navbar-connected", this._onResize);
  }

  _isDesktop() {
    return window.matchMedia("(min-width: 1021px)").matches;
  }

  _navSpace() {
    if (!this._navEl?.isConnected) {
      this._navEl = null;
      const nav = this.getRootNode?.()?.querySelector?.("ha-navbar-card");
      const walk = (root, d) => {
        if (!root || d > 5) return null;
        for (const el of root.children || []) {
          if (getComputedStyle(el).position === "fixed" && el.offsetHeight > 0) return el;
          const hit = walk(el.shadowRoot, d + 1) || walk(el, d + 1);
          if (hit) return hit;
        }
        return null;
      };
      this._navEl = walk(nav?.shadowRoot, 0);
    }
    const el = this._navEl;
    if (!el || !el.offsetHeight) return null;
    return el.offsetHeight + (parseFloat(getComputedStyle(el).bottom) || 0) + 8;
  }

  _fitViewport() {
    const shell = this.shadowRoot?.querySelector(".v2-shell");
    if (!shell) return;
    const desktop = this._isDesktop();
    const vh = window.visualViewport?.height || window.innerHeight;
    const top = Math.max(0, shell.getBoundingClientRect().top);
    const detectedNav = this._navSpace();
    const fallbackGap = desktop ? Number(this._config?.bottom_gap) || 96 : Number(this._config?.mobile_bottom_gap) || 96;
    const navGap = detectedNav !== null ? Math.max(detectedNav, 84) : fallbackGap;
    const avail = Math.max(480, Math.floor(vh - top - navGap));
    shell.style.setProperty("--v2-fit-h", `${avail}px`);
  }

  set hass(hass) {
    this._hass = hass;
    const desktop = this._isDesktop();

    const feed = (list) => {
      for (const item of list) {
        const show = evalConditions(hass, item.conditions);
        item.wrap.hidden = !show;
        if (show && item.el) item.el.hass = hass;
      }
    };

    feed(this._headerItems);
    if (desktop) {
      feed(this._desktopItems);
    } else {
      feed(this._mobileItems);
      const activeDock = this._dockItems[this._dockTab];
      if (activeDock) feed(activeDock.items);
    }
  }

  async _mountList(cfgs, container, growLast, targetArr, seq) {
    for (let i = 0; i < cfgs.length; i++) {
      if (seq !== this._buildSeq) return;
      const raw = cfgs[i];
      const conds = raw?.type === "conditional" ? raw.conditions : raw?.conditions || raw?.visibility || null;
      const cardCfg = raw?.type === "conditional" ? raw.card : raw;
      const el = await createEl(cardCfg);
      if (seq !== this._buildSeq || !el) return;
      const wrap = document.createElement("div");
      wrap.className = `v2-slot${growLast && i === cfgs.length - 1 ? " grow" : ""}`;
      wrap.appendChild(el);
      container.appendChild(wrap);
      targetArr.push({ el, wrap, conditions: conds });
    }
  }

  _syncDockTabs() {
    this.shadowRoot?.querySelectorAll(".v2-dock-tab").forEach((b, i) => {
      b.classList.toggle("active", i === this._dockTab);
    });
    this.shadowRoot?.querySelectorAll(".v2-dock-pane").forEach((p, i) => {
      p.hidden = i !== this._dockTab;
    });
    if (this._hass) {
      const active = this._dockItems[this._dockTab];
      if (active) {
        for (const item of active.items) {
          if (!item.wrap.hidden && item.el) item.el.hass = this._hass;
        }
      }
    }
  }

  async _build() {
    const seq = ++this._buildSeq;
    const cfg = this._config;
    this._headerItems = [];
    this._desktopItems = [];
    this._mobileItems = [];
    this._dockItems = [];

    const tabs = Array.isArray(cfg.mobile_dock_tabs) ? cfg.mobile_dock_tabs : [];

    this.shadowRoot.innerHTML = `
      <style>${LAYOUT_CSS}</style>
      <div class="v2-aura" aria-hidden="true"></div>
      <div class="v2-shell">
        <div class="v2-header"></div>
        <div class="v2-desktop" style="--v2-cols:${cfg.columns}">
          <div class="v2-col v2-left"></div>
          <div class="v2-col v2-right"></div>
        </div>
        <div class="v2-mobile">
          <div class="v2-mob-top"></div>
          <div class="v2-mob-dock" ${tabs.length ? "" : "hidden"}>
            <div class="v2-dock-tabs">
              ${tabs
                .map(
                  (t, i) =>
                    `<button class="v2-dock-tab${i === 0 ? " active" : ""}" type="button" data-tab="${i}">${t.label || `Fane ${i + 1}`}</button>`,
                )
                .join("")}
            </div>
            <div class="v2-dock-body"></div>
          </div>
        </div>
      </div>
    `;

    this.shadowRoot.querySelector(".v2-dock-tabs")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".v2-dock-tab");
      if (!btn) return;
      this._dockTab = Number(btn.dataset.tab) || 0;
      this._syncDockTabs();
    });

    const hdrEl = this.shadowRoot.querySelector(".v2-header");
    const leftEl = this.shadowRoot.querySelector(".v2-left");
    const rightEl = this.shadowRoot.querySelector(".v2-right");
    const mobTop = this.shadowRoot.querySelector(".v2-mob-top");
    const dockBody = this.shadowRoot.querySelector(".v2-dock-body");

    await this._mountList(cfg.header_cards || [], hdrEl, false, this._headerItems, seq);
    await this._mountList(cfg.left_cards || [], leftEl, true, this._desktopItems, seq);
    await this._mountList(cfg.right_cards || [], rightEl, true, this._desktopItems, seq);
    await this._mountList(cfg.mobile_cards || [], mobTop, false, this._mobileItems, seq);

    for (let i = 0; i < tabs.length; i++) {
      if (seq !== this._buildSeq) return;
      const pane = document.createElement("div");
      pane.className = "v2-dock-pane";
      pane.hidden = i !== 0;
      dockBody.appendChild(pane);
      const items = [];
      await this._mountList(tabs[i].cards || (tabs[i].card ? [tabs[i].card] : []), pane, true, items, seq);
      this._dockItems.push({ label: tabs[i].label, pane, items });
    }

    this._fitViewport();
    if (this._hass) this.hass = this._hass;
  }
}

if (!customElements.get("ha-v2-viewport-layout-card")) {
  customElements.define("ha-v2-viewport-layout-card", HaV2ViewportLayoutCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-v2-viewport-layout-card")) {
  window.customCards.push({
    type: "ha-v2-viewport-layout-card",
    name: "HA V2 Viewport Layout Card",
    description: "Zero-scroll viewport-tilpasset forside-layout til PC og iPhone med de nye V2-kort",
    preview: true,
  });
}
