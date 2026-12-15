// Shared ultra-crisp, compact, zero-scroll Obsidian-Glass styles for all
// standalone V2 cards (ha-v2-camera-card, ha-v2-vitals-card, ha-v2-family-card,
// ha-v2-ev-card, ha-v2-price-card, ha-v2-overview-card).

export const V2_CARD_BASE_CSS = `
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif));
    --v2-accent: var(--v2-shell-accent, #38bdf8);
    --v2-surface: rgba(13, 19, 32, 0.80);
    --v2-surface-2: rgba(20, 29, 46, 0.78);
    --v2-border: rgba(255, 255, 255, 0.10);
    --v2-ink: rgba(248, 250, 252, 0.96);
    --v2-ink-soft: rgba(226, 232, 240, 0.80);
    --v2-ink-mute: rgba(148, 163, 184, 0.84);
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }

  ha-card.v2-card {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding: 8px 9px;
    border-radius: 18px;
    background: var(--v2-surface);
    border: 1px solid var(--v2-border);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(16px) saturate(135%);
    -webkit-backdrop-filter: blur(16px) saturate(135%);
    color: var(--v2-ink);
    overflow: hidden;
    gap: 6px;
  }
  ha-card.v2-card.frameless {
    padding: 0;
    background: transparent;
    border: 0;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  @keyframes v2Pulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.55; transform: scale(1.16); } }
  @keyframes v2Spin { to { transform: rotate(360deg); } }
  @keyframes v2Wave { 0%,100% { height: 4px; } 50% { height: 12px; } }
  @keyframes evFlow { from { stroke-dashoffset: 28; } to { stroke-dashoffset: 0; } }
  @keyframes epBoltRise {
    0% { transform: translate(-50%, 3px) scale(0.7); opacity: 0; }
    25% { opacity: 1; }
    100% { transform: translate(-50%, -22px) scale(1.05); opacity: 0; }
  }
  @keyframes epBubbleRise {
    0% { transform: translate(-50%, 0); opacity: 0; }
    25% { opacity: 0.85; }
    100% { transform: translate(-50%, -18px); opacity: 0; }
  }
`;

export const V2_CAMERA_CSS = `
  ${V2_CARD_BASE_CSS}
  .cam-v2-wrap { display: flex; flex-direction: column; gap: 5px; height: 100%; }
  .cam-mob-tabs { display: none; }
  .cam-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    height: 100%;
  }
  .cam-tile { position: relative; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .cam-viewport {
    position: relative;
    aspect-ratio: 16 / 10;
    border-radius: 13px;
    overflow: hidden;
    background: #070b14;
    border: 1px solid rgba(255, 255, 255, 0.11);
    cursor: pointer;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .cam-tile.has-det .cam-viewport {
    border-color: var(--det-col, #38bdf8);
    box-shadow: 0 0 16px color-mix(in srgb, var(--det-col, #38bdf8) 38%, transparent);
  }
  .cam-stream-host, .cam-snap { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .cam-stream-host { z-index: 2; }
  .cam-snap { z-index: 1; }
  .cam-grad {
    position: absolute; inset: 0; z-index: 3; pointer-events: none;
    background: linear-gradient(180deg, rgba(5,9,18,.42) 0%, transparent 38%, transparent 55%, rgba(5,9,18,.84) 100%);
  }
  .cam-top-row {
    position: absolute; top: 5px; left: 5px; right: 5px; z-index: 4;
    display: flex; align-items: center; justify-content: space-between; gap: 4px; pointer-events: none;
  }
  .cam-live-pill {
    display: inline-flex; align-items: center; gap: 4px; padding: 1.5px 6px;
    border-radius: 999px; background: rgba(8,12,22,.68); font-size: 8.5px; font-weight: 800; color: #fff;
  }
  .live-dot { width: 5px; height: 5px; border-radius: 999px; background: #ef4444; box-shadow: 0 0 6px #ef4444; animation: v2Pulse 1.8s infinite; }
  .cam-det-pill {
    display: inline-flex; align-items: center; gap: 3px; padding: 1.5px 6px;
    border-radius: 999px; background: var(--det-col, #38bdf8); color: #fff; font-size: 9px; font-weight: 800;
  }
  .cam-det-pill ha-icon { --mdc-icon-size: 11px; }
  .cam-bot-row {
    position: absolute; left: 6px; right: 5px; bottom: 5px; z-index: 4;
    display: flex; align-items: flex-end; justify-content: space-between; gap: 4px;
  }
  .cam-meta { display: flex; flex-direction: column; min-width: 0; line-height: 1.1; }
  .cam-grp { font-size: 8.5px; font-weight: 650; color: rgba(226,232,240,.72); text-transform: uppercase; letter-spacing: .04em; }
  .cam-name { font-size: 11.5px; font-weight: 750; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cam-switch-btn {
    width: 24px; height: 24px; border-radius: 8px; border: 1px solid rgba(255,255,255,.22);
    background: rgba(10,16,28,.68); color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex: 0 0 auto;
  }
  .cam-switch-btn ha-icon { --mdc-icon-size: 13px; }
  .cam-picker {
    position: absolute; left: 4px; right: 4px; top: 4px; z-index: 8;
    display: flex; flex-wrap: wrap; gap: 4px; padding: 6px; border-radius: 11px;
    background: rgba(7,11,20,.95); border: 1px solid rgba(255,255,255,.18); max-height: 120px; overflow: auto;
  }
  .cam-opt {
    padding: 3px 7px; border-radius: 7px; border: 1px solid rgba(255,255,255,.12);
    background: rgba(255,255,255,.06); color: var(--v2-ink-soft); font: inherit; font-size: 10px; font-weight: 650; cursor: pointer;
  }
  .cam-opt.active { background: rgba(56,189,248,.28); border-color: #38bdf8; color: #fff; }

  @media (max-width: 640px) {
    ha-card.v2-card { padding: 5px; border-radius: 15px; }
    .cam-grid { gap: 4px; }
    .cam-viewport { aspect-ratio: 4 / 3; border-radius: 10px; }
    .cam-grp { display: none; }
    .cam-name { font-size: 10px; }
    .cam-live-pill { padding: 1px 4px; font-size: 7.5px; }
    .cam-switch-btn { width: 20px; height: 20px; border-radius: 6px; }
    .cam-switch-btn ha-icon { --mdc-icon-size: 11px; }
  }
`;

