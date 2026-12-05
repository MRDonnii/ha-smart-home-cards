// Entry animation for cards, the same feel as the energy page (th-energy-card, huawei-solar-card tween()):
// numbers count up from 0 (1.3 s, ease-out quart), bars and rings grow (1.6 s, cubic-bezier(.16,1,.3,1)), blocks
// fade/slide in with a stagger (0.9 s, 90 ms apart). Later value changes tween from the old value, never from 0.
//
// Light by design: everything is a one-shot (requestAnimationFrame that ends, or the Web Animations API without
// fill), nothing keeps running afterwards, and paint() only walks the elements that carry a data-* marker.
// Off for prefers-reduced-motion, for window.__thNoEntryAnim = true and for <html data-th-no-entry-anim>
// (kiosk / theme option). When off, the final markup is simply left as rendered.
//
// Adopting it in a card (see README, "Entry animations"):
//   1. mark the markup:   data-rv (block)  data-ct="key" data-v="12.3" data-d="1" [data-p="prefix" data-s="suffix" when the text node holds more than the number]
//                         data-gr="x|y|left|clip" data-k="key" (bar)  data-ring="key" (svg circle, dasharray "len C")
//   (paint(root, store, enter, 'section.blk') also treats those elements as blocks, without markup)
//   2. in connectedCallback:  this._ea = {}; this._en = onEnter(this, () => paint(root, this._ea, true));
//      in disconnectedCallback:  this._en?.dispose();
//   3. after every render:    if (!this._en.armed) paint(root, this._ea, false); this._en.poke();

export const EASE = 'cubic-bezier(.16,1,.3,1)';
const COUNT_MS = 1300, GROW_MS = 1600, REVEAL_MS = 900;

/** True when animations may run (not reduced motion, no kill switch). */
export function animOn() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (window.__thNoEntryAnim) return false;
    if (document.documentElement && document.documentElement.hasAttribute('data-th-no-entry-anim')) return false;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return true;
  } catch (e) { return false; }
}

