// dantherm-studio-style.js — Exclusive, refined Apple/B&O-inspired glass & brushed-metal styling
// with zero left-accent bars, large live-data section deck buttons, silky seamless 60 FPS fluid
// animations, and crisp dark/light theme support.

export const DANTHERM_STUDIO_CSS = `
:host {
  display: block;
  contain: layout style;
  overflow-anchor: none;
  font-family: var(--primary-font-family, "Plus Jakarta Sans", system-ui, -apple-system, sans-serif);
  --dt-text: var(--primary-text-color, #f1f5f9);
  --dt-muted: var(--secondary-text-color, #94a3b8);
  --dt-panel: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #131b2c)) 96%, #0b1120);
  --dt-panel-soft: rgba(255, 255, 255, 0.032);
  --dt-panel-hover: rgba(255, 255, 255, 0.058);
  --dt-border: rgba(255, 255, 255, 0.085);
  --dt-border-hi: rgba(255, 255, 255, 0.16);
  --dt-hairline: rgba(255, 255, 255, 0.08);
  --dt-hairline-hi: rgba(255, 255, 255, 0.18);
  --dt-shadow: 0 14px 34px -22px rgba(2, 6, 23, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  --dt-btn-bg: rgba(255, 255, 255, 0.05);
  --dt-btn-hover: rgba(255, 255, 255, 0.095);
  --dt-track: rgba(2, 6, 23, 0.34);
  --dt-track-border: rgba(255, 255, 255, 0.065);
  --dt-seg-active-bg: rgba(255, 255, 255, 0.115);
  --dt-seg-active-border: rgba(255, 255, 255, 0.18);
  --dt-seg-active-shadow: 0 2px 8px -2px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  --dt-cap-top: #323f54;
  --dt-cap-mid: #1f293c;
  --dt-cap-bot: #141c2c;
  --dt-pipe-hi: #475569;
  --dt-pipe-mid: #273347;
  --dt-pipe-lo: #161f30;
  --dt-chamber-bg: #0a101d;
  --dt-chamber-deep: #060a14;
  --dt-plate-bg: #182235;
  --dt-medallion-bg: rgba(11, 17, 31, 0.94);
  --dt-hx-ring-bg: rgba(148, 163, 184, 0.18);
  --dt-filter-bg: rgba(56, 189, 248, 0.14);
  --dt-filter-stroke: #7dd3fc;
  --dt-good: #22c55e;
  --dt-warn: #f59e0b;
  --dt-bad: #ef4444;
  --dt-cold: #38bdf8;
  --dt-hot: #f97316;
  --dt-bypass-deg: 90deg;
  --dt-bypass-open: 0;
  --dt-core-share: 1;
  --dt-heat-glow: 0;
  color: var(--dt-text);
}

:host([data-theme="light"]) {
  --dt-text: var(--primary-text-color, #0f172a);
  --dt-muted: var(--secondary-text-color, #64748b);
  --dt-panel: #ffffff;
  --dt-panel-soft: #f8fafc;
  --dt-panel-hover: #f1f5f9;
  --dt-border: rgba(15, 23, 42, 0.09);
  --dt-border-hi: rgba(15, 23, 42, 0.16);
  --dt-hairline: rgba(15, 23, 42, 0.12);
  --dt-hairline-hi: rgba(15, 23, 42, 0.22);
  --dt-shadow: 0 12px 32px -18px rgba(15, 23, 42, 0.16), 0 1px 2px rgba(15, 23, 42, 0.05);
  --dt-btn-bg: #f1f5f9;
  --dt-btn-hover: #e2e8f0;
  --dt-track: rgba(15, 23, 42, 0.055);
  --dt-track-border: rgba(15, 23, 42, 0.075);
  --dt-seg-active-bg: #ffffff;
  --dt-seg-active-border: rgba(15, 23, 42, 0.12);
  --dt-seg-active-shadow: 0 1px 4px rgba(15, 23, 42, 0.1), 0 0 1px rgba(15, 23, 42, 0.08);
  --dt-cap-top: #f1f5f9;
  --dt-cap-mid: #e2e8f0;
  --dt-cap-bot: #cbd5e1;
  --dt-pipe-hi: #cbd5e1;
  --dt-pipe-mid: #94a3b8;
  --dt-pipe-lo: #64748b;
  --dt-chamber-bg: #131d31;
  --dt-chamber-deep: #0b1120;
  --dt-plate-bg: #1e293b;
  --dt-medallion-bg: rgba(255, 255, 255, 0.96);
  --dt-hx-ring-bg: rgba(15, 23, 42, 0.12);
  --dt-filter-bg: rgba(186, 230, 253, 0.26);
  --dt-filter-stroke: #38bdf8;
}

* { box-sizing: border-box; }

.dt-root {
  display: grid;
  gap: 16px;
  position: relative;
  overflow-anchor: none;
}

/* ==================== EXCLUSIVE GLASS PANELS (ZERO LEFT ACCENT) ==================== */
.dt-panel {
  background: var(--dt-panel);
  border: 1px solid var(--dt-border);
  border-radius: 24px;
  padding: 20px;
  box-shadow: var(--dt-shadow);
  position: relative;
  overflow: hidden;
  --dashboard-card-accent-width: 0px;
}

.dt-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.dt-panel-head h3 {
  margin: 0;
  font-size: 17.5px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.dt-panel-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--dt-muted);
  line-height: 1.42;
}

/* ==================== 1. COMPACT LUXURY HERO BAR ==================== */
.dt-hero {
  background:
    radial-gradient(520px 240px at 8% 0%, rgba(56, 189, 248, 0.14), transparent 72%),
    radial-gradient(480px 240px at 92% 0%, rgba(249, 115, 22, 0.12), transparent 72%),
    var(--dt-panel);
  padding: 18px 22px;
}

.dt-hero[data-mood="frost"] {
  background:
    radial-gradient(560px 260px at 8% 0%, rgba(56, 189, 248, 0.18), transparent 72%),
    radial-gradient(480px 240px at 92% 10%, rgba(249, 115, 22, 0.12), transparent 72%),
    var(--dt-panel);
}

.dt-hero-top {
  display: grid;
  grid-template-columns: minmax(220px, 1.15fr) minmax(180px, 1fr) auto;
  gap: 16px 24px;
  align-items: center;
}

.dt-eyebrow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  font-weight: 750;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--dt-muted);
}

.dt-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  text-transform: none;
  letter-spacing: 0;
  color: var(--dt-text);
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  cursor: pointer;
}

.dt-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dt-good);
  box-shadow: 0 0 8px var(--dt-good);
  animation: dtPulse 2.6s ease-in-out infinite;
}
.dt-hero.is-standby .dt-status-dot { background: var(--dt-muted); box-shadow: none; animation: none; }

.dt-mega {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 6px;
  cursor: pointer;
}

.dt-mega b {
  font-size: clamp(38px, 4.4vw, 50px);
  line-height: 0.98;
  font-weight: 850;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

.dt-mega span { font-size: 16px; font-weight: 700; color: var(--dt-muted); }
.dt-mega-sub { margin-top: 4px; font-size: 12.5px; color: var(--dt-muted); }

.dt-hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 10px;
}

.dt-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 10px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  font-size: 12px;
  cursor: pointer;
}
.dt-meta-chip small { color: var(--dt-muted); }
.dt-meta-chip b { font-weight: 750; font-variant-numeric: tabular-nums; }

/* Subtle 30-day skyline */
.dt-skyline-box { display: flex; flex-direction: column; justify-content: flex-end; min-width: 0; }
.dt-skyline { display: flex; align-items: flex-end; gap: 3px; height: 66px; padding: 6px 2px 0; }
.dt-sky-bar {
  flex: 1 1 0;
  min-width: 3px;
  border-radius: 4px 4px 2px 2px;
  background: linear-gradient(180deg, rgba(52, 211, 153, 0.9), rgba(16, 185, 129, 0.45));
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.dt-sky-bar.is-today { background: linear-gradient(180deg, #38bdf8, #0284c7); }
.dt-sky-bar:hover { transform: scaleY(1.08); }
.dt-sky-cap, .dt-skyline-empty { margin-top: 6px; font-size: 11px; color: var(--dt-muted); text-align: center; }

/* Hero recovery ring */
.dt-hero-gauge {
  position: relative;
  width: 120px;
  height: 120px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex: none;
}
.dt-hero-gauge svg { width: 120px; height: 120px; transform: rotate(-90deg); }
.dt-gauge-track { fill: none; stroke: var(--dt-border); stroke-width: 8; }
.dt-gauge-arc {
  fill: none;
  stroke: #22c55e;
  stroke-width: 8;
  stroke-linecap: round;
  transition: stroke-dasharray 0.7s cubic-bezier(0.22, 1, 0.36, 1);
  filter: drop-shadow(0 0 8px rgba(34, 197, 94, 0.35));
}
.dt-gauge-inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.dt-gauge-inner > b { font-size: 28px; line-height: 1; font-weight: 850; font-variant-numeric: tabular-nums; }
.dt-gauge-inner > b small { font-size: 14px; font-weight: 700; margin-left: 1px; }
.dt-gauge-inner > span { font-size: 10px; font-weight: 750; text-transform: uppercase; letter-spacing: 0.08em; color: var(--dt-muted); margin-top: 3px; }
.dt-gauge-inner > em { font-style: normal; font-size: 11px; font-weight: 700; color: var(--dt-good); margin-top: 1px; }

/* ==================== 2. LARGE INTERACTIVE LIVE SECTION DECK BUTTONS ==================== */
.dt-nav-deck {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.dt-nav-card {
  appearance: none;
  text-align: left;
  font: inherit;
  color: var(--dt-text);
  background: var(--dt-panel);
  border: 1px solid var(--dt-border);
  border-radius: 22px;
  padding: 15px 16px;
  cursor: pointer;
  box-shadow: var(--dt-shadow);
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  position: relative;
}

.dt-nav-card:hover {
  transform: translateY(-1px);
  border-color: var(--dt-border-hi);
  background: color-mix(in srgb, var(--dt-panel) 96%, var(--dt-text));
}

.dt-nav-card.is-active {
  border-color: color-mix(in srgb, var(--nav-c, #38bdf8) 46%, var(--dt-border-hi));
  background: color-mix(in srgb, var(--dt-panel) 95%, var(--nav-c, #38bdf8));
  box-shadow:
    0 10px 26px -18px rgba(2, 6, 23, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.dt-nav-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dt-nav-label {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.dt-nav-ico {
  width: 34px;
  height: 34px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex: none;
  color: var(--nav-c, #38bdf8);
  background: color-mix(in srgb, var(--nav-c, #38bdf8) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--nav-c, #38bdf8) 28%, transparent);
}
.dt-nav-ico svg { width: 19px; height: 19px; }

.dt-nav-title {
  font-size: 13.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dt-nav-badge {
  font-size: 10.5px;
  font-weight: 750;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  color: var(--dt-muted);
  white-space: nowrap;
  flex: none;
}
.dt-nav-badge.is-hot { background: rgba(249, 115, 22, 0.16); color: #fb923c; border-color: rgba(249, 115, 22, 0.35); }
.dt-nav-badge.is-cold { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); }
.dt-nav-badge.is-good { background: rgba(34, 197, 94, 0.16); color: #4ade80; border-color: rgba(34, 197, 94, 0.35); }
.dt-nav-badge.is-warn { background: rgba(245, 158, 11, 0.18); color: #fbbf24; border-color: rgba(245, 158, 11, 0.35); }

.dt-nav-val {
  font-size: 22px;
  line-height: 1.08;
  font-weight: 850;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.dt-nav-val small { font-size: 13px; font-weight: 700; color: var(--dt-muted); }

.dt-nav-mini-bar {
  height: 5px;
  border-radius: 999px;
  background: var(--dt-border);
  overflow: hidden;
}
.dt-nav-mini-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--nav-c, #f97316), #ef4444);
  transition: width 0.5s ease;
}

.dt-nav-sub {
  font-size: 12px;
  color: var(--dt-muted);
  font-weight: 550;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Section pane switching (preserves DOM of cutaway SVG so animations NEVER reset!) */
.dt-view-pane { display: grid; gap: 16px; }
.dt-view-pane[hidden] { display: none; }

/* ==================== 3. PRECISION CUTAWAY UNIT PANEL ==================== */
.dt-unit-panel { padding: 18px 20px 20px; }

.dt-stage-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 12px;
}

.dt-stage-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
  font-weight: 750;
  color: var(--dt-muted);
}

.dt-sim-badge {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.4);
}
.dt-sim-badge[hidden] { display: none; }

.dt-stage-tools {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 3px;
  padding: 3px;
  border-radius: 12px;
  background: var(--dt-track);
  border: 1px solid var(--dt-track-border);
}

.dt-tool-btn {
  appearance: none;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  color: var(--dt-muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 9px;
  padding: 5px 11px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.dt-tool-btn:hover { color: var(--dt-text); background: var(--dt-btn-bg); }
.dt-tool-btn.is-on {
  background: var(--dt-seg-active-bg);
  color: var(--dt-text);
  border-color: var(--dt-seg-active-border);
  box-shadow: var(--dt-seg-active-shadow);
}
.dt-tool-btn.is-sim {
  background: rgba(245, 158, 11, 0.16);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.36);
}

.dt-alert-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 14px;
  margin-bottom: 14px;
  border: 1px solid var(--dt-border);
  font-size: 13px;
  font-weight: 650;
}
.dt-alert-strip.is-frost { background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.32); }
.dt-alert-strip.is-warn { background: rgba(245, 158, 11, 0.14); border-color: rgba(245, 158, 11, 0.35); }
.dt-alert-strip.is-bad { background: rgba(239, 68, 68, 0.16); border-color: rgba(239, 68, 68, 0.4); }
.dt-alert-strip[hidden] { display: none; }

/* Precision Architectural Blueprint Deck (Top Callouts + Pixel-Locked 1120x440 Cutaway + Bottom Callouts) */
/* ZERO left-accent bars on any cards! */
.dt-blueprint-deck {
  display: flex;
  flex-direction: column;
  width: 100%;
  contain: layout style;
}

/* Symmetric 3-column top card row (T3 | Animated Fans | T1) matching the 3-column bottom row 1:1! */
.dt-callouts-top {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: stretch;
}

/* Pixel-locked 1:1 SVG + Canvas stage matching tighter classic HCH5 viewBox "-150 80 1210 422" */
.dt-stage-viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 1210 / 422;
  overflow: hidden;
}

.dt-unit-svg,
.dt-fluid-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
}
.dt-fluid-canvas { pointer-events: none; }

/* Symmetric 3-column bottom card row (T2AH | T2 | T4) aligning cleanly with top 32.5% columns! */
.dt-callouts-bot {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: stretch;
}

.dt-tcard {
  height: 100%;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.18s ease, background-color 0.18s ease;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.dt-tcard:hover { transform: translateY(-1px); border-color: var(--dt-border-hi); background: var(--dt-panel-hover); }

.dt-tcard-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 750;
  color: var(--dt-muted);
}

.dt-tcard-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
.dt-tcard-name b {
  color: var(--tc-accent, #38bdf8);
  font-weight: 850;
  letter-spacing: 0.02em;
}

.dt-tcard-dot {
  width: 7.5px;
  height: 7.5px;
  border-radius: 50%;
  background: var(--tc-accent, #38bdf8);
  box-shadow: 0 0 8px color-mix(in srgb, var(--tc-accent, #38bdf8) 72%, transparent);
  flex: none;
}

.dt-tcard-dir {
  font-size: 10px;
  font-weight: 750;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tc-accent, #38bdf8) 14%, transparent);
  color: var(--dt-text);
  white-space: nowrap;
  flex: none;
}

.dt-tcard-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
}

.dt-tcard-val {
  font-size: clamp(22px, 2.2vw, 28px);
  line-height: 1.04;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.025em;
  white-space: nowrap;
  flex: none;
}

.dt-tcard-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
  gap: 5px;
  min-width: 0;
}

.dt-tcard-sub { font-size: 11.5px; color: var(--dt-muted); line-height: 1.28; }
.dt-tcard-sub b { color: var(--dt-text); font-weight: 750; }

.dt-tcard-pills { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.dt-tcard-pill {
  font-size: 10.5px;
  font-weight: 650;
  padding: 2px 7px;
  border-radius: 8px;
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Geographic 3-Column Bottom-Left Supply + Afterheat Card (aligned directly under T2AH | Coil | T2!) */
.dt-tcard-trio {
  padding: 6px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  cursor: default;
}
.dt-tcard-trio:hover { transform: none; background: var(--dt-panel-soft); }

.dt-trio-cell {
  padding: 9px 10px;
  border-radius: 11px;
  background: var(--dt-btn-bg);
  border: 1px solid color-mix(in srgb, var(--tc-accent, #14b8a6) 28%, var(--dt-border));
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.16s ease, background-color 0.16s ease;
}
.dt-trio-cell:hover {
  transform: translateY(-1px);
  background: var(--dt-btn-hover);
  border-color: color-mix(in srgb, var(--tc-accent, #14b8a6) 62%, transparent);
}
.dt-trio-cell.is-hot {
  background: color-mix(in srgb, var(--tc-accent, #f97316) 10%, var(--dt-btn-bg));
}
.dt-trio-cell.is-mid {
  background: color-mix(in srgb, #fb923c 8%, var(--dt-btn-bg));
}

.dt-trio-lbl {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 750;
  color: var(--dt-muted);
  white-space: nowrap;
}
.dt-trio-lbl b {
  color: var(--tc-accent, #38bdf8);
  font-weight: 850;
}
.dt-trio-val {
  font-size: clamp(16px, 1.55vw, 21px);
  line-height: 1.08;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--dt-text);
  white-space: nowrap;
}
.dt-trio-sub {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--dt-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* Animated Fans Card in Top Center (Supply & Extract RPM + % with spinning impellers) */
.dt-fans-card { cursor: default; }
.dt-fans-card:hover { transform: none; background: var(--dt-panel-soft); }

.dt-fans-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}

.dt-fan-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 11px;
  background: var(--dt-btn-bg);
  border: 1px solid color-mix(in srgb, var(--fc, #38bdf8) 28%, var(--dt-border));
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.dt-fan-chip:hover {
  background: var(--dt-btn-hover);
  border-color: color-mix(in srgb, var(--fc, #38bdf8) 60%, transparent);
}

.dt-fan-spin-ico {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
  color: var(--fc, #38bdf8);
  background: color-mix(in srgb, var(--fc, #38bdf8) 14%, transparent);
}
.dt-fan-spin-ico svg { width: 17px; height: 17px; will-change: transform; }
.dt-fan-spin-ico.is-cw svg { animation: dtSpin var(--fan-dur, 1.8s) linear infinite; }
.dt-fan-spin-ico.is-ccw svg { animation: dtSpin var(--fan-dur, 1.8s) linear infinite reverse; }
.dt-fans-card.is-stopped .dt-fan-spin-ico svg { animation-play-state: paused; opacity: 0.45; }

.dt-fan-chip-txt { min-width: 0; flex: 1 1 auto; }
.dt-fan-chip-txt small { display: block; font-size: 10px; font-weight: 700; color: var(--dt-muted); line-height: 1.1; }
.dt-fan-chip-txt strong {
  display: flex;
  align-items: baseline;
  gap: 3px;
  font-size: clamp(13px, 1.25vw, 15.5px);
  font-weight: 850;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  white-space: nowrap;
}
.dt-fan-chip-txt strong em { font-style: normal; font-size: 9.5px; font-weight: 700; color: var(--dt-muted); }

.dt-fan-pct {
  font-size: 11px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
  padding: 2px 6px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--fc, #38bdf8) 16%, transparent);
  color: var(--fc, #38bdf8);
  flex: none;
}

/* ==================== AUTHENTIC CLASSIC HCH5 2.5D SVG STYLING ==================== */
.hch-floor-shadow { fill: rgba(0, 0, 0, 0.34); }
.hch-cabinet, .hch-top-panel, .hch-side-panel { stroke: #77909f; stroke-width: 1.4; }
.hch-top-fold { fill: none; stroke: rgba(220, 236, 243, 0.34); stroke-width: 1.4; }
.hch-side-inset { fill: none; stroke: #8199a7; stroke-width: 1; opacity: 0.45; }
.hch-side-seam { fill: none; stroke: rgba(10, 24, 33, 0.55); stroke-width: 1.5; }
.hch-opening-gasket { fill: none; stroke: #0b1a22; stroke-width: 7; opacity: 0.85; }
.hch-cabinet-fastener circle { fill: #273b46; stroke: #a1b5bf; stroke-width: 1; }
.hch-cabinet-fastener path { stroke: #b3c7cf; stroke-width: 1; }
.hch-cavity-rail { fill: none; stroke: rgba(138, 165, 179, 0.2); stroke-width: 3; }
.hch-inner { fill: #08151d; stroke: #334d5c; stroke-width: 1.5; }
.hch-cavity-edge { fill: none; stroke: #2b4555; stroke-width: 1.2; }
.hch-service-box { fill: #0a1820; stroke: #3c5665; stroke-width: 1.3; }

.hch-part-label, .hch-channel-label, .hch-core-port, .hch-bus-label {
  paint-order: stroke;
  stroke: #08141c;
  stroke-width: 4px;
  stroke-linejoin: round;
}
.hch-part-label { fill: #dceaf2; font-size: 22px; font-weight: 800; letter-spacing: 0.01em; }
.hch-channel-label { fill: #b4cad6; font-size: 21px; font-weight: 800; letter-spacing: 0.02em; }
.hch-core-port { fill: #eef5f9; font-size: 24px; font-weight: 850; opacity: 0.96; }

/* Classic 3D-tilted Centrifugal Fans */
.hch-fan-ring { fill: #0b1821; stroke: #607887; stroke-width: 3; }
.hch-fan-shroud { fill: none; stroke: #2c4452; stroke-width: 2; }
.hch-fan-blur { opacity: 1; transition: opacity 0.6s ease; }
.hch-fan-hub { fill: #17303d; stroke: #5f7a8a; stroke-width: 1; }
.hch-fan-back { fill: #09141b; stroke: #4d6574; stroke-width: 2.4; }
.hch-fan-drum { stroke: #4d6574; stroke-width: 1; stroke-linejoin: round; }
.hch-fan-motor { fill: #29404d; stroke: #6f8b9b; stroke-width: 0.8; stroke-linejoin: round; }
.hch-fan-cap { stroke: #9fb9c7; stroke-width: 1; }
.hch-fan-cap-centre { fill: #0e1d26; stroke: #7c99aa; stroke-width: 1; }
.hch-fan-rotor { transform-box: view-box; transform-origin: 0 0; }
.hch-fan-rotor path { fill: #68bcf0; stroke: #a8ddff; stroke-width: 0.7; stroke-linejoin: round; opacity: 0.9; }
.dt-stage.is-stopped .hch-fan-rotor { opacity: 0.45; }

/* Classic 3D Hexagonal Heat Exchanger + Live 4-Port Thermal Heat Map */
.hch-exchanger { transition: opacity 0.8s ease; }
.hch-exchanger polygon { stroke: #9aa9b1; stroke-width: 2; stroke-linejoin: round; }
.hch-exchanger path { stroke: #d8e2e8; stroke-width: 1.3; opacity: 0.48; }
.hch-exchanger .core-face-top { fill: #7d8d95; }
.hch-exchanger .core-face-side { fill: #34464f; }
.hch-exchanger .core-plate-edge { opacity: 0.42; }
.hch-heatmap-layer { opacity: var(--dt-hx-heat-op, 0.82); transition: opacity 2.2s ease-in-out; }
.dt-stage.is-bypass-open:not(.is-xray) .hch-exchanger { opacity: 0.46; }
.dt-stage.is-xray .hch-exchanger { opacity: 0.24; }

/* Classic Rear Perspective Ducts & Left Duct Collars */
.hch-rear-duct-body { stroke: #6f8591; stroke-width: 1.4; }
.hch-rear-duct-shine { fill: none; stroke: rgba(214, 228, 235, 0.42); stroke-width: 3; stroke-linecap: round; }
.hch-rear-duct-shade { fill: none; stroke: rgba(0, 0, 0, 0.32); stroke-width: 5; stroke-linecap: round; }
.hch-rear-duct-seam { fill: none; stroke: rgba(170, 190, 201, 0.38); stroke-width: 1.6; }
.hch-rear-duct-flange { stroke: #8ba0ad; stroke-width: 1.4; }
.hch-duct-collar .hch-duct-pipe { stroke: #6f8591; stroke-width: 1.4; }
.hch-duct-collar .hch-duct-rim { stroke: #8ba0ad; stroke-width: 2.4; }
.hch-duct-collar .hch-duct-inner { fill: #07131a; stroke: #3b5260; stroke-width: 1.6; }

/* Faded Afterheat Coil Backdrop + Extra-Large Overlaid Motor Valve */
.hch-coil-backdrop { opacity: 0.34; transition: opacity 0.5s ease; }
.dt-stage.is-heating .hch-coil-backdrop { opacity: 0.46; }
.hch-external-coil .coil-case { fill: #172a35; stroke: #607987; stroke-width: 2; }
.hch-external-coil .coil-duct { fill: #0a1821; stroke: #3f5a69; stroke-width: 2; }
.hch-external-coil .coil-pipe { fill: none; stroke: #80614a; stroke-width: 3.4; transition: stroke 0.5s ease; }
.dt-stage.is-heating .hch-external-coil .coil-pipe { stroke: #f99b4c; }
.hch-external-coil .water-port { fill: #72bde9; }
.hch-lockout-badge[hidden] { display: none; }
.hch-lockout-badge rect { fill: rgba(40, 26, 8, 0.92); stroke: #e9a54a; stroke-width: 1.4; }
.hch-lockout-badge text { fill: #ffd08a; font-size: 16px; font-weight: 850; }

.dt-valve-body { transition: stroke 0.4s ease; }
.dt-stage.is-heating .dt-valve-body { stroke: #fb923c; }
.dt-valve-vane {
  transform: rotate(var(--dt-valve-deg, 0deg));
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
}
.dt-valve-arc { transition: stroke-dasharray 0.8s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.4s ease; }
.dt-valve-band { transition: stroke-dasharray 0.6s ease, stroke-dashoffset 0.6s ease, opacity 0.4s ease; }
.dt-valve-now-wrap { transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease; }
.dt-valve-pct { font-size: 32px; font-weight: 900; fill: #ffffff; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.dt-valve-pct.is-dec { font-size: 25px; }
.dt-valve-cap { font-size: 12.5px; font-weight: 850; letter-spacing: 0.08em; fill: #cbd5e1; }
.dt-valve-cap.is-band { font-size: 14.5px; letter-spacing: 0.01em; fill: #fbbf24; font-variant-numeric: tabular-nums; }
.dt-ah-info-txt { font-size: 17px; font-weight: 850; fill: #fed7aa; font-variant-numeric: tabular-nums; letter-spacing: 0.01em; }
.dt-valve-pulse-ring { opacity: 0; transform-box: fill-box; transform-origin: center; pointer-events: none; }
.dt-stage.is-pulse .dt-valve-pulse-ring { animation: dtValveRipple 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite; }

/* Classic RS485 / Modbus Wiring, HAC1 & Raspberry Pi */
.hch-bus-cable { fill: none; stroke: #2b3d48; stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
.hch-bus-core { fill: none; stroke: #e9b45f; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; opacity: 0.45; }
.dt-stage.is-bus-active .hch-bus-core { stroke-dasharray: 4 14; opacity: 0.95; animation: dtBusData 1.1s linear infinite; }
.hch-bus-joint { fill: #e9b45f; }
.hch-cable-gland { fill: #1a2a33; stroke: #6f8591; stroke-width: 1.2; }
.hch-bus-label { fill: #f0d092; font-size: 17px; font-weight: 850; letter-spacing: 0.02em; }
.hch-device .device-body { fill: #0a1822; stroke: #3d6275; stroke-width: 1.5; }
.hch-device text { fill: #eef6fa; font-size: 20px; font-weight: 850; }
.hch-device .device-sub { fill: #b8cedb; font-size: 14.5px; font-weight: 700; }
.hch-pi .pi-board { fill: #123524; stroke: #3fae74; stroke-width: 1.4; }
.hch-pi .pi-chip { fill: #1d2a30; stroke: #5d7885; }
.hch-pi .pi-gpio { fill: #d9b574; }

/* ==================== CLASSIC BYPASS MECHANICS (100% AUTHENTIC 2.6s CROSS-FADE!) ==================== */
.hch-bypass .damper-frame { fill: #0b1b25; stroke: #6f8591; stroke-width: 1.4; }
.hch-bypass .bypass-blade {
  fill: #72c6f8;
  transform-box: fill-box;
  transform-origin: center;
  transform: rotate(var(--dt-bypass-deg));
  transition: transform 2.6s cubic-bezier(0.45, 0, 0.2, 1), fill 0.6s ease;
}
.dt-stage.is-bypass-open .hch-bypass .bypass-blade { fill: #58dfa1; }
.hch-bypass .bypass-actuator { fill: #e2711d; stroke: #ffae66; stroke-width: 1; }
.dt-stage.is-bypass-moving .hch-bypass .bypass-actuator { animation: dtActuatorRun 0.7s ease-in-out infinite alternate; }
.hch-bypass-channel { fill: #0a1820; stroke: #2f4756; stroke-width: 1.4; stroke-dasharray: 5 5; }
.hch-bypass-channel-glow {
  fill: rgba(255, 159, 90, 0.14);
  stroke: #ff9f5a;
  stroke-width: 1.6;
  opacity: var(--dt-bypass-open);
  transition: opacity 2.6s ease-in-out;
}
.hch-fog-route { transition: opacity 2.6s ease-in-out; }
.dt-route-core { opacity: calc(var(--dt-core-share) * 0.22); }
.dt-route-bypass { opacity: calc(var(--dt-bypass-open) * 0.28); }

/* ==================== 3D SLANTED FILTERS WITH LIVE WEAR COLOR + CHANGE PULSE! ==================== */
.hch-filter .filter-face-top { fill: #6f828c; stroke: #95a9b5; stroke-width: 1.4; stroke-linejoin: round; transition: fill 0.5s ease, stroke 0.5s ease; }
.hch-filter .filter-face-side { fill: #354852; stroke: #95a9b5; stroke-width: 1.4; stroke-linejoin: round; transition: fill 0.5s ease, stroke 0.5s ease; }
.hch-filter .hch-filter-face { stroke: #95a9b5; stroke-width: 2; transition: stroke 0.5s ease; }
.hch-filter .hch-filter-tint { fill: transparent; transition: fill 0.5s ease; }
.hch-filter .hch-filter-pleats path { stroke: #8499a5; stroke-width: 1.4; opacity: 0.75; transition: stroke 0.5s ease; }
.hch-filter .hch-filter-led { fill: #22c55e; transition: fill 0.4s ease; }
.hch-filter .hch-filter-pulse-halo { fill: none; stroke: transparent; stroke-width: 3; opacity: 0; pointer-events: none; }

/* Warning state (11–30% left): shifts clearly to warm amber/yellow so wear stands out! */
.dt-stage.is-filter-warn .hch-filter .filter-face-top { fill: #d97706; stroke: #fcd34d; }
.dt-stage.is-filter-warn .hch-filter .filter-face-side { fill: #92400e; stroke: #f59e0b; }
.dt-stage.is-filter-warn .hch-filter .hch-filter-face { stroke: #fcd34d; stroke-width: 2.5; }
.dt-stage.is-filter-warn .hch-filter .hch-filter-tint { fill: rgba(245, 158, 11, 0.52); }
.dt-stage.is-filter-warn .hch-filter .hch-filter-pleats path { stroke: #fef08a; opacity: 0.95; }
.dt-stage.is-filter-warn .hch-filter .hch-filter-led { fill: #fbbf24; }
.dt-stage.is-filter-warn .hch-filter .hch-filter-pulse-halo { stroke: rgba(251, 191, 36, 0.65); stroke-width: 3.2; opacity: 0.8; }

/* Due for replacement (<= 10% left): shifts to vivid red & PULSES smoothly! */
.dt-stage.is-filter-bad .hch-filter .filter-face-top { fill: #b91c1c; stroke: #f87171; animation: dtFilterPulseFill 1.4s ease-in-out infinite; }
.dt-stage.is-filter-bad .hch-filter .filter-face-side { fill: #7f1d1d; stroke: #ef4444; }
.dt-stage.is-filter-bad .hch-filter .hch-filter-face { stroke: #f87171; stroke-width: 2.6; }
.dt-stage.is-filter-bad .hch-filter .hch-filter-tint { fill: rgba(239, 68, 68, 0.46); animation: dtFilterPulseOpacity 1.4s ease-in-out infinite; }
.dt-stage.is-filter-bad .hch-filter .hch-filter-pleats path { stroke: #fecaca; opacity: 0.95; }
.dt-stage.is-filter-bad .hch-filter .hch-filter-led { fill: #ef4444; animation: dtPulse 1s ease-in-out infinite; }
.dt-stage.is-filter-bad .hch-filter .hch-filter-pulse-halo {
  stroke: #ef4444;
  stroke-width: 4;
  transform-box: fill-box;
  transform-origin: center;
  animation: dtFilterHalo 1.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}

/* Extra-Large, High-Contrast SVG Typography & Circular Center Medallion */
.dt-probe-lbl { font-size: 22px; font-weight: 900; letter-spacing: 0.02em; paint-order: stroke; stroke: #08141c; stroke-width: 5.5px; stroke-linejoin: round; }
.dt-shield-txt { font-size: 18px; font-weight: 850; fill: #ffffff; }
.dt-hx-pct { font-size: 42px; font-weight: 900; fill: var(--dt-text); font-variant-numeric: tabular-nums; letter-spacing: -0.025em; }
.dt-stage.is-bypass-open .dt-hx-pct { font-size: 25px; letter-spacing: 0.05em; fill: #38bdf8; }
.dt-hx-sub { font-size: 18px; font-weight: 850; fill: var(--dt-good); font-variant-numeric: tabular-nums; }
.dt-stage.is-bypass-open .dt-hx-sub { font-size: 12px; fill: #7dd3fc; }
.dt-hx-micro { font-size: 12.5px; font-weight: 850; letter-spacing: 0.1em; fill: var(--dt-muted); }

/* GPU-composited fan rotor rotation & state accents */
.dt-rotor { will-change: transform; }
.dt-rotor-supply { animation: dtSpin 1.6s linear infinite; }
.dt-rotor-extract { animation: dtSpin 1.6s linear infinite reverse; }
.dt-stage.is-stopped .dt-rotor { animation-play-state: paused; }
.dt-stage.is-stopped .dt-fan-blur { opacity: 0; }

.dt-house-flame { display: none; }
.dt-stage.is-fireplace .dt-house-flame { display: block; }
.dt-stage.is-fireplace .dt-house-flame-inner { transform-origin: 0 12px; animation: dtFlame 1.4s ease-in-out infinite alternate; }

.dt-hx-frost { display: none; }
.dt-stage.is-hx-frost .dt-hx-frost { display: block; }
.dt-stage.is-hx-frost .dt-hx-frost-inner { animation: dtPulse 2.8s ease-in-out infinite; }

.dt-heat-aura { opacity: var(--dt-heat-glow); transition: opacity 0.7s ease; }
.dt-stage:not(.is-frost-lock) .dt-frost-shield rect { fill: rgba(51, 65, 85, 0.88); }

/* ==================== 4. MODERN ARCHITECTURAL CONTROLS & THERMOSTAT ==================== */
.dt-ctrl-head {
  align-items: center;
  margin-bottom: 18px;
}

.dt-ctrl-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--dt-text);
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  white-space: nowrap;
}
.dt-ctrl-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dt-good);
  flex: none;
}
.dt-ctrl-status[data-tone="boost"] .dt-ctrl-dot { background: #f59e0b; }
.dt-ctrl-status[data-tone="fireplace"] .dt-ctrl-dot { background: #ea580c; }
.dt-ctrl-status[data-tone="cool"] .dt-ctrl-dot { background: #38bdf8; }
.dt-ctrl-status[data-tone="danger"] .dt-ctrl-dot { background: #ef4444; }
.dt-ctrl-status[data-tone="boost"] { border-color: rgba(245, 158, 11, 0.28); background: rgba(245, 158, 11, 0.08); }
.dt-ctrl-status[data-tone="fireplace"] { border-color: rgba(234, 88, 12, 0.3); background: rgba(234, 88, 12, 0.08); }
.dt-ctrl-status[data-tone="cool"] { border-color: rgba(56, 189, 248, 0.28); background: rgba(56, 189, 248, 0.08); }
.dt-ctrl-status[data-tone="danger"] { border-color: rgba(239, 68, 68, 0.3); background: rgba(239, 68, 68, 0.08); }

.dt-ctrl-primary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.dt-ctrl-group {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

.dt-ctrl-lbl {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--dt-muted);
  letter-spacing: 0.02em;
}
.dt-ctrl-lbl em {
  font-style: normal;
  font-size: 12.5px;
  color: var(--dt-text);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* Tactile Architectural Segmented Control Track */
.dt-seg-track {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: var(--dt-track);
  border: 1px solid var(--dt-track-border);
}
.dt-seg-track.is-compact {
  padding: 3px;
  border-radius: 11px;
  gap: 3px;
}

.dt-seg-sep {
  width: 1px;
  height: 20px;
  background: var(--dt-hairline-hi);
  margin: 0 2px;
  flex: none;
}

.dt-seg-opt {
  appearance: none;
  flex: 1 1 0;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  color: var(--dt-muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 9px 10px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  line-height: 1.1;
  position: relative;
  white-space: nowrap;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.1s ease;
}
.dt-seg-track.is-compact .dt-seg-opt {
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 8px;
}
.dt-seg-opt.is-num {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  padding: 9px 4px;
}
.dt-seg-opt.is-power {
  flex: 0 0 auto;
  padding: 9px 12px;
  font-size: 12.5px;
}
.dt-seg-opt.is-power svg { width: 14px; height: 14px; flex: none; }

.dt-seg-opt:hover:not(:disabled):not(.is-active) {
  color: var(--dt-text);
  background: var(--dt-btn-bg);
}
.dt-seg-opt:active:not(:disabled) { transform: scale(0.985); }
.dt-seg-opt:disabled { opacity: 0.38; cursor: not-allowed; }

.dt-seg-opt.is-active {
  color: var(--dt-text);
  font-weight: 750;
  background: var(--dt-seg-active-bg);
  border-color: var(--dt-seg-active-border);
  box-shadow: var(--dt-seg-active-shadow);
}
.dt-seg-opt.is-active.is-warm {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(245, 158, 11, 0.38);
  color: var(--dt-text);
}
.dt-seg-opt.is-active.is-cool {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(56, 189, 248, 0.38);
  color: var(--dt-text);
}
.dt-seg-opt.is-active.is-danger {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.42);
  color: #fca5a5;
}
:host([data-theme="light"]) .dt-seg-opt.is-active.is-danger { color: #b91c1c; }

.dt-seg-opt.is-normal::after {
  content: "";
  position: absolute;
  bottom: 4px;
  left: 50%;
  width: 4px;
  height: 4px;
  margin-left: -2px;
  border-radius: 50%;
  background: var(--dt-good);
}

.dt-ctrl-divider {
  height: 1px;
  background: var(--dt-hairline);
  margin: 18px 0;
}

/* Symmetric 2x2 Function Grid */
.dt-modes-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.dt-mode-card {
  padding: 15px 16px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 13px;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}
.dt-mode-card.is-active.is-warm {
  border-color: rgba(245, 158, 11, 0.34);
  background: rgba(245, 158, 11, 0.05);
}
.dt-mode-card.is-active.is-cool {
  border-color: rgba(56, 189, 248, 0.34);
  background: rgba(56, 189, 248, 0.05);
}

.dt-mode-head {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.dt-mode-ico {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  color: var(--dt-muted);
  display: grid;
  place-items: center;
  flex: none;
  transition: color 0.18s ease, background-color 0.18s ease, border-color 0.18s ease;
}
.dt-mode-ico svg { width: 18px; height: 18px; }
.dt-mode-card.is-active.is-warm .dt-mode-ico {
  color: #f59e0b;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.3);
}
.dt-mode-card.is-active.is-cool .dt-mode-ico {
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.3);
}

.dt-mode-meta {
  min-width: 0;
  flex: 1 1 auto;
}
.dt-mode-meta strong {
  display: block;
  font-size: 14px;
  font-weight: 750;
  letter-spacing: -0.01em;
  color: var(--dt-text);
}
.dt-mode-meta small {
  display: block;
  font-size: 12px;
  color: var(--dt-muted);
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dt-mode-pill {
  flex: none;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: var(--dt-muted);
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt-mode-card.is-active.is-warm .dt-mode-pill {
  color: #f59e0b;
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
}
.dt-mode-card.is-active.is-cool .dt-mode-pill {
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border-color: rgba(56, 189, 248, 0.3);
}

/* Inline Sub-Controls inside Bypass & Frikøling Card (single crisp row on desktop, wraps cleanly on narrow screens) */
.dt-inline-stack {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}
.dt-inline-ctrl {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt-inline-lbl {
  font-size: 11.5px;
  font-weight: 650;
  color: var(--dt-muted);
  white-space: nowrap;
}
.dt-inline-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dt-action-chip {
  appearance: none;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  border-radius: 10px;
  padding: 7px 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
}
.dt-action-chip:hover:not(:disabled) { background: var(--dt-btn-hover); border-color: var(--dt-border-hi); }
.dt-action-chip:active:not(:disabled) { transform: scale(0.98); }
.dt-action-chip:disabled { opacity: 0.38; cursor: not-allowed; }
.dt-action-chip.is-danger {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(239, 68, 68, 0.38);
  color: #fca5a5;
}

/* Clean Standard Buttons (used in Thermostat & Modals) */
.dt-btn-row { display: flex; flex-wrap: wrap; gap: 8px; }
.dt-btn-row.is-stretch > button { flex: 1 1 0; min-width: 40px; }

.dt-btn {
  appearance: none;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  border-radius: 12px;
  padding: 9px 14px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease, box-shadow 0.15s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  line-height: 1.1;
  position: relative;
}
.dt-btn:hover:not(:disabled) { background: var(--dt-btn-hover); border-color: var(--dt-border-hi); }
.dt-btn:active:not(:disabled) { transform: scale(0.98); }
.dt-btn:disabled { opacity: 0.38; cursor: not-allowed; }

.dt-btn.is-active {
  background: var(--dt-seg-active-bg);
  border-color: var(--dt-seg-active-border);
  color: var(--dt-text);
  box-shadow: var(--dt-seg-active-shadow);
}
.dt-btn.is-warm.is-active {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(245, 158, 11, 0.4);
}
.dt-btn.is-green.is-active {
  background: rgba(34, 197, 94, 0.16);
  border-color: rgba(34, 197, 94, 0.42);
}
.dt-btn.is-danger { background: rgba(239, 68, 68, 0.1); border-color: rgba(239, 68, 68, 0.24); }
.dt-btn.is-danger.is-active { background: rgba(239, 68, 68, 0.2); border-color: rgba(239, 68, 68, 0.48); }

/* Afterheat Dedicated Split View */
.dt-heat-split {
  display: grid;
  grid-template-columns: minmax(260px, 0.9fr) minmax(0, 1.25fr);
  gap: 20px;
  align-items: start;
}

.dt-thermo-stage { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.dt-dial-wrap { position: relative; width: 224px; height: 224px; display: grid; place-items: center; user-select: none; touch-action: none; }
.dt-dial-svg { width: 224px; height: 224px; cursor: pointer; }
.dt-dial-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; text-align: center; }
.dt-dial-mode { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dt-muted); }
.dt-dial-temp { font-size: 42px; line-height: 1; font-weight: 850; font-variant-numeric: tabular-nums; margin-top: 4px; letter-spacing: -0.03em; }
.dt-dial-actual { font-size: 12.5px; font-weight: 650; color: var(--dt-muted); margin-top: 6px; }

.dt-thermo-actions { display: flex; align-items: center; gap: 10px; }
.dt-thermo-actions .dt-btn { min-width: 52px; height: 44px; font-size: 16px; border-radius: 13px; }
.dt-confirm-bar { display: flex; align-items: center; gap: 8px; width: 100%; justify-content: center; }

.dt-frost-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 14px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.32);
  font-size: 12px;
  font-weight: 650;
  width: 100%;
  line-height: 1.38;
}

.dt-valve-box {
  width: 100%;
  padding: 15px 16px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
}
.dt-valve-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.dt-valve-top strong { font-size: 18px; font-weight: 850; font-variant-numeric: tabular-nums; }
.dt-valve-top span { font-size: 12px; color: var(--dt-muted); font-weight: 650; }

.dt-bar-track {
  height: 10px;
  border-radius: 999px;
  background: var(--dt-border);
  overflow: hidden;
  position: relative;
  margin: 10px 0 8px;
}
.dt-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #fb923c, #ef4444);
  transition: width 0.5s ease;
}
.dt-bar-band {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.42);
  border: 1px solid rgba(251, 191, 36, 0.85);
}
.dt-bar-marker {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 3px;
  margin-left: -1.5px;
  border-radius: 2px;
  background: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.5);
}
.dt-bar-now {
  position: absolute;
  top: 50%;
  width: 11px;
  height: 11px;
  margin: -5.5px 0 0 -5.5px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid #fb923c;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}
.dt-valve-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 6px;
  font-size: 11.5px;
  font-weight: 650;
  color: var(--dt-muted);
  font-variant-numeric: tabular-nums;
}
.dt-valve-legend span { display: inline-flex; align-items: center; gap: 5px; }
.dt-valve-legend i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.dt-valve-legend i.lg-eff { background: #f97316; }
.dt-valve-legend i.lg-band { background: #fbbf24; }
.dt-valve-legend i.lg-now { background: #ffffff; border: 2px solid #fb923c; }

.dt-hac1-steps { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
.dt-hac1-steps i { height: 6px; border-radius: 3px; background: var(--dt-border); display: block; }
.dt-hac1-steps i.is-on { background: #fb923c; }
.dt-hac1-steps i.is-want { box-shadow: 0 0 0 1.5px #38bdf8; }

.dt-pulse-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fb923c;
  box-shadow: 0 0 8px #fb923c;
  margin-right: 6px;
  vertical-align: middle;
  animation: dtPulse 1.8s ease-in-out infinite;
}

.dt-valve-reason { font-size: 12.5px; color: var(--dt-muted); line-height: 1.4; margin-top: 8px; }

.dt-learn-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--dt-border);
  font-size: 12px;
}
.dt-learn-badge {
  padding: 2px 9px;
  border-radius: 999px;
  font-weight: 750;
  font-size: 11px;
  background: rgba(34, 197, 94, 0.18);
  color: #4ade80;
  border: 1px solid rgba(34, 197, 94, 0.35);
  flex: none;
}
.dt-learn-badge.is-learning { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); }
.dt-learn-badge.is-uncertain { background: rgba(245, 158, 11, 0.18); color: #fbbf24; border-color: rgba(245, 158, 11, 0.35); }

.dt-tele-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; width: 100%; }
.dt-tele {
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.dt-tele:hover { border-color: var(--dt-border-hi); }
.dt-tele small { display: block; font-size: 11.5px; color: var(--dt-muted); font-weight: 650; }
.dt-tele strong { display: block; font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; margin-top: 3px; }
.dt-tele em { display: block; font-style: normal; font-size: 11.5px; color: var(--dt-muted); margin-top: 2px; }

/* ==================== 5. CHARTS, AIR QUALITY, HEALTH & MONTHS ==================== */
.dt-chart-controls { display: flex; flex-wrap: wrap; gap: 8px; }
.dt-seg {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  border-radius: 12px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
}
.dt-seg-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--dt-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 11px;
  border-radius: 9px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.dt-seg-btn.is-on {
  background: color-mix(in srgb, var(--seg-c, #38bdf8) 22%, transparent);
  color: var(--dt-text);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--seg-c, #38bdf8) 50%, transparent);
}

.dt-usage-svg { width: 100%; height: auto; display: block; max-height: 224px; }
.dt-grid-line { stroke: var(--dt-border); stroke-dasharray: 4 4; stroke-width: 1; vector-effect: non-scaling-stroke; }
.dt-ubar rect { stroke: none; }
.dt-ubar-val { font-size: 10.5px; font-weight: 750; fill: var(--dt-text); font-variant-numeric: tabular-nums; }
.dt-ubar-lbl { font-size: 11px; font-weight: 650; fill: var(--dt-muted); text-transform: capitalize; }
.dt-chart-empty, .dt-spark-empty { padding: 24px 0; text-align: center; color: var(--dt-muted); font-size: 13px; }

.dt-dual-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px; }

.dt-air-list { display: grid; gap: 14px; }
.dt-air-item {
  padding: 14px 16px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  cursor: pointer;
}
.dt-air-head { display: flex; align-items: center; gap: 10px; }
.dt-air-ico { width: 28px; height: 28px; display: grid; place-items: center; flex: none; }
.dt-air-ico svg { width: 22px; height: 22px; }
.dt-air-title { font-size: 14.5px; font-weight: 750; }
.dt-air-room { font-size: 12px; color: var(--dt-muted); margin-left: 6px; font-weight: 600; }
.dt-air-val { margin-left: auto; font-size: 20px; font-weight: 850; font-variant-numeric: tabular-nums; }

.dt-scale { position: relative; height: 9px; border-radius: 999px; background: var(--dt-border); margin: 10px 0 6px; }
.dt-scale-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px; background: var(--dt-good); transition: width 0.6s ease; }
.dt-air-item.is-warn .dt-scale-fill { background: var(--dt-warn); }
.dt-air-item.is-bad .dt-scale-fill { background: var(--dt-bad); }
.dt-scale-mark { position: absolute; top: -4px; bottom: -4px; width: 2.5px; margin-left: -1.25px; border-radius: 2px; background: var(--dt-text); opacity: 0.75; }
.dt-air-hint { font-size: 12px; color: var(--dt-muted); }

.dt-spark { height: 74px; margin-top: 10px; }
.dt-spark svg { width: 100%; height: 100%; display: block; overflow: visible; }
.dt-limit-line { stroke: var(--dt-text); opacity: 0.4; stroke-dasharray: 5 5; stroke-width: 1.2; vector-effect: non-scaling-stroke; }
.dt-spark-cap { margin-top: 5px; font-size: 11.5px; color: var(--dt-muted); }

.dt-tlegend { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 12px; font-size: 12.5px; color: var(--dt-muted); }
.dt-tleg-item { display: inline-flex; align-items: center; gap: 6px; font-weight: 650; }
.dt-tleg-item i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
.dt-tleg-item strong { color: var(--dt-text); font-weight: 800; font-variant-numeric: tabular-nums; }

.dt-tplot { position: relative; height: 224px; margin-left: 32px; }
.dt-tplot svg { width: 100%; height: 100%; display: block; overflow: visible; }
.dt-gl { position: absolute; left: -32px; transform: translateY(-50%); font-size: 11px; color: var(--dt-muted); font-variant-numeric: tabular-nums; }
.dt-tax { position: relative; height: 18px; margin: 8px 0 0 32px; }
.dt-tax span { position: absolute; font-size: 11.5px; color: var(--dt-muted); text-transform: capitalize; }

.dt-cond-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 195px), 1fr)); gap: 10px; }
.dt-cond-tile {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.16s ease;
}
.dt-cond-tile:hover { transform: translateY(-1px); border-color: var(--dt-border-hi); }
.dt-cond-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 800;
  flex: none;
  background: rgba(34, 197, 94, 0.18);
  color: #4ade80;
}
.dt-cond-tile.is-warn .dt-cond-dot { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
.dt-cond-tile.is-bad .dt-cond-dot { background: rgba(239, 68, 68, 0.2); color: #f87171; }
.dt-cond-tile small { display: block; font-size: 11.5px; color: var(--dt-muted); }
.dt-cond-tile strong { display: block; font-size: 14px; font-weight: 750; margin-top: 1px; }

.dt-months { display: grid; gap: 8px; }
.dt-mrow {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) minmax(130px, auto) 82px;
  gap: 12px;
  align-items: center;
  padding: 9px 12px;
  border-radius: 14px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
}
.dt-mrow.is-cur { border-color: rgba(56, 189, 248, 0.45); }
.dt-mdate strong { font-size: 14px; font-weight: 750; text-transform: capitalize; }
.dt-mdate span { display: block; font-size: 11px; color: var(--dt-muted); }
.dt-mbar { height: 10px; border-radius: 999px; background: var(--dt-border); overflow: hidden; }
.dt-mbar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #34d399, #10b981); }
.dt-mkwh strong { display: block; font-size: 13.5px; font-weight: 750; font-variant-numeric: tabular-nums; }
.dt-mkwh span { display: block; font-size: 11px; color: var(--dt-muted); font-variant-numeric: tabular-nums; }
.dt-mnet { text-align: right; font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; }
.dt-mnet.is-pos { color: var(--dt-good); }
.dt-mnet.is-neg { color: var(--dt-bad); }

.dt-mtotal {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.12), rgba(56, 189, 248, 0.1));
  border: 1px solid var(--dt-border);
}
.dt-mtot-item span { display: block; font-size: 11.5px; color: var(--dt-muted); }
.dt-mtot-item strong { display: block; font-size: 16px; font-weight: 800; margin-top: 2px; }

/* ==================== DIALOGS & TOAST ==================== */
.dt-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.65);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  z-index: 9999;
  padding: 16px;
}
.dt-modal-backdrop[hidden] { display: none; }
.dt-modal {
  width: min(420px, 100%);
  background: var(--dt-panel);
  border: 1px solid var(--dt-border-hi);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
}
.dt-modal h4 { margin: 0 0 6px; font-size: 18px; font-weight: 800; }
.dt-modal p { margin: 0 0 14px; font-size: 13px; color: var(--dt-muted); line-height: 1.42; }
.dt-modal-list { display: grid; gap: 8px; }
.dt-modal-opt { text-align: left; padding: 11px 14px; justify-content: space-between; width: 100%; }
.dt-modal-opt small { font-weight: 550; color: var(--dt-muted); font-size: 11.5px; }
.dt-modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

.dt-toast {
  position: fixed;
  bottom: 22px;
  left: 50%;
  transform: translateX(-50%) translateY(16px);
  background: #0f172a;
  color: #f8fafc;
  border: 1px solid var(--dt-border-hi);
  border-radius: 999px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 650;
  box-shadow: 0 14px 36px rgba(2, 6, 23, 0.55);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
  z-index: 10000;
}
.dt-toast.is-show { opacity: 1; visibility: visible; transform: translateX(-50%) translateY(0); }

/* ==================== SILKY KEYFRAMES ==================== */
@keyframes dtSpin { to { transform: rotate(360deg); } }
@keyframes dtBusData { to { stroke-dashoffset: -36; } }
@keyframes dtActuatorRun { to { fill: #ffb070; } }
@keyframes dtPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.62; transform: scale(0.92); } }
@keyframes dtFlame { 0% { transform: scaleY(0.94) rotate(-1.5deg); } 100% { transform: scaleY(1.06) rotate(1.5deg); } }
@keyframes dtFilterPulseFill { 0%, 100% { fill: #b91c1c; } 50% { fill: #ef4444; } }
@keyframes dtFilterPulseOpacity { 0%, 100% { opacity: 0.42; } 50% { opacity: 0.85; } }
@keyframes dtValveRipple { 0% { transform: scale(0.86); opacity: 0.85; } 100% { transform: scale(1.36); opacity: 0; } }
@keyframes dtFilterHalo {
  0% { opacity: 0.92; transform: scale(0.94); }
  70% { opacity: 0.15; transform: scale(1.16); }
  100% { opacity: 0; transform: scale(1.22); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}
:host([data-motion-rest]) * { animation-play-state: paused !important; }

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1120px) {
  .dt-callouts-top, .dt-callouts-bot { gap: 10px; }
  .dt-fans-pair { grid-template-columns: 1fr; gap: 5px; }
  .dt-nav-deck { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 900px) {
  .dt-hero-top { grid-template-columns: 1fr auto; }
  .dt-skyline-box { grid-column: 1 / -1; order: 3; }
  .dt-ctrl-primary, .dt-heat-split, .dt-dual-grid { grid-template-columns: 1fr; }
  .dt-tcard-body { flex-direction: column; align-items: flex-start; gap: 5px; }
  .dt-tcard-meta { align-items: flex-start; text-align: left; }
  .dt-tcard-pills { justify-content: flex-start; }
}

@media (max-width: 780px) {
  .dt-modes-grid { grid-template-columns: 1fr; }
}

/* KEEP top (3) and bottom (3) callout cards ALWAYS side-by-side on horizontal rows so leader lines ALWAYS align! */
@media (max-width: 720px) {
  .dt-callouts-top, .dt-callouts-bot { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .dt-tcard-head { flex-wrap: wrap; gap: 3px; }
  .dt-tcard-dir { display: none; }
}

@media (max-width: 640px) {
  .dt-panel { padding: 13px; border-radius: 20px; }
  .dt-hero-top { grid-template-columns: 1fr; }
  .dt-hero-gauge { margin: 0 auto; }
  .dt-nav-deck { grid-template-columns: 1fr 1fr; gap: 8px; }
  .dt-nav-card { padding: 12px; border-radius: 17px; gap: 6px; }
  .dt-nav-top { flex-direction: column; align-items: flex-start; gap: 6px; }
  .dt-nav-ico { width: 28px; height: 28px; border-radius: 9px; }
  .dt-nav-ico svg { width: 16px; height: 16px; }
  .dt-nav-title { font-size: 13px; white-space: normal; }
  .dt-nav-val { font-size: 17px; flex-wrap: wrap; gap: 4px; }
  .dt-tcard { padding: 8px 7px; border-radius: 12px; overflow: hidden; }
  .dt-tcard-head { font-size: 9.5px; }
  .dt-tcard-name { white-space: normal; flex-wrap: wrap; line-height: 1.15; gap: 3px; }
  .dt-tcard-val { font-size: 15.5px; }
  .dt-tcard-sub { font-size: 9px; }
  .dt-tcard-pill { font-size: 8.5px; padding: 1px 4px; }
  .dt-fan-chip { padding: 4px 5px; gap: 4px; flex-wrap: wrap; }
  .dt-fan-spin-ico { width: 16px; height: 16px; }
  .dt-fan-spin-ico svg { width: 12px; height: 12px; }
  .dt-fan-chip-txt strong { font-size: 11px; }
  .dt-fan-chip-txt strong em { display: none; }
  .dt-fan-pct { font-size: 9px; padding: 1px 4px; margin-left: auto; }
  .dt-stage-tools { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); width: 100%; }
  .dt-tool-btn { padding: 6px 4px; font-size: 10.5px; text-align: center; white-space: nowrap; }
  .dt-seg-opt.is-power span { display: none; }
  .dt-seg-opt.is-power { padding: 9px 10px; }
  .dt-inline-stack { flex-direction: column; align-items: stretch; gap: 8px; }
  .dt-inline-ctrl { justify-content: space-between; flex-wrap: wrap; gap: 6px; }
  .dt-mrow { grid-template-columns: 74px minmax(0, 1fr) 74px; }
  .dt-mbar { display: none; }
}

/* ==================== DESKTOP / PC 2-COLUMN SPLIT LAYOUT (MOBILE UNTOUCHED) ==================== */
@media (min-width: 1180px) {
  .dt-root { gap: 12px; }
  .dt-hero { padding: 14px 20px; }
  .dt-nav-deck { gap: 10px; }
  .dt-nav-card { padding: 12px 15px; gap: 6px; }

  .dt-view-pane[data-pane="unit"] {
    grid-template-columns: minmax(0, 1.32fr) minmax(440px, 0.94fr);
    gap: 14px;
    align-items: start;
  }
  .dt-view-pane[data-pane="unit"] > .dt-unit-panel:only-child {
    grid-column: 1 / -1;
    max-width: 1060px;
  }

  /* Compact, well-proportioned Dantherm unit panel on PC */
  .dt-view-pane[data-pane="unit"] .dt-unit-panel { padding: 14px 16px 16px; }
  .dt-view-pane[data-pane="unit"] .dt-stage-toolbar { margin-bottom: 10px; gap: 6px 10px; }
  .dt-view-pane[data-pane="unit"] .dt-stage-title { font-size: 12.5px; }
  .dt-view-pane[data-pane="unit"] .dt-tool-btn { padding: 4px 9px; font-size: 11.5px; }
  .dt-view-pane[data-pane="unit"] .dt-callouts-top,
  .dt-view-pane[data-pane="unit"] .dt-callouts-bot { gap: 8px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard { padding: 9px 11px; border-radius: 14px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard-head { font-size: 10.5px; gap: 4px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard-dir { font-size: 9.5px; padding: 1.5px 6px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard-body { gap: 6px; margin-top: 4px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard-val { font-size: clamp(18px, 1.45vw, 23px); }
  .dt-view-pane[data-pane="unit"] .dt-tcard-sub { font-size: 10.5px; }
  .dt-view-pane[data-pane="unit"] .dt-tcard-pill { font-size: 9.5px; padding: 1.5px 5.5px; }
  .dt-view-pane[data-pane="unit"] .dt-fans-pair { grid-template-columns: 1fr; gap: 5px; margin-top: 5px; }
  .dt-view-pane[data-pane="unit"] .dt-fan-chip { padding: 4px 7px; gap: 6px; }
  .dt-view-pane[data-pane="unit"] .dt-fan-spin-ico { width: 20px; height: 20px; }
  .dt-view-pane[data-pane="unit"] .dt-fan-spin-ico svg { width: 14px; height: 14px; }
  .dt-view-pane[data-pane="unit"] .dt-fan-chip-txt strong { font-size: 13px; }
  .dt-view-pane[data-pane="unit"] .dt-fan-pct { font-size: 10px; padding: 1.5px 5px; }

  /* Side-by-side Command Bridge ("Styring & Drift") beside the unit on PC */
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] { padding: 15px 16px 16px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-ctrl-head { margin-bottom: 12px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-panel-head h3 { font-size: 15.5px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-panel-sub { font-size: 12px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-ctrl-primary { grid-template-columns: 1fr; gap: 11px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-ctrl-divider { margin: 13px 0; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-modes-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-card { padding: 11px 12px; border-radius: 15px; gap: 9px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-head { gap: 8px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-ico { width: 28px; height: 28px; border-radius: 9px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-meta strong { font-size: 12.5px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-meta small { font-size: 10.5px; line-height: 1.25; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-mode-pill { font-size: 10px; padding: 2px 7px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-seg-opt { font-size: 12px; padding: 7px 6px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-seg-track.is-compact .dt-seg-opt { padding: 5px 8px; font-size: 11px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-inline-stack { gap: 6px; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-inline-lbl { font-size: 11px; }
}

@media (min-width: 1180px) and (max-width: 1420px) {
  .dt-view-pane[data-pane="unit"] {
    grid-template-columns: minmax(0, 1.28fr) minmax(350px, 0.88fr);
  }
  .dt-view-pane[data-pane="unit"] .dt-tcard-dir { display: none; }
  .dt-view-pane[data-pane="unit"] [data-slot="command_bridge"] .dt-modes-grid { grid-template-columns: 1fr; }
}
`;