export const V2_VITALS_CSS = `
  ${V2_CARD_BASE_CSS}
  .vitals-grid {
    display: grid;
    grid-template-columns: repeat(var(--v-cols, 4), minmax(0, 1fr));
    gap: 6px;
    height: 100%;
  }
  .vital-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 2px;
    padding: 8px 9px 7px;
    border-radius: 15px;
    border: 1px solid var(--v2-border);
    background: var(--v2-surface);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: var(--v2-ink);
    text-align: left;
    font: inherit;
    cursor: pointer;
    min-width: 0;
    overflow: hidden;
    transition: transform 0.16s ease, border-color 0.2s ease;
    --vt-col: #38bdf8;
  }
  .vital-tile::before {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(85% 75% at 100% 0%, color-mix(in srgb, var(--vt-col) 16%, transparent), transparent 68%);
  }
  .vital-tile:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--vt-col) 48%, rgba(255,255,255,.16)); }
  .vital-tile.tone-ok { --vt-col: #34d399; }
  .vital-tile.tone-info { --vt-col: #38bdf8; }
  .vital-tile.tone-warn { --vt-col: #f59e0b; }
  .vital-tile.tone-err { --vt-col: #ef4444; border-color: rgba(239,68,68,.45); }
  .vital-tile.tone-accent { --vt-col: #22d3ee; }
  .vital-tile.tone-purple { --vt-col: #c084fc; }

  .vt-top { display: flex; align-items: center; gap: 5px; min-width: 0; }
  .vt-ic {
    width: 22px; height: 22px; border-radius: 7px; flex: 0 0 auto;
    display: inline-flex; align-items: center; justify-content: center;
    background: color-mix(in srgb, var(--vt-col) 20%, rgba(255,255,255,.04)); color: var(--vt-col);
  }
  .vt-ic ha-icon { --mdc-icon-size: 14px; }
  .vt-name { font-size: 11px; font-weight: 700; color: var(--v2-ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
  .vt-vis { flex: 0 0 auto; display: inline-flex; align-items: center; }
  .vt-val { font-size: 15px; font-weight: 850; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .vt-sub { font-size: 10px; font-weight: 550; color: var(--v2-ink-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .v-phases { display: inline-flex; align-items: flex-end; gap: 2px; height: 15px; }
  .v-pbar { width: 3.5px; height: 100%; border-radius: 2px; background: rgba(255,255,255,.12); display: flex; align-items: flex-end; overflow: hidden; }
  .v-pbar i { display: block; width: 100%; border-radius: 2px; }
  .v-bar { width: 20px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.12); overflow: hidden; }
  .v-bar i { display: block; height: 100%; border-radius: 999px; background: var(--vt-col); }
  .v-fan { display: inline-flex; color: var(--vt-col); }
  .v-fan ha-icon { --mdc-icon-size: 15px; }
  .v-fan.spin ha-icon { animation: v2Spin var(--fan-dur, 2s) linear infinite; }
  .v-meals { display: inline-flex; gap: 3px; }
  .v-meals i { width: 6px; height: 6px; border-radius: 999px; background: rgba(255,255,255,.22); }
  .v-meals i.m-done { background: #34d399; box-shadow: 0 0 6px rgba(52,211,153,.8); }
  .v-meals i.m-warn { background: #f59e0b; }
  .v-wave { display: inline-flex; gap: 2px; align-items: center; height: 12px; }
  .v-wave span { width: 3.5px; height: 6px; border-radius: 999px; background: #38bdf8; opacity: .45; }
  .v-wave.on span { opacity: 1; animation: v2Wave 1.2s ease-in-out infinite; }
  .v-wave.on span:nth-child(2) { animation-delay: .35s; }

  /* Keep 1 sleek single row on iPhone too (zero vertical bloat!) */
  @media (max-width: 640px) {
    .vitals-grid { gap: 4px; }
    .vital-tile { padding: 6px 6px 5px; border-radius: 13px; gap: 1px; }
    .vt-ic { width: 18px; height: 18px; border-radius: 6px; }
    .vt-ic ha-icon { --mdc-icon-size: 12px; }
    .vt-name { font-size: 9.5px; }
    .vt-vis { display: none; }
    .vt-val { font-size: 12.5px; }
    .vt-sub { font-size: 8.5px; }
  }
`;

