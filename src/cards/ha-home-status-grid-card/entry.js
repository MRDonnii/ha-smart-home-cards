// Front page entry animation for the status tiles and the summary card (shared/entry-anim.js), kept apart from the card
// code so the cards only carry three one-line hooks. Runs once per view entry; nothing runs after it ends
// (Claude AI, 2026-12-05).
import { countText, drawRing, growBars, popIn, reveal, waveDelay } from "../../shared/entry-anim.js";

/** One status tile: the tile slides in (in a diagonal wave over the page), the value counts up, the meter pops, the ring draws. */
export function enterStatus(host) {
  const root = host.shadowRoot, item = root?.querySelector(".item");
  if (!host._hass || !item) return false;
  const base = waveDelay(host);
  reveal([item], { base, blur: false });
  countText(root.querySelector(".value"), { delay: base + 120 });
  popIn(root.querySelectorAll(".meter .seg"), { base: base + 260 });
  const ring = root.querySelector(".ring:not(.segmented) .pr");
  if (host.hasAttribute("v2") && ring) drawRing(ring, 0, base + 200);
  return true;
}

/** The summary card: month tiles and room tiles slide in, their numbers count up, the day bars grow. */
export function enterSummary(host) {
  const root = host.shadowRoot;
  if (!host._hass || !root?.querySelector(".utilities")) return false;
  const base = waveDelay(host);
  const tiles = [...root.querySelectorAll(".utility:not([hidden])")];
  reveal(tiles, { base, step: 70, blur: false });
  tiles.forEach((t, i) => {
    countText(t.querySelector(".use b"), { delay: base + i * 70 + 120 });
    countText(t.querySelector(".cost b"), { delay: base + i * 70 + 180 });
    growBars(t, ".ubars i", base + i * 70 + 200, "y", 14);
  });
  // The month bars come from a statistics call that usually answers just after entry: grow them when they arrive.
  host._eaLate = host._utilDays ? 0 : performance.now() + 2500;
  const rooms = [...root.querySelectorAll(".rooms > .rt, .rooms > .ro")];
  reveal(rooms, { base: base + 120, step: 45, max: 10, blur: false });
  rooms.forEach((r, i) => countText(r.querySelector(".rt-v, .ro-temp"), { delay: base + 200 + Math.min(i, 10) * 45 }));
  return true;
}

/** Called after the summary card redrew with the month statistics: the day bars grow if that came right after entry. */
export function lateSummary(host) {
  if (!host._eaLate || performance.now() > host._eaLate) { host._eaLate = 0; return; }
  host._eaLate = 0;
  host.shadowRoot?.querySelectorAll(".utility:not([hidden])").forEach((t, i) => growBars(t, ".ubars i", i * 70, "y", 14));
}
