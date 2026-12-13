// appliances-style.js — Exclusive Obsidian-Glass & Champagne-Gold / Theme-Driven Studio CSS
// with full light-theme support, GPU-smooth SVG appliance physics and zero overflow on mobile/desktop.

export const APPLIANCES_STUDIO_CSS = `
:host {
  display: block;
  box-sizing: border-box;
  --ap-gold: #e8c37e;
  --ap-gold-soft: rgba(232, 195, 126, 0.16);
  --ap-gold-border: rgba(232, 195, 126, 0.34);
  --ap-surface: rgba(14, 17, 24, 0.86);
  --ap-surface-2: rgba(22, 26, 36, 0.78);
  --ap-surface-3: rgba(255, 255, 255, 0.045);
  --ap-border: rgba(244, 241, 234, 0.095);
  --ap-border-hi: rgba(244, 241, 234, 0.17);
  --ap-text: var(--primary-text-color, #f4f1ea);
  --ap-muted: var(--secondary-text-color, rgba(244, 241, 234, 0.60));
  --ap-grid: rgba(244, 241, 234, 0.07);
  --ap-shadow: 0 26px 52px -34px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.07);
  --ap-metal-hi: #272d3b;
  --ap-metal-mid: #181c26;
  --ap-metal-lo: #10131b;
  --ap-metal-stroke: rgba(255, 255, 255, 0.14);
  --ap-ok: #34d399;
  --ap-warn: #f5b041;
  --ap-err: #f87171;
  --ap-radius: 24px;
  font-family: var(--paper-font-body1_-_font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  color: var(--ap-text);
}

:host([data-theme="light"]) {
  --ap-gold: #9a6b19;
  --ap-gold-soft: rgba(154, 107, 25, 0.12);
  --ap-gold-border: rgba(154, 107, 25, 0.34);
  --ap-surface: rgba(255, 255, 255, 0.94);
  --ap-surface-2: rgba(244, 246, 250, 0.95);
  --ap-surface-3: rgba(15, 23, 42, 0.045);
  --ap-border: rgba(15, 23, 42, 0.11);
  --ap-border-hi: rgba(15, 23, 42, 0.20);
  --ap-text: var(--primary-text-color, #111827);
  --ap-muted: var(--secondary-text-color, rgba(17, 24, 39, 0.64));
  --ap-grid: rgba(15, 23, 42, 0.09);
  --ap-shadow: 0 20px 44px -30px rgba(15, 23, 42, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  --ap-metal-hi: #e9eef5;
  --ap-metal-mid: #d6dde8;
  --ap-metal-lo: #c4cddb;
  --ap-metal-stroke: rgba(15, 23, 42, 0.18);
  --ap-ok: #047857;
  --ap-warn: #b45309;
  --ap-err: #b91c1c;
}

* { box-sizing: border-box; }

/* ── Shared Obsidian Glass Card Shell ─────────────────────────────────────── */
.ap-shell {
  position: relative;
  overflow: hidden;
  border-radius: var(--ap-radius);
  background:
    radial-gradient(120% 100% at 10% -20%, color-mix(in srgb, var(--ap-accent, var(--ap-gold)) 13%, transparent), transparent 62%),
    radial-gradient(90% 90% at 95% 0%, var(--ap-gold-soft), transparent 55%),
    var(--ap-surface);
  border: 1px solid var(--ap-border);
  box-shadow: var(--ap-shadow);
  backdrop-filter: blur(22px) saturate(1.25);
  -webkit-backdrop-filter: blur(22px) saturate(1.25);
  transition: border-color 0.28s ease, box-shadow 0.28s ease, transform 0.24s ease;
}

.ap-shell::before {
  content: "";
  position: absolute;
  left: 20px;
  right: 20px;
  top: 0;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, var(--ap-gold-border) 28%, var(--ap-accent, var(--ap-gold)) 52%, var(--ap-gold-border) 76%, transparent);
  opacity: 0.9;
}

.ap-shell.is-running {
  border-color: color-mix(in srgb, var(--ap-accent, var(--ap-gold)) 38%, var(--ap-border));
}

.ap-shell.is-done {
  border-color: rgba(52, 211, 153, 0.44);
  box-shadow: 0 26px 52px -34px rgba(0, 0, 0, 0.92), 0 0 0 1px rgba(52, 211, 153, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

/* ── Cockpit / Overview Card ──────────────────────────────────────────────── */
.ov-wrap {
  padding: 18px 20px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ov-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.ov-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.ov-emblem {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  background: linear-gradient(155deg, rgba(232, 195, 126, 0.22), rgba(232, 195, 126, 0.05));
  border: 1px solid var(--ap-gold-border);
  color: var(--ap-gold);
  flex: none;
}

.ov-title-group { min-width: 0; }
.ov-title {
  margin: 0;
  font-size: 1.16rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.2;
}
.ov-sub {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--ap-muted);
  display: flex;
  align-items: center;
  gap: 7px;
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ap-muted);
  display: inline-block;
  flex: none;
}
.live-dot.on {
  background: var(--ap-ok);
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.8);
  animation: apPulse 1.8s ease-in-out infinite;
}
.live-dot.run {
  background: var(--ap-gold);
  box-shadow: 0 0 10px rgba(232, 195, 126, 0.85);
  animation: apPulse 1.5s ease-in-out infinite;
}

.ov-kpis {
  display: flex;
  align-items: stretch;
  gap: 8px;
  flex-wrap: wrap;
}

.ov-kpi {
  padding: 7px 12px;
  border-radius: 14px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  display: flex;
  flex-direction: column;
  min-width: 86px;
}
.ov-kpi-val {
  font-size: 0.96rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.ov-kpi-lbl {
  font-size: 0.67rem;
  color: var(--ap-muted);
  letter-spacing: 0.03em;
  text-transform: uppercase;
  margin-top: 2px;
}
.ov-kpi.kpi-gold .ov-kpi-val { color: var(--ap-gold); }
.ov-kpi.kpi-ok .ov-kpi-val { color: var(--ap-ok); }
.ov-kpi.kpi-warn .ov-kpi-val { color: var(--ap-warn); }

.ov-chips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 10px;
}

.ov-chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 13px;
  border-radius: 16px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  cursor: pointer;
  color: inherit;
  text-align: left;
  width: 100%;
  overflow: hidden;
  transition: border-color 0.22s ease, transform 0.2s ease, background 0.22s ease;
}
.ov-chip:hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--chip-accent, var(--ap-gold)) 45%, var(--ap-border));
}
.ov-chip.running {
  border-color: color-mix(in srgb, var(--chip-accent, var(--ap-gold)) 40%, var(--ap-border));
  background: linear-gradient(135deg, color-mix(in srgb, var(--chip-accent, var(--ap-gold)) 11%, var(--ap-surface-2)), var(--ap-surface-2));
}
.ov-chip.done {
  border-color: rgba(52, 211, 153, 0.44);
  background: linear-gradient(135deg, rgba(52, 211, 153, 0.12), var(--ap-surface-2));
}

.ov-chip-icon {
  width: 34px;
  height: 34px;
  flex: none;
  display: grid;
  place-items: center;
}
.ov-chip-body {
  flex: 1;
  min-width: 0;
}
.ov-chip-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.ov-chip-name {
  font-size: 0.86rem;
  font-weight: 650;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ov-chip-right {
  font-size: 0.78rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--chip-accent, var(--ap-gold));
  white-space: nowrap;
}
.ov-chip-sub {
  font-size: 0.73rem;
  color: var(--ap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}
.ov-chip-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: rgba(255, 255, 255, 0.06);
}
.ov-chip-bar > i {
  display: block;
  height: 100%;
  background: var(--chip-accent, var(--ap-gold));
  transition: width 0.5s ease;
}

.ov-health-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 13px;
  border-radius: 13px;
  background: rgba(245, 176, 65, 0.09);
  border: 1px solid rgba(245, 176, 65, 0.28);
  font-size: 0.77rem;
  color: var(--ap-text);
}
.ov-health-strip strong { color: var(--ap-warn); }

/* ── Dedicated Machine Card ───────────────────────────────────────────────── */
.mc-wrap {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mc-hero {
  display: grid;
  grid-template-columns: 164px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
}

.mc-stage {
  position: relative;
  border-radius: 20px;
  padding: 10px 8px 8px;
  background:
    radial-gradient(85% 75% at 50% 48%, color-mix(in srgb, var(--ap-accent, var(--ap-gold)) 20%, transparent), transparent 72%),
    var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color 0.25s ease, transform 0.22s ease;
}
.mc-stage:hover {
  border-color: color-mix(in srgb, var(--ap-accent, var(--ap-gold)) 42%, var(--ap-border));
}
.mc-stage.is-done {
  background:
    radial-gradient(85% 75% at 50% 48%, rgba(52, 211, 153, 0.24), transparent 72%),
    var(--ap-surface-3);
  border-color: rgba(52, 211, 153, 0.36);
}

.machine-svg {
  width: 136px;
  height: 162px;
  display: block;
  overflow: visible;
}

.mc-watt-pill {
  margin-top: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.73rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: rgba(0, 0, 0, 0.34);
  border: 1px solid var(--ap-border);
  color: var(--ap-muted);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
:host([data-theme="light"]) .mc-watt-pill {
  background: rgba(15, 23, 42, 0.06);
}
.mc-watt-pill.hot {
  color: #ffb07a;
  border-color: rgba(255, 132, 66, 0.42);
  background: rgba(255, 107, 44, 0.16);
}
:host([data-theme="light"]) .mc-watt-pill.hot {
  color: #c2410c;
  border-color: rgba(194, 65, 12, 0.34);
  background: rgba(234, 88, 12, 0.11);
}
.mc-watt-pill.active {
  color: var(--ap-accent);
  border-color: color-mix(in srgb, var(--ap-accent) 40%, transparent);
}

.mc-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mc-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mc-title-col { min-width: 0; }
.mc-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mc-name {
  margin: 0;
  font-size: 1.24rem;
  font-weight: 720;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.mc-sub {
  font-size: 0.76rem;
  color: var(--ap-muted);
  margin-top: 2px;
}

.mc-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.01em;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  color: var(--ap-text);
  white-space: nowrap;
}
.pill-run {
  background: color-mix(in srgb, var(--ap-accent) 16%, transparent);
  border-color: color-mix(in srgb, var(--ap-accent) 44%, transparent);
  color: var(--ap-accent);
}
.pill-done {
  background: rgba(52, 211, 153, 0.16);
  border-color: rgba(52, 211, 153, 0.45);
  color: var(--ap-ok);
}
.pill-warn {
  background: rgba(245, 176, 65, 0.15);
  border-color: rgba(245, 176, 65, 0.44);
  color: var(--ap-warn);
}
.pill-err {
  background: rgba(248, 113, 113, 0.16);
  border-color: rgba(248, 113, 113, 0.44);
  color: var(--ap-err);
}
.pill-gold {
  background: var(--ap-gold-soft);
  border-color: var(--ap-gold-border);
  color: var(--ap-gold);
}
.pill-muted {
  color: var(--ap-muted);
}

/* Program & ETA block */
.mc-program-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 14px;
  border-radius: 16px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
}
.mc-prog-left { min-width: 0; flex: 1; }
.mc-prog-label {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ap-muted);
}
.mc-prog-name {
  font-size: 1.02rem;
  font-weight: 700;
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mc-prog-right {
  text-align: right;
  flex: none;
}
.mc-eta-big {
  font-size: 1.18rem;
  font-weight: 760;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--ap-accent);
  line-height: 1.15;
}
.mc-eta-big.done { color: var(--ap-ok); }
.mc-eta-sub {
  font-size: 0.74rem;
  color: var(--ap-muted);
  margin-top: 2px;
}

/* Progress bar with animated sheen */
.mc-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mc-progress-track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  overflow: hidden;
}
.mc-progress-fill {
  position: relative;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--ap-accent) 76%, #fff 10%), var(--ap-accent), var(--ap-gold));
  transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.mc-progress-fill.done {
  background: linear-gradient(90deg, #10b981, #34d399, #a7f3d0);
}
.mc-progress-fill.running::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
  transform: translateX(-100%);
  animation: apShimmer 2.4s linear infinite;
}
.mc-progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.73rem;
  color: var(--ap-muted);
  font-variant-numeric: tabular-nums;
}

/* Ambiguous quick-pick chips */
.mc-choices {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 13px;
  background: rgba(245, 176, 65, 0.09);
  border: 1px solid rgba(245, 176, 65, 0.30);
  font-size: 0.75rem;
}
.mc-choices-lbl {
  color: var(--ap-warn);
  font-weight: 650;
  margin-right: 4px;
}
.choice-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(245, 176, 65, 0.42);
  background: rgba(245, 176, 65, 0.14);
  color: var(--ap-text);
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.18s ease, transform 0.15s ease;
}
.choice-btn:hover {
  background: rgba(245, 176, 65, 0.28);
  transform: translateY(-1px);
}

/* Phase timeline */
.mc-phases {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.phase-step {
  flex: 1 1 auto;
  min-width: 74px;
  padding: 5px 9px;
  border-radius: 10px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  font-size: 0.71rem;
  color: var(--ap-muted);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.phase-step.past {
  color: var(--ap-text);
  border-color: color-mix(in srgb, var(--ap-accent) 26%, var(--ap-border));
  opacity: 0.8;
}
.phase-step.now {
  color: var(--ap-text);
  font-weight: 700;
  background: color-mix(in srgb, var(--ap-accent) 18%, var(--ap-surface-2));
  border-color: color-mix(in srgb, var(--ap-accent) 55%, transparent);
  box-shadow: 0 0 14px -4px color-mix(in srgb, var(--ap-accent) 55%, transparent);
}

/* 4-tile telemetry strip */
.mc-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.metric-tile {
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  min-width: 0;
}
.metric-lbl {
  font-size: 0.67rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ap-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metric-val {
  font-size: 0.94rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  margin-top: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metric-sub {
  font-size: 0.69rem;
  color: var(--ap-muted);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Power Curve Card */
.curve-card {
  padding: 12px 14px 10px;
  border-radius: 16px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
}
.curve-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 0.74rem;
}
.curve-title { font-weight: 650; color: var(--ap-text); }
.curve-meta { color: var(--ap-muted); font-variant-numeric: tabular-nums; }
.curve-plot {
  position: relative;
  height: 82px;
}
.curve-svg {
  width: 100%;
  height: 82px;
  display: block;
}
.curve-live-dot {
  position: absolute;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--dot-col, #4ea1ff) 28%, transparent);
  pointer-events: none;
  animation: apPulse 1.6s ease-in-out infinite;
}
.curve-axis {
  display: flex;
  justify-content: space-between;
  font-size: 0.68rem;
  color: var(--ap-muted);
  font-variant-numeric: tabular-nums;
  margin-top: 3px;
}
.curve-legend {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  margin-top: 5px;
  font-size: 0.70rem;
  color: var(--ap-muted);
}
.curve-legend span { display: inline-flex; align-items: center; gap: 5px; }
.leg-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.leg-dash {
  width: 14px;
  height: 0;
  border-top: 2px dashed rgba(232, 195, 126, 0.7);
  display: inline-block;
}

/* Alert banners (maintenance / standby_above_stop / mismatch) */
.mc-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 13px;
  border-radius: 14px;
  font-size: 0.78rem;
}
.mc-banner.warn {
  background: rgba(245, 176, 65, 0.11);
  border: 1px solid rgba(245, 176, 65, 0.34);
}
.mc-banner.ok {
  background: rgba(52, 211, 153, 0.13);
  border: 1px solid rgba(52, 211, 153, 0.40);
}
.mc-banner-text { flex: 1; min-width: 180px; }
.mc-banner-text strong { display: block; margin-bottom: 2px; }

/* Action footer */
.mc-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 2px;
}
.mc-action-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ap-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 12px;
  border: 1px solid var(--ap-border-hi);
  background: var(--ap-surface-3);
  color: var(--ap-text);
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.14s ease;
}
.ap-btn:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: var(--ap-gold-border);
}
:host([data-theme="light"]) .ap-btn:hover {
  background: rgba(15, 23, 42, 0.08);
}
.ap-btn:active { transform: scale(0.97); }
.ap-btn.primary {
  background: linear-gradient(135deg, rgba(52, 211, 153, 0.24), rgba(16, 185, 129, 0.16));
  border-color: rgba(52, 211, 153, 0.55);
  color: var(--ap-ok);
}
.ap-btn.gold {
  background: var(--ap-gold-soft);
  border-color: var(--ap-gold-border);
  color: var(--ap-gold);
}
.ap-btn.danger {
  background: rgba(248, 113, 113, 0.12);
  border-color: rgba(248, 113, 113, 0.36);
  color: var(--ap-err);
}
.ap-btn.danger.confirm {
  background: rgba(248, 113, 113, 0.28);
  border-color: #f87171;
  animation: apPulse 0.9s ease-in-out infinite;
}
.ap-btn.sm { padding: 5px 10px; font-size: 0.72rem; border-radius: 9px; }

.ap-select {
  appearance: none;
  padding: 8px 28px 8px 11px;
  border-radius: 12px;
  border: 1px solid var(--ap-border-hi);
  background: var(--ap-surface-2) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23e8c37e' stroke-width='2.4'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 9px center;
  color: var(--ap-text);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  max-width: 240px;
}
.ap-select.sm { padding: 4px 24px 4px 8px; font-size: 0.72rem; border-radius: 8px; max-width: 175px; }

/* ── WashData Studio Drawer (3 tabs) ──────────────────────────────────────── */
.studio-drawer {
  border-top: 1px solid var(--ap-border);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  animation: apFadeSlide 0.22s ease-out;
}
.studio-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.studio-tab {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--ap-border);
  background: var(--ap-surface-3);
  color: var(--ap-muted);
  font-size: 0.75rem;
  font-weight: 650;
  cursor: pointer;
  transition: all 0.18s ease;
}
.studio-tab.active {
  background: var(--ap-gold-soft);
  border-color: var(--ap-gold-border);
  color: var(--ap-gold);
}

.studio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 10px;
}
.studio-box {
  padding: 12px 14px;
  border-radius: 15px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.studio-box h4 {
  margin: 0;
  font-size: 0.76rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ap-gold);
}

/* Match candidates bars */
.cand-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.cand-head {
  display: flex;
  justify-content: space-between;
  font-size: 0.76rem;
  gap: 8px;
}
.cand-bar {
  height: 6px;
  border-radius: 999px;
  background: var(--ap-surface-3);
  overflow: hidden;
}
.cand-bar > i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--ap-accent), var(--ap-gold));
}

/* Cycles table */
.cycle-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cycle-row {
  display: grid;
  grid-template-columns: 86px 56px 56px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 11px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  font-size: 0.74rem;
  font-variant-numeric: tabular-nums;
}
.cycle-row.unlabeled {
  border-color: rgba(245, 176, 65, 0.34);
  background: rgba(245, 176, 65, 0.06);
}
.cycle-muted { color: var(--ap-muted); }

/* Profiles chips */
.prof-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 8px;
}
.prof-chip {
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
  font-size: 0.74rem;
}
.prof-chip.empty { opacity: 0.56; border-style: dashed; }
.prof-name { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.prof-meta { color: var(--ap-muted); font-size: 0.70rem; margin-top: 2px; }

/* Suggestions list */
.sugg-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.74rem;
}
.sugg-item {
  padding: 7px 10px;
  border-radius: 10px;
  background: var(--ap-surface-3);
  border: 1px solid var(--ap-border);
}
.sugg-item b { color: var(--ap-gold); }

/* Multi-card stack inside ha-appliances-card */
.ap-stack {
  display: grid;
  gap: 16px;
}
.ap-stack.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.toast-bar {
  padding: 7px 12px;
  border-radius: 10px;
  background: rgba(52, 211, 153, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: var(--ap-ok);
  font-size: 0.76rem;
  font-weight: 600;
}

/* ── SVG Machine Animations ───────────────────────────────────────────────── */
.drum-group { transform-origin: 76px 108px; }
.drum-spin { animation: apSpin 3.0s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite; }
.drum-spin-fast { animation: apSpin 0.45s linear infinite; }
.drum-spin-slow { animation: apSpin 7.0s ease-in-out infinite; }
.mini-spin { transform-origin: 16px 19px; animation: apSpin 2.2s linear infinite; }
.cabinet-vibe { transform-origin: 76px 95px; animation: apVibe 0.22s linear infinite; }

.wave-front { animation: apWave 2.1s linear infinite; }
.wave-back { animation: apWaveRev 3.0s linear infinite; }

.b1 { animation: apBubble 1.9s ease-in infinite; }
.b2 { animation: apBubble 2.4s ease-in 0.5s infinite; }
.b3 { animation: apBubble 2.1s ease-in 1.0s infinite; }
.b4 { animation: apBubble 2.7s ease-in 0.25s infinite; }

.air1 { stroke-dasharray: 28 22; animation: apFlow 1.35s linear infinite; }
.air2 { stroke-dasharray: 32 22; animation: apFlow 1.15s linear 0.3s infinite; }
.air3 { stroke-dasharray: 28 22; animation: apFlow 1.5s linear 0.6s infinite; }

.spray-arm { transform-origin: 76px 141.5px; animation: apSprayRock 0.95s ease-in-out infinite alternate; }
.jet1 { animation: apJet 0.7s linear infinite; }
.jet2 { animation: apJet 0.85s linear 0.2s infinite; }
.jet3 { animation: apJet 0.75s linear 0.4s infinite; }

.st1 { stroke-dasharray: 36 28; animation: apFlow 2.5s linear infinite; }
.st2 { stroke-dasharray: 42 28; animation: apFlow 2.1s linear 0.4s infinite; }
.st3 { stroke-dasharray: 34 28; animation: apFlow 2.7s linear 0.8s infinite; }

.heat-pulse { animation: apPulse 2.2s ease-in-out infinite; }
.pulse-dot { animation: apPulse 1.6s ease-in-out infinite; }
.sp1 { transform-origin: 24px 26px; animation: apTwinkle 2.2s ease-in-out infinite; }
.sp2 { transform-origin: 128px 32px; animation: apTwinkle 2.6s ease-in-out 0.7s infinite; }
.sp3 { transform-origin: 123px 147px; animation: apTwinkle 2.4s ease-in-out 1.3s infinite; }

@keyframes apSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes apVibe {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(0.7px, -0.4px); }
  50% { transform: translate(-0.7px, 0.4px); }
  75% { transform: translate(0.5px, 0.4px); }
}
@keyframes apWave { from { transform: translateX(0); } to { transform: translateX(-40px); } }
@keyframes apWaveRev { from { transform: translateX(-36px); } to { transform: translateX(0); } }
@keyframes apBubble {
  0% { transform: translateY(0) scale(0.7); opacity: 0; }
  22% { opacity: 0.85; }
  80% { opacity: 0.55; }
  100% { transform: translateY(-34px) scale(1.18); opacity: 0; }
}
@keyframes apFlow { from { stroke-dashoffset: 56; opacity: 0.35; } 50% { opacity: 0.95; } to { stroke-dashoffset: 0; opacity: 0.35; } }
@keyframes apSprayRock { from { transform: scaleX(0.78); } to { transform: scaleX(1.06); } }
@keyframes apJet { from { stroke-dashoffset: 0; } to { stroke-dashoffset: 26; } }
@keyframes apPulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes apTwinkle { 0%, 100% { opacity: 0.25; transform: scale(0.72); } 50% { opacity: 1; transform: scale(1.16); } }
@keyframes apShimmer { to { transform: translateX(200%); } }
@keyframes apFadeSlide { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }

/* ── Responsive breakpoints ───────────────────────────────────────────────── */
@media (max-width: 780px) {
  .ap-stack.cols-2 { grid-template-columns: 1fr; }
  .mc-hero { grid-template-columns: 132px minmax(0, 1fr); gap: 14px; }
  .machine-svg { width: 112px; height: 134px; }
  .mc-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 520px) {
  .mc-wrap { padding: 15px; gap: 13px; }
  .ov-wrap { padding: 14px 15px; }
  .mc-hero { grid-template-columns: 1fr; justify-items: stretch; }
  .mc-stage { flex-direction: row; justify-content: space-between; padding: 10px 16px; }
  .machine-svg { width: 92px; height: 110px; }
  .cycle-row { grid-template-columns: 74px 48px minmax(0, 1fr); }
  .cycle-row .c-hide-sm { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .drum-spin, .drum-spin-fast, .drum-spin-slow, .mini-spin, .cabinet-vibe,
  .wave-front, .wave-back, .b1, .b2, .b3, .b4, .air1, .air2, .air3,
  .spray-arm, .jet1, .jet2, .jet3, .st1, .st2, .st3, .heat-pulse,
  .pulse-dot, .sp1, .sp2, .sp3, .mc-progress-fill.running::after {
    animation: none !important;
  }
}
`;
