// 6 standalone, independent V2 Lovelace cards (plus ha-v2-hero-card alias):
//   - custom:ha-v2-hero-card       (compact animated weather hero with PC+iPhone menu button)
//   - custom:ha-v2-camera-card     (3-group live camera hub with AI detection glow)
//   - custom:ha-v2-vitals-card     (animated status/vital tiles with live conditional reflow)
//   - custom:ha-v2-family-card     (4-person avatar strip with animated SVG battery rings)
//   - custom:ha-v2-ev-card         (animated EV cockpit with charging cable flow + 5 controls)
//   - custom:ha-v2-price-card      (interactive 24h price chart with rising EV bolts & bubbles)
//   - custom:ha-v2-overview-card   (monthly Elec/Heat/Water + 12 living rooms + 7 calendars)

import { HaFrontHeroV2Card } from "./ha-front-hero-v2-card.js";
import { CameraHubV2Controller } from "./module-cameras.js";
import { VitalsRowV2Controller } from "./module-vitals.js";
import { FamilyV2Controller, EvCockpitV2Controller } from "./module-family-ev.js";
import { EnergyPriceV2Controller } from "./module-energy-price.js";
import { ConsumptionV2Controller, RoomsV2Controller, CalendarV2Controller } from "./module-home-overview.js";
import {
  V2_CAMERA_CSS,
  V2_VITALS_CSS,
  V2_FAMILY_CSS,
  V2_EV_CSS,
  V2_PRICE_CSS,
  V2_OVERVIEW_CSS,
} from "./v2-cards-styles.js";

function navigate(path) {
  if (!path) return;
  history.pushState(null, "", path);
  window.dispatchEvent(new Event("location-changed"));
}

function moreInfo(el, entityId) {
  if (!entityId) return;
  el.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
}

// 1. Compact standalone Hero V2 alias (`custom:ha-v2-hero-card`) — defaults to compact: true for zero-scroll
class HaV2HeroCard extends HaFrontHeroV2Card {
  setConfig(config) {
    super.setConfig({ compact: true, ...config });
  }
}

// 2. Standalone Live Camera V2 Card
class HaV2CameraCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._ctrl = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${V2_CAMERA_CSS}</style><ha-card class="v2-card"><div class="mount"></div></ha-card>`;
    this._ctrl = new CameraHubV2Controller(this.shadowRoot.querySelector(".mount"), this._config, navigate);
    this._ctrl.mount();
    if (this._hass) this._ctrl.update(this._hass);
  }
  set hass(hass) {
    this._hass = hass;
    this._ctrl?.update(hass);
  }
  getCardSize() { return 3; }
}

// 3. Standalone Vitals Row V2 Card (supports per-tile live visibility/conditions)
class HaV2VitalsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._ctrl = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    const tiles = Array.isArray(config?.tiles) ? config.tiles : Array.isArray(config?.cards) ? config.cards : [];
    this.shadowRoot.innerHTML = `<style>${V2_VITALS_CSS}</style><div class="mount"></div>`;
    this._ctrl = new VitalsRowV2Controller(
      this.shadowRoot.querySelector(".mount"),
      tiles,
      config?.max_columns || 5,
      navigate,
      (id) => moreInfo(this, id),
    );
    this._ctrl.mount();
    if (this._hass) this._ctrl.update(this._hass);
  }
  set hass(hass) {
    this._hass = hass;
    this._ctrl?.update(hass);
  }
  getCardSize() { return 2; }
}

// 4. Standalone Family V2 Card
class HaV2FamilyCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._ctrl = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${V2_FAMILY_CSS}</style><div class="mount"></div>`;
    this._ctrl = new FamilyV2Controller(this.shadowRoot.querySelector(".mount"), this._config, navigate, (id) => moreInfo(this, id));
    this._ctrl.mount();
    if (this._hass) this._ctrl.update(this._hass);
  }
  set hass(hass) {
    this._hass = hass;
    this._ctrl?.update(hass);
  }
  getCardSize() { return 2; }
}

