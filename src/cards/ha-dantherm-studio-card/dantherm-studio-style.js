// dantherm-studio-style.js — Professional cartoon-illustrated engineering aesthetic
// with crisp vector ink outlines, 2.5D tactile buttons, dark/light themes and smooth 60 FPS animations.

export const DANTHERM_STUDIO_CSS = `
:host {
  display: block;
  font-family: var(--primary-font-family, "Plus Jakarta Sans", system-ui, -apple-system, sans-serif);
  --dt-ink: #09101d;
  --dt-text: var(--primary-text-color, #f1f5f9);
  --dt-muted: var(--secondary-text-color, #94a3b8);
  --dt-bg: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #111827)) 92%, #0b1220);
  --dt-panel: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #161f32)) 94%, #0f172a);
  --dt-panel-soft: rgba(255, 255, 255, 0.045);
  --dt-border: color-mix(in srgb, var(--primary-text-color, #fff) 14%, transparent);
  --dt-shadow: 0 12px 30px -14px rgba(2, 6, 23, 0.65), 0 3px 0 rgba(2, 6, 23, 0.55);
  --dt-btn-bg: rgba(255, 255, 255, 0.07);
  --dt-btn-hover: rgba(255, 255, 255, 0.13);
  --dt-cap-top: #475569;
  --dt-cap-mid: #334155;
  --dt-cap-bot: #1e293b;
  --dt-pipe-hi: #64748b;
  --dt-pipe-mid: #334155;
  --dt-pipe-lo: #1e293b;
  --dt-chamber-bg: #0c1425;
  --dt-chamber-deep: #070d19;
  --dt-plate-bg: #1e293b;
  --dt-medallion-bg: #0f172a;
  --dt-hx-ring-bg: rgba(148, 163, 184, 0.22);
  --dt-chip-bg: #131e33;
  --dt-zone-stroke: rgba(148, 163, 184, 0.22);
  --dt-out-top: rgba(14, 165, 233, 0.18);
  --dt-out-bot: rgba(30, 58, 138, 0.14);
  --dt-in-top: rgba(249, 115, 22, 0.16);
  --dt-in-bot: rgba(168, 85, 247, 0.12);
  --dt-house-fill: #1e293b;
  --dt-filter-bg: #e0f2fe;
  --dt-filter-top: #bae6fd;
  --dt-filter-side: #7dd3fc;
  --dt-filter-stroke: #0284c7;
  --dt-good: #22c55e;
  --dt-warn: #f59e0b;
  --dt-bad: #ef4444;
  --dt-cold: #38bdf8;
  --dt-hot: #f97316;
  --dt-fan-s-dur: 1.5s;
  --dt-fan-e-dur: 1.5s;
  --dt-supply-dur: 1.4s;
  --dt-extract-dur: 1.4s;
  --dt-bypass-deg: 90deg;
  --dt-bypass-open: 0;
  --dt-core-share: 1;
  --dt-heat-glow: 0;
  color: var(--dt-text);
}

:host([data-theme="light"]) {
  --dt-ink: #1e293b;
  --dt-text: var(--primary-text-color, #0f172a);
  --dt-muted: var(--secondary-text-color, #475569);
  --dt-bg: #f8fafc;
  --dt-panel: #ffffff;
  --dt-panel-soft: rgba(15, 23, 42, 0.04);
  --dt-border: rgba(30, 41, 59, 0.16);
  --dt-shadow: 0 10px 24px -14px rgba(15, 23, 42, 0.24), 0 3px 0 rgba(30, 41, 59, 0.14);
  --dt-btn-bg: #f1f5f9;
  --dt-btn-hover: #e2e8f0;
  --dt-cap-top: #f1f5f9;
  --dt-cap-mid: #e2e8f0;
  --dt-cap-bot: #cbd5e1;
  --dt-pipe-hi: #cbd5e1;
  --dt-pipe-mid: #94a3b8;
  --dt-pipe-lo: #64748b;
  --dt-chamber-bg: #172236;
  --dt-chamber-deep: #0c1322;
  --dt-plate-bg: #ffffff;
  --dt-medallion-bg: #ffffff;
  --dt-hx-ring-bg: rgba(15, 23, 42, 0.12);
  --dt-chip-bg: #ffffff;
  --dt-zone-stroke: rgba(30, 41, 59, 0.18);
  --dt-out-top: rgba(56, 189, 248, 0.22);
  --dt-out-bot: rgba(186, 230, 253, 0.35);
  --dt-in-top: rgba(254, 215, 170, 0.42);
  --dt-in-bot: rgba(243, 232, 255, 0.38);
  --dt-house-fill: #fff7ed;
}

* { box-sizing: border-box; }

.dt-root {
  display: grid;
  gap: 16px;
  position: relative;
}

/* ==================== SHARED CARTOON STUDIO PANELS ==================== */
.dt-panel {
  background: var(--dt-panel);
  border: 2.2px solid var(--dt-ink);
  border-radius: 26px;
  padding: 20px;
  box-shadow: var(--dt-shadow);
  position: relative;
  overflow: hidden;
}

.dt-panel::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.34), rgba(255,255,255,0.08));
  pointer-events: none;
}

.dt-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.dt-panel-head h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 850;
  letter-spacing: -0.02em;
  display: flex;
  align-items: center;
  gap: 8px;
}

.dt-panel-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--dt-muted);
  line-height: 1.4;
}

/* ==================== 1. HERO STAGE ==================== */
.dt-hero {
  background:
    radial-gradient(600px 260px at 12% 0%, rgba(56, 189, 248, 0.22), transparent 72%),
    radial-gradient(540px 260px at 90% 10%, rgba(249, 115, 22, 0.18), transparent 70%),
    var(--dt-panel);
}

.dt-hero[data-mood="frost"] {
  background:
    radial-gradient(620px 280px at 10% 0%, rgba(56, 189, 248, 0.30), transparent 72%),
    radial-gradient(540px 260px at 88% 15%, rgba(249, 115, 22, 0.20), transparent 70%),
    var(--dt-panel);
}

.dt-hero[data-mood="fireplace"] {
  background:
    radial-gradient(620px 280px at 14% 0%, rgba(249, 115, 22, 0.30), transparent 72%),
    radial-gradient(540px 260px at 88% 15%, rgba(234, 179, 8, 0.22), transparent 70%),
    var(--dt-panel);
}

.dt-hero[data-mood="cooling"] {
  background:
    radial-gradient(620px 280px at 14% 0%, rgba(45, 212, 191, 0.28), transparent 72%),
    radial-gradient(540px 260px at 88% 15%, rgba(56, 189, 248, 0.24), transparent 70%),
    var(--dt-panel);
}

.dt-hero-top {
  display: grid;
  grid-template-columns: minmax(220px, 1.15fr) minmax(180px, 1fr) auto;
  gap: 18px 22px;
  align-items: center;
}

.dt-eyebrow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--dt-muted);
}

.dt-v2-tag {
  background: linear-gradient(135deg, #38bdf8, #22c55e);
  color: #09101d;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  border: 1.6px solid var(--dt-ink);
  box-shadow: 0 2px 0 var(--dt-ink);
}

.dt-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 750;
  text-transform: none;
  letter-spacing: 0;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 1.8px solid var(--dt-ink);
}

.dt-status-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--dt-good);
  border: 1.5px solid var(--dt-ink);
  box-shadow: 0 0 10px var(--dt-good);
  animation: dtPulse 2.2s ease-in-out infinite;
}

.dt-hero.is-standby .dt-status-dot { background: var(--dt-muted); box-shadow: none; animation: none; }

.dt-mega {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 8px;
  cursor: pointer;
}

.dt-mega b {
  font-size: clamp(42px, 5vw, 56px);
  line-height: 0.96;
  font-weight: 900;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

.dt-mega span {
  font-size: 18px;
  font-weight: 800;
  color: var(--dt-muted);
}

.dt-mega-sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--dt-muted);
  font-weight: 600;
}

.dt-hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.dt-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 12px;
  background: var(--dt-panel-soft);
  border: 1.6px solid var(--dt-border);
  font-size: 12px;
  cursor: pointer;
}

.dt-meta-chip small { color: var(--dt-muted); font-weight: 650; }
.dt-meta-chip b { font-weight: 850; font-variant-numeric: tabular-nums; }

/* 30-day hero skyline */
.dt-skyline-box {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-width: 0;
}

.dt-skyline {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 76px;
  padding: 6px 4px 0;
}

.dt-sky-bar {
  flex: 1 1 0;
  min-width: 3px;
  border-radius: 5px 5px 2px 2px;
  background: linear-gradient(180deg, #4ade80, #16a34a);
  border: 1.2px solid var(--dt-ink);
  position: relative;
  transition: transform 0.2s ease, filter 0.2s ease;
}

.dt-sky-bar.is-today {
  background: linear-gradient(180deg, #38bdf8, #0284c7);
}

.dt-sky-bar:hover { transform: scaleY(1.08); filter: brightness(1.12); }

.dt-sky-cap, .dt-skyline-empty {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--dt-muted);
  text-align: center;
  font-weight: 650;
}

/* Hero efficiency gauge */
.dt-hero-gauge {
  position: relative;
  width: 136px;
  height: 136px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex: none;
}

.dt-hero-gauge svg { width: 136px; height: 136px; transform: rotate(-90deg); }
.dt-gauge-track { fill: none; stroke: var(--dt-border); stroke-width: 12; }
.dt-gauge-arc {
  fill: none;
  stroke: #22c55e;
  stroke-width: 12;
  stroke-linecap: round;
  transition: stroke-dasharray 0.7s cubic-bezier(0.22, 1, 0.36, 1);
  filter: drop-shadow(0 0 6px rgba(34, 197, 94, 0.45));
}

.dt-gauge-inner {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.dt-gauge-inner > b {
  font-size: 32px;
  line-height: 1;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.dt-gauge-inner > b small { font-size: 16px; font-weight: 850; margin-left: 1px; }
.dt-gauge-inner > span { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--dt-muted); margin-top: 4px; }
.dt-gauge-inner > em { font-style: normal; font-size: 11.5px; font-weight: 800; color: var(--dt-good); margin-top: 2px; }

/* 4 hero tactile KPI tiles */
.dt-hero-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 18px;
}

.dt-kpi {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  box-shadow: 0 3px 0 rgba(9, 16, 29, 0.35);
  cursor: pointer;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
  min-width: 0;
}

.dt-kpi:hover { transform: translateY(-2px); }
.dt-kpi:active { transform: translateY(1px); box-shadow: 0 1px 0 rgba(9, 16, 29, 0.35); }

.dt-kpi-ico { width: 34px; height: 34px; flex: none; display: grid; place-items: center; }
.dt-kpi-ico svg { width: 34px; height: 34px; }
.dt-kpi-body { min-width: 0; }
.dt-kpi-body small { display: block; font-size: 11.5px; color: var(--dt-muted); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dt-kpi-body strong { display: block; font-size: 17px; font-weight: 900; font-variant-numeric: tabular-nums; margin-top: 1px; }
.dt-kpi-body strong u { text-decoration: none; color: var(--dt-good); font-size: 13.5px; margin-left: 4px; white-space: nowrap; }
.dt-kpi-body em { display: block; font-style: normal; font-size: 11.5px; color: var(--dt-muted); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ==================== 2. CUTAWAY MACHINE PANEL ==================== */
.dt-unit-panel {
  padding: 16px 16px 16px;
}

.dt-stage-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 10px;
}

.dt-stage-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 850;
  color: var(--dt-muted);
}

.dt-sim-badge {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  background: #fbbf24;
  color: #451a03;
  border: 1.5px solid var(--dt-ink);
}
.dt-sim-badge[hidden] { display: none; }

.dt-stage-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.dt-tool-btn {
  appearance: none;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 1.8px solid var(--dt-ink);
  border-radius: 11px;
  padding: 5px 10px;
  cursor: pointer;
  box-shadow: 0 2px 0 var(--dt-ink);
  transition: transform 0.1s ease, background-color 0.15s ease;
}
.dt-tool-btn:hover { background: var(--dt-btn-hover); transform: translateY(-1px); }
.dt-tool-btn:active { transform: translateY(1px); box-shadow: 0 1px 0 var(--dt-ink); }
.dt-tool-btn.is-on { background: #38bdf8; color: #082f49; }
.dt-tool-btn.is-sim { background: #fbbf24; color: #451a03; }

/* 3-column Air-Lab Arena: Big Readable HTML Temp Ports | Pure Cartoon Capsule | Big Readable HTML Temp Ports */
.dt-arena {
  display: grid;
  grid-template-columns: 208px minmax(0, 1fr) 208px;
  gap: 14px;
  align-items: center;
}

.dt-port-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.dt-col-head {
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--dt-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.dt-tcard {
  padding: 13px 14px;
  border-radius: 20px;
  background: var(--dt-panel-soft);
  border: 2.2px solid var(--dt-ink);
  box-shadow: 0 3px 0 rgba(9, 16, 29, 0.38);
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}
.dt-tcard:hover { transform: translateY(-2px); }
.dt-tcard:active { transform: translateY(1px); box-shadow: 0 1px 0 rgba(9, 16, 29, 0.38); }
.dt-tcard::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 6px;
  background: var(--tc-accent, #38bdf8);
}

.dt-tcard-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 850;
  color: var(--dt-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.dt-tcard-dir {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tc-accent, #38bdf8) 20%, transparent);
  color: var(--dt-text);
  border: 1.4px solid var(--dt-ink);
  text-transform: none;
  letter-spacing: 0;
  white-space: nowrap;
  flex: none;
}

.dt-tcard-val {
  font-size: 28px;
  line-height: 1.05;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  margin-top: 6px;
  letter-spacing: -0.02em;
}

.dt-tcard-sub {
  margin-top: 5px;
  font-size: 12px;
  font-weight: 700;
  color: var(--dt-muted);
  line-height: 1.3;
}
.dt-tcard-sub b { color: var(--dt-text); font-weight: 850; }

.dt-tcard-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 7px;
}
.dt-tcard-pill {
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 9px;
  background: var(--dt-btn-bg);
  border: 1.4px solid var(--dt-border);
  font-variant-numeric: tabular-nums;
}

.dt-readbacks {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.dt-rb {
  padding: 11px 13px;
  border-radius: 17px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  box-shadow: 0 3px 0 rgba(9, 16, 29, 0.32);
  cursor: pointer;
  transition: transform 0.12s ease;
  min-width: 0;
}
.dt-rb:hover { transform: translateY(-1px); }
.dt-rb small { display: block; font-size: 11px; font-weight: 800; color: var(--dt-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.dt-rb strong { display: block; font-size: 15.5px; font-weight: 900; font-variant-numeric: tabular-nums; margin-top: 3px; }
.dt-rb em { display: block; font-style: normal; font-size: 11.5px; font-weight: 650; color: var(--dt-muted); margin-top: 2px; line-height: 1.3; }
.dt-rb.is-hot { border-color: #f97316; }
.dt-rb.is-cool { border-color: #38bdf8; }
.dt-rb.is-good { border-color: #22c55e; }
.dt-rb.is-warn { border-color: #f59e0b; }

.dt-alert-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 16px;
  margin-bottom: 12px;
  border: 2px solid var(--dt-ink);
  font-size: 13px;
  font-weight: 750;
}

.dt-alert-strip.is-frost { background: rgba(56, 189, 248, 0.18); color: var(--dt-text); }
.dt-alert-strip.is-warn { background: rgba(245, 158, 11, 0.22); color: var(--dt-text); }
.dt-alert-strip.is-bad { background: rgba(239, 68, 68, 0.24); color: var(--dt-text); }
.dt-alert-strip[hidden] { display: none; }

.dt-stage {
  position: relative;
  width: 100%;
  border-radius: 20px;
  overflow: hidden;
}

.dt-unit-svg {
  width: 100%;
  height: auto;
  display: block;
  user-select: none;
}

/* SVG typography */
.dt-zone-title { font-size: 12.5px; font-weight: 900; letter-spacing: 0.12em; fill: var(--dt-muted); }
.dt-brand-plate { font-size: 11px; font-weight: 900; letter-spacing: 0.1em; fill: var(--dt-text); }
.dt-part-lbl { font-size: 10.5px; font-weight: 850; fill: #cbd5e1; }
.dt-micro-lbl { font-size: 10px; font-weight: 900; fill: var(--dt-text); font-variant-numeric: tabular-nums; }
.dt-port-txt { font-size: 10.5px; font-weight: 900; fill: #f8fafc; letter-spacing: 0.04em; }
.dt-bypass-ch-lbl { font-size: 10.5px; font-weight: 900; letter-spacing: 0.12em; fill: rgba(248,250,252,0.82); }
.dt-t2-val { font-size: 15px; font-weight: 900; fill: #ffffff; font-variant-numeric: tabular-nums; }
.dt-chip-txt { font-size: 11px; font-weight: 800; fill: var(--dt-text); font-variant-numeric: tabular-nums; }
.dt-shield-txt { font-size: 10.5px; font-weight: 900; fill: #ffffff; }
.dt-bus-title { font-size: 12.5px; font-weight: 850; fill: var(--dt-text); }
.dt-bus-sub { font-size: 11px; font-weight: 700; fill: var(--dt-muted); }
.dt-valve-pct-mini { font-size: 8.5px; font-weight: 900; fill: #ffffff; font-variant-numeric: tabular-nums; }

.dt-hx-pct { font-size: 22px; font-weight: 900; fill: var(--dt-text); font-variant-numeric: tabular-nums; }
.dt-stage.is-bypass-open .dt-hx-pct { font-size: 17px; letter-spacing: 0.04em; fill: #38bdf8; }
.dt-hx-sub { font-size: 9.5px; font-weight: 850; fill: var(--dt-good); font-variant-numeric: tabular-nums; }
.dt-stage.is-bypass-open .dt-hx-sub { fill: #7dd3fc; }
.dt-hx-micro { font-size: 7.5px; font-weight: 850; letter-spacing: 0.08em; fill: var(--dt-muted); }

/* SVG sensor pills */
.dt-pill-lbl { font-size: 9px; font-weight: 900; letter-spacing: 0.07em; fill: rgba(255,255,255,0.88); }
.dt-pill-val { font-size: 18px; font-weight: 900; fill: #ffffff; font-variant-numeric: tabular-nums; }
.dt-pill-sub { font-size: 9.5px; font-weight: 800; fill: rgba(255,255,255,0.92); }
.dt-pill-cold .dt-pill-bg { fill: #0284c7; }
.dt-pill-teal .dt-pill-bg { fill: #0d9488; }
.dt-pill-warm .dt-pill-bg { fill: #ea580c; }
.dt-pill-extract .dt-pill-bg { fill: #9333ea; }
.dt-pill-exhaust .dt-pill-bg { fill: #4f46e5; }
.dt-pill:hover .dt-pill-bg { filter: brightness(1.12); }

/* SVG Continuous 60 FPS Animations */
.dt-rotor-supply { animation: dtSpin 1.4s linear infinite; }
.dt-rotor-extract { animation: dtSpin 1.4s linear infinite reverse; }
.dt-stage.is-stopped .dt-rotor { animation-play-state: paused; }
.dt-stage.is-stopped .dt-fan-blur { opacity: 0; }

.dt-flow {
  stroke-dasharray: 20 26;
  opacity: 0.94;
}
.dt-flow-wisp { stroke-dasharray: 10 36; opacity: 0.85; }
.dt-flow-supply { animation: dtFlow 1.5s linear infinite; }
.dt-flow-extract { animation: dtFlow 1.5s linear infinite; }
.dt-stage.is-stopped .dt-flow { animation-play-state: paused; opacity: 0.22; }

/* Authentic HCH5 lower-channel extract bypass cross-fade! */
.dt-route-core { opacity: var(--dt-core-share); transition: opacity 0.65s ease; }
.dt-route-bypass { opacity: var(--dt-bypass-open); transition: opacity 0.65s ease; }
.dt-bypass-channel-glow { opacity: calc(var(--dt-bypass-open) * 0.42); transition: opacity 0.65s ease; }

/* X-Ray Core View (click exchanger or X-Ray button) */
.dt-hx-shell { transition: opacity 0.45s ease, filter 0.45s ease; }
.dt-stage.is-xray .dt-hx-shell { opacity: 0.16; }
.dt-stage.is-xray .dt-core-medallion { opacity: 0.88; }
.dt-stage.is-bypass-open:not(.is-xray) .dt-hx-face { filter: saturate(0.28) brightness(0.85); }
.dt-xray-sparks { opacity: 0; transition: opacity 0.4s ease; }
.dt-stage.is-xray:not(.is-bypass-open) .dt-xray-sparks { opacity: 1; }
.dt-spark-ring { animation: dtSpin 8s linear infinite; }

.dt-damper-blade {
  transform: rotate(var(--dt-bypass-deg));
  transition: transform 0.75s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.dt-bypass-gear { display: none; }
.dt-stage.is-bypass-moving .dt-bypass-gear { display: block; }
.dt-stage.is-bypass-moving .dt-bypass-gear-inner { animation: dtSpin 2.2s linear infinite; }

/* Plumes entering house (left-ward from supply duct!) */
.dt-plume-1 { animation: dtPlumeLeft 2.1s ease-in-out infinite; }
.dt-plume-2 { animation: dtPlumeLeft 2.1s ease-in-out 0.35s infinite; }
.dt-plume-3 { animation: dtPlumeLeft 2.1s ease-in-out 0.7s infinite; }
.dt-stage.is-stopped .dt-plumes { opacity: 0.15; }
.dt-stage.is-stopped .dt-plumes path { animation-play-state: paused; }

/* Weather scene toggles */
.dt-weather-frost, .dt-weather-sun, .dt-weather-mild { display: none; }
.dt-stage[data-weather="frost"] .dt-weather-frost { display: block; }
.dt-stage[data-weather="summer"] .dt-weather-sun { display: block; }
.dt-stage[data-weather="mild"] .dt-weather-mild { display: block; }

.dt-snow-1 { animation: dtSnow 3.2s ease-in-out infinite; }
.dt-snow-2 { animation: dtSnow 3.8s ease-in-out 0.8s infinite; }
.dt-snow-3 { animation: dtSnow 2.9s ease-in-out 1.4s infinite; }
.dt-sun-rays { transform-box: fill-box; transform-origin: center; animation: dtSpin 18s linear infinite; }
.dt-breeze-1 { animation: dtBreeze 3s ease-in-out infinite; }
.dt-breeze-2 { animation: dtBreeze 3.4s ease-in-out 0.6s infinite; }

/* Fireplace flame inside house */
.dt-house-flame { display: none; }
.dt-stage.is-fireplace .dt-house-flame { display: block; }
.dt-stage.is-fireplace .dt-house-flame-inner { transform-origin: 0 14px; animation: dtFlame 1.1s ease-in-out infinite alternate; }

/* Exchanger frost overlay */
.dt-hx-frost { display: none; }
.dt-stage.is-hx-frost .dt-hx-frost { display: block; }
.dt-stage.is-hx-frost .dt-hx-frost-inner { animation: dtPulse 2.2s ease-in-out infinite; }

/* Afterheat coil & water flow */
.dt-heat-aura { opacity: var(--dt-heat-glow); transition: opacity 0.6s ease; }
.dt-water-flow { stroke-dasharray: 8 14; opacity: 0; transition: opacity 0.4s ease; }
.dt-stage.is-heating .dt-water-up { opacity: 0.92; animation: dtFlow 1.1s linear infinite; }
.dt-stage.is-heating .dt-water-down { opacity: 0.82; animation: dtFlow 1.3s linear infinite; }
.dt-stage:not(.is-heating) .dt-coil-tube { opacity: 0.45; }

.dt-valve-pulse-ring { opacity: 0; transform-box: fill-box; transform-origin: center; }
.dt-stage.is-pulse .dt-valve-pulse-ring { animation: dtRipple 1.8s ease-out infinite; }

.dt-frost-shield { opacity: 0.92; }
.dt-stage:not(.is-frost-lock) .dt-frost-shield rect { fill: #334155; }

/* RS485 bus animation */
.dt-rs485-pulse { stroke-dasharray: 10 38; animation: dtFlow 1.8s linear infinite; }
.dt-stage.is-bus-warn .dt-rs485-wire { stroke: #f59e0b; }
.dt-stage.is-bus-warn .dt-rs485-dot { fill: #f59e0b; }
.dt-stage.is-bus-warn .dt-rs485-pulse { animation-play-state: paused; opacity: 0; }
.dt-pi-led { animation: dtBlink 2.4s steps(2, end) infinite; }

/* Filter visual wear */
.dt-stage.is-filter-warn { --dt-filter-bg: #fef3c7; --dt-filter-stroke: #d97706; }
.dt-stage.is-filter-warn .dt-filter-led { fill: #fbbf24; }
.dt-stage.is-filter-bad { --dt-filter-bg: #fee2e2; --dt-filter-stroke: #dc2626; }
.dt-stage.is-filter-bad .dt-filter-led { fill: #ef4444; }

/* ==================== 3. CONTROLS + AFTERHEAT THERMOSTAT GRID ==================== */
.dt-ctrl-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.dt-decision-box {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 15px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  margin-bottom: 16px;
}

.dt-decision-box[data-tone="boost"] { background: rgba(251, 191, 36, 0.14); }
.dt-decision-box[data-tone="fireplace"] { background: rgba(249, 115, 22, 0.16); }
.dt-decision-box[data-tone="cool"] { background: rgba(56, 189, 248, 0.16); }
.dt-decision-box[data-tone="paused"] { background: rgba(148, 163, 184, 0.15); }

.dt-decision-title { font-size: 15px; font-weight: 900; display: flex; align-items: center; gap: 8px; }
.dt-decision-reason { font-size: 12.5px; color: var(--dt-muted); margin-top: 3px; line-height: 1.38; }
.dt-decision-pill {
  flex: none;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
  background: var(--dt-btn-bg);
  border: 1.8px solid var(--dt-ink);
  white-space: nowrap;
}

.dt-ctrl-block { margin-bottom: 14px; }
.dt-ctrl-block:last-child { margin-bottom: 0; }
.dt-ctrl-lbl {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--dt-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.dt-ctrl-lbl em { font-style: normal; text-transform: none; letter-spacing: 0; color: var(--dt-text); font-weight: 800; }

/* 2.5D Tactile Buttons */
.dt-btn-row { display: flex; flex-wrap: wrap; gap: 8px; }
.dt-btn-row.is-stretch > button { flex: 1 1 0; min-width: 42px; }

.dt-btn {
  appearance: none;
  font: inherit;
  font-size: 13.5px;
  font-weight: 800;
  color: var(--dt-text);
  background: var(--dt-btn-bg);
  border: 2px solid var(--dt-ink);
  border-radius: 14px;
  padding: 9px 12px;
  cursor: pointer;
  box-shadow: 0 3px 0 var(--dt-ink);
  transition: transform 0.1s ease, box-shadow 0.1s ease, background-color 0.15s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  line-height: 1.1;
  position: relative;
}

.dt-btn:hover:not(:disabled) { background: var(--dt-btn-hover); transform: translateY(-1px); box-shadow: 0 4px 0 var(--dt-ink); }
.dt-btn:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 var(--dt-ink); }
.dt-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; transform: none; }

.dt-btn.is-active {
  background: linear-gradient(180deg, #38bdf8, #0284c7);
  color: #ffffff;
}
.dt-btn.is-warm.is-active { background: linear-gradient(180deg, #fb923c, #ea580c); color: #ffffff; }
.dt-btn.is-green.is-active { background: linear-gradient(180deg, #4ade80, #16a34a); color: #052e16; }
.dt-btn.is-danger { background: rgba(239, 68, 68, 0.22); }
.dt-btn.is-danger.is-active { background: linear-gradient(180deg, #f87171, #dc2626); color: #ffffff; }
.dt-btn.is-normal::after {
  content: "";
  position: absolute;
  bottom: 4px;
  left: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 50%;
  background: #22c55e;
}

/* Special modes mini-cards */
.dt-specials {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.dt-special {
  padding: 12px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dt-special.is-lit { border-color: #f97316; box-shadow: 0 0 0 1px rgba(249, 115, 22, 0.4); }
.dt-special.is-lit-cool { border-color: #38bdf8; box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.4); }

.dt-special-head {
  display: flex;
  align-items: center;
  gap: 9px;
}
.dt-special-head .dt-sp-ico { width: 28px; height: 28px; flex: none; }
.dt-special-head .dt-sp-ico svg { width: 28px; height: 28px; }
.dt-special-head strong { display: block; font-size: 13.5px; font-weight: 850; }
.dt-special-head small { display: block; font-size: 11.5px; color: var(--dt-muted); }

.dt-special .dt-btn { padding: 7px 8px; font-size: 12px; border-radius: 11px; }

/* ==================== AFTERHEAT THERMOSTAT PANEL ==================== */
.dt-thermo-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.dt-dial-wrap {
  position: relative;
  width: 214px;
  height: 214px;
  display: grid;
  place-items: center;
  user-select: none;
  touch-action: none;
}

.dt-dial-svg { width: 214px; height: 214px; cursor: pointer; }
.dt-dial-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  text-align: center;
}

.dt-dial-mode {
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dt-muted);
}

.dt-dial-temp {
  font-size: 40px;
  line-height: 1;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  margin-top: 4px;
}

.dt-dial-actual {
  font-size: 12px;
  font-weight: 750;
  color: var(--dt-muted);
  margin-top: 5px;
}

.dt-thermo-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dt-thermo-actions .dt-btn {
  min-width: 48px;
  height: 44px;
  font-size: 17px;
  border-radius: 14px;
}

.dt-confirm-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  justify-content: center;
}

.dt-frost-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 14px;
  background: rgba(56, 189, 248, 0.16);
  border: 1.8px solid #0284c7;
  font-size: 12px;
  font-weight: 750;
  width: 100%;
  line-height: 1.35;
}

/* Valve & Learning telemetry */
.dt-valve-box {
  width: 100%;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  margin-top: 12px;
}

.dt-valve-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.dt-valve-top strong { font-size: 16px; font-weight: 900; font-variant-numeric: tabular-nums; }
.dt-valve-top span { font-size: 12px; color: var(--dt-muted); font-weight: 700; }

.dt-bar-track {
  height: 12px;
  border-radius: 999px;
  background: var(--dt-border);
  border: 1.8px solid var(--dt-ink);
  overflow: hidden;
  position: relative;
  margin: 8px 0 6px;
}

.dt-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #fb923c, #ef4444);
  transition: width 0.5s ease;
}

.dt-valve-reason { font-size: 12px; color: var(--dt-muted); line-height: 1.38; }

.dt-hac1-steps {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 4px;
  margin-top: 8px;
}
.dt-hac1-steps i {
  height: 7px;
  border-radius: 4px;
  background: var(--dt-border);
  border: 1.2px solid var(--dt-ink);
  display: block;
}
.dt-hac1-steps i.is-on { background: #fb923c; }
.dt-hac1-steps i.is-want { box-shadow: 0 0 0 1.5px #38bdf8; }

.dt-pulse-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fb923c;
  margin-right: 5px;
  vertical-align: middle;
  animation: dtPulse 1.4s ease-in-out infinite;
}

.dt-learn-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--dt-border);
  font-size: 12px;
}
.dt-learn-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 850;
  font-size: 11px;
  border: 1.5px solid var(--dt-ink);
  background: #22c55e;
  color: #052e16;
  flex: none;
}
.dt-learn-badge.is-learning { background: #38bdf8; color: #082f49; }
.dt-learn-badge.is-uncertain { background: #fbbf24; color: #451a03; }

/* Telemetry mini-grid (T2 / water / today's energy) */
.dt-tele-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
  width: 100%;
}

.dt-tele {
  padding: 9px 11px;
  border-radius: 14px;
  background: var(--dt-panel-soft);
  border: 1.6px solid var(--dt-border);
  cursor: pointer;
}
.dt-tele small { display: block; font-size: 11px; color: var(--dt-muted); font-weight: 700; }
.dt-tele strong { display: block; font-size: 14.5px; font-weight: 850; font-variant-numeric: tabular-nums; margin-top: 2px; }
.dt-tele em { display: block; font-style: normal; font-size: 11px; color: var(--dt-muted); margin-top: 1px; }

/* ==================== 4. USAGE CHART ==================== */
.dt-chart-controls { display: flex; flex-wrap: wrap; gap: 8px; }
.dt-seg {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  border-radius: 13px;
  background: var(--dt-panel-soft);
  border: 1.8px solid var(--dt-ink);
}
.dt-seg-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--dt-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  padding: 5px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.dt-seg-btn.is-on {
  background: var(--seg-c, #38bdf8);
  color: #09101d;
  box-shadow: inset 0 0 0 1.4px var(--dt-ink);
}

.dt-usage-svg { width: 100%; height: auto; display: block; max-height: 220px; }
.dt-grid-line { stroke: var(--dt-border); stroke-dasharray: 4 4; stroke-width: 1.2; vector-effect: non-scaling-stroke; }
.dt-ubar-val { font-size: 10.5px; font-weight: 850; fill: var(--dt-text); font-variant-numeric: tabular-nums; }
.dt-ubar-lbl { font-size: 11px; font-weight: 750; fill: var(--dt-muted); text-transform: capitalize; }
.dt-chart-empty, .dt-spark-empty { padding: 24px 0; text-align: center; color: var(--dt-muted); font-size: 13px; }

/* ==================== 5. AIR QUALITY & 7-DAY TEMPS ==================== */
.dt-dual-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 16px;
}

.dt-air-list { display: grid; gap: 16px; }
.dt-air-item {
  padding: 13px 14px;
  border-radius: 18px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  cursor: pointer;
}
.dt-air-head { display: flex; align-items: center; gap: 10px; }
.dt-air-ico { width: 30px; height: 30px; flex: none; }
.dt-air-ico svg { width: 30px; height: 30px; }
.dt-air-title { font-size: 14.5px; font-weight: 850; }
.dt-air-room { font-size: 12px; color: var(--dt-muted); margin-left: 6px; font-weight: 700; }
.dt-air-val { margin-left: auto; font-size: 20px; font-weight: 900; font-variant-numeric: tabular-nums; }

.dt-scale {
  position: relative;
  height: 12px;
  border-radius: 999px;
  background: var(--dt-border);
  border: 1.6px solid var(--dt-ink);
  margin: 10px 0 6px;
}
.dt-scale-fill {
  position: absolute;
  left: 0; top: 0; bottom: 0;
  border-radius: 999px;
  background: var(--dt-good);
  transition: width 0.6s ease;
}
.dt-air-item.is-warn .dt-scale-fill { background: var(--dt-warn); }
.dt-air-item.is-bad .dt-scale-fill { background: var(--dt-bad); }
.dt-scale-mark {
  position: absolute;
  top: -4px; bottom: -4px;
  width: 3.5px;
  margin-left: -1.75px;
  border-radius: 2px;
  background: var(--dt-text);
  border: 1px solid var(--dt-ink);
}
.dt-air-hint { font-size: 12px; color: var(--dt-muted); font-weight: 650; }

.dt-spark { height: 74px; margin-top: 10px; }
.dt-spark svg { width: 100%; height: 100%; display: block; overflow: visible; }
.dt-limit-line { stroke: var(--dt-text); opacity: 0.5; stroke-dasharray: 5 5; stroke-width: 1.4; vector-effect: non-scaling-stroke; }
.dt-spark-cap { margin-top: 5px; font-size: 11.5px; color: var(--dt-muted); }

/* 7-day temps chart */
.dt-tlegend { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 12px; font-size: 12.5px; color: var(--dt-muted); }
.dt-tleg-item { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
.dt-tleg-item i { width: 11px; height: 11px; border-radius: 4px; border: 1.4px solid var(--dt-ink); display: inline-block; }
.dt-tleg-item strong { color: var(--dt-text); font-weight: 850; font-variant-numeric: tabular-nums; }

.dt-tplot { position: relative; height: 220px; margin-left: 32px; }
.dt-tplot svg { width: 100%; height: 100%; display: block; overflow: visible; }
.dt-gl { position: absolute; left: -32px; transform: translateY(-50%); font-size: 11px; color: var(--dt-muted); font-weight: 700; font-variant-numeric: tabular-nums; }
.dt-tax { position: relative; height: 18px; margin: 8px 0 0 32px; }
.dt-tax span { position: absolute; font-size: 11.5px; color: var(--dt-muted); font-weight: 750; text-transform: capitalize; }

/* ==================== 6. HEALTH TILES & MONTH-BY-MONTH LEDGER ==================== */
.dt-cond-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 195px), 1fr));
  gap: 10px;
}

.dt-cond-tile {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 13px;
  border-radius: 16px;
  background: var(--dt-panel-soft);
  border: 2px solid var(--dt-ink);
  cursor: pointer;
  transition: transform 0.14s ease;
}
.dt-cond-tile:hover { transform: translateY(-2px); }

.dt-cond-dot {
  width: 30px;
  height: 30px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: 900;
  border: 1.8px solid var(--dt-ink);
  flex: none;
  background: #22c55e;
  color: #052e16;
}
.dt-cond-tile.is-warn .dt-cond-dot { background: #fbbf24; color: #451a03; }
.dt-cond-tile.is-bad .dt-cond-dot { background: #ef4444; color: #ffffff; }
.dt-cond-tile small { display: block; font-size: 11.5px; color: var(--dt-muted); font-weight: 700; }
.dt-cond-tile strong { display: block; font-size: 14px; font-weight: 850; margin-top: 1px; }

/* Month ledger */
.dt-months { display: grid; gap: 9px; }
.dt-mrow {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) minmax(130px, auto) 82px;
  gap: 12px;
  align-items: center;
  padding: 8px 10px;
  border-radius: 14px;
  background: var(--dt-panel-soft);
  border: 1.6px solid var(--dt-border);
}
.dt-mrow.is-cur { border-color: #38bdf8; }
.dt-mdate strong { font-size: 14px; font-weight: 850; text-transform: capitalize; }
.dt-mdate span { display: block; font-size: 11px; color: var(--dt-muted); }
.dt-mbar {
  height: 14px;
  border-radius: 999px;
  background: var(--dt-border);
  border: 1.5px solid var(--dt-ink);
  overflow: hidden;
}
.dt-mbar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #4ade80, #16a34a);
}
.dt-mkwh strong { display: block; font-size: 13.5px; font-weight: 850; font-variant-numeric: tabular-nums; }
.dt-mkwh span { display: block; font-size: 11px; color: var(--dt-muted); font-variant-numeric: tabular-nums; }
.dt-mnet { text-align: right; font-size: 14px; font-weight: 900; font-variant-numeric: tabular-nums; }
.dt-mnet.is-pos { color: var(--dt-good); }
.dt-mnet.is-neg { color: var(--dt-bad); }

.dt-mtotal {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  padding: 13px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.16), rgba(56, 189, 248, 0.14));
  border: 2px solid var(--dt-ink);
}
.dt-mtot-item span { display: block; font-size: 11.5px; color: var(--dt-muted); font-weight: 750; }
.dt-mtot-item strong { display: block; font-size: 16px; font-weight: 900; margin-top: 2px; }

/* ==================== DIALOGS & TOAST ==================== */
.dt-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.64);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
  z-index: 9999;
  padding: 16px;
}
.dt-modal-backdrop[hidden] { display: none; }

.dt-modal {
  width: min(420px, 100%);
  background: var(--dt-panel);
  border: 2.5px solid var(--dt-ink);
  border-radius: 24px;
  padding: 20px;
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.5);
}
.dt-modal h4 { margin: 0 0 6px; font-size: 18px; font-weight: 900; }
.dt-modal p { margin: 0 0 14px; font-size: 13px; color: var(--dt-muted); line-height: 1.4; }
.dt-modal-list { display: grid; gap: 8px; }
.dt-modal-opt {
  text-align: left;
  padding: 11px 14px;
  justify-content: space-between;
  width: 100%;
}
.dt-modal-opt small { font-weight: 600; color: var(--dt-muted); font-size: 11.5px; }
.dt-modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

.dt-toast {
  position: fixed;
  bottom: 22px;
  left: 50%;
  transform: translateX(-50%) translateY(16px);
  background: #0f172a;
  color: #f8fafc;
  border: 2px solid #38bdf8;
  border-radius: 999px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 800;
  box-shadow: 0 12px 30px rgba(2, 6, 23, 0.5);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
  z-index: 10000;
}
.dt-toast.is-show { opacity: 1; transform: translateX(-50%) translateY(0); }

/* ==================== KEYFRAMES ==================== */
@keyframes dtSpin { to { transform: rotate(360deg); } }
@keyframes dtFlow { to { stroke-dashoffset: -92; } }
@keyframes dtPlumeLeft { 0%, 100% { transform: translateX(0); opacity: 0.35; } 50% { transform: translateX(-8px); opacity: 0.95; } }
@keyframes dtPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.65; transform: scale(0.92); } }
@keyframes dtSnow { 0% { transform: translateY(-6px); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(28px); opacity: 0; } }
@keyframes dtBreeze { 0%, 100% { transform: translateX(-4px); opacity: 0.6; } 50% { transform: translateX(6px); opacity: 1; } }
@keyframes dtPlume { 0%, 100% { transform: translateX(0); opacity: 0.35; } 50% { transform: translateX(7px); opacity: 0.95; } }
@keyframes dtFlame { 0% { transform: scaleY(0.92) rotate(-2deg); } 100% { transform: scaleY(1.08) rotate(2deg); } }
@keyframes dtRipple { 0% { transform: scale(0.85); opacity: 0.9; } 100% { transform: scale(1.42); opacity: 0; } }
@keyframes dtBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }

/* Respect motion-rest and reduced-motion */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}
:host([data-motion-rest]) * { animation-play-state: paused !important; }

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1080px) {
  .dt-arena { grid-template-columns: 1fr; }
  .dt-stage { order: -1; }
  .dt-port-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .dt-col-head { grid-column: 1 / -1; }
  .dt-readbacks { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 980px) {
  .dt-hero-top { grid-template-columns: 1fr auto; }
  .dt-skyline-box { grid-column: 1 / -1; order: 3; }
  .dt-hero-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dt-ctrl-grid, .dt-dual-grid { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
  .dt-panel { padding: 14px; border-radius: 20px; }
  .dt-hero-top { grid-template-columns: 1fr; }
  .dt-hero-gauge { margin: 0 auto; }
  .dt-hero-kpis { grid-template-columns: 1fr 1fr; gap: 8px; }
  .dt-readbacks { grid-template-columns: 1fr 1fr; gap: 8px; }
  .dt-tcard-val { font-size: 23px; }
  .dt-kpi { padding: 10px; gap: 8px; }
  .dt-kpi-ico, .dt-kpi-ico svg { width: 26px; height: 26px; }
  .dt-kpi-body strong { font-size: 14.5px; }
  .dt-specials { grid-template-columns: 1fr; }
  .dt-mrow { grid-template-columns: 74px minmax(0, 1fr) 74px; }
  .dt-mbar { display: none; }
}
`;