const fmtCache = {};
const nf = d => fmtCache[d] || (fmtCache[d] = new Intl.NumberFormat('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }));

/** The text node that holds the number (first one), so a unit <span> next to it stays untouched. */
function numNode(el) {
  for (const n of el.childNodes) if (n.nodeType === 3) return n;
  return el.insertBefore(document.createTextNode(''), el.firstChild);
}

/**
 * Tweens the number in `el` from `from` to `to` (energy-page feel). `from` null/undefined = from the last value this
 * element showed (smooth update), else `to` (no animation). `format(v)` returns the text; default 0 decimals.
 */
export function countUp(el, from, to, format = v => nf(0).format(v), { delay = 0, ms = COUNT_MS } = {}) {
  if (!el || !Number.isFinite(to)) return;
  const node = numNode(el);
  if (from == null) from = el._eaV;
  if (!Number.isFinite(from)) from = to;
  const id = el._eaId = (el._eaId || 0) + 1; el._eaV = to;
  if (!animOn() || Math.abs(from - to) < 1e-9) { node.data = format(to); return; }
  node.data = format(from);
  const t0 = performance.now() + delay;
  const step = t => {
    if (el._eaId !== id) return;
    const p = Math.max(0, Math.min(1, (t - t0) / ms)), k = 1 - Math.pow(1 - p, 4);
    node.data = format(p >= 1 ? to : from + (to - from) * k);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const run = (el, frames, o) => { try { return el.animate(frames, { duration: GROW_MS, easing: EASE, fill: 'backwards', ...o }); } catch (e) { return null; } };

/** One bar from `from` to its rendered size. axis: x = width, y = height from the bottom, left = a marker's position, clip = wipe left to right. */
function grow(el, axis, from, delay) {
  if (axis === 'x') { const to = el.style.width; if (from !== to) run(el, [{ width: from }, { width: to }], { delay }); }
  else if (axis === 'left') { const to = el.style.left; if (from !== to) run(el, [{ left: from }, { left: to }], { delay }); }
  else if (axis === 'y') run(el, [{ height: '0%' }, { height: el.style.height }], { delay, duration: 1100 });
  else if (axis === 'clip') run(el, [{ clipPath: 'inset(-20px 100% -20px 0)' }, { clipPath: 'inset(-20px -20px -20px 0)' }], { delay });
}

/** Grows every [data-gr] bar under `container` from 0 (a one-off, e.g. when you want a bar without paint()). */
/** container: an element (searched with `sel`) or an array of the bars themselves. */
export function growBars(container, sel = '[data-gr]', delay = 0, axis = '', step = 20) {
  if (!animOn() || !container) return;
  let i = 0; for (const el of (Array.isArray(container) ? container : container.querySelectorAll(sel))) grow(el, axis || el.dataset.gr || 'x', '0%', delay + (i++) * step);
}

/** Draws an svg circle that has stroke-dasharray "len C" from `from` (default 0) to len. */
export function drawRing(el, from = 0, delay = 0) {
  if (!el || !animOn()) return;
  const [len, c] = (el.getAttribute('stroke-dasharray') || '').split(/[ ,]+/).map(Number);
  if (!Number.isFinite(len) || !Number.isFinite(c) || Math.abs(len - from) < 0.05) return;
  run(el, [{ strokeDasharray: `${from} ${c}` }, { strokeDasharray: `${len} ${c}` }], { delay });
}

/** Fade/slide blocks in with a stagger: 90 ms apart, the fifth and later together (like th-energy-card's .s blocks). */
// blur: false = opacity and transform only (cheaper; for many small tiles on a tablet).
export function reveal(els, { step = 90, max = 4, base = 0, blur = true } = {}) {
  if (!animOn()) return;
  let i = 0;
  for (const el of els) {
    const delay = base + Math.min(i++, max) * step; el._eaDelay = delay;
    run(el, blur ? [{ opacity: 0, transform: 'translateY(16px) scale(.985)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }]
      : [{ opacity: 0, transform: 'translateY(12px) scale(.985)' }, { opacity: 1, transform: 'none' }], { delay, duration: REVEAL_MS });
  }
}

const GROUPS = { row: { step: 70, max: 8, base: 250 } };
const delayOf = el => { const b = el.closest && el.closest('[data-rv]'); return (b && b._eaDelay) || 0; };

/**
 * Plays or updates everything marked in `root`. `store` is the card's own object ({}), which remembers the last values.
 * enter = true: everything starts from 0 / hidden (view entry). enter = false: only changed values tween from the old one.
 */
export function paint(root, store, enter, blocks = '') {
  if (!root) return;
  const on = animOn();
  if (enter && on) {
    const groups = {};
    for (const el of root.querySelectorAll(blocks ? '[data-rv],' + blocks : '[data-rv]')) (groups[el.dataset.rv || ''] = groups[el.dataset.rv || ''] || []).push(el);
    for (const g in groups) reveal(groups[g], GROUPS[g]);
  }
  for (const el of root.querySelectorAll('[data-ct]')) {
    const key = el.dataset.ct, to = parseFloat(el.dataset.v), d = +el.dataset.d || 0, prev = store[key];
    if (!Number.isFinite(to)) continue;
    store[key] = to; el._eaV = enter ? 0 : prev;
    if (!on || (!enter && (prev == null || prev === to))) continue; // unchanged: leave a running count-up alone
    countUp(el, enter ? 0 : prev, to, v => (el.dataset.p || '') + nf(d).format(v) + (el.dataset.s || ''), { delay: enter ? delayOf(el) / 3 : 0 });
  }
  const ys = new Map();
  for (const el of root.querySelectorAll('[data-gr]')) {
    const ax = el.dataset.gr, key = el.dataset.k, cur = ax === 'left' ? el.style.left : el.style.width, prev = key ? store[key] : undefined;
    if (key) store[key] = cur;
    if (!on) continue;
    if (enter) {
      const n = (ys.get(el.parentNode) || 0) + 1; ys.set(el.parentNode, n);
      grow(el, ax, '0%', delayOf(el) / 2 + 100 + (ax === 'y' ? Math.min(n * 18, 700) : 0));
    } else if ((ax === 'x' || ax === 'left') && prev != null && prev !== cur) grow(el, ax, prev, 0);
  }
  for (const el of root.querySelectorAll('[data-ring]')) {
    const key = 'ring:' + el.dataset.ring, len = parseFloat((el.getAttribute('stroke-dasharray') || '').split(/[ ,]+/)[0]), prev = store[key];
    store[key] = len;
    if (!on || !Number.isFinite(len)) continue;
    if (enter) drawRing(el, 0, delayOf(el) / 2 + 50); else if (prev != null && Math.abs(prev - len) > 0.05) drawRing(el, prev, 0);
  }
}

// A host counts as shown when it is laid out with a size and some of it is inside the window.
const shown = h => {
  if (!h.isConnected || (h.getClientRects && !h.getClientRects().length)) return false;
  const r = h.getBoundingClientRect();
  return (r.width > 0 || r.height > 0) && r.bottom > 0 && r.top < (innerHeight || 1e4);
};
const gone = h => !h.isConnected || (h.getClientRects && !h.getClientRects().length) || (() => { const r = h.getBoundingClientRect(); return !r.width && !r.height; })();

// Every view activation is an entry (Claude AI, 2026-12-05). The observer alone missed entries: it only re-armed a
// card when it reported it as hidden, and a card that left and came back without such a report (Home Assistant swapping
// a cached view in and out between two observer updates, a paused/background page) stayed "already played" for good.
// Now a change of the page path (Home Assistant's in-app navigation, the navbar, back/forward) re-arms every card that
// already played. A card that is still on screen at that moment (the old view, until Home Assistant has swapped it out)
// waits until it has left; a card that never leaves (it is on both pages) does not replay. Same path (a dialog, a query)
// is not an entry. One listener for all cards; after a path change three short checks run, nothing while idle.
const live = new Set();
let lastPath = null, settle = [];
const pathNow = () => { try { return location.pathname; } catch (e) { return ''; } };
const checkAll = last => () => { for (const st of live) st.settle(last); };
function onNav() {
  const p = pathNow();
  if (p === lastPath) return;
  lastPath = p;
  for (const st of live) st.rearm();
  settle.forEach(clearTimeout);
  settle = [setTimeout(checkAll(false), 60), setTimeout(checkAll(false), 300), setTimeout(checkAll(true), 900)];
}
function listen() {
  if (lastPath !== null || typeof window === 'undefined' || !window.addEventListener) return;
  lastPath = pathNow();
  // capture: runs before Home Assistant handles the same event, so a card of the new view is never re-armed after it played
  window.addEventListener('location-changed', onNav, true);
  window.addEventListener('popstate', onNav, true);
}

/**
 * Calls `cb` when the host is shown: the first time, and again on every view entry: after the page path changed
 * (in-app navigation, back/forward), after the card was disconnected and attached again, and after its view was
 * hidden (display:none / no size) and shown again. Scrolling inside one page never re-triggers, nor do hass updates.
 * poke() re-checks right away (call it after each render, so the first paint is already the start state).
 * Setting `armed = true` in cb (content not ready yet) waits for the next poke().
 */
export function onEnter(host, cb) {
  listen();
  let io = null;
  const st = {
    armed: true, leaving: false,
    poke() { if (st.armed && !st.leaving && shown(host)) { st.armed = false; cb(); } },
    // path changed: play again on the next entry; a card still on screen first has to leave
    rearm() { if (!st.armed) { st.armed = true; st.leaving = shown(host); } },
    settle(last) {
      if (st.leaving) { if (!shown(host)) st.leaving = false; else if (last) { st.leaving = false; st.armed = false; } return; }
      st.poke();
    },
    dispose() { if (io) io.disconnect(); io = null; st.armed = false; st.leaving = false; live.delete(st); },
  };
  live.add(st);
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(en => { for (const e of en) { if (e.isIntersecting) st.poke(); else if (gone(host)) { st.armed = true; st.leaving = false; } } });
    io.observe(host);
  }
  return st;
}

// ---- Markup-free helpers (for cards whose text is written by existing code, e.g. the front page tiles) ----

const NUM_RE = /([-−]?)(\d{1,3}(?:[.  ]\d{3})+|\d+)(?:([.,])(\d+))?/;

/** First text node under `el` that holds a number (not a clock time), or null. */
function numText(el) {
  const w = document.createTreeWalker(el, 4);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (NUM_RE.test(n.data) && !/\d[:.]\d\d(?!\d)|\d:\d/.test(n.data.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'))) return n;
  return null;
}

/**
 * Counts the first number in `el`'s text up from 0 on view entry, keeping the text around it and its formatting
 * ("1.234,5 kWh", "−3,2°", "85 % · 3 m/s"). The last frame writes the original text back, so the end state is exactly
 * what the card rendered. It stops at once if anything else writes the text (a hass update), and follows the text when
 * it is moved into a new node (a marquee wrapper copying it). One rAF loop that ends; no work afterwards.
 */
export function countText(el, { delay = 0, ms = COUNT_MS } = {}) {
  if (!el || !animOn()) return;
  let node = numText(el);
  if (!node) return;
  const orig = node.data, m = NUM_RE.exec(orig);
  const grp = /[.  ]/.exec(m[2]) ? /[.  ]/.exec(m[2])[0] : '', dec = m[3] || '', d = (m[4] || '').length;
  const to = parseFloat(m[2].replace(/[.  ]/g, '') + (d ? '.' + m[4] : '')) * (m[1] ? -1 : 1);
  if (!Number.isFinite(to) || Math.abs(to) < 1e-9) return;
  const pre = orig.slice(0, m.index), post = orig.slice(m.index + m[0].length);
  const fmt = v => {
    const a = Math.abs(v), s = a.toFixed(d), [i, f] = s.split('.');
    const int = grp ? i.replace(/\B(?=(\d{3})+(?!\d))/g, grp) : i;
    return pre + (v < 0 && Number(s) !== 0 ? m[1] : '') + int + (f ? dec + f : '') + post;
  };
  let last = node.data = fmt(0);
  const id = el._eaTx = (el._eaTx || 0) + 1, t0 = performance.now() + delay;
  const step = t => {
    if (el._eaTx !== id) return;
    if (!node.isConnected) { node = null; const w = document.createTreeWalker(el, 4); for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data === last) { node = n; break; } if (!node) return; }
    if (node.data !== last) return; // someone else wrote new text: leave it
    const p = Math.max(0, Math.min(1, (t - t0) / ms)), k = 1 - Math.pow(1 - p, 4);
    last = node.data = p >= 1 ? orig : fmt(to * k);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Small elements (meter segments, chips) pop in one after another. */
export function popIn(els, { step = 45, base = 0, ms = 520 } = {}) {
  if (!animOn()) return;
  let i = 0;
  for (const el of els) run(el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { delay: base + (i++) * step, duration: ms });
}

/**
 * A delay from where `el` sits on the screen (top-left first), so separate cards on one page enter as one diagonal wave
 * instead of all at once. One layout read, only on entry.
 */
export function waveDelay(el, span = 420) {
  try {
    const r = el.getBoundingClientRect(), w = innerWidth || 1, h = innerHeight || 1;
    return Math.round(Math.max(0, Math.min(1, (Math.max(0, r.left) / w + Math.max(0, r.top) / h) / 2)) * span);
  } catch (e) { return 0; }
}

