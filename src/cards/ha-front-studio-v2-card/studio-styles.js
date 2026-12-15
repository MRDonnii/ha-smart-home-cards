// Complete Obsidian-Glass + Living Telemetry styles for HA Front Studio V2 (v2.0)
// Designed mobile-first for iPhone (390-430px) and widescreen Bento for Desktop (1100-1920px).

export const STUDIO_V2_CSS = `
  :host {
    display: block;
    position: relative;
    width: 100%;
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif));
    --v2-shell-accent: #38bdf8;
    --v2-gap: 12px;
    --v2-col-left: minmax(0, 1.02fr);
    --v2-col-right: minmax(0, 0.98fr);
    --v2-bottom-pad: 100px;
    --v2-surface: rgba(13, 19, 32, 0.78);
    --v2-surface-2: rgba(20, 29, 46, 0.76);
    --v2-border: rgba(255, 255, 255, 0.10);
    --v2-border-hi: rgba(255, 255, 255, 0.20);
    --v2-ink: rgba(248, 250, 252, 0.96);
    --v2-ink-soft: rgba(226, 232, 240, 0.78);
    --v2-ink-mute: rgba(148, 163, 184, 0.82);
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }

  .studio-root {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    padding: 4px 0 var(--v2-bottom-pad);
    color: var(--v2-ink);
    isolation: isolate;
  }

  .studio-aura {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background:
      radial-gradient(62% 42% at 15% 4%, color-mix(in srgb, var(--v2-shell-accent) 18%, transparent) 0%, transparent 72%),
      radial-gradient(52% 38% at 88% 12%, color-mix(in srgb, var(--v2-shell-accent) 12%, transparent) 0%, transparent 74%);
    transition: background 1.5s ease;
  }

  .hero-slot {
    width: 100%;
    animation: v2Rise 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  /* Mobile Quick-Jump Pill Bar */
  .jump-bar {
    display: none;
    align-items: center;
    gap: 7px;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 2px 2px 3px;
    -webkit-overflow-scrolling: touch;
  }
  .jump-bar::-webkit-scrollbar { display: none; }
  .jump-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
    height: 33px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--v2-border);
    background: var(--v2-surface);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: var(--v2-ink);
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    transition: background 0.16s ease, border-color 0.16s ease, transform 0.15s ease;
  }
  .jump-chip ha-icon { --mdc-icon-size: 15px; color: var(--v2-shell-accent); }
  .jump-chip:active { transform: scale(0.96); }

  /* Main Bento Grid */
  .bento-grid {
    display: grid;
    grid-template-columns: var(--v2-col-left) var(--v2-col-right);
    gap: var(--v2-gap);
    align-items: start;
  }
  .bento-col {
    display: flex;
    flex-direction: column;
    gap: var(--v2-gap);
    min-width: 0;
  }

  /* V2 Bento Panel */
  .v2-panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    padding: 13px 14px;
    border-radius: 22px;
    background: var(--v2-surface);
    border: 1px solid var(--v2-border);
    box-shadow:
      0 12px 34px rgba(0, 0, 0, 0.24),
      inset 0 1px 0 rgba(255, 255, 255, 0.09);
    backdrop-filter: blur(18px) saturate(135%);
    -webkit-backdrop-filter: blur(18px) saturate(135%);
    animation: v2Rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: var(--v2-stagger, 0ms);
    transition: border-color 0.22s ease;
  }
  .v2-panel:hover {
    border-color: color-mix(in srgb, var(--v2-shell-accent) 26%, var(--v2-border));
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .panel-head-l {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .panel-ic {
    width: 26px;
    height: 26px;
    border-radius: 9px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--v2-shell-accent) 18%, rgba(255, 255, 255, 0.05));
    color: var(--v2-shell-accent);
    flex: 0 0 auto;
  }
  .panel-ic ha-icon { --mdc-icon-size: 15px; }
  .panel-title {
    font-size: 12px;
    font-weight: 750;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--v2-ink-soft);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .panel-nav {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 4px 10px;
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
  .panel-nav ha-icon { --mdc-icon-size: 13px; }
  .panel-nav:hover { background: rgba(255, 255, 255, 0.13); color: var(--v2-ink); }

  /* ==================== 1. LIVE CAMERA HUB V2 ==================== */
  .cam-v2-wrap { display: flex; flex-direction: column; gap: 9px; }
  .cam-mob-tabs {
    display: none;
    gap: 6px;
  }
  .cam-tab {
    flex: 1 1 0;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 32px;
    padding: 0 7px;
    border-radius: 11px;
    border: 1px solid var(--v2-border);
    background: rgba(255, 255, 255, 0.04);
    color: var(--v2-ink-mute);
    font: inherit;
    font-size: 11.5px;
    font-weight: 650;
    cursor: pointer;
    transition: all 0.18s ease;
  }
  .cam-tab span:last-child {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cam-tab.active {
    background: color-mix(in srgb, var(--v2-shell-accent) 22%, rgba(15, 23, 42, 0.75));
    border-color: color-mix(in srgb, var(--v2-shell-accent) 48%, rgba(255, 255, 255, 0.2));
    color: var(--v2-ink);
  }
  .cam-tab-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: #34d399;
    opacity: 0.65;
  }
  .cam-tab.has-det .cam-tab-dot {
    background: #f43f5e;
    opacity: 1;
    box-shadow: 0 0 8px #f43f5e;
    animation: v2Pulse 1.4s infinite;
  }

  .cam-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .cam-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .cam-viewport {
    position: relative;
    aspect-ratio: 16 / 10;
    border-radius: 15px;
    overflow: hidden;
    background: #070b14;
    border: 1px solid rgba(255, 255, 255, 0.11);
    cursor: pointer;
    transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.18s ease;
  }
  .cam-viewport:hover { transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.24); }
  .cam-tile.has-det .cam-viewport {
    border-color: var(--det-col, #38bdf8);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--det-col, #38bdf8) 45%, transparent), 0 0 22px color-mix(in srgb, var(--det-col, #38bdf8) 32%, transparent);
  }
  .cam-stream-host,
  .cam-snap {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .cam-stream-host { z-index: 2; }
  .cam-snap { z-index: 1; }
  .cam-grad {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    background: linear-gradient(180deg, rgba(5, 9, 18, 0.48) 0%, transparent 36%, transparent 56%, rgba(5, 9, 18, 0.82) 100%);
  }
  .cam-top-row {
    position: absolute;
    top: 7px;
    left: 7px;
    right: 7px;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    pointer-events: none;
  }
  .cam-live-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(8, 12, 22, 0.65);
    backdrop-filter: blur(8px);
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: #fff;
  }
  .live-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: #ef4444;
    box-shadow: 0 0 8px #ef4444;
    animation: v2Pulse 1.8s infinite;
  }
  .cam-det-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--det-col, #38bdf8);
    color: #fff;
    font-size: 10px;
    font-weight: 800;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  }
  .cam-det-pill ha-icon { --mdc-icon-size: 12px; }

  .cam-bot-row {
    position: absolute;
    left: 8px;
    right: 7px;
    bottom: 7px;
    z-index: 4;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 6px;
  }
  .cam-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.15;
  }
  .cam-grp {
    font-size: 9.5px;
    font-weight: 650;
    color: rgba(226, 232, 240, 0.72);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .cam-name {
    font-size: 12.5px;
    font-weight: 750;
    color: #fff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  }
  .cam-switch-btn {
    width: 28px;
    height: 28px;
    border-radius: 9px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    background: rgba(10, 16, 28, 0.65);
    backdrop-filter: blur(10px);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex: 0 0 auto;
    transition: background 0.16s ease, transform 0.15s ease;
  }
  .cam-switch-btn ha-icon { --mdc-icon-size: 15px; }
  .cam-switch-btn:hover { background: rgba(255, 255, 255, 0.22); transform: scale(1.06); }

  .cam-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    padding: 7px;
    border-radius: 13px;
    background: rgba(8, 13, 24, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.14);
  }
  .cam-opt {
    padding: 4px 9px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: rgba(255, 255, 255, 0.05);
    color: var(--v2-ink-soft);
    font: inherit;
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
  }
  .cam-opt.active {
    background: color-mix(in srgb, var(--v2-shell-accent) 28%, rgba(15, 23, 42, 0.9));
    border-color: var(--v2-shell-accent);
    color: #fff;
  }

  /* ==================== 2. LIVE VITALS COCKPIT V2 ==================== */
  .vitals-grid {
    display: grid;
    grid-template-columns: repeat(var(--v-cols, 4), minmax(0, 1fr));
    gap: 8px;
  }
  .vital-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 11px 11px 10px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: var(--v2-surface-2);
    color: var(--v2-ink);
    text-align: left;
    font: inherit;
    cursor: pointer;
    min-width: 0;
    overflow: hidden;
    transition: transform 0.18s ease, border-color 0.2s ease, background 0.2s ease;
    --vt-col: #38bdf8;
  }
  .vital-tile::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(90% 80% at 100% 0%, color-mix(in srgb, var(--vt-col) 15%, transparent), transparent 65%);
  }
  .vital-tile:hover {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--vt-col) 46%, rgba(255, 255, 255, 0.16));
  }
  .vital-tile:active { transform: scale(0.98); }
  .vital-tile.tone-ok { --vt-col: #34d399; }
  .vital-tile.tone-info { --vt-col: #38bdf8; }
  .vital-tile.tone-warn { --vt-col: #f59e0b; }
  .vital-tile.tone-err { --vt-col: #ef4444; border-color: rgba(239, 68, 68, 0.42); }
  .vital-tile.tone-accent { --vt-col: #22d3ee; }
  .vital-tile.tone-purple { --vt-col: #c084fc; }

  .vt-top {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .vt-ic {
    width: 26px;
    height: 26px;
    border-radius: 9px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--vt-col) 18%, rgba(255, 255, 255, 0.04));
    color: var(--vt-col);
    flex: 0 0 auto;
  }
  .vt-ic ha-icon { --mdc-icon-size: 16px; }
  .vt-name {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--v2-ink-soft);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
  }
  .vt-vis { flex: 0 0 auto; display: inline-flex; align-items: center; }
  .vt-val {
    font-size: 17px;
    font-weight: 800;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 2px;
  }
  .vt-sub {
    font-size: 11px;
    font-weight: 550;
    color: var(--v2-ink-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-height: 14px;
  }

  /* Micro visualizations inside vital tiles */
  .v-phases {
    display: inline-flex;
    align-items: flex-end;
    gap: 2.5px;
    height: 18px;
  }
  .v-pbar {
    width: 4px;
    height: 100%;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.12);
    display: flex;
    align-items: flex-end;
    overflow: hidden;
  }
  .v-pbar i { display: block; width: 100%; border-radius: 2px; transition: height 0.5s ease; }

  .v-bar {
    width: 24px;
    height: 5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
  }
  .v-bar i {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--vt-col);
    transition: width 0.5s ease;
  }

  .v-fan { display: inline-flex; color: var(--vt-col); }
  .v-fan ha-icon { --mdc-icon-size: 17px; }
  .v-fan.spin ha-icon { animation: v2Spin var(--fan-dur, 2s) linear infinite; }
  @keyframes v2Spin { to { transform: rotate(360deg); } }

  .v-meals { display: inline-flex; gap: 4px; }
  .v-meals i {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
  }
  .v-meals i.m-done { background: #34d399; box-shadow: 0 0 7px rgba(52, 211, 153, 0.8); }
  .v-meals i.m-warn { background: #f59e0b; }

  .v-wave { display: inline-flex; gap: 2px; align-items: center; height: 14px; }
  .v-wave span {
    width: 4px;
    height: 7px;
    border-radius: 999px;
    background: #38bdf8;
    opacity: 0.45;
  }
  .v-wave.on span { opacity: 1; animation: v2Wave 1.2s ease-in-out infinite; }
  .v-wave.on span:nth-child(2) { animation-delay: 0.35s; }
  @keyframes v2Wave { 0%,100% { height: 5px; } 50% { height: 14px; } }

  /* ==================== 3. FAMILY AVATARS V2 ==================== */
  .fam-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .fam-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 8px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: var(--v2-surface-2);
    color: var(--v2-ink);
    font: inherit;
    cursor: pointer;
    min-width: 0;
    transition: transform 0.18s ease, border-color 0.2s ease;
  }
  .fam-card:hover { transform: translateY(-2px); border-color: rgba(255, 255, 255, 0.22); }
  .fam-card.is-home { border-color: rgba(52, 211, 153, 0.24); }
  .fam-av-wrap {
    position: relative;
    width: 56px;
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .fam-ring {
    position: absolute;
    inset: 0;
    width: 56px;
    height: 56px;
    transform: rotate(-90deg);
  }
  .fam-ring-bg { fill: none; stroke: rgba(255, 255, 255, 0.11); stroke-width: 3.2; }
  .fam-ring-fg { fill: none; stroke: #34d399; stroke-width: 3.2; stroke-linecap: round; transition: stroke-dashoffset 0.6s ease, stroke 0.3s ease; }
  .fam-av {
    width: 42px;
    height: 42px;
    border-radius: 999px;
    overflow: hidden;
    background: linear-gradient(135deg, #1e293b, #334155);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .fam-img { width: 100%; height: 100%; object-fit: cover; }
  .fam-init { font-size: 16px; font-weight: 800; color: #e2e8f0; }
  .fam-bat-pill {
    position: absolute;
    bottom: -4px;
    padding: 1px 6px;
    border-radius: 999px;
    background: #0b1120;
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 9.5px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .fam-info {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    width: 100%;
    text-align: center;
    margin-top: 2px;
  }
  .fam-name { font-size: 13px; font-weight: 750; }
  .fam-loc {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    font-size: 11px;
    font-weight: 650;
    color: var(--v2-ink-soft);
  }
  .fam-loc-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fam-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: #60a5fa;
    flex: 0 0 auto;
  }
  .fam-card.is-home .fam-dot { background: #34d399; box-shadow: 0 0 7px rgba(52, 211, 153, 0.8); }
  .fam-meta { font-size: 10.5px; color: var(--v2-ink-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }

  /* ==================== 4. EV COCKPIT V2 ==================== */
  .ev-v2 {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    border-radius: 17px;
    background: linear-gradient(145deg, rgba(16, 25, 42, 0.92), rgba(11, 17, 30, 0.92));
    border: 1px solid rgba(255, 255, 255, 0.10);
    transition: border-color 0.3s ease, box-shadow 0.3s ease;
  }
  .ev-v2.is-charging {
    border-color: rgba(56, 189, 248, 0.45);
    box-shadow: 0 0 28px rgba(56, 189, 248, 0.14);
  }
  .ev-top {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    align-items: center;
    gap: 10px;
    cursor: pointer;
  }
  .ev-left { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  .ev-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ev-name { font-size: 15px; font-weight: 800; }
  .ev-state-pill {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 750;
    background: rgba(255, 255, 255, 0.08);
    color: var(--v2-ink-soft);
  }
  .ev-v2.is-charging .ev-state-pill {
    background: rgba(56, 189, 248, 0.22);
    color: #7dd3fc;
    border: 1px solid rgba(56, 189, 248, 0.40);
  }
  .ev-soc-row { display: flex; align-items: baseline; gap: 9px; }
  .ev-soc { font-size: 30px; font-weight: 850; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .ev-range { font-size: 13px; font-weight: 700; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }
  .ev-bat-bar {
    height: 7px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.10);
    overflow: hidden;
  }
  .ev-bat-fill { height: 100%; border-radius: 999px; transition: width 0.6s ease; }
  .ev-sub-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11px;
    color: var(--v2-ink-mute);
  }
  .ev-sub-2 { color: #7dd3fc; font-weight: 700; }

  .ev-scene { display: flex; align-items: center; justify-content: center; }
  .ev-svg { width: 100%; max-width: 215px; height: auto; display: block; overflow: visible; }
  .ev-cable-flow { opacity: 0; }
  .ev-port-glow { opacity: 0.15; }
  .ev-v2.is-plugged .ev-port-glow { opacity: 0.85; }
  .ev-v2.is-charging .ev-cable-flow {
    opacity: 1;
    animation: evFlow 1.1s linear infinite;
    filter: drop-shadow(0 0 6px #38bdf8);
  }
  .ev-v2.is-charging .ev-port-glow {
    opacity: 1;
    animation: v2Pulse 1.4s ease-in-out infinite;
    filter: drop-shadow(0 0 8px #38bdf8);
  }
  @keyframes evFlow { from { stroke-dashoffset: 28; } to { stroke-dashoffset: 0; } }

  .ev-actions {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
  }
  .ev-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 7px 4px;
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: rgba(255, 255, 255, 0.04);
    color: var(--v2-ink-soft);
    font: inherit;
    font-size: 10.5px;
    font-weight: 650;
    cursor: pointer;
    transition: background 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
  }
  .ev-btn ha-icon { --mdc-icon-size: 16px; }
  .ev-btn:hover { background: rgba(255, 255, 255, 0.11); color: #fff; }
  .ev-btn:active { transform: scale(0.95); }
  .ev-btn.active {
    background: rgba(56, 189, 248, 0.22);
    border-color: rgba(56, 189, 248, 0.50);
    color: #bae6fd;
  }

  /* ==================== 5. ELECTRICITY PRICE V2 ==================== */
  .ep-v2 { display: flex; flex-direction: column; gap: 10px; }
  .ep-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .ep-now-block { cursor: pointer; }
  .ep-now-row { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
  .ep-now-val { font-size: 28px; font-weight: 850; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .ep-now-unit { font-size: 12px; font-weight: 700; color: var(--v2-ink-mute); }
  .ep-lvl-pill {
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 750;
    background: color-mix(in srgb, var(--ep-col, #38bdf8) 20%, transparent);
    border: 1px solid color-mix(in srgb, var(--ep-col, #38bdf8) 48%, transparent);
    color: var(--ep-col, #38bdf8);
  }
  .ep-sub-line { font-size: 11.5px; color: var(--v2-ink-mute); margin-top: 3px; font-variant-numeric: tabular-nums; }

  .ep-day-tabs {
    display: inline-flex;
    padding: 3px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.09);
  }
  .ep-tab {
    padding: 5px 11px;
    border-radius: 9px;
    border: 0;
    background: transparent;
    color: var(--v2-ink-mute);
    font: inherit;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }
  .ep-tab.active { background: rgba(56, 189, 248, 0.24); color: #fff; }

  .ep-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .ep-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 650;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.10);
  }
  .ep-chip ha-icon { --mdc-icon-size: 14px; }
  .ep-cheap-chip { color: #86efac; border-color: rgba(34, 197, 94, 0.30); background: rgba(34, 197, 94, 0.12); }
  .ep-ev-chip { color: #bae6fd; border-color: rgba(56, 189, 248, 0.35); background: rgba(56, 189, 248, 0.14); }
  .ep-ev-chip.charging { color: #fde047; border-color: rgba(250, 204, 21, 0.5); background: rgba(250, 204, 21, 0.16); }

  .ep-inspect {
    padding: 6px 10px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 11.5px;
    color: var(--v2-ink-soft);
  }

  .ep-chart-wrap { display: flex; flex-direction: column; gap: 5px; }
  .ep-bars {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 3px;
    height: 126px;
    align-items: end;
    padding: 14px 2px 0;
  }
  .ep-bar-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    gap: 3px;
    cursor: pointer;
  }
  .ep-bar-track {
    position: relative;
    width: 100%;
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .ep-bar-fill {
    position: relative;
    width: 100%;
    border-radius: 5px 5px 2px 2px;
    background: linear-gradient(180deg, var(--bar-col, #38bdf8), color-mix(in srgb, var(--bar-col, #38bdf8) 55%, #0f172a));
    transition: height 0.45s ease, filter 0.18s ease, transform 0.16s ease;
  }
  .ep-bar-col.is-past .ep-bar-fill { opacity: 0.36; }
  .ep-bar-col.is-now .ep-bar-fill {
    box-shadow: 0 0 14px color-mix(in srgb, var(--bar-col, #38bdf8) 70%, transparent);
    outline: 1.5px solid #fff;
  }
  .ep-bar-col.selected .ep-bar-fill { filter: brightness(1.32); transform: scaleY(1.03); }
  .ep-now-dot {
    position: absolute;
    top: -7px;
    left: 50%;
    transform: translateX(-50%);
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 0 10px #fff;
    animation: v2Pulse 1.6s infinite;
  }
  .ep-save-band {
    width: 100%;
    height: 3px;
    border-radius: 999px;
    background: transparent;
  }
  .ep-bar-col.is-save .ep-save-band { background: #34d399; box-shadow: 0 0 6px rgba(52, 211, 153, 0.7); }

  /* Rising lightning bolts over EV charge bars */
  .ep-bolts {
    position: absolute;
    inset: -14px 0 0;
    pointer-events: none;
    overflow: visible;
  }
  .ep-bolts i {
    position: absolute;
    left: 50%;
    bottom: 20%;
    font-style: normal;
    font-size: 10px;
    color: #fef08a;
    text-shadow: 0 0 7px rgba(250, 204, 21, 0.95);
    animation: epBoltRise 1.7s ease-out infinite;
  }
  .ep-bolts i.b2 { animation-delay: 0.85s; font-size: 8.5px; }
  @keyframes epBoltRise {
    0% { transform: translate(-50%, 4px) scale(0.7); opacity: 0; }
    25% { opacity: 1; }
    100% { transform: translate(-50%, -26px) scale(1.1); opacity: 0; }
  }

  /* Gentle rising bubbles over cheap bars */
  .ep-bubbles {
    position: absolute;
    inset: -8px 0 0;
    pointer-events: none;
  }
  .ep-bubbles i {
    position: absolute;
    left: 50%;
    bottom: 18%;
    width: 4px;
    height: 4px;
    border-radius: 999px;
    background: rgba(134, 239, 172, 0.9);
    animation: epBubbleRise 2.4s ease-out infinite;
  }
  .ep-bubbles i.u2 { animation-delay: 1.2s; left: 32%; width: 3px; height: 3px; }
  @keyframes epBubbleRise {
    0% { transform: translate(-50%, 0); opacity: 0; }
    25% { opacity: 0.85; }
    100% { transform: translate(-50%, -20px); opacity: 0; }
  }

  .ep-axis {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 650;
    color: var(--v2-ink-mute);
    font-variant-numeric: tabular-nums;
    padding: 0 2px;
  }

  /* ==================== 6. CONSUMPTION, ROOMS & CALENDAR V2 ==================== */
  .cons-v2 { display: flex; flex-direction: column; gap: 8px; }
  .cons-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .cons-card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 10px 11px;
    border-radius: 15px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: var(--v2-surface-2);
    color: var(--v2-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    min-width: 0;
    transition: transform 0.16s ease, border-color 0.2s ease;
  }
  .cons-card:hover { transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.22); }
  .cons-top { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .cons-ic {
    width: 24px;
    height: 24px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
  }
  .cons-ic ha-icon { --mdc-icon-size: 14px; }
  .c-elec .cons-ic { background: rgba(56, 189, 248, 0.18); color: #38bdf8; }
  .c-heat .cons-ic { background: rgba(249, 115, 22, 0.18); color: #fb923c; }
  .c-water .cons-ic { background: rgba(34, 211, 238, 0.18); color: #22d3ee; }
  .c-water.flowing { border-color: rgba(34, 211, 238, 0.50); box-shadow: 0 0 18px rgba(34, 211, 238, 0.18); }
  .cons-lbl { font-size: 11px; font-weight: 650; color: var(--v2-ink-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cons-val { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; margin-top: 2px; }
  .cons-cost { font-size: 11.5px; font-weight: 650; color: var(--v2-ink-soft); font-variant-numeric: tabular-nums; }
  .water-flow-pill {
    margin-left: auto;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(34, 211, 238, 0.25);
    color: #67e8f9;
    font-size: 9.5px;
    font-weight: 800;
    animation: v2Pulse 1.6s infinite;
  }

  .cons-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 7px 11px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 11.5px;
  }
  .strip-item { display: inline-flex; align-items: center; gap: 6px; color: var(--v2-ink-soft); }
  .strip-item ha-icon { --mdc-icon-size: 15px; }
  .strip-item.tone-ok ha-icon { color: #34d399; }
  .strip-item.tone-warn ha-icon { color: #f59e0b; }
  .strip-item.tone-err ha-icon { color: #ef4444; }

  /* 12-Room Mini Grid */
  .rooms-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 7px;
  }
  .rm-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 9px 10px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: var(--v2-surface-2);
    color: var(--v2-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    min-width: 0;
    transition: transform 0.16s ease, border-color 0.2s ease, background 0.2s ease;
  }
  .rm-tile:hover { transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.22); }
  .rm-tile.is-heat {
    border-color: rgba(249, 115, 22, 0.42);
    background: linear-gradient(155deg, rgba(249, 115, 22, 0.14), rgba(20, 29, 46, 0.85));
  }
  .rm-tile.is-cool {
    border-color: rgba(56, 189, 248, 0.42);
    background: linear-gradient(155deg, rgba(56, 189, 248, 0.14), rgba(20, 29, 46, 0.85));
  }
  .rm-tile.is-pres { box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.30); }
  .rm-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; color: var(--v2-ink-mute); }
  .rm-top ha-icon { --mdc-icon-size: 15px; }
  .rm-tile.is-heat .rm-top ha-icon { color: #fb923c; }
  .rm-tile.is-pres .rm-top ha-icon { color: #7dd3fc; }
  .rm-dots { display: inline-flex; align-items: center; gap: 4px; }
  .rm-pres { width: 6px; height: 6px; border-radius: 999px; background: #38bdf8; box-shadow: 0 0 7px #38bdf8; animation: v2Pulse 2s infinite; }
  .rm-heat { width: 6px; height: 6px; border-radius: 999px; background: #fb923c; box-shadow: 0 0 7px #fb923c; }
  .rm-rob ha-icon { --mdc-icon-size: 13px; color: #34d399; }
  .rm-temp { font-size: 17px; font-weight: 850; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; margin-top: 2px; }
  .rm-name { font-size: 11px; font-weight: 700; color: var(--v2-ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rm-hum { font-size: 10px; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }

  /* Calendar Timeline */
  .cal-v2 {
    display: flex;
    flex-direction: column;
    gap: 6px;
    cursor: pointer;
  }
  .cal-empty { font-size: 12px; color: var(--v2-ink-mute); padding: 6px 2px; }
  .cal-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 13px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.06);
    transition: background 0.16s ease;
  }
  .cal-row:hover { background: rgba(255, 255, 255, 0.08); }
  .cal-bar { width: 3.5px; height: 28px; border-radius: 999px; flex: 0 0 auto; }
  .cal-when {
    display: flex;
    flex-direction: column;
    min-width: 68px;
    line-height: 1.2;
  }
  .cal-day { font-size: 11px; font-weight: 750; color: var(--v2-ink); text-transform: capitalize; }
  .cal-time { font-size: 10.5px; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }
  .cal-main { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.2; }
  .cal-title { font-size: 12.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cal-src { font-size: 10.5px; color: var(--v2-ink-mute); }

  @keyframes v2Rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes v2Pulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.55; transform: scale(1.18); } }

  /* ==================== TABLET & iPHONE RESPONSIVE ==================== */
  @media (max-width: 1080px) {
    .jump-bar { display: flex; }
    .bento-grid {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .bento-col { display: contents; }
    .v2-panel {
      width: 100%;
      order: var(--v2-mobile-order, 50);
      border-radius: 19px;
      padding: 12px;
    }
  }

  @media (max-width: 640px) {
    :host {
      --v2-gap: 10px;
      --v2-bottom-pad: 104px;
    }
    /* iPhone Camera: big 16:9 live view + 3 fast group tabs */
    .cam-mob-tabs { display: flex; }
    .cam-grid { grid-template-columns: 1fr; }
    .cam-tile:not(.mob-active) { display: none; }
    .cam-viewport { aspect-ratio: 16 / 9; }

    /* iPhone Vitals: crisp 2x2 grid */
    .vitals-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
    .vital-tile.span-mobile { grid-column: 1 / -1; }

    /* iPhone Family: clean 2x2 grid */
    .fam-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }

    /* iPhone EV Cockpit: compact top + 5 touch buttons */
    .ev-top { grid-template-columns: minmax(0, 1fr) 128px; }
    .ev-soc { font-size: 26px; }

    /* iPhone Consumption: 3 crisp tiles */
    .cons-grid { gap: 6px; }
    .cons-card { padding: 9px 8px; }
    .cons-val { font-size: 14px; }

    /* iPhone Rooms: 3x4 grid */
    .rooms-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .rm-tile { padding: 8px 8px; }
    .rm-temp { font-size: 15.5px; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
