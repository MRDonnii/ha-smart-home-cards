// Entry animation for the Dantherm card (Claude AI, 2026-12-05): plays on view entry on the DOM React rendered.
// Blocks slide in and the readings count up from 0 with countText, which writes the rendered text back at the end
// and stops at once when React writes a new value, so it never fights React's own updates.
// @ts-ignore -- the shared module is plain JS without type declarations
import * as shared from "../../../shared/entry-anim.js";

export type Entry = { armed: boolean; poke(): void; dispose(): void };
const ea = shared as {
  animOn(): boolean;
  onEnter(host: HTMLElement, cb: () => void): Entry;
  reveal(els: Iterable<Element>, options?: { base?: number; step?: number; max?: number; blur?: boolean }): void;
  countText(el: Element | null, options?: { delay?: number }): void;
  waveDelay(el: Element): number;
};

const BLOCKS = ".hch-smartdash > *, .overview-heading-row, .surface:not([role=dialog])";
const NUMBERS = ".hch-smartdash-attic, .hch-smartdash-power, .hch-smartdash-calc b, .hch-smartdash-readings b, .hch-temp-port-value, .hch-recovery, .hch-mobile-reading strong, .water-value, .surface strong";

/** Arms the entry on `host`; the animation waits until React has rendered the card's content. */
export function entryArm(host: HTMLElement): Entry {
  const entry = ea.onEnter(host, () => {
    const root = host.shadowRoot;
    if (!root?.querySelector(".hch-smartdash, .dashboard-overview")) { entry.armed = true; return; }
    if (!ea.animOn()) return;
    const base = ea.waveDelay(host);
    const all = [...root.querySelectorAll(BLOCKS)];
    const blocks = all.filter(b => !all.some(o => o !== b && o.contains(b)));
    ea.reveal(blocks, { base, blur: false });
    for (const el of root.querySelectorAll(NUMBERS)) {
      const block = blocks.find(b => b.contains(el)) as (Element & { _eaDelay?: number }) | undefined;
      ea.countText(el, { delay: (block?._eaDelay ?? base) / 3 });
    }
  });
  return entry;
}
