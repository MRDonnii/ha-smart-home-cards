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
  host._eaBase = waveDelay(host); host._eaT0 = performance.now();
  // The month bars come from a statistics call that usually answers just after entry: grow them when they arrive.
  host._eaLate = host._utilDays ? 0 : performance.now() + 2500;
  summaryUtils(host, 0, true);
  summaryRooms(host, 0);
  return true;
}

// Both parts take `shift` (ms already played): a part redrawn during the entry continues where it was instead of
// popping in finished (Claude AI, 2026-12-05). The room tiles were rebuilt when the 24 h curves or a new temperature
// arrived, and the month tiles on every render, so on most entries the animation was cut off after a few frames.
function summaryUtils(host, shift, tiles) {
  const root = host.shadowRoot, base = host._eaBase - shift;
  const all = [...root.querySelectorAll(".utility:not([hidden])")];
  if (tiles) reveal(all, { base, step: 70, blur: false });
  all.forEach((t, i) => {
    countText(t.querySelector(".use b"), { delay: base + i * 70 + 120 });
    countText(t.querySelector(".cost b"), { delay: base + i * 70 + 180 });
    growBars(t, ".ubars i", base + i * 70 + 200, "y", 14);
  });
}
function summaryRooms(host, shift) {
  const base = host._eaBase - shift;
  const rooms = [...host.shadowRoot.querySelectorAll(".rooms > .rt, .rooms > .ro")];
  reveal(rooms, { base: base + 120, step: 45, max: 10, blur: false });
  rooms.forEach((r, i) => countText(r.querySelector(".rt-v, .ro-temp"), { delay: base + 200 + Math.min(i, 10) * 45 }));
}

/** After the card replaced its room tiles or month tiles: if that was during the entry, those parts continue. */
export function redrawSummary(host, rooms, utils) {
  if (host._eaT0 == null) return;
  const shift = performance.now() - host._eaT0;
  if (shift > 2200) { host._eaT0 = null; return; }
  if (utils) summaryUtils(host, shift, false);
  if (rooms) summaryRooms(host, shift);
}

/** Called after the summary card redrew with the month statistics: the day bars grow if that came right after entry. */
export function lateSummary(host) {
  if (!host._eaLate || performance.now() > host._eaLate || host._eaT0 != null) { host._eaLate = 0; return; } // in the entry: redrawSummary already continued them
  host._eaLate = 0;
  host.shadowRoot?.querySelectorAll(".utility:not([hidden])").forEach((t, i) => growBars(t, ".ubars i", i * 70, "y", 14));
}