export const V2_FAMILY_CSS = `
  ${V2_CARD_BASE_CSS}
  .fam-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .fam-card {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    border-radius: 15px;
    border: 1px solid var(--v2-border);
    background: var(--v2-surface);
    box-shadow: 0 6px 18px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.08);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: var(--v2-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    min-width: 0;
    transition: transform 0.16s ease, border-color 0.2s ease;
  }
  .fam-card:hover { transform: translateY(-1px); border-color: rgba(255,255,255,.22); }
  .fam-card.is-home { border-color: rgba(52,211,153,.26); }
  .fam-av-wrap { position: relative; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
  .fam-ring { position: absolute; inset: 0; width: 42px; height: 42px; transform: rotate(-90deg); }
  .fam-ring-bg { fill: none; stroke: rgba(255,255,255,.12); stroke-width: 3.4; }
  .fam-ring-fg { fill: none; stroke: #34d399; stroke-width: 3.4; stroke-linecap: round; transition: stroke-dashoffset .5s ease; }
  .fam-av { width: 32px; height: 32px; border-radius: 999px; overflow: hidden; background: #1e293b; display: flex; align-items: center; justify-content: center; }
  .fam-img { width: 100%; height: 100%; object-fit: cover; }
  .fam-init { font-size: 13px; font-weight: 800; color: #e2e8f0; }
  .fam-bat-pill {
    position: absolute; bottom: -4px; padding: 0.5px 4px; border-radius: 999px;
    background: #0b1120; border: 1px solid rgba(255,255,255,.16); font-size: 8.5px; font-weight: 800; font-variant-numeric: tabular-nums;
  }
  .fam-info { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.15; }
  .fam-name { font-size: 12px; font-weight: 750; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fam-loc { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; font-weight: 650; color: var(--v2-ink-soft); min-width: 0; }
  .fam-loc-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fam-dot { width: 5.5px; height: 5.5px; border-radius: 999px; background: #60a5fa; flex: 0 0 auto; }
  .fam-card.is-home .fam-dot { background: #34d399; box-shadow: 0 0 6px rgba(52,211,153,.85); }
  .fam-meta { font-size: 9.5px; color: var(--v2-ink-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  @media (max-width: 640px) {
    .fam-grid { gap: 4px; }
    .fam-card { flex-direction: column; align-items: center; text-align: center; padding: 6px 4px 5px; gap: 3px; border-radius: 13px; }
    .fam-av-wrap { width: 36px; height: 36px; }
    .fam-ring { width: 36px; height: 36px; }
    .fam-av { width: 27px; height: 27px; }
    .fam-info { align-items: center; width: 100%; }
    .fam-name { font-size: 10.5px; }
    .fam-loc { font-size: 9px; justify-content: center; }
    .fam-meta { display: none; }
  }
`;

