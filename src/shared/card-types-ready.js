// Waits until Home Assistant's own cards used in a layout are loaded (Claude AI, 2026-12-18).
// HA fetches the code of e.g. the conditional, grid and picture-elements cards the first time one is made. A layout that
// draws its slots at once shows the other cards first and pushes them down when those arrive a moment later.
// The wait ends after `timeout` ms at the latest, so a type that never arrives only costs that.
export function builtInTypes(configs, found = new Map()) {
  for (const config of configs) {
    if (!config || typeof config !== "object") continue;
    const type = String(config.type || "");
    if (/^[a-z][a-z0-9-]*$/.test(type) && !found.has(type)) found.set(type, config);
    builtInTypes([config.card, ...(Array.isArray(config.cards) ? config.cards : [])], found);
  }
  return found;
}

export async function cardTypesReady(helpers, configs, timeout = 2000) {
  const waits = [];
  for (const [type, config] of builtInTypes(configs)) {
    const tag = `hui-${type}-card`;
    if (customElements.get(tag)) continue;
    try { helpers.createCardElement(config); waits.push(customElements.whenDefined(tag)); } catch (_) { /* an invalid config shows its own error in its slot */ }
  }
  if (!waits.length) return;
  let timer = 0;
  await Promise.race([Promise.allSettled(waits), new Promise((resolve) => { timer = setTimeout(resolve, timeout); })]);
  clearTimeout(timer);
}
