// Styles for the unified HA Front Studio V2 Bento Shell.

export const STUDIO_V2_CSS = `
  :host {
    display: block;
    position: relative;
    width: 100%;
    --v2-shell-accent: #38bdf8;
    --v2-gap: 12px;
    --v2-col-left: minmax(0, 0.94fr);
    --v2-col-right: minmax(440px, 1.06fr);
    --v2-bottom-pad: 92px;
    --v2-frame-bg: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #111827)) 74%, rgba(10, 16, 28, 0.45));
    --v2-frame-border: rgba(255, 255, 255, 0.11);
    --v2-ink: var(--primary-text-color, #f8fafc);
    --v2-ink-mute: var(--secondary-text-color, rgba(226, 232, 240, 0.68));
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }

  .studio-root {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    padding: 4px 0 var(--v2-bottom-pad);
    isolation: isolate;
  }

  /* Soft ambient aura synced to the live Hero V2 weather sky */
  .studio-aura {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background:
      radial-gradient(60% 42% at 18% 6%, color-mix(in srgb, var(--v2-shell-accent) 18%, transparent) 0%, transparent 72%),
      radial-gradient(50% 38% at 86% 14%, color-mix(in srgb, var(--v2-shell-accent) 13%, transparent) 0%, transparent 74%);
    transition: background 1.6s ease;
    opacity: 0.9;
  }

  .hero-slot {
    width: 100%;
    animation: v2FadeUp 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  /* Mobile Quick-Jump Pill Bar (hidden on desktop) */
  .jump-bar {
    display: none;
    align-items: center;
    gap: 7px;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 2px 2px 4px;
    -webkit-overflow-scrolling: touch;
  }
  .jump-bar::-webkit-scrollbar { display: none; }
  .jump-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
    height: 32px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.13);
    background: color-mix(in srgb, var(--ha-card-background, #111827) 82%, transparent);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: var(--v2-ink);
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    transition: background 0.18s ease, border-color 0.18s ease, transform 0.16s ease;
  }
  .jump-chip ha-icon {
    --mdc-icon-size: 15px;
    color: var(--v2-shell-accent);
  }
  .jump-chip:hover,
  .jump-chip:active {
    background: color-mix(in srgb, var(--v2-shell-accent) 22%, rgba(15, 23, 42, 0.85));
    border-color: color-mix(in srgb, var(--v2-shell-accent) 46%, rgba(255, 255, 255, 0.2));
    transform: translateY(-1px);
  }

  /* Main Desktop 2-Column Bento Grid */
  .bento-grid {
    display: grid;
    grid-template-columns: var(--v2-col-left) var(--v2-col-right);
    gap: var(--v2-gap);
    align-items: stretch;
  }

  .bento-col {
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    min-width: 0;
  }

  /* Unified V2 Bento Section Frame */
  .bento-sec {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    border-radius: 22px;
    padding: 10px;
    background: var(--v2-frame-bg);
    border: 1px solid var(--v2-frame-border);
    box-shadow:
      0 10px 30px rgba(0, 0, 0, 0.20),
      inset 0 1px 0 rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    animation: v2FadeUp 0.52s cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: var(--v2-stagger, 0ms);
    transition: border-color 0.25s ease, box-shadow 0.25s ease;
  }
  .bento-sec:hover {
    border-color: color-mix(in srgb, var(--v2-shell-accent) 28%, rgba(255, 255, 255, 0.14));
  }
  .bento-sec.fill-height {
    flex: 1 1 auto;
  }
  .bento-sec.frameless {
    padding: 0;
    background: transparent;
    border: 0;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .sec-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 4px 0;
  }
  .sec-head-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .sec-ic {
    width: 22px;
    height: 22px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--v2-shell-accent) 18%, rgba(255, 255, 255, 0.06));
    color: var(--v2-shell-accent);
    flex: 0 0 auto;
  }
  .sec-ic ha-icon { --mdc-icon-size: 14px; }
  .sec-title {
    font-size: 11.5px;
    font-weight: 750;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--v2-ink-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sec-nav {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: rgba(255, 255, 255, 0.05);
    color: var(--v2-ink-mute);
    font: inherit;
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
    transition: background 0.16s ease, color 0.16s ease;
  }
  .sec-nav ha-icon { --mdc-icon-size: 13px; }
  .sec-nav:hover {
    background: rgba(255, 255, 255, 0.12);
    color: var(--v2-ink);
  }

  .sec-body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    flex: 1 1 auto;
  }
  .sec-body > * {
    min-width: 0;
  }
  .bento-sec.fill-height .sec-body > * {
    flex: 1 1 auto;
  }

  /* Dynamic Status-Tile Row (auto-adapts columns to exact visible tile count!) */
  .sec-body.status-row {
    display: grid;
    grid-template-columns: repeat(var(--v2-cols, 4), minmax(0, 1fr));
    gap: 8px;
    align-items: stretch;
  }
  .status-slot {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .status-slot > * {
    flex: 1 1 auto;
    height: 100%;
  }

  @keyframes v2FadeUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Responsive Tablet & Phone Layout:
     Flatten columns with display:contents so every single card instance reorders
     cleanly into mobile_order WITHOUT duplicating any card or camera stream! */
  @media (max-width: 1060px) {
    .jump-bar { display: flex; }
    .bento-grid {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .bento-col {
      display: contents;
    }
    .bento-sec {
      order: var(--v2-mobile-order, 50);
      border-radius: 19px;
      padding: 8px;
    }
    .bento-sec.fill-height {
      flex: 0 0 auto;
    }
  }

  @media (max-width: 640px) {
    :host {
      --v2-gap: 9px;
      --v2-bottom-pad: 96px;
    }
    .sec-body.status-row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px;
    }
    /* When odd number of visible tiles on mobile (e.g. 3), let last visible tile span full width cleanly */
    .sec-body.status-row .status-slot.span-mobile {
      grid-column: 1 / -1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation: none !important;
      transition: none !important;
    }
  }
`;