export const V2_EV_CSS = `
  ${V2_CARD_BASE_CSS}
  .ev-v2 {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 9px 11px;
    border-radius: 16px;
    background: linear-gradient(145deg, rgba(16, 25, 42, 0.90), rgba(11, 17, 30, 0.90));
    border: 1px solid var(--v2-border);
    box-shadow: 0 8px 22px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.08);
  }
  .ev-v2.is-charging { border-color: rgba(56,189,248,.48); box-shadow: 0 0 24px rgba(56,189,248,.14); }
  .ev-top { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(130px, 0.9fr); align-items: center; gap: 8px; cursor: pointer; }
  .ev-left { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .ev-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ev-name { font-size: 13px; font-weight: 800; }
  .ev-state-pill { padding: 1.5px 7px; border-radius: 999px; font-size: 9.5px; font-weight: 750; background: rgba(255,255,255,.08); color: var(--v2-ink-soft); }
  .ev-v2.is-charging .ev-state-pill { background: rgba(56,189,248,.22); color: #7dd3fc; border: 1px solid rgba(56,189,248,.4); }
  .ev-soc-row { display: flex; align-items: baseline; gap: 8px; }
  .ev-soc { font-size: 24px; font-weight: 850; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .ev-range { font-size: 11.5px; font-weight: 700; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }
  .ev-bat-bar { height: 5px; border-radius: 999px; background: rgba(255,255,255,.10); overflow: hidden; }
  .ev-bat-fill { height: 100%; border-radius: 999px; transition: width .5s ease; }
  .ev-sub-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 10px; color: var(--v2-ink-mute); }
  .ev-sub-2 { color: #7dd3fc; font-weight: 700; }
  .ev-scene { display: flex; align-items: center; justify-content: center; }
  .ev-svg { width: 100%; max-width: 175px; height: auto; display: block; overflow: visible; }
  .ev-cable-flow { opacity: 0; }
  .ev-port-glow { opacity: 0.15; }
  .ev-v2.is-plugged .ev-port-glow { opacity: 0.85; }
  .ev-v2.is-charging .ev-cable-flow { opacity: 1; animation: evFlow 1.1s linear infinite; filter: drop-shadow(0 0 6px #38bdf8); }
  .ev-v2.is-charging .ev-port-glow { opacity: 1; animation: v2Pulse 1.4s ease-in-out infinite; }
  .ev-actions { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
  .ev-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    padding: 5px 4px; border-radius: 10px; border: 1px solid rgba(255,255,255,.09);
    background: rgba(255,255,255,.04); color: var(--v2-ink-soft); font: inherit; font-size: 10px; font-weight: 650; cursor: pointer;
  }
  .ev-btn ha-icon { --mdc-icon-size: 14px; }
  .ev-btn:hover { background: rgba(255,255,255,.12); color: #fff; }
  .ev-btn.active { background: rgba(56,189,248,.22); border-color: rgba(56,189,248,.5); color: #bae6fd; }

  @media (max-width: 640px) {
    .ev-v2 { padding: 7px 9px; gap: 5px; border-radius: 14px; }
    .ev-top { grid-template-columns: minmax(0, 1fr) 110px; }
    .ev-soc { font-size: 21px; }
    .ev-btn { padding: 4px 2px; font-size: 9px; gap: 2px; }
    .ev-btn ha-icon { --mdc-icon-size: 13px; }
  }
`;

