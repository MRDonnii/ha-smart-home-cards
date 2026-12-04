import { onEnter, paint, animOn } from "../../shared/entry-anim.js";
// Tal der tæller op fra 0, når et kort tegnes (Claude AI, 2026-11-24; bruger: "der mangler stadigvæk noget animation").
// Elementer med data-count="1234.5" (og evt. data-dec, data-pre, data-suf) får deres tekst animeret over `ms`.
export function countUp(root, ms = 1000) {
  if (!root || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  const t0 = performance.now();
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = Number(el.dataset.count); if (!Number.isFinite(to)) return;
    const d = Number(el.dataset.dec || 0); const pre = el.dataset.pre || ""; const suf = el.dataset.suf || "";
    const out = (v) => `${pre}${v.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d })}${suf}`;
    const step = (t) => { const k = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); el.textContent = out(to * e); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    el.textContent = out(0); requestAnimationFrame(step);
  });
}

// Entry animation for the cards that mark their numbers with data-count (Claude AI, 2026-12-05): numbers count up only when
// the view is entered (shared/entry-anim.js), later re-renders tween from the old value instead of restarting at 0.
// The cards' own CSS entry animations (blocks rise, bars grow, rings draw) play on entry too; after entry the host gets
// the attribute "ea-still", and each card turns those CSS animations off under :host([ea-still]) so a re-render is quiet.

/** data-count/dec/pre/suf -> the data-ct/v/d/p/s markers paint() reads (key = data-ck or the position). */
function mark(root) {
  let i = 0;
  for (const el of root.querySelectorAll("[data-count]")) {
    const d = el.dataset; d.ct = d.ck || "n" + i++; d.v = d.count; d.d = d.dec || "0";
    if (d.pre) d.p = d.pre; if (d.suf) d.s = d.suf;
  }
}
const still = (host, on) => (on ? host.setAttribute("ea-still", "") : host.removeAttribute("ea-still"));

/** In connectedCallback. `blocks` = a selector in the shadow root revealed with a stagger (optional). */
export function entryConnect(host, blocks = "") {
  host._ea = {}; host._en?.dispose();
  // The observer can fire before the data is there: stay armed until the real content is rendered.
  const en = host._en = onEnter(host, () => { if (!host._eaReady) { en.armed = true; return; } still(host, !animOn()); paint(host.shadowRoot, host._ea, true, blocks); });
  if (host._eaReady) host._en.poke();
}
/** In disconnectedCallback. */
export function entryDisconnect(host) { host._en?.dispose(); host._en = null; }
/** After every render of the root (or a part of it). ready = false while the card only shows a loading text. */
export function entryRendered(host, root, ready = true) {
  if (!root) return;
  mark(root); host._eaReady = ready;
  if (!animOn()) still(host, true);
  if (!host._en || !ready) return;
  if (!host._en.armed) { still(host, true); paint(root, host._ea, false); }
  host._en.poke();
}
