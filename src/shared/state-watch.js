// Skip redraws when nothing a card read has changed (Claude AI, 2026-12-05).
// HA sends a new hass object several times a second, but keeps unchanged state objects by reference. A card wraps
// the hass it renders from with watch.wrap(hass); every states[id] it reads is remembered. On the next tick
// watch.same(hass) is true when all of those state objects are the very same ones, the registry and theme did not
// change and the last full update is younger than maxAge (so clock-driven parts still move). A card that lists all
// states (Object.keys/values on hass.states) is never skipped.
export class StateWatch {
  constructor(maxAge = 30000) { this.maxAge = maxAge; this.ids = null; }

  // Call right before a full update: starts a fresh list of read entities.
  begin(hass) { this.ids = new Map(); this.all = false; this.ent = hass?.entities; this.dark = hass?.themes?.darkMode; this.lang = hass?.language; this.at = Date.now(); }

  same(hass) {
    if (!this.ids || this.all || !hass) return false;
    if (hass.entities !== this.ent || hass.themes?.darkMode !== this.dark || hass.language !== this.lang || Date.now() - this.at > this.maxAge) return false;
    const states = hass.states || {};
    for (const [id, st] of this.ids) if (states[id] !== st) return false;
    return true;
  }

  // A hass whose states record what is read. Reads after the update (clicks, timers) also count, which only makes the
  // card redraw a bit more often, never less.
  wrap(hass) {
    if (!hass || !hass.states || typeof Proxy === 'undefined') { this.all = true; return hass; }
    const w = this, raw = hass.states;
    const states = new Proxy(raw, {
      get(t, k) { const v = t[k]; if (typeof k === 'string' && w.ids && !w.ids.has(k)) w.ids.set(k, v); return v; },
      has(t, k) { if (typeof k === 'string' && w.ids && !w.ids.has(k)) w.ids.set(k, t[k]); return k in t; },
      ownKeys(t) { w.all = true; return Reflect.ownKeys(t); },
    });
    return new Proxy(hass, { get(t, k) { return k === 'states' ? states : Reflect.get(t, k); } });
  }
}