export const V2_PRICE_CSS = `
  ${V2_CARD_BASE_CSS}
  .ep-v2 { display: flex; flex-direction: column; gap: 6px; height: 100%; min-height: 0; }
  .ep-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .ep-now-block { cursor: pointer; }
  .ep-now-row { display: flex; align-items: baseline; gap: 5px; flex-wrap: wrap; }
  .ep-now-val { font-size: 21px; font-weight: 850; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .ep-now-unit { font-size: 11px; font-weight: 700; color: var(--v2-ink-mute); }
  .ep-lvl-pill {
    padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 750;
    background: color-mix(in srgb, var(--ep-col, #38bdf8) 20%, transparent);
    border: 1px solid color-mix(in srgb, var(--ep-col, #38bdf8) 48%, transparent); color: var(--ep-col, #38bdf8);
  }
  .ep-sub-line { font-size: 10px; color: var(--v2-ink-mute); margin-top: 2px; font-variant-numeric: tabular-nums; }
  .ep-day-tabs { display: inline-flex; padding: 2px; border-radius: 10px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.09); }
  .ep-tab { padding: 3px 9px; border-radius: 8px; border: 0; background: transparent; color: var(--v2-ink-mute); font: inherit; font-size: 10.5px; font-weight: 700; cursor: pointer; }
  .ep-tab.active { background: rgba(56,189,248,.24); color: #fff; }
  .ep-chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .ep-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2.5px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 650; border: 1px solid rgba(255,255,255,.10); }
  .ep-chip ha-icon { --mdc-icon-size: 13px; }
  .ep-cheap-chip { color: #86efac; border-color: rgba(34,197,94,.30); background: rgba(34,197,94,.12); }
  .ep-ev-chip { color: #bae6fd; border-color: rgba(56,189,248,.35); background: rgba(56,189,248,.14); }
  .ep-ev-chip.charging { color: #fde047; border-color: rgba(250,204,21,.5); background: rgba(250,204,21,.16); }
  .ep-inspect { padding: 4px 8px; border-radius: 8px; background: rgba(15,23,42,.88); border: 1px solid rgba(255,255,255,.14); font-size: 10.5px; color: var(--v2-ink-soft); }

  .ep-chart-wrap { display: flex; flex-direction: column; gap: 3px; flex: 1 1 0; min-height: 76px; }
  .ep-bars { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 2.5px; flex: 1 1 0; min-height: 64px; align-items: end; padding: 12px 1px 0; }
  .ep-bar-col { display: flex; flex-direction: column; align-items: center; height: 100%; gap: 2px; cursor: pointer; }
  .ep-bar-track { position: relative; width: 100%; flex: 1; display: flex; align-items: flex-end; justify-content: center; }
  .ep-bar-fill { position: relative; width: 100%; border-radius: 4px 4px 2px 2px; background: linear-gradient(180deg, var(--bar-col, #38bdf8), color-mix(in srgb, var(--bar-col, #38bdf8) 55%, #0f172a)); transition: height .4s ease; }
  .ep-bar-col.is-past .ep-bar-fill { opacity: .36; }
  .ep-bar-col.is-now .ep-bar-fill { box-shadow: 0 0 12px color-mix(in srgb, var(--bar-col, #38bdf8) 70%, transparent); outline: 1.5px solid #fff; }
  .ep-bar-col.selected .ep-bar-fill { filter: brightness(1.3); }
  .ep-now-dot { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 5px; height: 5px; border-radius: 999px; background: #fff; box-shadow: 0 0 8px #fff; animation: v2Pulse 1.6s infinite; }
  .ep-save-band { width: 100%; height: 2.5px; border-radius: 999px; background: transparent; }
  .ep-bar-col.is-save .ep-save-band { background: #34d399; }
  .ep-bolts { position: absolute; inset: -12px 0 0; pointer-events: none; }
  .ep-bolts i { position: absolute; left: 50%; bottom: 20%; font-style: normal; font-size: 9px; color: #fef08a; text-shadow: 0 0 6px rgba(250,204,21,.95); animation: epBoltRise 1.7s ease-out infinite; }
  .ep-bolts i.b2 { animation-delay: .85s; font-size: 8px; }
  .ep-bubbles { position: absolute; inset: -6px 0 0; pointer-events: none; }
  .ep-bubbles i { position: absolute; left: 50%; bottom: 18%; width: 3.5px; height: 3.5px; border-radius: 999px; background: rgba(134,239,172,.9); animation: epBubbleRise 2.4s ease-out infinite; }
  .ep-bubbles i.u2 { animation-delay: 1.2s; left: 32%; }
  .ep-axis { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 650; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }

  @media (max-width: 640px) {
    ha-card.v2-card { padding: 6px 8px; border-radius: 14px; }
    .ep-v2 { gap: 4px; }
    .ep-now-val { font-size: 18px; }
    .ep-sub-line { display: none; }
    .ep-chip { padding: 1.5px 6px; font-size: 9.5px; }
    .ep-bars { padding-top: 8px; min-height: 50px; }
  }
`;

