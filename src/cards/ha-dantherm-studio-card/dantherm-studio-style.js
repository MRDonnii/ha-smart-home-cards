// dantherm-studio-style.js — Exclusive, refined Apple/B&O-inspired glass & brushed-metal styling
// with zero left-accent bars, large live-data section deck buttons, silky seamless 60 FPS fluid
// animations, and crisp dark/light theme support.

export const DANTHERM_STUDIO_CSS = `
:host {
  display: block;
  font-family: var(--primary-font-family, "Plus Jakarta Sans", system-ui, -apple-system, sans-serif);
  --dt-text: var(--primary-text-color, #f1f5f9);
  --dt-muted: var(--secondary-text-color, #94a3b8);
  --dt-panel: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #131b2c)) 96%, #0b1120);
  --dt-panel-soft: rgba(255, 255, 255, 0.038);
  --dt-panel-hover: rgba(255, 255, 255, 0.065);
  --dt-border: rgba(255, 255, 255, 0.09);
  --dt-border-hi: rgba(255, 255, 255, 0.16);
  --dt-hairline: rgba(255, 255, 255, 0.1);
  --dt-hairline-hi: rgba(255, 255, 255, 0.2);
  --dt-shadow: 0 18px 40px -22px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  --dt-btn-bg: rgba(255, 255, 255, 0.055);
  --dt-btn-hover: rgba(255, 255, 255, 0.11);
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
  transform: translateY(-2px);
  border-color: var(--dt-border-hi);
  background: color-mix(in srgb, var(--dt-panel) 94%, var(--nav-c, #38bdf8));
}

.dt-nav-card.is-active {
  border-color: color-mix(in srgb, var(--nav-c, #38bdf8) 68%, transparent);
  background:
    radial-gradient(240px 120px at 100% 0%, color-mix(in srgb, var(--nav-c, #38bdf8) 18%, transparent), transparent 72%),
    var(--dt-panel);
  box-shadow:
    0 14px 32px -16px color-mix(in srgb, var(--nav-c, #38bdf8) 45%, transparent),
    inset 0 0 0 1px color-mix(in srgb, var(--nav-c, #38bdf8) 38%, transparent);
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

.dt-stage-tools { display: flex; flex-wrap: wrap; gap: 6px; }

.dt-tool-btn {
  appearance: none;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--dt-text);
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  border-radius: 999px;
  padding: 6px 12px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.dt-tool-btn:hover { background: var(--dt-btn-hover); border-color: var(--dt-border-hi); }
.dt-tool-btn.is-on { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border-color: rgba(56, 189, 248, 0.48); }
.dt-tool-btn.is-sim { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.5); }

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
}

.dt-callouts-top {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 12px;
}

.dt-callout-slot.is-top-left { flex: 0 0 34%; min-width: 0; }
.dt-callout-slot.is-top-right { flex: 0 0 32%; min-width: 0; }

.dt-geo-divider {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
  padding: 0 6px;
}
.dt-geo-side {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}
.dt-geo-side.is-warm { color: #fb923c; }
.dt-geo-side.is-cold { color: #38bdf8; }
.dt-geo-sep {
  width: 1px;
  height: 14px;
  background: var(--dt-border-hi);
  opacity: 0.65;
  flex: none;
}

/* Pixel-locked 1:1 SVG + Canvas stage: guarantees ZERO drift on afterheat coil at every viewport width! */
.dt-stage-viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 1120 / 440;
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

.dt-callouts-bot {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 12px;
}
.dt-callout-slot.is-bot-left { flex: 0 0 43%; min-width: 0; }
.dt-callout-slot.is-bot-right { flex: 0 0 32%; min-width: 0; }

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

.dt-readbacks {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}

.dt-rb {
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.18s ease, background-color 0.18s ease;
  min-width: 0;
}
.dt-rb:hover { transform: translateY(-1px); border-color: var(--dt-border-hi); background: var(--dt-panel-hover); }
.dt-rb small { display: block; font-size: 11px; font-weight: 700; color: var(--dt-muted); }
.dt-rb strong { display: block; font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; margin-top: 3px; }
.dt-rb em { display: block; font-style: normal; font-size: 11.5px; color: var(--dt-muted); margin-top: 2px; line-height: 1.3; }
.dt-rb.is-hot { border-color: rgba(249, 115, 22, 0.36); }
.dt-rb.is-cool { border-color: rgba(56, 189, 248, 0.4); }
.dt-rb.is-good { border-color: rgba(34, 197, 94, 0.32); }
.dt-rb.is-warn { border-color: rgba(245, 158, 11, 0.4); }

/* SVG Typography */
.dt-port-txt { font-size: 9.5px; font-weight: 800; fill: #e2e8f0; letter-spacing: 0.04em; }
.dt-bypass-ch-lbl { font-size: 9.8px; font-weight: 800; letter-spacing: 0.12em; fill: rgba(241, 245, 249, 0.88); }
.dt-probe-lbl { font-size: 11px; font-weight: 850; letter-spacing: 0.04em; }
.dt-shield-txt { font-size: 10.5px; font-weight: 800; fill: #ffffff; }
.dt-valve-pct-mini { font-size: 8.8px; font-weight: 850; fill: #ffffff; font-variant-numeric: tabular-nums; }

.dt-hx-pct { font-size: 23px; font-weight: 850; fill: var(--dt-text); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.dt-stage.is-bypass-open .dt-hx-pct { font-size: 16.5px; letter-spacing: 0.05em; fill: #38bdf8; }
.dt-hx-sub { font-size: 9.5px; font-weight: 750; fill: var(--dt-good); font-variant-numeric: tabular-nums; }
.dt-stage.is-bypass-open .dt-hx-sub { fill: #7dd3fc; }
.dt-hx-micro { font-size: 7.5px; font-weight: 750; letter-spacing: 0.1em; fill: var(--dt-muted); }

/* ==================== GPU-COMPOSITED ROTORS & STATE TRANSITIONS (FLOW RUNS ON 60 FPS CANVAS!) ==================== */
.dt-rotor { will-change: transform; }
.dt-rotor-supply { animation: dtSpin 1.6s linear infinite; }
.dt-rotor-extract { animation: dtSpin 1.6s linear infinite reverse; }
.dt-stage.is-stopped .dt-rotor { animation-play-state: paused; }
.dt-stage.is-stopped .dt-fan-blur { opacity: 0; }

.dt-route-core { opacity: var(--dt-core-share); transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1); }
.dt-route-bypass { opacity: var(--dt-bypass-open); transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1); }
.dt-bypass-channel-glow { opacity: calc(var(--dt-bypass-open) * 0.4); transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1); }

/* Smooth X-Ray Core View & Explosive Thermal Aura */
.dt-hx-shell { transition: opacity 0.55s cubic-bezier(0.22, 1, 0.36, 1), filter 0.55s ease; }
.dt-hx-aura-el { transition: opacity 0.6s ease; }
.dt-stage.is-bypass-open .dt-hx-aura-el { opacity: 0.14; }
.dt-stage.is-xray .dt-hx-shell { opacity: 0.18; }
.dt-stage.is-xray .dt-core-medallion { opacity: 0.92; }
.dt-stage.is-bypass-open:not(.is-xray) .dt-hx-face { filter: saturate(0.24) brightness(0.84); }

.dt-damper-blade {
  transform: rotate(var(--dt-bypass-deg));
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
}
.dt-bypass-gear { display: none; }
.dt-stage.is-bypass-moving .dt-bypass-gear { display: block; }
.dt-stage.is-bypass-moving .dt-bypass-gear-inner { animation: dtSpin 2.6s linear infinite; }

.dt-house-flame { display: none; }
.dt-stage.is-fireplace .dt-house-flame { display: block; }
.dt-stage.is-fireplace .dt-house-flame-inner { transform-origin: 0 12px; animation: dtFlame 1.4s ease-in-out infinite alternate; }

.dt-hx-frost { display: none; }
.dt-stage.is-hx-frost .dt-hx-frost { display: block; }
.dt-stage.is-hx-frost .dt-hx-frost-inner { animation: dtPulse 2.8s ease-in-out infinite; }

.dt-heat-aura { opacity: var(--dt-heat-glow); transition: opacity 0.7s ease; }
.dt-stage:not(.is-heating) .dt-coil-tube { opacity: 0.42; }

.dt-valve-pulse-ring { opacity: 0; transform-box: fill-box; transform-origin: center; }
.dt-stage.is-pulse .dt-valve-pulse-ring { animation: dtRipple 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
.dt-stage:not(.is-frost-lock) .dt-frost-shield rect { fill: rgba(51, 65, 85, 0.86); }

.dt-stage.is-filter-warn { --dt-filter-bg: rgba(245, 158, 11, 0.18); --dt-filter-stroke: #fbbf24; }
.dt-stage.is-filter-warn .dt-filter-led { fill: #fbbf24; }
.dt-stage.is-filter-bad { --dt-filter-bg: rgba(239, 68, 68, 0.18); --dt-filter-stroke: #f87171; }
.dt-stage.is-filter-bad .dt-filter-led { fill: #ef4444; }

/* ==================== 4. COMMAND BRIDGE & AFTERHEAT THERMOSTAT ==================== */
.dt-decision-box {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  margin-bottom: 16px;
}
.dt-decision-box[data-tone="boost"] { background: rgba(251, 191, 36, 0.1); border-color: rgba(251, 191, 36, 0.28); }
.dt-decision-box[data-tone="fireplace"] { background: rgba(249, 115, 22, 0.12); border-color: rgba(249, 115, 22, 0.3); }
.dt-decision-box[data-tone="cool"] { background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.3); }

.dt-decision-title { font-size: 15px; font-weight: 800; }
.dt-decision-reason { font-size: 12.5px; color: var(--dt-muted); margin-top: 3px; line-height: 1.4; }
.dt-decision-pill {
  flex: none;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 750;
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  white-space: nowrap;
}

.dt-ctrl-top-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.dt-ctrl-lbl {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 750;
  color: var(--dt-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.dt-ctrl-lbl em { font-style: normal; text-transform: none; letter-spacing: 0; color: var(--dt-text); font-weight: 750; }

/* Sleek Luxury Buttons */
.dt-btn-row { display: flex; flex-wrap: wrap; gap: 8px; }
.dt-btn-row.is-stretch > button { flex: 1 1 0; min-width: 40px; }

.dt-btn {
  appearance: none;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  border-radius: 12px;
  padding: 9px 12px;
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
.dt-btn:disabled { opacity: 0.42; cursor: not-allowed; }

.dt-btn.is-active {
  background: rgba(56, 189, 248, 0.2);
  border-color: rgba(56, 189, 248, 0.55);
  color: var(--dt-text);
  box-shadow: 0 0 18px -8px rgba(56, 189, 248, 0.75);
}
.dt-btn.is-warm.is-active {
  background: rgba(249, 115, 22, 0.22);
  border-color: rgba(249, 115, 22, 0.55);
  box-shadow: 0 0 18px -8px rgba(249, 115, 22, 0.75);
}
.dt-btn.is-green.is-active {
  background: rgba(34, 197, 94, 0.22);
  border-color: rgba(34, 197, 94, 0.55);
}
.dt-btn.is-danger { background: rgba(239, 68, 68, 0.12); border-color: rgba(239, 68, 68, 0.28); }
.dt-btn.is-danger.is-active { background: rgba(239, 68, 68, 0.28); border-color: rgba(239, 68, 68, 0.65); }
.dt-btn.is-normal::after {
  content: "";
  position: absolute;
  bottom: 4px;
  left: 50%;
  width: 5px;
  height: 5px;
  margin-left: -2.5px;
  border-radius: 50%;
  background: #22c55e;
}

.dt-specials {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 10px;
}

.dt-special {
  padding: 13px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 1px solid var(--dt-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dt-special.is-lit { border-color: rgba(249, 115, 22, 0.48); background: rgba(249, 115, 22, 0.06); }
.dt-special.is-lit-cool { border-color: rgba(56, 189, 248, 0.48); background: rgba(56, 189, 248, 0.06); }

.dt-special-head { display: flex; align-items: center; gap: 10px; }
.dt-special-head .dt-sp-ico {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--dt-btn-bg);
  border: 1px solid var(--dt-border);
  display: grid;
  place-items: center;
  flex: none;
}
.dt-special-head .dt-sp-ico svg { width: 18px; height: 18px; }
.dt-special-head strong { display: block; font-size: 13.5px; font-weight: 750; }
.dt-special-head small { display: block; font-size: 11.5px; color: var(--dt-muted); }
.dt-special .dt-btn { padding: 7px 8px; font-size: 12px; border-radius: 10px; }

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
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 999px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 14px 36px rgba(2, 6, 23, 0.55);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
  z-index: 10000;
}
.dt-toast.is-show { opacity: 1; transform: translateX(-50%) translateY(0); }

/* ==================== SILKY KEYFRAMES ==================== */
@keyframes dtSpin { to { transform: rotate(360deg); } }
@keyframes dtPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.62; transform: scale(0.92); } }
@keyframes dtFlame { 0% { transform: scaleY(0.94) rotate(-1.5deg); } 100% { transform: scaleY(1.06) rotate(1.5deg); } }
@keyframes dtRipple { 0% { transform: scale(0.86); opacity: 0.85; } 100% { transform: scale(1.42); opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}
:host([data-motion-rest]) * { animation-play-state: paused !important; }

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1120px) {
  .dt-geo-divider { display: none; }
  .dt-callout-slot.is-top-left { flex: 0 0 42%; }
  .dt-callout-slot.is-top-right { flex: 0 0 38%; }
  .dt-callout-slot.is-bot-left { flex: 0 0 45%; }
  .dt-callout-slot.is-bot-right { flex: 0 0 36%; }
  .dt-trio-cell { padding: 8px 6px; }
  .dt-trio-val { font-size: clamp(14.5px, 1.8vw, 18px); }
  .dt-readbacks { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .dt-nav-deck { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 900px) {
  .dt-hero-top { grid-template-columns: 1fr auto; }
  .dt-skyline-box { grid-column: 1 / -1; order: 3; }
  .dt-ctrl-top-grid, .dt-heat-split, .dt-dual-grid { grid-template-columns: 1fr; }
  .dt-tcard-body { flex-direction: column; align-items: flex-start; gap: 5px; }
  .dt-tcard-meta { align-items: flex-start; text-align: left; }
  .dt-tcard-pills { justify-content: flex-start; }
}

@media (max-width: 720px) {
  .dt-leaders { opacity: 0.45; }
  .dt-callouts-top { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; }
  .dt-callouts-bot { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 6px; }
  .dt-callout-slot.is-top-left,
  .dt-callout-slot.is-top-right,
  .dt-callout-slot.is-bot-left,
  .dt-callout-slot.is-bot-right { flex: none; }
  .dt-tcard-head { flex-wrap: wrap; gap: 4px; }
}

@media (max-width: 640px) {
  .dt-panel { padding: 14px; border-radius: 20px; }
  .dt-hero-top { grid-template-columns: 1fr; }
  .dt-hero-gauge { margin: 0 auto; }
  .dt-nav-deck { grid-template-columns: 1fr 1fr; gap: 8px; }
  .dt-nav-card { padding: 12px; border-radius: 17px; gap: 6px; }
  .dt-nav-top { flex-direction: column; align-items: flex-start; gap: 6px; }
  .dt-nav-ico { width: 28px; height: 28px; border-radius: 9px; }
  .dt-nav-ico svg { width: 16px; height: 16px; }
  .dt-nav-title { font-size: 13px; white-space: normal; }
  .dt-nav-val { font-size: 17px; flex-wrap: wrap; gap: 4px; }
  .dt-readbacks { grid-template-columns: 1fr 1fr; gap: 8px; }
  .dt-tcard { padding: 10px 11px; }
  .dt-tcard-val { font-size: 20px; }
  .dt-tcard-trio { gap: 4px; padding: 5px; }
  .dt-trio-cell { padding: 7px 5px; }
  .dt-trio-val { font-size: 15px; }
  .dt-specials { grid-template-columns: 1fr; }
  .dt-mrow { grid-template-columns: 74px minmax(0, 1fr) 74px; }
  .dt-mbar { display: none; }
}
`;
