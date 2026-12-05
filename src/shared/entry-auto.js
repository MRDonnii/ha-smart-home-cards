// Entry animation for a card in three hooks, without new markup (Claude AI, 2026-12-05).
// Blocks slide in (a diagonal wave over the page), chosen numbers count up, chosen bars grow, all from
// shared/entry-anim.js. Plays on every real view entry (onEnter). Lesson from the front page: a card that redraws
// right after entry (data arriving, a hass update) used to cut the animation off. Here a redraw within 2.2 s of the
// entry continues the parts that were replaced, from where they were; parts that were kept just keep playing.
// Never plays on hass updates or scroll, and after the 2.2 s nothing runs at all.
//
//   connectedCallback()    { (this._ae ||= autoEntry(this, { blocks: '.a, .b', nums: '.v', bars: '.bar i' })).connect(); }
//   disconnectedCallback() { this._ae?.disconnect(); }
//   after every render:      this._ae?.rendered();
import { countText, growBars, onEnter, reveal, waveDelay } from './entry-anim.js';

const WINDOW = 2200;

// ---- For cards with their own _enter(): continue the entry when the card redraws during it ----
//   _enter(shift = -1) { const cont = shift >= 0, base = cont ? this._eaBase - shift : entryStart(this), f = els => fresh(this, els); ...animate f([...]) only }
//   after a render that replaced markup:  const sh = entryShift(this); if (sh >= 0 && this._en && !this._en.armed) this._enter(sh); else this._en?.poke();
/** Starts an entry: remembers its time and wave delay; returns the base delay. */
export function entryStart(host) { host._eaT0 = performance.now(); host._eaSeen = new WeakSet(); return (host._eaBase = waveDelay(host)); }
/** ms since the entry started while it is still playing (< 2.2 s), else -1. */
export function entryShift(host) {
  if (host._eaT0 == null) return -1;
  const s = performance.now() - host._eaT0;
  if (s > WINDOW) { host._eaT0 = null; host._eaSeen = null; return -1; }
  return s;
}
/** The elements of `els` this entry has not animated yet (a redraw's new elements); marks them as animated. */
export function fresh(host, els) {
  const seen = host._eaSeen || (host._eaSeen = new WeakSet()), out = [];
  for (const e of els) if (e && !seen.has(e)) { seen.add(e); out.push(e); }
  return out;
}
/** innerHTML only when it differs from what this element got last time (a hass tick with no change keeps the DOM). */
export function setHtml(el, html) { if (!el || el._eaH === html) return false; el._eaH = html; el.innerHTML = html; return true; }


/** First text node under `el` that holds a digit (the one countText will count), or null. */
function digitNode(el) {
  const w = document.createTreeWalker(el, 4);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (/\d/.test(n.data)) return n;
  return null;
}

/**
 * opts: blocks (selector, slid in; default: the children of ha-card), nums (selector, counted up), bars (selector,
 * grown; data-gr axis or `axis`), root (() => the root to search, default the shadow root), ready (() => true once the
 * content is there; until then the entry waits), max (blocks counted, default 14), blur (default false).
 */
export function autoEntry(host, opts = {}) {
  const rootOf = opts.root || (() => host.shadowRoot || host);
  const played = new WeakSet();
  let en = null, t0 = null, base = 0;

  const q = (root, sel) => (sel ? [...root.querySelectorAll(sel)] : []);
  const blocksOf = root => {
    if (opts.blocks) return q(root, opts.blocks);
    const card = root.querySelector('ha-card') || root.firstElementChild;
    return card ? [...card.children].filter(e => !/^(STYLE|SCRIPT|TEMPLATE)$/.test(e.tagName)) : [];
  };
  const visible = el => el.getClientRects().length > 0;

  // shift = ms of the entry already played: a replaced part starts at that point instead of from the start
  function play(shift, onlyNew) {
    const root = rootOf();
    if (!root) return;
    const b = base - shift;
    const blocks = blocksOf(root).filter(visible).slice(0, opts.max || 14);
    const fresh = onlyNew ? blocks.filter(e => !played.has(e)) : blocks;
    if (fresh.length) {
      // keep each block's place in the stagger, so a replaced block lines up with the ones that kept playing
      blocks.forEach((e, i) => { if (fresh.includes(e)) reveal([e], { base: b + Math.min(i, 4) * 90, blur: !!opts.blur }); played.add(e); });
    }
    q(root, opts.nums).forEach((e, i) => {
      const n = digitNode(e);
      if (onlyNew && n && e._eaN === n) return; // still counting (or done) on the same text
      e._eaN = n;
      countText(e, { delay: b + 120 + Math.min(i, 8) * 40 });
    });
    if (opts.bars) {
      const bars = q(root, opts.bars).filter(e => !(onlyNew && played.has(e)));
      bars.forEach((e, i) => { played.add(e); growBars([e], '', b + 200 + Math.min(i, 12) * 20, opts.axis || ''); });
    }
  }

  let mo = null;
  const watch = on => {
    if (!on) { mo?.disconnect(); mo = null; return; }
    const root = rootOf();
    if (mo || !root || typeof MutationObserver === 'undefined') return;
    // only during the 2.2 s after entry: async redraws (fetched data) continue the entry too
    mo = new MutationObserver(() => api.rendered()); mo.observe(root, { childList: true, subtree: true });
    setTimeout(() => watch(false), WINDOW + 50);
  };

  const api = {
    connect() {
      en?.dispose();
      en = onEnter(host, () => {
        const root = rootOf();
        if (!root || (opts.ready && !opts.ready()) || !blocksOf(root).some(visible)) { en.armed = true; return; }
        base = waveDelay(host); t0 = performance.now();
        play(0, false);
        watch(true);
      });
      en.poke();
    },
    disconnect() { en?.dispose(); en = null; t0 = null; watch(false); },
    /** Call after each render: starts a waiting entry, or continues the parts a redraw replaced during the entry. */
    rendered() {
      if (!en) return;
      if (en.armed) { en.poke(); return; }
      if (t0 == null) return;
      const shift = performance.now() - t0;
      if (shift > WINDOW) { t0 = null; watch(false); return; }
      play(shift, true);
    },
    get armed() { return en ? en.armed : null; },
  };
  return api;
}

/**
 * The same, added to a card class in one line next to customElements.define: wraps connectedCallback,
 * disconnectedCallback and the hass setter (after each hass the entry starts if it was waiting for content).
 * `opts` may be a function of the card (for selectors that depend on its config).
 */
export function withEntry(cls, opts = {}) {
  const P = cls.prototype;
  const oc = P.connectedCallback, od = P.disconnectedCallback;
  P.connectedCallback = function () {
    const r = oc ? oc.apply(this, arguments) : undefined;
    try { if (!this._ae) this._ae = autoEntry(this, typeof opts === "function" ? opts(this) : opts); this._ae.connect(); } catch (e) { /* never break the card */ }
    return r;
  };
  P.disconnectedCallback = function () { try { this._ae?.disconnect(); } catch (e) {} return od ? od.apply(this, arguments) : undefined; };
  let proto = P, d = null;
  while (proto && !(d = Object.getOwnPropertyDescriptor(proto, 'hass'))) proto = Object.getPrototypeOf(proto);
  if (d && d.set) {
    Object.defineProperty(P, 'hass', {
      configurable: true, get: d.get,
      set(v) { d.set.call(this, v); try { this._ae?.rendered(); } catch (e) {} },
    });
  }
  return cls;
}