export const V2_OVERVIEW_CSS = `
  ${V2_CARD_BASE_CSS}
  .ov-wrap { display: flex; flex-direction: column; gap: 7px; height: 100%; min-height: 0; }
  .cons-v2 { display: flex; flex-direction: column; gap: 5px; flex: 0 0 auto; }
  .cons-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .cons-card {
    display: flex; flex-direction: column; gap: 1px; padding: 7px 9px; border-radius: 13px;
    border: 1px solid rgba(255,255,255,.08); background: var(--v2-surface-2); color: var(--v2-ink);
    font: inherit; text-align: left; cursor: pointer; min-width: 0;
  }
  .cons-top { display: flex; align-items: center; gap: 5px; min-width: 0; }
  .cons-ic { width: 20px; height: 20px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
  .cons-ic ha-icon { --mdc-icon-size: 12.5px; }
  .c-elec .cons-ic { background: rgba(56,189,248,.18); color: #38bdf8; }
  .c-heat .cons-ic { background: rgba(249,115,22,.18); color: #fb923c; }
  .c-water .cons-ic { background: rgba(34,211,238,.18); color: #22d3ee; }
  .c-water.flowing { border-color: rgba(34,211,238,.5); }
  .cons-lbl { font-size: 10px; font-weight: 650; color: var(--v2-ink-mute); }
  .cons-val { font-size: 13.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .cons-cost { font-size: 10.5px; font-weight: 650; color: var(--v2-ink-soft); font-variant-numeric: tabular-nums; }
  .water-flow-pill { margin-left: auto; padding: 1px 5px; border-radius: 999px; background: rgba(34,211,238,.25); color: #67e8f9; font-size: 8.5px; font-weight: 800; }
  .cons-strip { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 9px; border-radius: 10px; background: rgba(255,255,255,.04); font-size: 10.5px; }
  .strip-item { display: inline-flex; align-items: center; gap: 5px; color: var(--v2-ink-soft); }
  .strip-item ha-icon { --mdc-icon-size: 13px; }
  .strip-item.tone-ok ha-icon { color: #34d399; }
  .strip-item.tone-warn ha-icon { color: #f59e0b; }
  .strip-item.tone-err ha-icon { color: #ef4444; }

  .rooms-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; flex: 0 0 auto; }
  .rm-tile {
    display: flex; flex-direction: column; gap: 1px; padding: 6px 7px; border-radius: 11px;
    border: 1px solid rgba(255,255,255,.07); background: var(--v2-surface-2); color: var(--v2-ink);
    font: inherit; text-align: left; cursor: pointer; min-width: 0;
  }
  .rm-tile.is-heat { border-color: rgba(249,115,22,.42); background: linear-gradient(155deg, rgba(249,115,22,.14), rgba(20,29,46,.85)); }
  .rm-tile.is-cool { border-color: rgba(56,189,248,.42); }
  .rm-tile.is-pres { box-shadow: inset 0 0 0 1px rgba(56,189,248,.32); }
  .rm-top { display: flex; align-items: center; justify-content: space-between; gap: 3px; color: var(--v2-ink-mute); }
  .rm-top ha-icon { --mdc-icon-size: 13px; }
  .rm-tile.is-heat .rm-top ha-icon { color: #fb923c; }
  .rm-dots { display: inline-flex; align-items: center; gap: 3px; }
  .rm-pres { width: 5px; height: 5px; border-radius: 999px; background: #38bdf8; box-shadow: 0 0 6px #38bdf8; }
  .rm-heat { width: 5px; height: 5px; border-radius: 999px; background: #fb923c; }
  .rm-rob ha-icon { --mdc-icon-size: 11px; color: #34d399; }
  .rm-temp { font-size: 14px; font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .rm-name { font-size: 10px; font-weight: 700; color: var(--v2-ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rm-hum { font-size: 9px; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }

  .cal-box { flex: 1 1 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
  .cal-v2 { display: flex; flex-direction: column; gap: 4px; cursor: pointer; overflow: hidden; }
  .cal-empty { font-size: 11px; color: var(--v2-ink-mute); padding: 4px 2px; }
  .cal-row { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 10px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); }
  .cal-bar { width: 3px; height: 20px; border-radius: 999px; flex: 0 0 auto; }
  .cal-when { display: flex; align-items: baseline; gap: 5px; min-width: 92px; }
  .cal-day { font-size: 10.5px; font-weight: 750; color: var(--v2-ink); text-transform: capitalize; }
  .cal-time { font-size: 9.5px; color: var(--v2-ink-mute); font-variant-numeric: tabular-nums; }
  .cal-main { display: flex; align-items: baseline; gap: 6px; min-width: 0; flex: 1; }
  .cal-title { font-size: 11.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cal-src { font-size: 9.5px; color: var(--v2-ink-mute); white-space: nowrap; }

  @media (max-width: 640px) {
    .rooms-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
    .rm-tile { padding: 4px 5px; }
    .rm-temp { font-size: 12px; }
    .rm-name { font-size: 8.5px; }
    .rm-hum { display: none; }
  }
`;
