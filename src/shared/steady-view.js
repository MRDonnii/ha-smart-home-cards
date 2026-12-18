// Keeps a page's cards in place while it loads (Claude AI, 2026-12-18).
// Home Assistant's view hands its card list to the layout again each time one card reports that it is ready
// ("card-updated"; a card whose code arrives late, or a helper-made card inside another card). layout-card's grid
// then takes every card out of the page and puts the same ones back, so each card is torn down and drawn again:
// the finished page went blank and came back 0.5-2 s later, as if it had reloaded.
// When the list is exactly what already stands in the grid, there is nothing to place, so the call is skipped.
// Edit mode, a changed view config, a new or replaced card and a media query that shows or hides one go through.
const placedConfig = new WeakMap();

export function sameCardsInPlace(view) {
  if (view.lovelace?.editMode || view._editMode) return false;
  const root = view.shadowRoot?.querySelector("#root");
  if (!root?.firstChild) return false;
  // Unknown = placed before this module was loaded; only a config that is known to differ forces a new placement.
  const config = placedConfig.get(view);
  if (config && config !== view._config) return false;
  const want = view.cards.filter((card, index) => view._shouldShow(card, view._config.cards[index], index));
  const have = [...root.childNodes];
  return have.length === want.length && want.every((card, index) => card === have[index]);
}

export function keepCardsInPlace(proto) {
  if (typeof proto?._placeCards !== "function" || proto.__shcSteady) return false;
  const place = proto._placeCards;
  proto.__shcSteady = true;
  proto._placeCards = function (...args) {
    let same = false;
    try { same = sameCardsInPlace(this); } catch (_) { /* an unknown layout-card version: place as before */ }
    if (!same) { const result = place.apply(this, args); placedConfig.set(this, this._config); return result; }
    if (!placedConfig.has(this)) placedConfig.set(this, this._config);
    return undefined;
  };
  return true;
}

if (typeof window !== "undefined" && window.customElements?.whenDefined) {
  customElements.whenDefined("grid-layout").then(() => keepCardsInPlace(customElements.get("grid-layout")?.prototype)).catch(() => {});
}
