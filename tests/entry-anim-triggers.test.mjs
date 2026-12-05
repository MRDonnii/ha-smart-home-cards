// Entry triggers of shared/entry-anim.js onEnter (Claude AI, 2026-12-05): every view entry plays once,
// hass updates and scrolling never replay, a path change (in-app navigation / back) re-arms the cards.
import assert from "node:assert/strict";

const listeners = {};
let path = "/home/front";
const observers = [];
globalThis.window = globalThis;
globalThis.innerHeight = 1000;
globalThis.location = { get pathname() { return path; } };
globalThis.addEventListener = (type, fn) => { (listeners[type] ||= []).push(fn); };
globalThis.IntersectionObserver = class { constructor(cb) { this.cb = cb; this.t = []; observers.push(this); } observe(t) { this.t.push(t); } disconnect() { this.t = []; } fire(t, on) { if (this.t.includes(t)) this.cb([{ target: t, isIntersecting: on }]); } };
const io = (t, on) => observers.forEach((o) => o.fire(t, on));
const nav = (p, type = "location-changed") => { path = p; (listeners[type] || []).forEach((fn) => fn({ type })); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A card host: `shown` = laid out inside the window, `laid` = has a box at all (display:none = false). */
const host = (o = {}) => ({ isConnected: true, laid: true, top: 10, getClientRects() { return this.laid ? [1] : []; },
  getBoundingClientRect() { return this.laid ? { top: this.top, bottom: this.top + 100, width: 300, height: 100 } : { top: 0, bottom: 0, width: 0, height: 0 }; }, ...o });

const { onEnter, animOn } = await import("../src/shared/entry-anim.js");

// first entry plays once; later pokes (hass updates, renders) never replay
{
  const h = host(); let n = 0; const en = onEnter(h, () => n++);
  en.poke(); en.poke(); io(h, true); en.poke();
  assert.equal(n, 1, "first entry plays exactly once");
  en.dispose();
}

// scrolling away inside the page (still laid out) does not re-arm; display:none + shown again does
{
  const h = host(); let n = 0; const en = onEnter(h, () => n++);
  en.poke(); h.top = 5000; io(h, false); h.top = 10; io(h, true); en.poke();
  assert.equal(n, 1, "scrolling never replays");
  h.laid = false; io(h, false); h.laid = true; io(h, true);
  assert.equal(n, 2, "view hidden and shown again replays");
  en.dispose();
}

// a path change re-arms a card that stayed connected and "intersecting" (the case the observer never reported)
{
  const h = host(); let n = 0; const en = onEnter(h, () => n++);
  en.poke(); assert.equal(n, 1);
  nav("/energy/main"); en.poke(); assert.equal(n, 1, "the old view, still on screen: no replay");
  await sleep(20); h.laid = false; await sleep(80);
  assert.equal(n, 1, "not shown on the other view: no play");
  h.laid = true; nav("/home/front"); await sleep(80);
  assert.equal(n, 2, "back on the view (in-app navigation): plays again without a new observer callback");
  en.poke(); await sleep(950); assert.equal(n, 2, "one play per entry (debounced settle checks)");
  nav("/home/front"); await sleep(350); assert.equal(n, 2, "same path (dialog, query) is not an entry");
  h.laid = false; nav("/tech/car", "popstate"); await sleep(80); h.laid = true; nav("/home/front", "popstate"); await sleep(80);
  assert.equal(n, 3, "back/forward (popstate) is an entry too");
  en.dispose();
  h.laid = false; nav("/x"); h.laid = true; nav("/home/front"); await sleep(350);
  assert.equal(n, 3, "a disposed card (disconnected) is left alone");
}

// a card that is on both pages (never leaves the screen) does not replay
{
  const h = host(); let n = 0; const en = onEnter(h, () => n++);
  en.poke(); nav("/other"); await sleep(950); en.poke(); assert.equal(n, 1, "a card that stays on screen is not entered again");
  nav("/home/front"); await sleep(950); assert.equal(n, 1);
  en.dispose();
}

// a host below the fold stays armed after the path change and plays when it is scrolled into view
{
  const h = host({ top: 3000 }); let n = 0; const en = onEnter(h, () => n++);
  en.poke(); assert.equal(n, 0); h.top = 10; io(h, true); assert.equal(n, 1);
  h.top = 3000; nav("/a"); nav("/home/front"); await sleep(350); assert.equal(n, 1);
  h.top = 10; io(h, true); assert.equal(n, 2, "plays when it comes into view after the entry");
  en.dispose();
}

// content not ready: the callback re-arms and the next poke (after the real render) plays
{
  const h = host(); let ready = false, n = 0; const en = onEnter(h, () => { if (!ready) { en.armed = true; return; } n++; });
  en.poke(); assert.equal(n, 0); ready = true; en.poke(); en.poke(); assert.equal(n, 1);
  en.dispose();
}

// kill switch and reduced motion turn the animations off
globalThis.document = { documentElement: { hasAttribute: () => false } };
globalThis.matchMedia = () => ({ matches: false });
assert.equal(animOn(), true);
window.__thNoEntryAnim = true; assert.equal(animOn(), false); window.__thNoEntryAnim = false;
globalThis.matchMedia = () => ({ matches: true }); assert.equal(animOn(), false);

// entry-auto.js (Claude AI, 2026-12-05): withEntry keeps the card's own hooks and hass setter; fresh() only hands out
// elements a redraw added; entryShift() ends after the 2.2 s entry window.
{
  const { withEntry, entryStart, entryShift, fresh, setHtml } = await import("../src/shared/entry-auto.js");
  let conn = 0, disc = 0, got = null;
  class C { connectedCallback() { conn++; } disconnectedCallback() { disc++; } set hass(v) { got = v; } get hass() { return got; } }
  withEntry(C, { blocks: ".x" });
  const c = Object.assign(new C(), host(), { shadowRoot: null });
  c.connectedCallback(); c.hass = 5; c.disconnectedCallback();
  assert.equal(conn, 1); assert.equal(disc, 1); assert.equal(c.hass, 5, "hass setter and getter still work");
  const h = host(); entryStart(h);
  const a = {}, b = {};
  assert.deepEqual(fresh(h, [a]), [a]); assert.deepEqual(fresh(h, [a, b]), [b], "only new elements");
  assert.ok(entryShift(h) >= 0); h._eaT0 -= 5000; assert.equal(entryShift(h), -1, "window over");
  const el = { innerHTML: "" }; assert.equal(setHtml(el, "x"), true); assert.equal(setHtml(el, "x"), false);
}

console.log("entry-anim trigger tests passed");
