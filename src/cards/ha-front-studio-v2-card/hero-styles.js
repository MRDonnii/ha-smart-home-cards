// Styles for HA Front Hero V2 Card (standalone or inside HA Front Studio V2).
import { WEATHER_ICON_CSS } from "./weather-icons.js";

export const HERO_V2_CSS = `
  :host {
    display: block;
    position: relative;
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif));
    --v2-accent: #38bdf8;
    --v2-radius: 26px;
    --v2-glass: rgba(10, 16, 28, 0.30);
    --v2-glass-strong: rgba(8, 14, 26, 0.48);
    --v2-border: rgba(255, 255, 255, 0.16);
    --v2-ink: rgba(255, 255, 255, 0.97);
    --v2-ink-soft: rgba(255, 255, 255, 0.78);
    --v2-ink-mute: rgba(255, 255, 255, 0.62);
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }

  ha-card.hero-v2 {
    display: block;
    position: relative;
    overflow: hidden;
    border-radius: var(--v2-radius);
    border: 1px solid var(--v2-border);
    background: #0f172a;
    color: var(--v2-ink);
    box-shadow:
      0 20px 50px rgba(0, 0, 0, 0.36),
      inset 0 1px 0 rgba(255, 255, 255, 0.24);
    isolation: isolate;
    container-type: inline-size;
    transition: box-shadow 0.4s ease, border-color 0.4s ease;
  }
  ha-card.hero-v2.has-alert {
    border-color: color-mix(in srgb, var(--alert-tone, #f59e0b) 55%, rgba(255,255,255,0.22));
    box-shadow:
      0 20px 54px rgba(0, 0, 0, 0.40),
      0 0 0 1px color-mix(in srgb, var(--alert-tone, #f59e0b) 28%, transparent),
      inset 0 1px 0 rgba(255, 255, 255, 0.24);
  }

  /* Sky & Atmospheric Layers */
  .sky-bg {
    position: absolute;
    inset: 0;
    z-index: 0;
    transition: background 1.4s ease;
  }
  .sky-clouds,
  .sky-fx {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .sky-clouds { z-index: 1; opacity: 0.92; }
  .sky-fx { z-index: 2; }
  .sky-vignette {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    background:
      radial-gradient(120% 90% at 0% 0%, rgba(5, 10, 20, 0.34) 0%, transparent 58%),
      linear-gradient(180deg, rgba(6, 10, 20, 0.14) 0%, rgba(6, 10, 20, 0.06) 45%, rgba(6, 10, 20, 0.44) 100%);
  }

  /* Subtle roaming robot layer */
  .robot-runway {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    overflow: hidden;
  }
  .robot-roam {
    position: absolute;
    left: 0;
    top: 45%;
    color: rgba(255, 255, 255, 0.32);
    --mdc-icon-size: 22px;
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.35));
    animation: v2RoamX 26s linear infinite alternate, v2RoamY 17s ease-in-out infinite alternate;
  }
  @keyframes v2RoamX { from { left: 4%; } to { left: 92%; } }
  @keyframes v2RoamY { from { top: 24%; } to { top: 68%; } }

  /* Foreground content */
  .hero-inner {
    position: relative;
    z-index: 4;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px 20px 16px;
  }

  /* Top Command Bar — always visible on both Phone and PC */
  .top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .top-left,
  .top-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .glass-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 38px;
    padding: 0 12px;
    border-radius: 13px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: var(--v2-glass);
    backdrop-filter: blur(14px) saturate(140%);
    -webkit-backdrop-filter: blur(14px) saturate(140%);
    color: var(--v2-ink);
    font: inherit;
    font-size: 13px;
    font-weight: 650;
    letter-spacing: 0.01em;
    cursor: pointer;
    transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }
  .glass-btn ha-icon { --mdc-icon-size: 19px; flex: 0 0 auto; }
  .glass-btn:hover {
    background: rgba(255, 255, 255, 0.20);
    border-color: rgba(255, 255, 255, 0.34);
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
  }
  .glass-btn:active { transform: translateY(0) scale(0.97); }
  .glass-btn.menu-btn {
    padding: 0 13px 0 11px;
    background: rgba(15, 23, 42, 0.44);
    border-color: rgba(255, 255, 255, 0.24);
  }
  .glass-btn.icon-only {
    width: 38px;
    padding: 0;
    justify-content: center;
  }

  .upd-dot {
    position: absolute;
    top: -3px;
    right: -3px;
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: #ef4444;
    border: 2px solid rgba(15, 23, 42, 0.9);
    box-shadow: 0 0 10px rgba(239, 68, 68, 0.85);
    animation: v2PulseDot 2.2s ease-in-out infinite;
  }
  @keyframes v2PulseDot {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.22); opacity: 0.78; }
  }

  /* Mode & Insight Pills */
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: var(--v2-glass);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: var(--v2-ink);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    max-width: 100%;
    transition: background 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  }
  .pill:hover {
    background: rgba(255, 255, 255, 0.20);
    border-color: rgba(255, 255, 255, 0.30);
    transform: translateY(-1px);
  }
  .pill ha-icon { --mdc-icon-size: 15px; flex: 0 0 auto; }
  .pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill .mode-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #34d399;
    box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
    flex: 0 0 auto;
  }
  .pill.tone-warn {
    background: rgba(245, 158, 11, 0.26);
    border-color: rgba(251, 191, 36, 0.45);
  }
  .pill.tone-info {
    background: rgba(56, 189, 248, 0.22);
    border-color: rgba(125, 211, 252, 0.40);
  }
  .pill.tone-ok {
    background: rgba(16, 185, 129, 0.22);
    border-color: rgba(52, 211, 153, 0.36);
  }
  .pill.robot-pill {
    background: rgba(56, 189, 248, 0.26);
    border-color: rgba(125, 211, 252, 0.50);
  }
  .pill.robot-pill ha-icon { animation: wxFloat 2.4s ease-in-out infinite; }
  .pill.note-pill {
    background: rgba(168, 85, 247, 0.26);
    border-color: rgba(216, 180, 254, 0.42);
  }

  /* Main Hero Split: Clock + Weather */
  .hero-main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
    align-items: center;
    gap: 18px;
  }

  .clock-zone {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .greeting-line {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: var(--v2-ink-soft);
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.42);
    text-transform: none;
  }
  .clock-row {
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-wrap: wrap;
  }
  .clock-time {
    font-size: clamp(44px, 6.2cqi, 66px);
    font-weight: 800;
    line-height: 0.96;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
    color: var(--v2-ink);
    text-shadow: 0 4px 22px rgba(0, 0, 0, 0.42);
  }
  .clock-colon {
    display: inline-block;
    animation: v2Colon 2s ease-in-out infinite;
  }
  @keyframes v2Colon {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.36; }
  }
  .date-text {
    font-size: 15px;
    font-weight: 600;
    color: var(--v2-ink-soft);
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.42);
    text-transform: capitalize;
  }

  /* Weather Hero Module */
  .weather-zone {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 15px;
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: var(--v2-glass);
    backdrop-filter: blur(16px) saturate(145%);
    -webkit-backdrop-filter: blur(16px) saturate(145%);
    cursor: pointer;
    transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    min-width: 0;
  }
  .weather-zone:hover {
    background: rgba(12, 20, 36, 0.40);
    border-color: rgba(255, 255, 255, 0.28);
    transform: translateY(-1px);
  }
  .weather-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }
  .weather-primary {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .wx-icon-box {
    width: 62px;
    height: 62px;
    flex: 0 0 auto;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28));
  }
  .wx-temp-wrap {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .wx-temp-row {
    display: flex;
    align-items: flex-start;
    gap: 3px;
  }
  .wx-temp {
    font-size: clamp(32px, 4.4cqi, 44px);
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
  }
  .wx-unit {
    font-size: 16px;
    font-weight: 700;
    color: var(--v2-ink-soft);
    margin-top: 3px;
  }
  .wx-cond {
    font-size: 13.5px;
    font-weight: 700;
    color: var(--v2-ink);
    margin-top: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wx-feels {
    font-size: 11.5px;
    font-weight: 550;
    color: var(--v2-ink-mute);
  }

  /* Telemetry mini-grid */
  .wx-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    flex: 1 1 190px;
    min-width: 0;
  }
  .wx-metric {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 9px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.09);
    min-width: 0;
  }
  .wx-metric ha-icon {
    --mdc-icon-size: 15px;
    color: #bae6fd;
    flex: 0 0 auto;
  }
  .wx-metric-body {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.15;
  }
  .wx-metric-lbl {
    font-size: 10px;
    font-weight: 600;
    color: var(--v2-ink-mute);
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }
  .wx-metric-val {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--v2-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-variant-numeric: tabular-nums;
  }
  .wind-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 999px;
    background: rgba(56, 189, 248, 0.22);
    color: #bae6fd;
    font-size: 11px;
    font-weight: 800;
    flex: 0 0 auto;
    transition: transform 0.6s ease;
  }

  /* Media Alert Overlay inside Weather Zone (doorbell, driveway plate, person) */
  .media-banner {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px;
    border-radius: 14px;
    background: rgba(239, 68, 68, 0.22);
    border: 1px solid rgba(252, 165, 165, 0.45);
    animation: v2AlertGlow 2.4s ease-in-out infinite;
  }
  .media-thumb {
    width: 78px;
    height: 48px;
    border-radius: 10px;
    object-fit: cover;
    border: 1px solid rgba(255, 255, 255, 0.24);
    flex: 0 0 auto;
    background: rgba(0, 0, 0, 0.35);
  }
  .media-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .media-copy strong {
    font-size: 13px;
    font-weight: 750;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .media-copy span {
    font-size: 11.5px;
    color: var(--v2-ink-soft);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 6-Hour Forecast Strip */
  .hours-strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }
  .hour-cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 5px 4px;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.06);
    transition: background 0.18s ease;
  }
  .hour-cell.wet {
    background: rgba(56, 189, 248, 0.16);
    border: 1px solid rgba(125, 211, 252, 0.24);
  }
  .hour-t {
    font-size: 10.5px;
    font-weight: 650;
    color: var(--v2-ink-mute);
    font-variant-numeric: tabular-nums;
  }
  .hour-ic { width: 24px; height: 24px; }
  .hour-deg {
    font-size: 12.5px;
    font-weight: 750;
    color: var(--v2-ink);
    font-variant-numeric: tabular-nums;
  }
  .hour-rain {
    font-size: 9.5px;
    font-weight: 700;
    color: #7dd3fc;
    min-height: 12px;
    line-height: 12px;
  }

  /* Bottom Status Dock (Alerts + Next Line) */
  .hero-dock {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  .alert-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1 1 280px;
    min-width: 0;
    padding: 9px 13px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: var(--v2-glass-strong);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    cursor: pointer;
    transition: transform 0.18s ease, background 0.18s ease, border-color 0.2s ease;
  }
  .alert-bar:hover {
    transform: translateY(-1px);
    background: rgba(15, 23, 42, 0.58);
  }
  .alert-bar.active {
    background: color-mix(in srgb, var(--alert-tone, #f59e0b) 24%, rgba(10, 16, 28, 0.62));
    border-color: color-mix(in srgb, var(--alert-tone, #f59e0b) 58%, rgba(255, 255, 255, 0.2));
    animation: v2AlertGlow 2.8s ease-in-out infinite;
  }
  @keyframes v2AlertGlow {
    0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--alert-tone, #f59e0b) 0%, transparent); }
    50% { box-shadow: 0 0 20px color-mix(in srgb, var(--alert-tone, #f59e0b) 34%, transparent); }
  }
  .alert-ic {
    width: 32px;
    height: 32px;
    border-radius: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.12);
    color: var(--alert-tone, #34d399);
    font-size: 16px;
    flex: 0 0 auto;
  }
  .alert-ic ha-icon { --mdc-icon-size: 18px; }
  .alert-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    line-height: 1.2;
  }
  .alert-title {
    font-size: 13px;
    font-weight: 750;
    color: var(--v2-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .alert-sub {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--v2-ink-soft);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .alert-badge {
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    font-size: 11px;
    font-weight: 750;
    font-variant-numeric: tabular-nums;
    flex: 0 0 auto;
  }

  .next-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 14px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: var(--v2-glass);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: var(--v2-ink);
    font-size: 12.5px;
    font-weight: 650;
    cursor: pointer;
    max-width: 100%;
    min-width: 0;
    transition: transform 0.18s ease, background 0.18s ease;
  }
  .next-pill:hover {
    background: rgba(255, 255, 255, 0.18);
    transform: translateY(-1px);
  }
  .next-pill ha-icon {
    --mdc-icon-size: 16px;
    color: #7dd3fc;
    flex: 0 0 auto;
  }
  .next-pill.tone-save ha-icon { color: #34d399; }
  .next-pill.tone-warn ha-icon { color: #fbbf24; }
  .next-pill.tone-rain ha-icon { color: #38bdf8; }
  .next-pill span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Responsive adaptations (container queries + viewport fallback) */
  @container (max-width: 820px) {
    .hero-main {
      grid-template-columns: 1fr;
      gap: 12px;
    }
    .clock-row {
      justify-content: space-between;
      align-items: baseline;
    }
  }
  @container (max-width: 560px) {
    .hero-inner {
      padding: 13px 14px 14px;
      gap: 11px;
    }
    .top-bar { flex-wrap: nowrap; }
    .top-left, .top-right { flex-wrap: nowrap; }
    .glass-btn.menu-btn .btn-lbl { display: none; }
    .glass-btn.menu-btn { width: 38px; padding: 0; justify-content: center; }
    .glass-btn.quick-btn .btn-lbl { display: none; }
    .glass-btn.quick-btn { width: 38px; padding: 0; justify-content: center; }
    .clock-time { font-size: 40px; }
    .date-text { font-size: 13.5px; }
    .weather-zone { padding: 11px 12px; border-radius: 17px; }
    .wx-icon-box { width: 52px; height: 52px; }
    .wx-temp { font-size: 32px; }
    .wx-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); flex-basis: 100%; }
    .hours-strip {
      display: grid;
      grid-template-columns: repeat(6, minmax(48px, 1fr));
      overflow-x: auto;
      scrollbar-width: none;
      gap: 5px;
    }
    .hours-strip::-webkit-scrollbar { display: none; }
    .next-pill { width: 100%; }
  }
  @media (max-width: 820px) {
    .hero-main {
      grid-template-columns: 1fr;
      gap: 12px;
    }
    .clock-row {
      justify-content: space-between;
      align-items: baseline;
    }
  }
  @media (max-width: 560px) {
    .hero-inner {
      padding: 13px 14px 14px;
      gap: 11px;
    }
    .glass-btn.menu-btn .btn-lbl,
    .glass-btn.quick-btn .btn-lbl { display: none; }
    .glass-btn.menu-btn,
    .glass-btn.quick-btn { width: 38px; padding: 0; justify-content: center; }
    .clock-time { font-size: 40px; }
    .wx-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); flex-basis: 100%; }
    .next-pill { width: 100%; }
  }

  /* ==================== COMPACT ZERO-SCROLL HERO MODE ==================== */
  ha-card.hero-v2.is-compact {
    --v2-radius: 20px;
  }
  ha-card.hero-v2.is-compact .hero-inner {
    padding: 9px 14px 9px;
    gap: 7px;
  }
  ha-card.hero-v2.is-compact .top-bar {
    gap: 6px;
  }
  ha-card.hero-v2.is-compact .glass-btn {
    height: 30px;
    padding: 0 9px;
    border-radius: 10px;
    font-size: 11.5px;
    gap: 5px;
  }
  ha-card.hero-v2.is-compact .glass-btn ha-icon { --mdc-icon-size: 16px; }
  ha-card.hero-v2.is-compact .pill {
    height: 26px;
    padding: 0 9px;
    font-size: 11px;
  }
  ha-card.hero-v2.is-compact .hero-main {
    grid-template-columns: auto auto;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
  }
  ha-card.hero-v2.is-compact .greeting-line { display: none; }
  ha-card.hero-v2.is-compact .clock-row { flex-direction: column; gap: 1px; align-items: flex-start; }
  ha-card.hero-v2.is-compact .clock-time { font-size: 38px; line-height: 0.94; }
  ha-card.hero-v2.is-compact .date-text { font-size: 11.5px; }

  ha-card.hero-v2.is-compact .weather-zone {
    flex-direction: row;
    align-items: center;
    gap: 12px;
    padding: 6px 11px;
    border-radius: 15px;
  }
  ha-card.hero-v2.is-compact .weather-top {
    flex-wrap: nowrap;
    gap: 10px;
  }
  ha-card.hero-v2.is-compact .wx-icon-box { width: 42px; height: 42px; }
  ha-card.hero-v2.is-compact .wx-temp { font-size: 28px; }
  ha-card.hero-v2.is-compact .wx-unit { font-size: 12px; margin-top: 2px; }
  ha-card.hero-v2.is-compact .wx-cond { font-size: 11.5px; margin-top: 1px; }
  ha-card.hero-v2.is-compact .wx-feels { display: none; }
  ha-card.hero-v2.is-compact .wx-metrics {
    display: grid;
    grid-template-columns: repeat(2, auto);
    gap: 4px 7px;
    flex: 0 0 auto;
  }
  ha-card.hero-v2.is-compact .wx-metric {
    padding: 3px 7px;
    border-radius: 9px;
    gap: 5px;
  }
  ha-card.hero-v2.is-compact .wx-metric-lbl { display: none; }
  ha-card.hero-v2.is-compact .wx-metric-val { font-size: 11px; }
  ha-card.hero-v2.is-compact .hours-strip {
    border-top: 0;
    border-left: 1px solid rgba(255, 255, 255, 0.14);
    padding-top: 0;
    padding-left: 10px;
    gap: 4px;
  }
  ha-card.hero-v2.is-compact .hour-cell { padding: 3px 5px; border-radius: 9px; gap: 1px; }
  ha-card.hero-v2.is-compact .hour-t { font-size: 9px; }
  ha-card.hero-v2.is-compact .hour-ic { width: 18px; height: 18px; }
  ha-card.hero-v2.is-compact .hour-deg { font-size: 10.5px; }
  ha-card.hero-v2.is-compact .hour-rain { display: none; }

  ha-card.hero-v2.is-compact .hero-dock {
    padding-top: 0;
    gap: 6px;
  }
  ha-card.hero-v2.is-compact .alert-bar {
    padding: 5px 10px;
    border-radius: 12px;
    gap: 8px;
  }
  ha-card.hero-v2.is-compact .alert-ic { width: 24px; height: 24px; border-radius: 8px; }
  ha-card.hero-v2.is-compact .alert-ic ha-icon { --mdc-icon-size: 14px; }
  ha-card.hero-v2.is-compact .alert-title { font-size: 11.5px; }
  ha-card.hero-v2.is-compact .alert-sub { font-size: 10px; }
  ha-card.hero-v2.is-compact .next-pill {
    padding: 5px 10px;
    border-radius: 12px;
    font-size: 11px;
  }

  /* Ultra-sleek iPhone compact hero (~106px total height!) */
  @media (max-width: 680px) {
    ha-card.hero-v2.is-compact { --v2-radius: 17px; }
    ha-card.hero-v2.is-compact .hero-inner { padding: 8px 10px 8px; gap: 5px; }
    ha-card.hero-v2.is-compact .glass-btn.menu-btn,
    ha-card.hero-v2.is-compact .glass-btn.quick-btn { width: 30px; height: 30px; padding: 0; justify-content: center; }
    ha-card.hero-v2.is-compact .glass-btn .btn-lbl { display: none; }
    ha-card.hero-v2.is-compact .hero-main {
      grid-template-columns: auto minmax(0, 1fr);
      gap: 8px;
    }
    ha-card.hero-v2.is-compact .clock-time { font-size: 30px; }
    ha-card.hero-v2.is-compact .date-text { font-size: 10px; }
    ha-card.hero-v2.is-compact .weather-zone {
      padding: 5px 8px;
      border-radius: 12px;
      gap: 6px;
      justify-content: flex-end;
    }
    ha-card.hero-v2.is-compact .wx-icon-box { width: 32px; height: 32px; }
    ha-card.hero-v2.is-compact .wx-temp { font-size: 22px; }
    ha-card.hero-v2.is-compact .wx-unit { font-size: 10px; }
    ha-card.hero-v2.is-compact .wx-cond { font-size: 10px; }
    ha-card.hero-v2.is-compact .wx-metrics { display: none; }
    ha-card.hero-v2.is-compact .hours-strip { display: none !important; }
    ha-card.hero-v2.is-compact .hero-dock { flex-wrap: nowrap; }
    ha-card.hero-v2.is-compact .alert-bar { flex: 1 1 auto; min-width: 0; padding: 4px 8px; }
    ha-card.hero-v2.is-compact .alert-sub { display: none; }
    ha-card.hero-v2.is-compact .next-pill { width: auto; flex: 0 1 46%; padding: 4px 8px; font-size: 10px; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation: none !important;
      transition: none !important;
    }
  }

  ${WEATHER_ICON_CSS}
`;