// 5. Standalone EV Cockpit V2 Card
class HaV2EvCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._ctrl = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${V2_EV_CSS}</style><div class="mount"></div>`;
    this._ctrl = new EvCockpitV2Controller(this.shadowRoot.querySelector(".mount"), this._config, navigate);
    this._ctrl.mount();
    if (this._hass) this._ctrl.update(this._hass);
  }
  set hass(hass) {
    this._hass = hass;
    this._ctrl?.update(hass);
  }
  getCardSize() { return 2; }
}

// 6. Standalone Electricity Price & EV Charge Plan V2 Card
class HaV2PriceCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._ctrl = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${V2_PRICE_CSS}</style><ha-card class="v2-card"><div class="mount" style="height:100%"></div></ha-card>`;
    this._ctrl = new EnergyPriceV2Controller(this.shadowRoot.querySelector(".mount"), this._config, navigate);
    this._ctrl.mount();
    if (this._hass) this._ctrl.update(this._hass);
  }
  set hass(hass) {
    this._hass = hass;
    this._ctrl?.update(hass);
  }
  getCardSize() { return 3; }
}

// 7. Standalone Home Overview V2 Card (Consumption + 12 Rooms + 7 Calendars; supports mode: all|consumption_rooms|calendar)
class HaV2OverviewCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._cons = null;
    this._rooms = null;
    this._cal = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = config || {};
    const mode = config?.mode || "all";
    const showCons = mode === "all" || mode === "consumption" || mode === "consumption_rooms";
    const showRooms = mode === "all" || mode === "rooms" || mode === "consumption_rooms";
    const showCal = mode === "all" || mode === "calendar";

    this.shadowRoot.innerHTML = `
      <style>${V2_OVERVIEW_CSS}</style>
      <ha-card class="v2-card">
        <div class="ov-wrap">
          ${showCons ? `<div class="ov-cons"></div>` : ""}
          ${showRooms ? `<div class="ov-rooms"></div>` : ""}
          ${showCal ? `<div class="cal-box"><div class="ov-cal"></div></div>` : ""}
        </div>
      </ha-card>
    `;

    this._cons = showCons ? new ConsumptionV2Controller(this.shadowRoot.querySelector(".ov-cons"), this._config, navigate) : null;
    this._rooms = showRooms ? new RoomsV2Controller(this.shadowRoot.querySelector(".ov-rooms"), this._config, navigate, (id) => moreInfo(this, id)) : null;
    this._cal = showCal ? new CalendarV2Controller(this.shadowRoot.querySelector(".ov-cal"), this._config, navigate) : null;

    this._cons?.mount();
    this._rooms?.mount();
    this._cal?.mount();
    if (this._hass) this.hass = this._hass;
  }
  set hass(hass) {
    this._hass = hass;
    this._cons?.update(hass);
    this._rooms?.update(hass);
    this._cal?.update(hass);
  }
  getCardSize() { return 5; }
}

const REGISTRY = [
  ["ha-v2-hero-card", HaV2HeroCard, "HA V2 Hero Card", "Kompakt animeret vejr-hero m. menu-knap til PC og mobil"],
  ["ha-v2-camera-card", HaV2CameraCard, "HA V2 Camera Card", "Live 3-kamera kort med AI-detektion og skifter"],
  ["ha-v2-vitals-card", HaV2VitalsCard, "HA V2 Vitals Card", "Animerede status- og driftskort med live conditionals"],
  ["ha-v2-family-card", HaV2FamilyCard, "HA V2 Family Card", "Familiekort med animerede SVG-batteriringe og Waze"],
  ["ha-v2-ev-card", HaV2EvCard, "HA V2 EV Card", "Animeret elbil-cockpit med strømflow og 5 kontrolknapper"],
  ["ha-v2-price-card", HaV2PriceCard, "HA V2 Price Card", "Interaktiv 24t elprisgraf med stigende lyn og ladeplan"],
  ["ha-v2-overview-card", HaV2OverviewCard, "HA V2 Overview Card", "Månedsforbrug, 12 levende rum og 7-kalenders tidslinje"],
];

window.customCards = window.customCards || [];
for (const [tag, Cls, name, description] of REGISTRY) {
  if (!customElements.get(tag)) customElements.define(tag, Cls);
  if (!window.customCards.some((c) => c.type === tag)) {
    window.customCards.push({ type: tag, name, description, preview: true });
  }
}
