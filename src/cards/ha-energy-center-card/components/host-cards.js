import { icon, escapeHtml } from "../utils/format.js";

/**
 * Extra Lovelace cards inside a tab, taken from the card config (Claude AI). Each entry is either a plain card
 * config or `{ title, icon, card }`; the latter gets a heading, and `bare: true` leaves out the
 * surrounding panel for a card that draws its own. A card that cannot be created is skipped, so one
 * broken entry never empties the tab.
 */
export class HostCards {
  constructor(card, entries, name = "host") {
    this.name = name;
    this.card = card;
    this.entries = (Array.isArray(entries) ? entries : []).filter((e) => e && (e.card || e.type));
    this.els = [];
  }

  html() {
    if (!this.entries.length) return "";
    return `<div class="host-cards a-full">${this.entries
      .map((e, i) => `<section class="${e.bare ? "" : "card "}host-card" data-host="${this.name}-${i}">${e.card && e.title ? `<div class="card-head">${icon(e.icon || "mdi:card-text-outline")}<div><h3>${escapeHtml(e.title)}</h3></div></div>` : ""}<div data-slot></div></section>`)
      .join("")}</div>`;
  }

  async mount(root) {
    if (!this.entries.length) return;
    const helpers = await window.loadCardHelpers?.();
    if (!helpers) return;
    this.entries.forEach((entry, i) => {
      const slot = root.querySelector(`[data-host="${this.name}-${i}"] [data-slot]`);
      if (!slot) return;
      this._create(helpers, entry.card || entry, slot, i);
    });
  }

  _create(helpers, config, slot, i) {
    let el;
    try {
      el = helpers.createCardElement(config);
    } catch (err) {
      console.warn("[energy-center] host card", err);
      slot.parentElement.hidden = true;
      return;
    }
    // Home Assistant asks for a rebuild once a lazily loaded card type is defined.
    el.addEventListener("ll-rebuild", (ev) => {
      ev.stopPropagation();
      el.remove();
      this._create(helpers, config, slot, i);
    }, { once: true });
    el.hass = this.card.hass;
    this.els[i] = el;
    slot.replaceChildren(el);
  }

  setHass(hass) {
    for (const el of this.els) if (el) el.hass = hass;
  }
}
