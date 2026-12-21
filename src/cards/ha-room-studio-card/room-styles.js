const SHARED_SCENE_CSS = `
/* Shared Live Diorama SVG Styles & Physics Animations */
.diorama-svg {
  display: block;
  width: 100%;
  height: 100%;
  --sc-wall-top: color-mix(in srgb, var(--ink) 4%, var(--surface));
  --sc-wall-bot: color-mix(in srgb, var(--ink) 8%, var(--surface));
  --sc-floor-top: color-mix(in srgb, var(--ink) 11%, var(--surface));
  --sc-floor-bot: color-mix(in srgb, var(--ink) 5%, var(--surface));
  --out-sky-top: #070d1e;
  --out-sky-bot: #122342;
  --ac-flow: #f59e0b;
}
.sc-line { stroke: rgba(255, 255, 255, 0.08); stroke-width: 0.8; }
.sc-grid { stroke: rgba(255, 255, 255, 0.045); stroke-width: 0.7; }
.sc-ceil-line { stroke: rgba(255, 255, 255, 0.06); stroke-width: 0.7; }
.sc-corner-line { stroke: rgba(255, 255, 255, 0.05); stroke-width: 0.7; }
.sc-skirt { fill: rgba(255, 255, 255, 0.04); }
.sc-spec-line { stroke: rgba(255, 255, 255, 0.22); stroke-width: 0.7; stroke-linecap: round; }
.sc-arch-stroke { stroke: rgba(255, 255, 255, 0.13); stroke-width: 0.75; }
.sc-furn { fill: color-mix(in srgb, var(--ink) 13%, var(--surface)); stroke: rgba(255, 255, 255, 0.12); stroke-width: 0.75; }
.sc-furn-hi { fill: color-mix(in srgb, var(--ink) 19%, var(--surface)); stroke: rgba(255, 255, 255, 0.15); stroke-width: 0.75; }
.sc-furn-dark { fill: color-mix(in srgb, var(--ink) 7%, var(--surface)); stroke: rgba(255, 255, 255, 0.14); stroke-width: 0.75; }
.sc-furn-stroke { stroke: rgba(203, 213, 225, 0.26); stroke-width: 1.8; stroke-linecap: round; }
.sc-pipe { stroke: rgba(203, 213, 225, 0.22); stroke-width: 4.5; }
.sc-firebox { fill: #050810; stroke: rgba(255, 255, 255, 0.11); stroke-width: 0.75; }
.sc-rad-aura, .sc-tv-ambi, .sc-fire-aura { opacity: 0; transition: opacity .6s ease; }
.is-heating .sc-rad-aura { opacity: 1; }
.is-media .sc-tv-ambi { opacity: 1; }
.is-fire .sc-fire-aura { opacity: 1; }

/* Volumetric Light Cone (driven by --level & --lrgb!) */
.sc-cord { stroke: color-mix(in srgb, var(--ink) 26%, transparent); stroke-width: 1.5; }
.sc-bulb { fill: color-mix(in srgb, var(--ink) 28%, transparent); transition: fill .4s, filter .4s; }
.sc-cone, .sc-pool { opacity: 0; transition: opacity .65s cubic-bezier(.16, 1, .3, 1); mix-blend-mode: screen; pointer-events: none; }
.is-ceiling-lit .sc-bulb { fill: rgb(var(--z-ceiling-rgb, var(--lrgb))); filter: drop-shadow(0 0 8px rgb(var(--z-ceiling-rgb, var(--lrgb)))); }
.is-ceiling-lit .sc-cone { opacity: calc(0.24 + var(--z-ceiling, var(--level, 0.5)) * 0.76); animation: scConeBreathe 6.5s ease-in-out infinite; }
.is-ceiling-lit .sc-pool { opacity: calc(0.20 + var(--z-ceiling, var(--level, 0.5)) * 0.76); }
.sc-ledstrip { stroke: color-mix(in srgb, var(--ink) 16%, transparent); stroke-width: 2.5; stroke-linecap: round; transition: stroke .4s, filter .4s, opacity .45s ease; }
.sc-mirror { stroke: rgba(255, 255, 255, 0.20); stroke-width: 1.3; transition: stroke .4s, filter .4s; }
.is-lit .sc-mirror { stroke: rgb(var(--lrgb)); filter: drop-shadow(0 0 10px rgba(var(--lrgb), .75)); }

/* Window Open Draft Animation (visible warm amber pane + flowing draft curves) */
.sc-win-frame { stroke: rgba(255, 255, 255, 0.14); stroke-width: 0.85; transition: stroke .4s; }
.sc-win-glass { transition: fill .4s, transform .6s cubic-bezier(.22, 1.2, .36, 1); transform-origin: 48px 48px; }
.sc-win-bar { stroke: rgba(255, 255, 255, 0.16); stroke-width: 0.8; }
.sc-draft { fill: none; stroke: #f2bd6b; stroke-width: 1.85; stroke-linecap: round; stroke-dasharray: 7 9; opacity: 0; }
.is-open .sc-win-frame { stroke: #f2a94b; filter: drop-shadow(0 0 6px rgba(242, 169, 75, 0.55)); }
.is-open .sc-win-pane { fill: rgba(242, 169, 75, 0.34); stroke: rgba(242, 185, 92, 0.85); stroke-width: 1.1; transform: scaleX(0.48) skewY(-12deg); }
.is-open .sc-draft { opacity: 0.96; animation: scDashFlow 1.25s linear infinite; }
.is-open .sc-draft.d2 { animation-delay: -0.6s; }

/* Garage Door Opens Upward */
.sc-gdoor-slats { transition: transform .9s cubic-bezier(.16, 1, .3, 1); }
.is-open .sc-gdoor-slats { transform: translateY(-48px); }

/* Garage Triple-Monitor Workstation + Overhead Speakers */
.sc-pc-screen { fill: #070b14; transition: fill .55s ease; }
.sc-pc-ui { opacity: 0; transition: opacity .55s ease; }
.sc-pc-glow, .sc-pc-desk-bounce { opacity: 0; mix-blend-mode: screen; transition: opacity .7s ease; pointer-events: none; }
.sc-spk-led { fill: rgba(148, 163, 184, 0.2); transition: fill .4s ease, filter .4s ease; }
.sc-kb-glow { transition: stroke .5s ease, filter .5s ease; }
.is-pc .sc-pc-screen { fill: #0d1628; filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.32)); }
.is-pc .sc-pc-ui { opacity: 1; }
.is-pc .sc-pc-glow { opacity: 0.72; transform-box: fill-box; transform-origin: center; animation: scAmbiBreathe 4.2s ease-in-out infinite; }
.is-pc .sc-pc-desk-bounce { opacity: 0.55; }
.is-pc .sc-spk-led { fill: #34d399; filter: drop-shadow(0 0 3px rgba(52, 211, 153, 0.9)); }
.is-pc .sc-kb-glow { stroke: rgba(56, 189, 248, 0.55); stroke-width: 0.6; filter: drop-shadow(0 0 3px rgba(56, 189, 248, 0.45)); }
.is-pc .sc-pc-spark { animation: scTvFlicker 3.6s ease-in-out infinite; }

/* Circadian Daylight Window Shafts, Rain Streaks & Outdoor Sky Phases */
.env-night { --win-sky-top: #070d1d; --win-sky-bot: #111b30; --sun-rgb: 148, 176, 224; --out-sky-top: #050b18; --out-sky-mid: #0d1d38; --out-sky-bot: #13294b; }
.env-dawn { --win-sky-top: #35476e; --win-sky-bot: #c28760; --sun-rgb: 245, 198, 138; --out-sky-top: #1c2c4a; --out-sky-mid: #536687; --out-sky-bot: #ba8564; }
.env-golden { --win-sky-top: #394168; --win-sky-bot: #cc8050; --sun-rgb: 244, 178, 112; --out-sky-top: #1a223e; --out-sky-mid: #5e4c68; --out-sky-bot: #c67d50; }
.env-day { --win-sky-top: #4b73a3; --win-sky-bot: #8fb4d6; --sun-rgb: 246, 232, 200; --out-sky-top: #264973; --out-sky-mid: #4e7cab; --out-sky-bot: #8ab0d4; }
.sc-sunshaft {
  opacity: calc(var(--daylight, 0) * 0.72);
  transform-origin: 46px 25px;
  transform: skewX(var(--sun-skew, 6deg));
  transition: opacity 1.2s ease, transform 1.2s ease;
  pointer-events: none;
}
.is-env-rain .sc-sunshaft { opacity: calc(var(--daylight, 0) * 0.16); }
.sc-win-rain line { stroke: rgba(186, 220, 248, 0.72); stroke-width: 1; stroke-linecap: round; opacity: 0; }
.is-env-rain .sc-win-rain line { opacity: 0.78; animation: scWinRain 1.25s linear infinite; }
.is-env-rain .sc-win-rain .wr2 { animation-delay: -0.35s; }
.is-env-rain .sc-win-rain .wr3 { animation-delay: -0.7s; }
.is-env-rain .sc-win-rain .wr4 { animation-delay: -1.0s; }

/* Zone-Reactive Architectural Lamps, Pendants & Ambient LED Strips (independent per-zone RGB!) */
.sc-zone-accent, .sc-zone-mirror, .sc-strip-wash, .sc-underbed-wash, .sc-pendant-cone, .sc-desk-cone {
  opacity: 0;
  mix-blend-mode: screen;
  transition: opacity .5s ease;
  pointer-events: none;
}
.sc-zone-underbed, .sc-zone-strip { opacity: 0.14; transition: opacity .45s ease, stroke .45s ease, filter .45s ease; }
.sc-panthella-dome { stroke: rgba(255, 255, 255, 0.16); stroke-width: 0.9; transition: fill .45s ease, stroke .45s ease, filter .45s ease; }
.sc-panthella-under { fill: rgba(226, 232, 240, 0.12); transition: fill .45s ease, filter .45s ease; }
.sc-pendant-bulb { fill: rgba(226, 232, 240, 0.16); transition: fill .45s ease, filter .45s ease; }
.sc-ph5-cord { stroke: rgba(226, 232, 240, 0.34); stroke-width: 0.9; }
.sc-ph5-shade { fill: #dfe6f0; stroke: rgba(15, 23, 42, 0.42); stroke-width: 0.5; transition: fill .45s ease, filter .45s ease; }
.sc-ph5-shade.upper { fill: #eef2f7; }
.sc-ph5-shade.main { fill: #f4f7fb; }
.sc-ph5-shade.mid { fill: #e4eaf3; }
.sc-ph5-shade.bot { fill: #d6dfec; }
.sc-ph5-slot { fill: rgba(15, 23, 42, 0.48); transition: fill .45s ease, filter .45s ease; }
.is-pendant-lit .sc-ph5-shade.main, .is-pendant-lit .sc-ph5-shade.mid {
  fill: color-mix(in srgb, #ffffff 88%, rgb(var(--z-pendant-rgb, var(--lrgb))));
}
.is-pendant-lit .sc-ph5-slot {
  fill: color-mix(in srgb, rgb(var(--z-pendant-rgb, var(--lrgb))) 78%, #ffffff);
  filter: drop-shadow(0 0 4px rgb(var(--z-pendant-rgb, var(--lrgb))));
}
.is-pendant-lit .sc-ph5 {
  filter: drop-shadow(0 2px 5px rgba(var(--z-pendant-rgb, var(--lrgb)), 0.28));
}

.is-accent-lit .sc-zone-accent { opacity: calc(0.48 + var(--z-accent, 0.5) * 0.52); }
.is-accent-lit .sc-desk-cone { opacity: calc(0.46 + var(--z-accent, 0.5) * 0.54); }
.is-accent-lit .sc-panthella-dome {
  fill: color-mix(in srgb, rgb(var(--z-accent-rgb, var(--lrgb))) 62%, #f8fafc);
  stroke: color-mix(in srgb, rgb(var(--z-accent-rgb, var(--lrgb))) 85%, #ffffff);
  filter: drop-shadow(0 0 calc(4px + var(--z-accent, 0.5) * 6px) rgb(var(--z-accent-rgb, var(--lrgb))));
}
.is-accent-lit .sc-panthella-under {
  fill: color-mix(in srgb, rgb(var(--z-accent-rgb, var(--lrgb))) 76%, #ffffff);
  filter: drop-shadow(0 0 5px rgb(var(--z-accent-rgb, var(--lrgb))));
}

.is-pendant-lit .sc-pendant-cone { opacity: calc(0.44 + var(--z-pendant, 0.5) * 0.56); }
.is-pendant-lit .sc-pendant-bulb {
  fill: color-mix(in srgb, rgb(var(--z-pendant-rgb, var(--lrgb))) 75%, #ffffff);
  filter: drop-shadow(0 0 calc(4px + var(--z-pendant, 0.5) * 5px) rgb(var(--z-pendant-rgb, var(--lrgb))));
}

.is-strip-lit .sc-ledstrip.sc-zone-strip {
  opacity: calc(0.55 + var(--z-strip, 0.5) * 0.45);
  stroke: rgb(var(--z-strip-rgb, var(--lrgb)));
  filter: drop-shadow(0 0 calc(4px + var(--z-strip, 0.5) * 5px) rgb(var(--z-strip-rgb, var(--lrgb))));
}
.is-strip-lit .sc-strip-wash { opacity: calc(0.48 + var(--z-strip, 0.5) * 0.52); }

.is-underbed-lit .sc-zone-underbed {
  opacity: calc(0.58 + var(--z-underbed, 0.5) * 0.42);
  stroke: rgb(var(--z-underbed-rgb, var(--lrgb)));
  filter: drop-shadow(0 0 calc(5px + var(--z-underbed, 0.5) * 6px) rgb(var(--z-underbed-rgb, var(--lrgb))));
}
.is-underbed-lit .sc-underbed-wash { opacity: calc(0.50 + var(--z-underbed, 0.5) * 0.50); }
.is-mirror-lit .sc-zone-mirror { opacity: calc(0.45 + var(--z-mirror, 0.5) * 0.50); }

/* Radiator Thermal Plumes (Proportional to Valve %) */
.sc-rad-aura { opacity: calc(var(--rad-power, 0) * 0.95); transition: opacity .5s ease; }
.sc-rad-body { stroke: rgba(255, 255, 255, 0.14); stroke-width: 0.85; transition: stroke .4s; }
.sc-rad-fin { stroke: rgba(203, 213, 225, 0.22); stroke-width: 1.4; stroke-linecap: round; transition: stroke .4s; }
.sc-rad-wave { fill: none; stroke-width: 1.85; stroke-linecap: round; opacity: 0; }
.is-heating .sc-rad-body { stroke: color-mix(in srgb, #e59555 calc(40% + var(--rad-power, 0.4) * 60%), rgba(255,255,255,0.16)); }
.is-heating .sc-rad-fin { stroke: #f0a76b; filter: drop-shadow(0 0 3px rgba(229, 149, 85, 0.7)); }
.is-heating .sc-rad-wave { opacity: calc(0.28 + var(--rad-power, 0.4) * 0.72); animation: scWaveRise 2.2s ease-in-out infinite; }
.is-heating .sc-rad-wave.w2 { animation-delay: -0.45s; }
.is-heating .sc-rad-wave.w3 { animation-delay: -0.9s; }
.is-heating .sc-rad-wave.w4 { animation-delay: -1.35s; }
.is-heating .sc-rad-wave.w5 { animation-delay: -1.8s; }

/* Understated Full-Width Fluid Underfloor Radiant Heating */
.sc-fh-pool, .sc-fh-aura, .sc-fh-bloom, .sc-fh-coil, .sc-fh-flow, .sc-fh-veil, .sc-fh-mote {
  opacity: 0;
  transition: opacity .85s ease;
  pointer-events: none;
}
.sc-fh-pool, .sc-fh-aura, .sc-fh-veil, .sc-fh-mote { mix-blend-mode: screen; }
.sc-fh-bloom { fill: none; stroke: rgba(235, 148, 78, 0.28); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
.sc-fh-coil { fill: none; stroke: rgba(229, 149, 85, 0.22); stroke-width: 1.45; stroke-linecap: round; stroke-linejoin: round; }
.sc-fh-flow { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.sc-fh-flow.f1 { stroke-width: 1.85; stroke-dasharray: 22 78; }
.sc-fh-flow.f2 { stroke-width: 1.25; stroke-dasharray: 12 88; }
.is-floor-heat .sc-fh-pool { opacity: calc(0.16 + var(--fh-power, 0.65) * 0.24); animation: scFhPoolBreathe 7.2s ease-in-out infinite; }
.is-floor-heat .sc-fh-aura { opacity: calc(0.16 + var(--fh-power, 0.65) * 0.26); transform-box: fill-box; transform-origin: center; animation: scFhAuraTide 9.4s ease-in-out infinite; }
.is-floor-heat .sc-fh-bloom { opacity: calc(0.10 + var(--fh-power, 0.65) * 0.16); animation: scFhPoolBreathe 6.8s ease-in-out infinite; }
.is-floor-heat .sc-fh-coil { opacity: calc(0.18 + var(--fh-power, 0.65) * 0.20); }
.is-floor-heat .sc-fh-flow.f1 { opacity: calc(0.24 + var(--fh-power, 0.65) * 0.28); animation: scFhLiquid 7.6s linear infinite; filter: drop-shadow(0 0 2.5px rgba(235, 152, 78, 0.45)); }
.is-floor-heat .sc-fh-flow.f2 { opacity: calc(0.16 + var(--fh-power, 0.65) * 0.20); animation: scFhLiquid 7.6s linear -3.8s infinite; filter: drop-shadow(0 0 2px rgba(245, 200, 130, 0.45)); }
.is-floor-heat .sc-fh-veil { opacity: calc(0.12 + var(--fh-power, 0.65) * 0.22); transform-box: fill-box; transform-origin: 50% 100%; }
.is-floor-heat .sc-fh-veil.v1 { animation: scFhVeil 8.6s ease-in-out infinite; }
.is-floor-heat .sc-fh-veil.v2 { animation: scFhVeil 10.8s ease-in-out -4.2s infinite reverse; }
.is-floor-heat .sc-fh-mote { opacity: calc(0.16 + var(--fh-power, 0.65) * 0.26); animation: scFhMote 6.8s ease-in-out infinite; }
.is-floor-heat .sc-fh-mote.m2 { animation-duration: 7.8s; animation-delay: -1.4s; }
.is-floor-heat .sc-fh-mote.m3 { animation-duration: 6.4s; animation-delay: -2.9s; }
.is-floor-heat .sc-fh-mote.m4 { animation-duration: 8.2s; animation-delay: -4.1s; }
.is-floor-heat .sc-fh-mote.m5 { animation-duration: 7.2s; animation-delay: -5.3s; }

/* Wall Heat Pump / AC Louver + Speed-Responsive Laminar Airflow */
.sc-ac-body { stroke: rgba(255, 255, 255, 0.16); stroke-width: 0.85; }
.sc-ac-led { fill: rgba(255, 255, 255, 0.15); }
.sc-ac-louver { stroke: color-mix(in srgb, var(--ink) 32%, transparent); stroke-width: 2.2; stroke-linecap: round; }
.sc-ac-air { fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-dasharray: 9 13; opacity: 0; }
.is-ac-heat { --ac-flow: #e59555; }
.is-ac-cool { --ac-flow: #7cb8d9; }
.ac-slow { --ac-dur: 1.75s; }
.ac-med { --ac-dur: 1.15s; }
.ac-fast { --ac-dur: 0.68s; }
.is-ac-heat .sc-ac-body, .is-ac-cool .sc-ac-body { stroke: var(--ac-flow); }
.is-ac-heat .sc-ac-led, .is-ac-cool .sc-ac-led { fill: var(--ac-flow); filter: drop-shadow(0 0 6px var(--ac-flow)); }
.is-ac-heat .sc-ac-louver, .is-ac-cool .sc-ac-louver { stroke: var(--ac-flow); animation: scLouverPulse 2.4s ease-in-out infinite; }
.is-ac-heat .sc-ac-air, .is-ac-cool .sc-ac-air { opacity: 0.92; animation: scDashFlow var(--ac-dur, 1.15s) linear infinite; }
.is-ac-heat .sc-ac-air.a2, .is-ac-cool .sc-ac-air.a2 { animation-delay: -0.25s; }
.is-ac-heat .sc-ac-air.a3, .is-ac-cool .sc-ac-air.a3 { animation-delay: -0.5s; }
.is-ac-heat .sc-ac-air.a4, .is-ac-cool .sc-ac-air.a4 { animation-delay: -0.75s; }
.is-ac-heat .sc-ac-air.a5, .is-ac-cool .sc-ac-air.a5 { animation-delay: -1.0s; }

/* TV / Gaming Screen Glow + Cinema Ambilight Wall Halo */
.sc-tv-ambi { opacity: 0; transition: opacity .6s ease; }
.is-media .sc-tv-ambi { opacity: 0.55; }
.is-tv-playing .sc-tv-ambi { opacity: 0.92; animation: scAmbiBreathe 3.8s ease-in-out infinite; }
.sc-tv-screen { fill: color-mix(in srgb, #000 56%, var(--surface)); transition: fill .4s, filter .4s; }
.sc-tv-dot { fill: var(--tv-color, #38bdf8); opacity: 0; }
.sc-tv-app { font-size: 6.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; fill: var(--tv-color, #7dd3fc); opacity: 0; }
.sc-tv-title { font-size: 7.4px; font-weight: 700; fill: #f8fafc; opacity: 0; }
.sc-tv-sub { font-size: 6.2px; font-weight: 500; fill: rgba(226, 232, 240, 0.78); opacity: 0; }
.is-media .sc-tv-screen {
  fill: color-mix(in srgb, var(--tv-color, #38bdf8) 22%, #070c18);
  stroke: color-mix(in srgb, var(--tv-color, #38bdf8) 65%, transparent);
  stroke-width: 1;
  filter: drop-shadow(0 0 12px color-mix(in srgb, var(--tv-color, #38bdf8) 55%, transparent));
}
.is-tv-playing .sc-tv-screen { animation: scTvFlicker 3.6s ease-in-out infinite; }
.is-media .sc-tv-dot { opacity: 1; animation: scTwinkle 1.6s ease-in-out infinite; }
.is-media .sc-tv-app, .is-media .sc-tv-title, .is-media .sc-tv-sub { opacity: 1; }

/* Wood-Burning Stove Flames & Living Hearth Floor Firelight */
.sc-fire-aura, .sc-hearth-wash { opacity: 0; transition: opacity .6s ease; pointer-events: none; }
.is-fire .sc-fire-aura { opacity: 0.9; animation: scHearthPulse 2.1s ease-in-out infinite; }
.is-fire .sc-hearth-wash { opacity: 0.62; animation: scHearthPulse 2.6s ease-in-out infinite reverse; }
.sc-flame { fill: #fb923c; opacity: 0; transform-origin: 258px 92px; }
.is-fire .sc-firebox { fill: rgba(249, 115, 22, 0.25); filter: drop-shadow(0 0 12px rgba(249, 115, 22, 0.8)); }
.is-fire .sc-flame { opacity: 0.95; animation: scFlameDance 0.9s ease-in-out infinite; }
.is-fire .sc-flame.f2 { fill: #fde047; animation-delay: -0.3s; }
.is-fire .sc-flame.f3 { fill: #ef4444; animation-delay: -0.6s; }

/* Appliances Rotating Drum (Washer / Dryer / Dishwasher) */
.sc-drum { fill: color-mix(in srgb, #000 35%, var(--surface)); stroke: color-mix(in srgb, var(--ink) 24%, transparent); stroke-width: 1.5; }
.sc-drum-spin { fill: none; stroke: #34d399; stroke-width: 2.2; stroke-linecap: round; opacity: 0; transform-box: fill-box; transform-origin: center; }
.is-appliance .sc-drum { stroke: #34d399; }
.is-appliance .sc-drum-spin { opacity: 1; animation: scSpin 1.1s linear infinite; }
.is-appliance .sc-drum-spin.rev { animation-direction: reverse; animation-duration: 1.5s; }

/* 3D Printer Printhead */
.sc-printhead { fill: #38bdf8; opacity: 0.35; }
.is-printer .sc-printhead { opacity: 1; filter: drop-shadow(0 0 6px #38bdf8); animation: scPrintMove 2.2s ease-in-out infinite; }

/* Ceiling Fan Rotation + Motion Disc + Speed-Reactive Downward Breeze */
.sc-cfan-blades { transform-origin: 0 0; }
.sc-cfan-blades.b2 { transform: translate(160px, 22px) scaleX(0.35); opacity: 0.72; }
.sc-cfan-blur { opacity: 0; mix-blend-mode: screen; transition: opacity .45s ease; pointer-events: none; }
.sc-cfan-led { fill: rgba(148, 163, 184, 0.22); transition: fill .35s ease, filter .35s ease; }
.sc-cfan-air { fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-dasharray: 8 12; opacity: 0; transition: opacity .45s ease; }
.is-fan { --ac-flow: #7cb8d9; --fan-dur: 0.9s; --fan-air-dur: 1.65s; }
.is-fan.fan-fast { --fan-dur: 0.44s; --fan-air-dur: 0.95s; }
.is-fan .sc-cfan-blades.b1 { animation: scFanSpin var(--fan-dur) linear infinite; }
.is-fan .sc-cfan-blades.b2 { animation: scFanSpin var(--fan-dur) linear calc(var(--fan-dur) * -0.5) infinite; opacity: 0.85; }
.is-fan .sc-cfan-blur { opacity: 0.48; animation: scAmbiBreathe 1.8s ease-in-out infinite; }
.is-fan.fan-fast .sc-cfan-blur { opacity: 0.72; }
.is-fan .sc-cfan-led { fill: #38bdf8; filter: drop-shadow(0 0 4px rgba(56, 189, 248, 0.9)); }
.is-fan .sc-cfan-air { opacity: 0.62; animation: scFanBreeze var(--fan-air-dur) linear infinite; }
.is-fan .sc-cfan-air.a2 { animation-delay: calc(var(--fan-air-dur) * -0.33); }
.is-fan .sc-cfan-air.a3 { animation-delay: calc(var(--fan-air-dur) * -0.66); }

/* Refined Music Playing Animations (Stereo Sonos Play:5 Gen 1 + Room-Wide Ambient Soundstage) */
.sc-sonos-driver { fill: rgba(255, 255, 255, 0.05); stroke: rgba(226, 232, 240, 0.12); stroke-width: 0.6; transition: fill .4s ease, stroke .4s ease; transform-box: fill-box; transform-origin: center; }
.sc-sonos-tweeter { fill: rgba(255, 255, 255, 0.08); transition: fill .4s ease; }
.sc-sonos-led { fill: rgba(226, 232, 240, 0.24); transition: fill .4s ease, filter .4s ease; }
.sc-sonos-aura, .sc-ma-aura { opacity: 0; mix-blend-mode: screen; transition: opacity .65s ease; pointer-events: none; transform-box: fill-box; transform-origin: center; }
.sc-srip { fill: none; stroke: var(--music-color, #d8b77a); stroke-width: 1.35; stroke-linecap: round; opacity: 0; transform-box: fill-box; transform-origin: center; pointer-events: none; }
.sc-mwave { fill: none; stroke-width: 1.65; stroke-linecap: round; stroke-dasharray: 42 18; opacity: 0; transition: opacity .6s ease; pointer-events: none; }
.sc-mwave.mw2 { stroke-width: 1.15; stroke-dasharray: 28 22; }
.sc-mpulse { fill: none; stroke-width: 1.1; opacity: 0; transform-box: fill-box; transform-origin: center; pointer-events: none; }
.sc-meq .eb { fill: var(--music-color, #d8b77a); opacity: 0; transform-box: fill-box; transform-origin: 50% 100%; transition: opacity .45s ease; }

.is-music .sc-sonos-led { fill: var(--music-color, #d8b77a); filter: drop-shadow(0 0 4px var(--music-color, #d8b77a)); }
.is-music .sc-sonos-driver { fill: color-mix(in srgb, var(--music-color, #d8b77a) 18%, #0e131d); stroke: color-mix(in srgb, var(--music-color, #d8b77a) 55%, transparent); animation: scWooferPulse 1.35s ease-in-out infinite; }
.is-music .sc-sonos-tweeter { fill: color-mix(in srgb, var(--music-color, #d8b77a) 45%, #f8fafc); }
.is-music .sc-sonos-aura { opacity: 0.85; animation: scMusicBreathe 3.2s ease-in-out infinite; }
.is-music .sc-sonos-aura.aR { animation-delay: -1.6s; }
.is-music .sc-ma-aura { opacity: 0.72; animation: scMusicBreathe 3.6s ease-in-out infinite; }
.is-music .sc-srip { animation: scSonosRipple 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
.is-music .sc-srip.r2 { animation-delay: -0.8s; stroke-width: 1.1; }
.is-music .sc-srip.r3 { animation-delay: -1.6s; stroke-width: 0.85; }
.is-music .sc-mwave.mw1 { opacity: 0.86; animation: scMusicFlow 3.4s linear infinite, scMusicSway 4.2s ease-in-out infinite; }
.is-music .sc-mwave.mw2 { opacity: 0.64; animation: scMusicFlowRev 4.4s linear infinite, scMusicSway 5.1s ease-in-out -1.5s infinite; }
.is-music .sc-mpulse.mp1 { animation: scMusicRing 3.2s cubic-bezier(0.18, 0.88, 0.32, 1) infinite; }
.is-music .sc-mpulse.mp2 { animation: scMusicRing 3.2s cubic-bezier(0.18, 0.88, 0.32, 1) -1.6s infinite; }
.is-music .sc-meq .eb { opacity: 0.82; animation: scEqDance 1.2s ease-in-out infinite; }
.is-music .sc-meq .b1 { animation-duration: 1.15s; animation-delay: -0.15s; }
.is-music .sc-meq .b2 { animation-duration: 0.92s; animation-delay: -0.55s; }
.is-music .sc-meq .b3 { animation-duration: 1.28s; animation-delay: -0.30s; }
.is-music .sc-meq .b4 { animation-duration: 0.98s; animation-delay: -0.75s; }
.is-music .sc-meq .b5 { animation-duration: 1.22s; animation-delay: -0.45s; }

/* Martin Logan Vista Electrostatic Floorstanding Speakers (Living Room) */
.sc-ml-panel { fill: rgba(15, 21, 33, 0.36); stroke: rgba(226, 232, 240, 0.14); stroke-width: 0.55; transition: fill .55s ease, stroke .55s ease, filter .55s ease; }
.sc-ml-stators line { stroke: rgba(226, 232, 240, 0.14); stroke-width: 0.6; transition: stroke .55s ease; }
.sc-ml-aura { opacity: 0; mix-blend-mode: screen; transition: opacity .65s ease; pointer-events: none; transform-box: fill-box; transform-origin: center; }
.sc-ml-wave { fill: none; stroke: var(--music-color, #d8b77a); stroke-width: 1.25; stroke-linecap: round; opacity: 0; transform-box: fill-box; transform-origin: center; pointer-events: none; }
.is-music .sc-ml-panel {
  fill: color-mix(in srgb, var(--music-color, #d8b77a) 18%, rgba(15, 21, 33, 0.42));
  stroke: color-mix(in srgb, var(--music-color, #d8b77a) 58%, transparent);
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--music-color, #d8b77a) 40%, transparent));
}
.is-music .sc-ml-stators line { stroke: color-mix(in srgb, var(--music-color, #d8b77a) 44%, rgba(255, 255, 255, 0.22)); }
.is-music .sc-ml-aura { opacity: 0.78; animation: scMusicBreathe 3.4s ease-in-out infinite; }
.is-music .sc-ml-aura.aR { animation-delay: -1.7s; }
.is-music .sc-ml-wave { animation: scSonosRipple 2.5s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
.is-music .sc-ml-wave.w2 { animation-delay: -0.82s; stroke-width: 1; }
.is-music .sc-ml-wave.w3 { animation-delay: -1.64s; stroke-width: 0.78; }

/* Robot Vacuum & Auto-Empty Dock (Utility Room) */
.sc-vac-dock-led { fill: rgba(52, 211, 153, 0.55); transition: fill .4s ease, filter .4s ease; }
.sc-vac-bot { transition: transform .7s cubic-bezier(0.22, 1, 0.36, 1); }
.sc-vac-glow { opacity: 0; mix-blend-mode: screen; transition: opacity .5s ease; pointer-events: none; }
.sc-vac-ring { fill: none; stroke: rgba(226, 232, 240, 0.16); stroke-width: 0.7; transition: stroke .4s ease; }
.sc-vac-lidar { fill: rgba(226, 232, 240, 0.35); transition: fill .4s ease, filter .4s ease; }
.sc-vac-scan { fill: none; stroke: #2dd4bf; stroke-width: 1.4; stroke-linecap: round; opacity: 0; }

.is-vac-cleaning .sc-vac-dock-led { fill: #2dd4bf; filter: drop-shadow(0 0 4px rgba(45, 212, 191, 0.85)); }
.is-vac-cleaning .sc-vac-bot { animation: scVacRoam 5.4s ease-in-out infinite; }
.is-vac-cleaning .sc-vac-glow { opacity: 0.85; --tv-color: #2dd4bf; }
.is-vac-cleaning .sc-vac-ring { stroke: #2dd4bf; filter: drop-shadow(0 0 4px rgba(45, 212, 191, 0.75)); }
.is-vac-cleaning .sc-vac-lidar { fill: #5eead4; filter: drop-shadow(0 0 5px #2dd4bf); animation: scTwinkle 1.1s ease-in-out infinite; }
.is-vac-cleaning .sc-vac-scan { opacity: 0.85; animation: scTwinkle 1.3s ease-in-out infinite; }

.is-vac-returning .sc-vac-dock-led { fill: #fbbf24; filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.85)); animation: scTwinkle 1.4s ease-in-out infinite; }
.is-vac-returning .sc-vac-bot { animation: scVacReturn 3.8s ease-in-out infinite; }
.is-vac-returning .sc-vac-ring { stroke: #fbbf24; }
.is-vac-returning .sc-vac-lidar { fill: #fde68a; }

.is-vac-error .sc-vac-dock-led, .is-vac-error .sc-vac-lidar { fill: #f87171; filter: drop-shadow(0 0 5px #ef4444); animation: scTwinkle 0.9s ease-in-out infinite; }
.is-vac-error .sc-vac-ring { stroke: #f87171; }

/* Wall-Mounted Network Patch Rack / Krydsfelt Activity LEDs */
.sc-rack-led { fill: #34d399; opacity: 0.72; animation: scTwinkle 2.1s ease-in-out infinite; }
.sc-rack-led.l2 { fill: #38bdf8; animation-duration: 1.5s; animation-delay: -0.6s; }
.sc-rack-led.l3 { fill: #34d399; animation-duration: 1.25s; animation-delay: -1.1s; }
.sc-rack-led.l4 { fill: #fbbf24; animation-duration: 2.6s; animation-delay: -0.3s; }

/* Anova Precision Combi Steam Oven (Utility Room Diorama + Popup Card) */
.sc-oven-glass { fill: #0c1018; stroke: rgba(226, 232, 240, 0.22); stroke-width: 0.8; transition: fill .5s ease, stroke .5s ease; }
.sc-oven-glow, .sc-oven-aura { opacity: 0; mix-blend-mode: screen; transition: opacity .6s ease; pointer-events: none; }
.sc-oven-coil { stroke: rgba(148, 163, 184, 0.22); stroke-width: 1.3; stroke-linecap: round; transition: stroke .5s ease, filter .5s ease; }
.sc-oven-led { fill: rgba(148, 163, 184, 0.28); transition: fill .4s ease, filter .4s ease; }
.sc-oven-fan { transform-box: fill-box; transform-origin: center; }
.sc-oven-steam path { fill: none; stroke: rgba(224, 242, 254, 0.62); stroke-width: 1.15; stroke-linecap: round; opacity: 0; transition: opacity .5s ease; }
.sc-oven-bub { fill: rgba(224, 242, 254, 0.78); opacity: 0; }
.is-oven-lamp .sc-oven-glass { fill: #251a0f; stroke: rgba(251, 191, 36, 0.42); }
.is-oven-lamp .sc-oven-glow { opacity: 0.46; }
.is-oven-hot .sc-oven-coil { stroke: rgba(245, 158, 11, 0.52); }
.is-oven-active .sc-oven-glass { fill: #2d180b; stroke: rgba(249, 115, 22, 0.72); }
.is-oven-active .sc-oven-glow { opacity: 0.88; animation: scAmbiBreathe 2.8s ease-in-out infinite; }
.is-oven-active .sc-oven-aura { opacity: 0.72; animation: scAmbiBreathe 3.2s ease-in-out infinite; }
.is-oven-active .sc-oven-coil { stroke: #fb923c; filter: drop-shadow(0 0 4px rgba(249, 115, 22, 0.95)); }
.is-oven-active .sc-oven-led { fill: #fb923c; filter: drop-shadow(0 0 4px #f97316); }
.is-oven-active .sc-oven-fan { animation: apSpin 1.1s linear infinite; }
.is-oven-steam .sc-oven-steam path { opacity: 0.72; animation: scWaveRise 2.4s ease-in-out infinite; }
.is-oven-steam .sc-oven-steam .os2 { animation-delay: -0.7s; }
.is-oven-steam .sc-oven-steam .os3 { animation-delay: -1.4s; }
.is-oven-steam .sc-oven-steam .os4 { animation-delay: -0.4s; }
.is-oven-steam .sc-oven-bub { opacity: 0.82; animation: scWaveRise 1.8s ease-in-out infinite; }
.is-oven-steam .sc-oven-bub.b2 { animation-delay: -0.8s; }
.is-oven-door .sc-oven-glass { stroke: #fbbf24; filter: drop-shadow(0 0 6px rgba(251, 191, 36, 0.55)); }
.ap-oven-visual svg { width: 100%; height: 100%; display: block; }

/* Bathroom Steam, Corner Spa Water, Mirror Up/Down Sconces & Rain Shower */
.sc-mirror-plain { stroke: rgba(255, 255, 255, 0.22); stroke-width: 1.15; }
.sc-sconce-up, .sc-sconce-dn, .sc-sconce-halo {
  opacity: 0;
  mix-blend-mode: screen;
  transform-box: fill-box;
  transition: opacity .55s ease, transform .65s cubic-bezier(.16, 1, .3, 1);
  pointer-events: none;
}
.sc-sconce-up { transform-origin: 50% 100%; transform: scaleY(0.35); }
.sc-sconce-dn { transform-origin: 50% 0%; transform: scaleY(0.35); }
.sc-sconce-bulb { fill: rgba(226, 232, 240, 0.16); transition: fill .45s ease, filter .45s ease; }
.is-mirror-lit .sc-sconce-up, .is-mirror-lit .sc-sconce-dn {
  opacity: calc(0.46 + var(--z-mirror, 0.5) * 0.54);
  transform: scaleY(calc(0.72 + var(--z-mirror, 0.5) * 0.30));
}
.is-mirror-lit .sc-sconce-up.core, .is-mirror-lit .sc-sconce-dn.core {
  opacity: calc(0.38 + var(--z-mirror, 0.5) * 0.52);
}
.is-mirror-lit .sc-sconce-halo {
  opacity: calc(0.35 + var(--z-mirror, 0.5) * 0.55);
}
.is-mirror-lit .sc-sconce-bulb {
  fill: color-mix(in srgb, rgb(var(--z-mirror-rgb, var(--lrgb))) 74%, #ffffff);
  filter: drop-shadow(0 0 calc(2.5px + var(--z-mirror, 0.5) * 4px) rgb(var(--z-mirror-rgb, var(--lrgb))));
}
.sc-spa-water { fill: rgba(21, 133, 171, 0.52); stroke: rgba(125, 211, 252, 0.42); stroke-width: 0.65; transition: fill .5s ease; }
.sc-spa-jet { fill: none; stroke: rgba(186, 230, 253, 0.36); stroke-width: 0.7; animation: scPoolShimmer 4.2s ease-in-out infinite; }
.sc-spa-jet.j2 { animation-delay: -1.6s; }
.sc-spa-light, .sc-spa-under { mix-blend-mode: screen; pointer-events: none; opacity: 0; transition: opacity .5s ease; }
.is-strip-lit .sc-spa .sc-spa-light { opacity: calc(0.42 + var(--z-strip, 0.5) * 0.58); }
.is-strip-lit .sc-spa .sc-spa-under { opacity: calc(0.55 + var(--z-strip, 0.5) * 0.45); }
.is-strip-lit .sc-spa .sc-ledstrip {
  opacity: calc(0.55 + var(--z-strip, 0.5) * 0.45);
  stroke: rgb(var(--z-strip-rgb, var(--lrgb)));
  filter: drop-shadow(0 0 7px rgb(var(--z-strip-rgb, var(--lrgb))));
}
.sc-shower-rain line { stroke: rgba(125, 211, 252, 0.58); stroke-width: 0.9; stroke-linecap: round; stroke-dasharray: 4 7; opacity: 0; transition: opacity .6s ease; }
.is-humid .sc-shower-rain line { opacity: 0.72; animation: scDashFlow 0.95s linear infinite; }
.is-humid .sc-shower-rain .sr2 { animation-delay: -0.25s; }
.is-humid .sc-shower-rain .sr3 { animation-delay: -0.5s; }
.is-humid .sc-shower-rain .sr4 { animation-delay: -0.75s; }
.sc-steam path { fill: none; stroke: rgba(148, 163, 184, 0.55); stroke-width: 2; stroke-linecap: round; opacity: 0; }
.is-humid .sc-steam path { opacity: 0.7; animation: scWaveRise 2.8s ease-in-out infinite; }
.is-humid .sc-steam .st2 { animation-delay: -0.9s; }
.is-humid .sc-steam .st3 { animation-delay: -1.8s; }

/* Presence Floor Radar */
.sc-radar { fill: none; stroke: #34d399; stroke-width: 1.3; opacity: 0; transform-box: fill-box; transform-origin: center; }
.sc-radar-core { fill: #34d399; opacity: 0; }
.is-occupied .sc-radar-core { opacity: 0.9; filter: drop-shadow(0 0 6px #34d399); }
.is-occupied .sc-radar { animation: scRadarPulse 2.8s cubic-bezier(.16, 1, .3, 1) infinite; }
.is-occupied .sc-radar.r2 { animation-delay: 1.4s; }

/* Outdoor Sky, Sun/Moon & Rain */
.sc-star { fill: #fef3c7; opacity: 0; transition: opacity .8s; }
.env-night .sc-star { opacity: 1; animation: scTwinkle 3.5s ease-in-out infinite; }
.sc-star.s2 { animation-delay: -1.1s; }
.sc-star.s3 { animation-delay: -2.2s; }
.sc-moon-orb { opacity: 0; transition: opacity .8s; }
.env-night .sc-moon-orb { opacity: 1; }
.sc-sun-orb { opacity: 0; transition: opacity .8s; }
.env-day .sc-sun-orb, .env-dawn .sc-sun-orb, .env-golden .sc-sun-orb { opacity: 0.92; }
.sc-cloud-fill { fill: rgba(226, 232, 240, 0.22); }
.sc-cloud.c1 { animation: scDrift 16s ease-in-out infinite; }
.sc-cloud.c2 { animation: scDrift 22s ease-in-out infinite reverse; }
.sc-ground { fill: #0d1726; }
.sc-out-win { fill: rgba(251, 191, 36, 0.55); filter: drop-shadow(0 0 5px rgba(251, 191, 36, 0.5)); }
.sc-out-lamp { opacity: 0; transition: opacity .6s; }
.is-lit .sc-out-lamp { opacity: calc(0.28 + var(--facade-level, var(--level, 0.5)) * 0.72); }

/* Outdoor Facade Up/Down Dimmer Lights (smoothly scales brightness with outdoor light level) */
.sc-fl-up, .sc-fl-dn {
  opacity: 0;
  mix-blend-mode: screen;
  transform-box: fill-box;
  transition: opacity .85s ease, transform .85s ease;
  pointer-events: none;
}
.sc-fl-up { transform-origin: 50% 100%; transform: scaleY(0.35); }
.sc-fl-dn { transform-origin: 50% 0%; transform: scaleY(0.35); }
.sc-fl-core { fill: rgba(255, 255, 255, 0.14); transition: fill .6s ease, filter .6s ease; }
.is-lit .sc-fl-up, .is-lit .sc-fl-dn {
  opacity: calc(0.22 + var(--facade-level, var(--level, 0.5)) * 0.78);
  transform: scaleY(calc(0.45 + var(--facade-level, var(--level, 0.5)) * 0.58));
}
.is-lit .sc-fl-core {
  fill: rgb(var(--lrgb));
  filter: drop-shadow(0 0 calc(2px + var(--facade-level, var(--level, 0.5)) * 4px) rgb(var(--lrgb)));
}

/* Outdoor Roofline Christmas String Lights */
.sc-xmas { opacity: 0; transition: opacity .7s ease; pointer-events: none; }
.sc-xmas-glow { fill: none; stroke: #fde68a; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; opacity: 0.28; filter: blur(1.4px); }
.sc-xl { fill: #fef08a; filter: drop-shadow(0 0 3px #f59e0b); transform-box: fill-box; transform-origin: center; }
.is-xmas .sc-xmas { opacity: 1; }
.is-xmas .sc-xl.xl1 { animation: scXmasTwinkle 2.6s ease-in-out infinite; }
.is-xmas .sc-xl.xl2 { fill: #fde68a; animation: scXmasTwinkle 3.1s ease-in-out -1.1s infinite; }
.is-xmas .sc-xl.xl3 { fill: #fffbeb; animation: scXmasTwinkle 2.2s ease-in-out -0.6s infinite; }

/* Outdoor Tesla Model 3 & Wallbox Charging */
.sc-ev { transition: opacity .65s ease, transform .8s cubic-bezier(0.22, 1, 0.36, 1); }
.is-ev-away .sc-ev { opacity: 0; transform: translateX(-28px); pointer-events: none; }
.sc-ev-wb-led { fill: rgba(148, 163, 184, 0.45); transition: fill .4s ease, filter .4s ease; }
.sc-ev-cable { fill: none; stroke: #1e293b; stroke-width: 1.5; stroke-linecap: round; opacity: 0; transition: opacity .5s ease; }
.sc-ev-cable-flow { fill: none; stroke: #4ade80; stroke-width: 1.2; stroke-linecap: round; stroke-dasharray: 4 10; opacity: 0; transition: opacity .5s ease; }
.sc-ev-chg-aura { opacity: 0; mix-blend-mode: screen; transition: opacity .6s ease; pointer-events: none; }
.sc-ev-port-led { fill: rgba(148, 163, 184, 0.25); opacity: 0; transition: opacity .4s ease, fill .4s ease; }
.is-ev-plugged .sc-ev-cable { opacity: 0.92; }
.is-ev-plugged .sc-ev-wb-led { fill: #38bdf8; filter: drop-shadow(0 0 3px #38bdf8); }
.is-ev-plugged .sc-ev-port-led { opacity: 0.9; fill: #38bdf8; }
.is-ev-charging .sc-ev-cable { opacity: 0.95; }
.is-ev-charging .sc-ev-cable-flow { opacity: 0.95; animation: scEvCableFlow 1.15s linear infinite; }
.is-ev-charging .sc-ev-chg-aura { opacity: 0.9; animation: scMusicBreathe 2.4s ease-in-out infinite; }
.is-ev-charging .sc-ev-wb-led, .is-ev-charging .sc-ev-port-led { opacity: 1; fill: #4ade80; filter: drop-shadow(0 0 4px #22c55e); animation: scTwinkle 1.4s ease-in-out infinite; }
.is-ev-climate .sc-ev-cabin { fill: rgba(251, 146, 60, 0.55); filter: drop-shadow(0 0 6px rgba(251, 146, 60, 0.6)); }

/* Outdoor Garden Swimming Pool */
.sc-pool-glow { opacity: 0.35; mix-blend-mode: screen; transition: opacity .6s ease; pointer-events: none; }
.is-lit .sc-pool-glow, .is-pool-pump .sc-pool-glow { opacity: 0.78; }
.sc-pool-wave { fill: none; stroke: rgba(186, 230, 253, 0.42); stroke-width: 0.95; stroke-linecap: round; animation: scPoolShimmer 4.8s ease-in-out infinite; }
.sc-pool-wave.pw2 { stroke: rgba(125, 211, 252, 0.34); animation-duration: 5.6s; animation-delay: -1.8s; }
.sc-pool-wave.pw3 { stroke: rgba(224, 242, 254, 0.32); animation-duration: 4.2s; animation-delay: -0.9s; }
.is-pool-pump .sc-pool-wave { stroke: rgba(186, 230, 253, 0.72); animation-duration: 2.2s; }
.sc-pool-steam path { fill: none; stroke: rgba(224, 242, 254, 0.52); stroke-width: 1.4; stroke-linecap: round; opacity: 0; }
.is-pool-heat .sc-pool-steam path { opacity: 0.65; animation: scWaveRise 3s ease-in-out infinite; }
.is-pool-heat .sc-pool-steam .ps2 { animation-delay: -1s; }
.is-pool-heat .sc-pool-steam .ps3 { animation-delay: -2s; }
.sc-rain line { stroke: #7dd3fc; stroke-width: 1.3; stroke-linecap: round; opacity: 0; }
.is-rain .sc-rain line, .is-env-rain .sc-rain line { opacity: 0.7; animation: scRainFall 1.1s linear infinite; }
.is-rain .sc-rain .r2, .is-env-rain .sc-rain .r2 { animation-delay: -0.3s; }
.is-rain .sc-rain .r3, .is-env-rain .sc-rain .r3 { animation-delay: -0.6s; }
.is-rain .sc-rain .r4, .is-env-rain .sc-rain .r4 { animation-delay: -0.85s; }

@keyframes scConeBreathe { 0%, 100% { filter: brightness(0.95); } 50% { filter: brightness(1.08); } }
@keyframes scDashFlow { to { stroke-dashoffset: -44; } }
@keyframes scFhLiquid { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }
@keyframes scFhPoolBreathe { 0%, 100% { filter: brightness(0.92); } 50% { filter: brightness(1.18); } }
@keyframes scFhAuraTide { 0%, 100% { transform: translateX(-8px) scale(0.96, 0.94); } 50% { transform: translateX(8px) scale(1.06, 1.08); } }
@keyframes scFhVeil {
  0% { transform: translateY(10px) translateX(-7px) scaleY(0.76); opacity: 0; }
  30% { opacity: 0.72; }
  65% { transform: translateY(-10px) translateX(6px) scaleY(1.12); opacity: 0.45; }
  100% { transform: translateY(-24px) translateX(-4px) scaleY(1.24); opacity: 0; }
}
@keyframes scFhMote {
  0% { transform: translate(0, 4px) scale(0.5); opacity: 0; }
  20% { opacity: 0.9; }
  55% { transform: translate(5px, -16px) scale(1.05); opacity: 0.65; }
  100% { transform: translate(-4px, -36px) scale(0.35); opacity: 0; }
}
@keyframes scWaveRise { 0% { transform: translateY(6px); opacity: 0; } 35% { opacity: 0.9; } 100% { transform: translateY(-15px); opacity: 0; } }
@keyframes scLouverPulse { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(2px); } }
@keyframes scTvFlicker { 0%, 100% { opacity: 0.86; } 50% { opacity: 1; } }
@keyframes scAmbiBreathe { 0%, 100% { opacity: 0.68; transform: scale(0.97); } 50% { opacity: 1; transform: scale(1.04); } }
@keyframes scHearthPulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.88; } }
@keyframes scWinRain { 0% { transform: translate(2px, -6px); opacity: 0; } 25% { opacity: 0.78; } 100% { transform: translate(-4px, 14px); opacity: 0; } }
@keyframes scTvBars { 0%, 100% { transform: scaleX(0.75); } 50% { transform: scaleX(1.1); } }
@keyframes scFlameDance { 0%, 100% { transform: scaleY(0.9) skewX(-3deg); } 50% { transform: scaleY(1.16) skewX(3deg); } }
@keyframes scSpin { to { transform: rotate(360deg); } }
@keyframes scPrintMove { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(14px); } }
@keyframes scFanSpin {
  0% { transform: translate(160px, 22px) scaleX(1); }
  50% { transform: translate(160px, 22px) scaleX(0.14); }
  100% { transform: translate(160px, 22px) scaleX(1); }
}
@keyframes scFanBreeze {
  0% { transform: translateY(-4px); stroke-dashoffset: 0; opacity: 0; }
  25% { opacity: 0.65; }
  85% { opacity: 0.45; }
  100% { transform: translateY(10px); stroke-dashoffset: -24; opacity: 0; }
}
@keyframes scWooferPulse {
  0%, 100% { transform: scale(1); opacity: 0.82; }
  45% { transform: scale(1.13); opacity: 1; }
  75% { transform: scale(0.96); opacity: 0.86; }
}
@keyframes scMusicBreathe {
  0%, 100% { transform: scale(0.92); opacity: 0.52; }
  50% { transform: scale(1.08); opacity: 0.92; }
}
@keyframes scSonosRipple {
  0% { transform: scale(0.72); opacity: 0; }
  22% { opacity: 0.85; }
  100% { transform: scale(1.38); opacity: 0; }
}
@keyframes scMusicFlow { from { stroke-dashoffset: 60; } to { stroke-dashoffset: 0; } }
@keyframes scMusicFlowRev { from { stroke-dashoffset: 0; } to { stroke-dashoffset: 50; } }
@keyframes scMusicSway {
  0%, 100% { transform: translateY(-1.2px); }
  50% { transform: translateY(1.4px); }
}
@keyframes scMusicRing {
  0% { transform: scale(0.45); opacity: 0; }
  24% { opacity: 0.55; }
  100% { transform: scale(2.35); opacity: 0; }
}
@keyframes scEqDance {
  0%, 100% { transform: scaleY(0.28); opacity: 0.55; }
  42% { transform: scaleY(1); opacity: 0.95; }
  72% { transform: scaleY(0.52); opacity: 0.72; }
}
@keyframes scVacRoam {
  0%, 100% { transform: translate(-8px, 6px); }
  30% { transform: translate(-34px, 11px); }
  65% { transform: translate(-20px, 14px); }
}
@keyframes scVacReturn {
  0% { transform: translate(-22px, 10px); }
  75%, 100% { transform: translate(0, 0); }
}
@keyframes scXmasTwinkle {
  0%, 100% { opacity: 0.52; transform: scale(0.88); }
  50% { opacity: 1; transform: scale(1.16); }
}
@keyframes scEvCableFlow { from { stroke-dashoffset: 14; } to { stroke-dashoffset: 0; } }
@keyframes scPoolShimmer {
  0%, 100% { transform: translateX(-2.5px); opacity: 0.34; }
  50% { transform: translateX(2.5px); opacity: 0.68; }
}
@keyframes scRadarPulse { 0% { transform: scale(0.35); opacity: 0.85; } 100% { transform: scale(1.7); opacity: 0; } }
@keyframes scTwinkle { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.95; } }
@keyframes scDrift { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(16px); } }
@keyframes scRainFall { 0% { transform: translate(0, -8px); opacity: 0; } 20% { opacity: 0.75; } 100% { transform: translate(-8px, 26px); opacity: 0; } }

/* Shared Scoped SVG Machine Animations (miniature dioramas + Hvidevarer Studio tab) */
:is(.sc-mini-slot, .ap-studio-visual) .drum-group { transform-origin: 76px 108px; }
:is(.sc-mini-slot, .ap-studio-visual) .drum-spin { animation: apSpin 3.0s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .drum-spin-fast { animation: apSpin 0.45s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .drum-spin-slow { animation: apSpin 7.0s ease-in-out infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .cabinet-vibe { transform-origin: 76px 95px; animation: apVibe 0.22s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .wave-front { animation: apWave 2.1s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .wave-back { animation: apWaveRev 3.0s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .b1 { animation: apBubble 1.9s ease-in infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .b2 { animation: apBubble 2.4s ease-in 0.5s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .b3 { animation: apBubble 2.1s ease-in 1.0s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .b4 { animation: apBubble 2.7s ease-in 0.25s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .air1 { stroke-dasharray: 28 22; animation: apFlow 1.35s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .air2 { stroke-dasharray: 32 22; animation: apFlow 1.15s linear 0.3s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .air3 { stroke-dasharray: 28 22; animation: apFlow 1.5s linear 0.6s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .spray-arm { transform-origin: 76px 141.5px; animation: apSprayRock 0.95s ease-in-out infinite alternate; }
:is(.sc-mini-slot, .ap-studio-visual) .jet1 { animation: apJet 0.7s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .jet2 { animation: apJet 0.85s linear 0.2s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .jet3 { animation: apJet 0.75s linear 0.4s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .st1 { stroke-dasharray: 36 28; animation: apFlow 2.5s linear infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .st2 { stroke-dasharray: 42 28; animation: apFlow 2.1s linear 0.4s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .st3 { stroke-dasharray: 34 28; animation: apFlow 2.7s linear 0.8s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .heat-pulse { animation: apPulse 2.2s ease-in-out infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .pulse-dot { animation: apPulse 1.6s ease-in-out infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .sp1 { transform-origin: 24px 26px; animation: apTwinkle 2.2s ease-in-out infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .sp2 { transform-origin: 128px 32px; animation: apTwinkle 2.6s ease-in-out 0.7s infinite; }
:is(.sc-mini-slot, .ap-studio-visual) .sp3 { transform-origin: 123px 147px; animation: apTwinkle 2.4s ease-in-out 1.3s infinite; }

@keyframes apSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes apVibe { 0%, 100% { transform: translate(0, 0); } 25% { transform: translate(0.7px, -0.4px); } 50% { transform: translate(-0.7px, 0.4px); } 75% { transform: translate(0.5px, 0.4px); } }
@keyframes apWave { from { transform: translateX(0); } to { transform: translateX(-40px); } }
@keyframes apWaveRev { from { transform: translateX(-36px); } to { transform: translateX(0); } }
@keyframes apBubble { 0% { transform: translateY(0) scale(0.7); opacity: 0; } 22% { opacity: 0.85; } 80% { opacity: 0.55; } 100% { transform: translateY(-34px) scale(1.18); opacity: 0; } }
@keyframes apFlow { from { stroke-dashoffset: 56; opacity: 0.35; } 50% { opacity: 0.95; } to { stroke-dashoffset: 0; opacity: 0.35; } }
@keyframes apSprayRock { from { transform: scaleX(0.78); } to { transform: scaleX(1.06); } }
@keyframes apJet { from { stroke-dashoffset: 0; } to { stroke-dashoffset: 26; } }
@keyframes apPulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes apTwinkle { 0%, 100% { opacity: 0.25; transform: scale(0.72); } 50% { opacity: 1; transform: scale(1.16); } }
`;

export const CARD_STYLE = `
:host {
  display: block;
  container: roomstudio / inline-size;
  contain: layout style;
  overflow-anchor: none;
  overflow-x: clip;
  color: var(--primary-text-color, #f4f2ed);
  font-family: var(--paper-font-body1_-_font-family, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  --cyan: var(--lux-accent, #d8b77a);
  --gold: #e6c88e;
  --ok: #5ec299;
  --heat: #e59555;
  --cool: #7cb8d9;
  --warn: #e2a94b;
  --bad: #d97373;
  --ink: var(--primary-text-color, #f4f2ed);
  --muted: var(--secondary-text-color, rgba(226, 224, 218, 0.62));
  --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #0f1117)));
  --hair: color-mix(in srgb, var(--ink) 10%, transparent);
  --glass: color-mix(in srgb, var(--ink) 3.5%, var(--surface));
  --ease: cubic-bezier(.16, 1, .3, 1);
  --spring: cubic-bezier(.22, 1.15, .36, 1);
}
* { box-sizing: border-box; }
${SHARED_SCENE_CSS}

.shell {
  position: relative;
  overflow: hidden;
  overflow-anchor: none;
  padding: 26px 26px 24px;
  border-radius: 26px;
  border: 1px solid var(--hair);
  background:
    radial-gradient(65% 42% at 8% -12%, color-mix(in srgb, var(--cyan) 9%, transparent), transparent 62%),
    radial-gradient(50% 36% at 94% -8%, color-mix(in srgb, var(--cool) 6%, transparent), transparent 58%),
    var(--surface);
  box-shadow: 0 28px 64px -32px rgba(0, 0, 0, 0.56), inset 0 1px 0 color-mix(in srgb, var(--ink) 8%, transparent);
}

/* Refined Executive Top Bar */
.top {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  margin-bottom: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--hair);
}
.head-left { min-width: 0; }
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--cyan);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.pulse-dot {
  position: relative;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ok);
}
.pulse-dot::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--ok);
  animation: rsPing 3.2s ease-out infinite;
}
h1 {
  margin: 6px 0 4px;
  font-size: clamp(25px, 2.5vw, 33px);
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.06;
}
.sub { color: var(--muted); font-size: 13px; font-weight: 450; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* Unified Instrument Bar (replaces scattered bubble buttons) */
.hud-strip {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 0;
  padding: 4px;
  border-radius: 16px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 3%, transparent);
}
.hud-pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 44px;
  padding: 0 13px 0 10px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink);
  font: inherit;
  cursor: default;
  transition: background .22s var(--ease), border-color .22s var(--ease), color .22s var(--ease);
}
.hud-pill + .hud-pill::before {
  content: "";
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 1px;
  background: var(--hair);
}
.hud-pill.sel::before, .hud-pill.sel + .hud-pill::before { opacity: 0; }
.hud-pill[data-filter] { cursor: pointer; }
.hud-pill[data-filter]:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); }
.hud-pill .hi {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--cyan) 12%, transparent);
  color: var(--cyan);
}
.hud-pill .hi ha-icon { --mdc-icon-size: 15px; }
.hud-pill b { display: block; font-size: 14.5px; font-weight: 650; line-height: 1.08; font-variant-numeric: tabular-nums; letter-spacing: -0.015em; }
.hud-pill small { display: block; font-size: 8.5px; font-weight: 700; letter-spacing: 0.11em; text-transform: uppercase; color: var(--muted); }
.hud-pill.zero { opacity: 0.45; }
.hud-pill.hot .hi { background: color-mix(in srgb, var(--warn) 16%, transparent); color: var(--warn); }
.hud-pill.hot b { color: var(--warn); }
.hud-pill.sel {
  border-color: color-mix(in srgb, var(--cyan) 55%, transparent);
  background: color-mix(in srgb, var(--cyan) 13%, transparent);
}
.hud-pill.sel .hi { background: var(--cyan); color: #111318; }

@keyframes rsDrain {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}

.alloff-btn {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 44px;
  margin-left: 6px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all .22s var(--ease);
}
.alloff-btn:hover { border-color: color-mix(in srgb, var(--cyan) 45%, var(--hair)); }
.alloff-btn.armed { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 15%, transparent); color: var(--bad); }
.alloff-btn.armed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: var(--bad);
  opacity: 0.9;
  transform-origin: left;
  animation: rsDrain 4000ms linear forwards;
  pointer-events: none;
}
.alloff-btn.hidden { display: none; }

/* Living Diorama Room Grid */
.grid {
  display: grid;
  grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr));
  gap: 16px;
  overflow-anchor: none;
}

.dcard {
  --lrgb: 255, 206, 134;
  --level: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: 20px;
  border: 1px solid var(--hair);
  background: var(--glass);
  box-shadow: 0 16px 38px -26px rgba(0, 0, 0, 0.52), inset 0 1px 0 color-mix(in srgb, var(--ink) 7%, transparent);
  overflow: hidden;
  overflow-anchor: none;
  contain: layout style paint;
  cursor: pointer;
  outline: none;
  transition: transform .3s var(--ease), border-color .3s, box-shadow .3s, opacity .3s, filter .3s;
  -webkit-tap-highlight-color: transparent;
}
.dcard::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(280px circle at var(--mx, 50%) var(--my, 0%), color-mix(in srgb, var(--ink) 7%, transparent), transparent 62%);
  opacity: 0;
  pointer-events: none;
  transition: opacity .35s;
}
@media (hover: hover) {
  .dcard:hover {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--cyan) 42%, var(--hair));
    box-shadow: 0 24px 48px -26px rgba(0, 0, 0, 0.65);
  }
  .dcard:hover::after { opacity: 1; }
}
.dcard.is-lit {
  border-color: color-mix(in srgb, rgb(var(--lrgb)) calc(18% + var(--level) * 20%), var(--hair));
}
/* Subtle Nordic Champagne Perimeter Presence Glow (calm, non-sci-fi) */
.dcard.is-occupied:not(.is-alarm):not(.is-open) {
  border-color: color-mix(in srgb, var(--cyan) 44%, var(--hair));
  box-shadow:
    0 16px 38px -24px rgba(0, 0, 0, 0.56),
    0 0 0 1px color-mix(in srgb, var(--cyan) 16%, transparent),
    0 0 26px -14px color-mix(in srgb, var(--cyan) 48%, transparent);
}
.dcard.is-open:not(.is-alarm) { border-color: color-mix(in srgb, var(--warn) 46%, var(--hair)); }
.dcard.is-alarm { border-color: color-mix(in srgb, var(--bad) 52%, var(--hair)); }
.grid[data-filter] .dcard:not(.match) { opacity: 0.2; filter: saturate(0.2); transform: scale(0.98); }

/* Stage Viewport (Architectural Room Scene) */
.stage {
  position: relative;
  flex: 0 0 auto;
  width: 100%;
  aspect-ratio: 320 / 148;
  overflow: hidden;
  contain: layout style paint;
  background: #10131a;
}
.stage::after {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(58% 64% at 96% 6%, rgba(8, 10, 15, 0.62), transparent 68%);
  pointer-events: none;
}
.stage .diorama-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
/* Unobstructed Gallery Diorama — Only Floating Temperature Readout in Top-Right */
.stage-overlay-top {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 3;
  display: flex;
  justify-content: flex-end;
  pointer-events: none;
}

/* Clean Floating Temperature Readout (no heavy dark box!) */
.stage-temp {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  color: #f6f4ef;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.75);
}
.stage-temp b {
  font-size: 24px;
  font-weight: 450;
  line-height: 0.96;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}
.stage-temp small {
  margin-top: 3px;
  font-size: 10px;
  font-weight: 600;
  color: rgba(244, 242, 237, 0.72);
  white-space: nowrap;
}

/* Clean Card Footer (Airy Hierarchy, No Nested Boxes) */
.foot {
  padding: 13px 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1 1 auto;
}
.foot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.foot-ident { min-width: 0; }
.fname {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.15;
}
.fname-txt {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.live-dot {
  display: none;
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
  background: var(--ok);
  animation: rsLiveDot 2.8s ease-out infinite;
}
.dcard.is-occupied .live-dot { display: inline-block; background: var(--ok); }
.dcard.is-open .live-dot { display: inline-block; background: var(--warn); }
.dcard.is-alarm .live-dot { display: inline-block; background: var(--bad); animation-duration: 1.4s; }
@keyframes rsLiveDot {
  0% { box-shadow: 0 0 0 0 currentColor; opacity: 1; }
  65% { box-shadow: 0 0 0 5px transparent; opacity: 0.9; }
  100% { box-shadow: 0 0 0 0 transparent; opacity: 1; }
}
.fsub {
  margin-top: 2px;
  font-size: 11.5px;
  font-weight: 450;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fsub.live { color: var(--ok); }
.fsub.warn { color: var(--warn); }
.fsub.danger { color: var(--bad); }
.fsub.heat { color: var(--heat); }
.fsub.cool { color: var(--cool); }

.foot-icons {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
}
.micro-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 23px;
  padding: 0 7px;
  border-radius: 7px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 3%, transparent);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.micro-tag ha-icon { --mdc-icon-size: 12px; }
.micro-tag.heat { color: var(--heat); border-color: color-mix(in srgb, var(--heat) 34%, transparent); }
.micro-tag.cool { color: var(--cool); border-color: color-mix(in srgb, var(--cool) 34%, transparent); }
.micro-tag.warn { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 38%, transparent); }
.micro-tag.danger { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 45%, transparent); background: color-mix(in srgb, var(--bad) 10%, transparent); }
.ncell.ok b { color: var(--ok); }
.ncell.danger b { color: var(--bad); }

/* Refined Now Playing Line + Clean Borderless Telemetry Strip */
.tv-now {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--tv-color, var(--cyan)) 9%, transparent);
  border-left: 2px solid var(--tv-color, var(--cyan));
  font-size: 11px;
  font-weight: 550;
  color: var(--ink);
  min-width: 0;
}
.tv-now.hide { display: none; }
.tv-now .tvdot { width: 5px; height: 5px; border-radius: 50%; flex: 0 0 5px; background: var(--tv-color, var(--cyan)); }
.tv-now .tveq { display: none; align-items: flex-end; gap: 1.5px; height: 10px; flex: 0 0 auto; }
.tv-now .tveq i { display: block; width: 2px; height: 100%; border-radius: 1px; background: var(--tv-color, #d8b77a); transform-origin: bottom; animation: scEqDance 1.05s ease-in-out infinite; }
.tv-now .tveq i:nth-child(1) { animation-duration: 1.05s; animation-delay: -0.1s; }
.tv-now .tveq i:nth-child(2) { animation-duration: 0.84s; animation-delay: -0.45s; }
.tv-now .tveq i:nth-child(3) { animation-duration: 1.18s; animation-delay: -0.25s; }
.tv-now .tveq i:nth-child(4) { animation-duration: 0.92s; animation-delay: -0.65s; }
.tv-now.is-music-bar .tvdot { display: none; }
.tv-now.is-music-bar .tveq { display: inline-flex; }
.tv-now .tvtxt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.nerd-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: 0;
  padding-top: 9px;
  border-top: 1px solid var(--hair);
}
.nerd-row:empty { display: none; }
.ncell {
  position: relative;
  min-width: 0;
  padding: 0 8px 6px 0;
}
.ncell + .ncell {
  padding-left: 10px;
  padding-right: 0;
  border-left: 1px solid var(--hair);
}
.ncell small { display: block; font-size: 8.5px; font-weight: 650; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.ncell b { display: block; margin-top: 2px; font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.ncell.heat b { color: var(--heat); }
.ncell.cool b { color: var(--cool); }
.ncell.warn b { color: var(--warn); }
.ncell .nbar { display: block; margin-top: 5px; height: 2px; border-radius: 99px; background: color-mix(in srgb, var(--ink) 9%, transparent); overflow: hidden; }
.ncell .nbar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--cyan), var(--heat)); transition: width .5s var(--ease); }

/* Refined Tactile Dimmer + AC Button */
.bar-row { display: flex; align-items: center; gap: 7px; margin-top: auto; }
.dimmer {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 3.5%, transparent);
  color: var(--ink);
  overflow: hidden;
  user-select: none;
  touch-action: pan-y;
  cursor: pointer;
  transition: border-color .25s, transform .18s var(--ease);
}
.dimmer.on { border-color: rgba(var(--lrgb), 0.45); background: rgba(var(--lrgb), 0.08); }
.dimmer.dragging { transform: scale(1.015); border-color: rgba(var(--lrgb), 0.8); }
.dimmer.armed {
  border-color: color-mix(in srgb, var(--warn) 78%, transparent);
  background: color-mix(in srgb, var(--warn) 16%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--warn) 24%, transparent);
}
.dimmer.armed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: var(--warn);
  transform-origin: left;
  animation: rsDrain 4000ms linear forwards;
  pointer-events: none;
  z-index: 2;
}
.dimmer-fill {
  position: absolute;
  inset: 0;
  width: calc(var(--level) * 100%);
  background: linear-gradient(90deg, rgba(var(--lrgb), 0.14), rgba(var(--lrgb), 0.36));
  opacity: 0;
  transition: width .3s var(--ease), opacity .25s;
  pointer-events: none;
}
.dimmer.dragging .dimmer-fill { transition: none; }
.dimmer.on .dimmer-fill { opacity: 1; }
.dimmer.armed .dimmer-fill { opacity: 0.12; }
.dimmer ha-icon, .dimmer .dl, .dimmer .dv { position: relative; z-index: 1; }
.dimmer ha-icon { --mdc-icon-size: 15px; flex: 0 0 auto; color: var(--muted); }
.dimmer.on ha-icon { color: rgb(var(--lrgb)); }
.dimmer.armed ha-icon { color: var(--warn); }
.dimmer .dl { font-size: 11.5px; font-weight: 600; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dimmer.armed .dl { color: var(--ink); font-weight: 700; }
.dimmer .dv { margin-left: auto; flex: 0 0 auto; font-size: 11.5px; font-weight: 650; font-variant-numeric: tabular-nums; color: var(--muted); }
.dimmer.on .dv { color: var(--ink); }
.dimmer.armed .dv { color: var(--warn); font-weight: 750; }

.qbtn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 10px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 3.5%, transparent);
  color: var(--muted);
  cursor: pointer;
  transition: all .2s var(--ease);
}
.qbtn ha-icon { --mdc-icon-size: 17px; }
.qbtn:hover { color: var(--ink); border-color: color-mix(in srgb, var(--cyan) 50%, var(--hair)); }
.qbtn:active { transform: scale(0.9); }
.qbtn.on { border-color: color-mix(in srgb, var(--cyan) 55%, transparent); background: color-mix(in srgb, var(--cyan) 15%, transparent); color: var(--cyan); }
.qbtn.on.heat { border-color: color-mix(in srgb, var(--heat) 60%, transparent); background: color-mix(in srgb, var(--heat) 16%, transparent); color: var(--heat); }

/* Responsive */
@container roomstudio (max-width: 1260px) { .grid { grid-template-columns: repeat(min(var(--cols, 4), 3), minmax(0, 1fr)); } }
@container roomstudio (max-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container roomstudio (max-width: 620px) {
  .shell { padding: 14px; border-radius: 22px; }
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .stage-temp b { font-size: 18px; }
  .foot { padding: 10px; gap: 8px; }
  .fname { font-size: 14.5px; }
  .micro-tag { display: none; }
  .dimmer .dl { display: none; }
  .hud-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; gap: 4px; }
  .hud-pill { padding: 0 8px; height: 42px; }
  .hud-pill + .hud-pill::before { display: none; }
  .alloff-btn { margin-left: 0; grid-column: 1 / -1; justify-content: center; }
}
@container roomstudio (max-width: 320px) { .grid { grid-template-columns: 1fr; } }
@keyframes rsPing { 0% { transform: scale(1); opacity: .75; } 80%, 100% { transform: scale(2.6); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
:host([data-paused]) *, :host([data-paused]) *::before, :host([data-paused]) *::after,
:host([data-edit-mode]) *, :host([data-edit-mode]) *::before, :host([data-edit-mode]) *::after { animation-play-state: paused !important; transition: none !important; }
`;

export const MODAL_STYLE = `
:host {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  overscroll-behavior: none;
  contain: strict;
  z-index: 9999;
  display: none;
  font-family: var(--paper-font-body1_-_font-family, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  color: var(--primary-text-color, #f4f2ed);
  --cyan: var(--lux-accent, #d8b77a);
  --gold: #e6c88e;
  --ok: #5ec299;
  --heat: #e59555;
  --cool: #7cb8d9;
  --warn: #e2a94b;
  --bad: #d97373;
  --ink: var(--primary-text-color, #f4f2ed);
  --muted: var(--secondary-text-color, rgba(226, 224, 218, 0.62));
  --surface: var(--card-background-color, #101218);
  --hair: color-mix(in srgb, var(--ink) 10%, transparent);
  --tile: color-mix(in srgb, var(--ink) 3.8%, transparent);
  --ease: cubic-bezier(.16, 1, .3, 1);
  --spring: cubic-bezier(.22, 1.15, .36, 1);
}
:host([open]) { display: block; }
* { box-sizing: border-box; }
${SHARED_SCENE_CSS}

.backdrop {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 18px;
  overscroll-behavior: none;
  touch-action: none;
  background: rgba(6, 7, 11, 0.72);
  backdrop-filter: blur(22px) saturate(1.2);
  -webkit-backdrop-filter: blur(22px) saturate(1.2);
  opacity: 0;
  transition: opacity .28s var(--ease);
}
:host([visible]) .backdrop { opacity: 1; }

.deck {
  --lrgb: 255, 206, 134;
  --level: 0;
  position: relative;
  width: min(980px, 100%);
  height: min(820px, 90dvh);
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  border-radius: 26px;
  border: 1px solid var(--hair);
  background: var(--surface);
  box-shadow: 0 42px 110px rgba(0, 0, 0, 0.72), inset 0 1px 0 color-mix(in srgb, var(--ink) 9%, transparent);
  overflow: hidden;
  overflow-anchor: none;
  transform: translateY(20px) scale(0.97);
  opacity: 0;
  transition: transform .36s var(--ease), opacity .26s var(--ease);
}
:host([visible]) .deck { transform: translateY(0) scale(1); opacity: 1; }
.deck.switching .deck-body { animation: rsSlide .28s var(--ease); }

.drag-handle {
  display: none;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 28px;
  padding: 10px 0 6px;
  flex: 0 0 auto;
  touch-action: none;
  user-select: none;
  cursor: grab;
}
.drag-handle::before {
  content: "";
  width: 44px;
  height: 4px;
  border-radius: 99px;
  background: color-mix(in srgb, var(--ink) 32%, transparent);
  transition: width .18s var(--ease), background .18s;
}
.drag-handle.dragging { cursor: grabbing; }
.drag-handle.dragging::before { width: 58px; background: var(--cyan); }

/* Slim Top Bar + Close */
.deck-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 16px;
  border-bottom: 1px solid var(--hair);
  flex: 0 0 auto;
}
.deck-crumb {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  min-width: 0;
}
.deck-crumb ha-icon { --mdc-icon-size: 15px; color: var(--gold); flex: 0 0 auto; }
.deck-crumb-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* Bottom Room Switcher Dock (full 6x2 grid on PC so every room is visible; thumb-friendly strip on mobile!) */
.deck-dock {
  flex: 0 0 auto;
  border-top: 1px solid var(--hair);
  background: color-mix(in srgb, var(--surface) 92%, black 8%);
  padding: 10px 16px;
}
.ribbon {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 6px;
  scrollbar-width: none;
}
.ribbon::-webkit-scrollbar { display: none; }
.rpill {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 10px;
  border-radius: 11px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  font-weight: 620;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: border-color .2s var(--ease), background .2s var(--ease), color .2s var(--ease), box-shadow .2s var(--ease);
}
.rpill span:not(.rdot) { overflow: hidden; text-overflow: ellipsis; }
.rpill ha-icon { --mdc-icon-size: 15px; flex: 0 0 auto; }
.rpill .rdot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); display: none; flex: 0 0 auto; }
.rpill.occ .rdot { display: inline-block; }
.rpill:hover { border-color: color-mix(in srgb, var(--ink) 26%, transparent); color: var(--ink); }
.rpill.active {
  border-color: color-mix(in srgb, var(--cyan) 64%, transparent);
  background: color-mix(in srgb, var(--cyan) 16%, transparent);
  color: var(--ink);
  box-shadow: 0 0 16px -6px color-mix(in srgb, var(--cyan) 55%, transparent);
}
.close-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 10px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  cursor: pointer;
}
.close-btn:hover { border-color: var(--cyan); }

/* Live Interactive Architectural Showcase at Top of Modal */
.hero-stage {
  position: relative;
  display: grid;
  grid-template-columns: 368px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  padding: 16px 20px;
  flex: 0 0 auto;
  contain: layout style;
  border-bottom: 1px solid var(--hair);
  background:
    radial-gradient(48% 120% at 18% 50%, rgba(var(--lrgb), calc(0.10 * var(--level, 0.25))), transparent 70%),
    radial-gradient(50% 90% at 92% 0%, color-mix(in srgb, var(--cyan) 7%, transparent), transparent 65%),
    var(--surface);
}
.hero-scene {
  position: relative;
  width: 100%;
  aspect-ratio: 320 / 148;
  border-radius: 16px;
  overflow: hidden;
  contain: layout style paint;
  border: 1px solid var(--hair);
  background: #10131a;
  box-shadow: 0 16px 36px -18px rgba(0, 0, 0, 0.65);
}
.hero-scene .diorama-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.hero-hud {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  color: var(--ink);
}
.hero-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.hero-title { min-width: 0; flex: 1; }
.hero-title h2 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.06; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hero-insight {
  margin-top: 5px;
  font-size: 12.5px;
  font-weight: 500;
  color: color-mix(in srgb, var(--ink) 86%, transparent);
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hero-sub {
  margin-top: 3px;
  font-size: 11px;
  color: var(--muted);
  line-height: 1.3;
  min-height: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-right { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; }
.hero-metric {
  text-align: right;
  padding: 7px 12px;
  border-radius: 14px;
  background: var(--tile);
  border: 1px solid var(--hair);
}
.hero-metric b { display: block; font-size: 30px; font-weight: 350; letter-spacing: -0.05em; line-height: 0.95; font-variant-numeric: tabular-nums; }
.hero-metric small { display: block; margin-top: 3px; font-size: 10.5px; color: var(--muted); }
.hm-ctrl {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--hair);
}
.hm-step {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 5%, transparent);
  color: var(--ink);
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: border-color .18s var(--ease), background .18s var(--ease), transform .12s var(--ease);
}
.hm-step:hover { border-color: color-mix(in srgb, var(--ink) 32%, transparent); background: color-mix(in srgb, var(--ink) 11%, transparent); }
.hm-step:active { transform: scale(0.92); }
.hm-target {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 680;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: border-color .18s var(--ease), background .18s var(--ease), color .18s var(--ease);
}
.hm-target ha-icon { --mdc-icon-size: 13px; color: var(--muted); }
.hm-target.switchable {
  border-color: color-mix(in srgb, var(--ink) 12%, transparent);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
}
.hm-target.switchable:hover { border-color: color-mix(in srgb, var(--gold) 55%, transparent); }
.hm-ctrl.heating .hm-target { color: var(--heat); }
.hm-ctrl.heating .hm-target ha-icon { color: var(--heat); }
.hm-ctrl.cooling .hm-target { color: var(--cyan); }
.hm-ctrl.cooling .hm-target ha-icon { color: var(--cyan); }
@keyframes rsDrain {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}
.master-btn {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 44px;
  padding: 0 14px;
  border-radius: 14px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition: all .22s var(--ease);
}
.master-btn.on { border-color: rgba(var(--lrgb), 0.85); background: rgba(var(--lrgb), 0.24); box-shadow: 0 0 24px -4px rgba(var(--lrgb), 0.6); }
.master-btn.armed {
  border-color: color-mix(in srgb, var(--warn) 82%, transparent);
  background: color-mix(in srgb, var(--warn) 18%, transparent);
  color: var(--ink);
  box-shadow: 0 0 18px -4px color-mix(in srgb, var(--warn) 55%, transparent);
}
.master-btn.armed ha-icon { color: var(--warn); }
.master-btn.armed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: var(--warn);
  transform-origin: left;
  animation: rsDrain 4000ms linear forwards;
  pointer-events: none;
}

.hero-pills {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: 6px;
  contain: layout style;
}
.hero-pills:empty { display: none; }
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-height: 32px;
  contain: layout style;
}
.hero-actions:empty { display: none; }
.ha-btn {
  position: relative;
  overflow: hidden;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 10px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  font-size: 11.5px;
  font-weight: 620;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color .2s var(--ease), background .2s var(--ease), color .2s var(--ease), box-shadow .2s var(--ease);
}
.ha-btn ha-icon { --mdc-icon-size: 14px; flex: 0 0 auto; }
.ha-btn:hover { border-color: color-mix(in srgb, var(--ink) 28%, transparent); }
.ha-btn.armed {
  border-color: color-mix(in srgb, var(--warn) 82%, transparent);
  background: color-mix(in srgb, var(--warn) 18%, transparent);
  color: var(--ink);
  box-shadow: 0 0 16px -4px color-mix(in srgb, var(--warn) 55%, transparent);
}
.ha-btn.armed ha-icon { color: var(--warn); }
.ha-btn.armed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: var(--warn);
  transform-origin: left;
  animation: rsDrain 4000ms linear forwards;
  pointer-events: none;
}
.ha-btn.needs-reset {
  border-color: color-mix(in srgb, var(--warn) 68%, transparent);
  background: color-mix(in srgb, var(--warn) 14%, transparent);
  color: var(--warn);
  box-shadow: 0 0 16px -6px color-mix(in srgb, var(--warn) 50%, transparent);
}
.ha-btn.just-done {
  border-color: color-mix(in srgb, var(--ok) 68%, transparent);
  background: color-mix(in srgb, var(--ok) 15%, transparent);
  color: var(--ok);
}
.ha-btn.pres-ok {
  border-color: color-mix(in srgb, var(--ok) 36%, transparent);
  background: color-mix(in srgb, var(--ok) 9%, transparent);
  color: color-mix(in srgb, var(--ok) 92%, var(--ink));
}
.ha-btn.pres-off {
  border-color: color-mix(in srgb, var(--bad) 65%, transparent);
  background: color-mix(in srgb, var(--bad) 15%, transparent);
  color: var(--bad);
  box-shadow: 0 0 16px -6px color-mix(in srgb, var(--bad) 50%, transparent);
}
.ha-btn .ha-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: 0 0 auto;
  animation: haPulse 2s ease-in-out infinite;
}
@keyframes haPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.8); }
}
.hpill {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-height: 40px;
  padding: 5px 8px;
  border-radius: 10px;
  background: var(--tile);
  border: 1px solid var(--hair);
  color: var(--ink);
}
.hplbl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hplbl ha-icon { --mdc-icon-size: 12px; color: var(--cyan); flex: 0 0 auto; }
.hptxt {
  font-size: 11.5px;
  font-weight: 660;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--ink);
}
.hpill.heat { border-color: color-mix(in srgb, var(--heat) 36%, var(--hair)); }
.hpill.heat .hplbl ha-icon { color: var(--heat); }
.hpill.ok { border-color: color-mix(in srgb, var(--ok) 36%, var(--hair)); }
.hpill.ok .hplbl ha-icon { color: var(--ok); }
.hpill.warn { border-color: color-mix(in srgb, var(--warn) 55%, transparent); }
.hpill.warn .hplbl ha-icon, .hpill.warn .hptxt { color: var(--warn); }
.hpill.tv { border-color: color-mix(in srgb, var(--tv-color, var(--cyan)) 55%, transparent); }
.hpill.tv .hplbl ha-icon { color: var(--tv-color, var(--cyan)); }

/* Animated Command Tabs */
.tabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 20px;
  border-bottom: 1px solid var(--hair);
  flex: 0 0 auto;
}
.tabs { display: flex; gap: 18px; overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab {
  position: relative;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 13px 2px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
  font-weight: 650;
  cursor: pointer;
  white-space: nowrap;
  transition: color .2s;
}
.tab ha-icon { --mdc-icon-size: 16px; }
.tab:hover { color: var(--ink); }
.tab.active { color: var(--cyan); }
.tab.active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: var(--cyan);
}
.tbadge { padding: 1px 6px; border-radius: 99px; font-size: 10px; font-weight: 700; background: color-mix(in srgb, var(--cyan) 20%, transparent); color: var(--cyan); }
.tbadge.warn { background: color-mix(in srgb, var(--warn) 24%, transparent); color: var(--warn); }

.nav-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 99px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}
.nav-chip:hover { border-color: var(--cyan); color: var(--cyan); }
.nav-chip ha-icon { --mdc-icon-size: 14px; }

/* Scrollable Nerdy Engineering Workspace */
.deck-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-anchor: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  padding: 20px 22px 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  overscroll-behavior: contain;
}
.deck-body > * {
  flex: 0 0 auto;
  min-width: 0;
  max-width: 100%;
}
.sec-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin: 0 0 10px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--muted);
}
.sec-title span:last-child { color: var(--cyan); }

/* Animated Thermal Flow Conduit Diagram */
.panel {
  flex: 0 0 auto;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: clip;
  padding: 16px;
  border-radius: 20px;
  border: 1px solid var(--hair);
  background: var(--tile);
}
.tflow-svg { width: 100%; height: 116px; display: block; }
.tf-box { fill: color-mix(in srgb, var(--ink) 4%, var(--surface)); stroke: var(--hair); stroke-width: 1.2; }
.tf-node.on .tf-box { stroke: color-mix(in srgb, var(--heat) 55%, transparent); }
.tf-node.core.on .tf-box { stroke: color-mix(in srgb, var(--cyan) 55%, transparent); }
.tf-lbl { font-size: 9px; font-weight: 750; letter-spacing: 0.14em; fill: var(--muted); }
.tf-val { font-size: 12px; font-weight: 700; fill: var(--ink); }
.tf-big { font-size: 23px; font-weight: 350; fill: var(--ink); }
.tf-sub { font-size: 10px; fill: var(--muted); }
.tf-pipe { fill: none; stroke: var(--hair); stroke-width: 2.5; }
.tf-pipe.active { stroke: color-mix(in srgb, var(--ink) 16%, transparent); }
.tf-pulse { fill: none; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 10 18; animation: scDashFlow 1.1s linear infinite; }
.tf-pulse.heat { stroke: var(--heat); filter: drop-shadow(0 0 6px var(--heat)); }
.tf-pulse.cool { stroke: var(--cool); filter: drop-shadow(0 0 6px var(--cool)); }

/* AC Wind-Tunnel Stage */
.ac-stage {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  padding: 18px;
  border-radius: 22px;
  border: 1px solid color-mix(in srgb, var(--cyan) 24%, var(--hair));
  background: radial-gradient(65% 80% at 18% 30%, rgba(56, 189, 248, 0.10), transparent 72%), var(--tile);
}
.ac-stage.tone-heat { border-color: color-mix(in srgb, var(--heat) 44%, var(--hair)); background: radial-gradient(65% 80% at 18% 30%, rgba(251, 146, 60, 0.15), transparent 72%), var(--tile); }
.ac-tunnel { --ac-c: var(--cyan); position: relative; width: 210px; height: 132px; margin: 0 auto; }
.ac-tunnel.tone-heat { --ac-c: var(--heat); }
.ac-tunnel.off { --ac-c: var(--muted); }
.ac-unit {
  position: relative;
  width: 210px;
  height: 70px;
  border-radius: 14px 14px 20px 20px;
  border: 1.5px solid color-mix(in srgb, var(--ac-c) 45%, var(--hair));
  background: linear-gradient(168deg, color-mix(in srgb, var(--ink) 13%, var(--surface)), color-mix(in srgb, #000 28%, var(--surface)));
  box-shadow: 0 18px 34px -14px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  overflow: hidden;
}
.ac-unit-gloss { position: absolute; inset: 0; background: linear-gradient(115deg, transparent 20%, rgba(255, 255, 255, 0.1) 46%, transparent 64%); }
.ac-unit-tag { position: absolute; left: 14px; top: 12px; font-size: 7.5px; font-weight: 800; letter-spacing: 0.2em; color: var(--muted); }
.ac-unit-led { position: absolute; right: 14px; top: 10px; font-size: 14px; font-weight: 800; color: var(--ac-c); text-shadow: 0 0 12px var(--ac-c); font-variant-numeric: tabular-nums; }
.ac-unit-slats { position: absolute; left: 14px; right: 14px; bottom: 16px; display: flex; gap: 4px; }
.ac-unit-slats i { flex: 1; height: 2px; border-radius: 2px; background: color-mix(in srgb, var(--ac-c) 45%, transparent); }
.ac-unit-flap { position: absolute; left: 16px; right: 16px; bottom: 6px; height: 4px; border-radius: 4px; background: var(--ac-c); opacity: 0.25; }
.ac-tunnel.active .ac-unit-flap { opacity: 0.95; box-shadow: 0 2px 12px var(--ac-c); animation: acFlap 3s ease-in-out infinite; }
.ac-jets { position: relative; height: 58px; width: 196px; margin: 2px auto 0; overflow: hidden; }
.ac-jets span {
  display: none;
  position: absolute;
  top: 0;
  width: 2.2px;
  height: 30px;
  border-radius: 99px;
  background: linear-gradient(180deg, var(--ac-c), transparent);
  animation: acJet 1.6s ease-out infinite;
}
.ac-tunnel.active .ac-jets span { display: block; }
.ac-tunnel.fast .ac-jets span { animation-duration: 0.95s; }
.ac-tunnel.slow .ac-jets span { animation-duration: 2.4s; }
.ac-jets .j1 { left: 10%; } .ac-jets .j2 { left: 23%; animation-delay: -0.3s; height: 36px; }
.ac-jets .j3 { left: 37%; animation-delay: -0.6s; height: 40px; } .ac-jets .j4 { left: 50%; animation-delay: -0.9s; height: 42px; }
.ac-jets .j5 { left: 63%; animation-delay: -1.2s; height: 38px; } .ac-jets .j6 { left: 77%; animation-delay: -0.45s; height: 34px; }
.ac-jets .j7 { left: 90%; animation-delay: -0.75s; }

/* Controls, Modes, KPIs, Lights, Dial, Charts */
.ac-sp-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ac-sp-val { font-size: 38px; font-weight: 350; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.ac-sp-meta { font-size: 11.5px; color: var(--muted); }
.ac-modes, .profiles { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 35px;
  padding: 0 12px;
  border-radius: 11px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s var(--ease);
}
.pill-btn ha-icon { --mdc-icon-size: 15px; color: var(--muted); }
.pill-btn:hover { border-color: color-mix(in srgb, var(--cyan) 50%, var(--hair)); }
.pill-btn.active { border-color: var(--cyan); background: color-mix(in srgb, var(--cyan) 18%, transparent); color: var(--ink); }
.pill-btn.active ha-icon { color: var(--cyan); }
.pill-btn.active.heat { border-color: var(--heat); background: color-mix(in srgb, var(--heat) 18%, transparent); color: var(--heat); }
.pill-btn.active.heat ha-icon { color: var(--heat); }

.kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 9px; }
.kpi-card { min-width: 0; padding: 11px 12px; border-radius: 15px; border: 1px solid var(--hair); background: var(--tile); }
.kpi-card small { display: block; font-size: 9.5px; font-weight: 750; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); overflow-wrap: anywhere; }
.kpi-card b { display: block; margin-top: 4px; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
.kpi-card .ksub { margin-top: 2px; font-size: 10.5px; color: var(--muted); }

.bar-track { height: 6px; border-radius: 99px; background: color-mix(in srgb, var(--ink) 10%, transparent); overflow: hidden; margin-top: 8px; }
.bar-fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--cyan), var(--heat)); transition: width .5s var(--ease); }
.bar-fill.ok { background: linear-gradient(90deg, var(--ok), var(--cyan)); }
.bar-fill.danger { background: var(--bad); }

.lights-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; align-items: start; }
.lrow {
  --rgb: 255, 206, 134;
  --pct: 0;
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 58px;
  padding: 9px 11px;
  border-radius: 16px;
  border: 1px solid var(--hair);
  background: var(--tile);
  overflow: hidden;
  user-select: none;
  touch-action: pan-y;
}
.lrow.on { border-color: rgba(var(--rgb), 0.62); background: rgba(var(--rgb), 0.10); }
.lrow-fill { position: absolute; inset: 0; width: calc(var(--pct) * 1%); background: linear-gradient(90deg, rgba(var(--rgb), 0.18), rgba(var(--rgb), 0.46)); opacity: 0; pointer-events: none; transition: width .22s var(--ease), opacity .25s; }
.lrow.dragging .lrow-fill { transition: none; }
.lrow.on .lrow-fill { opacity: 1; }
.lrow-toggle { position: relative; z-index: 2; display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px; border-radius: 11px; border: 1px solid var(--hair); background: color-mix(in srgb, var(--surface) 78%, transparent); color: var(--muted); cursor: pointer; }
.lrow.on .lrow-toggle { border-color: rgba(var(--rgb), 0.78); color: rgb(var(--rgb)); box-shadow: 0 0 14px rgba(var(--rgb), 0.5); }
.lrow-info { position: relative; z-index: 2; min-width: 0; flex: 1; pointer-events: none; }
.lrow-name { font-size: 13px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lrow-state { margin-top: 2px; font-size: 11px; color: var(--muted); font-weight: 600; }
.lrow.on .lrow-state { color: color-mix(in srgb, rgb(var(--rgb)) 65%, var(--ink)); }
.lrow-more { position: relative; z-index: 2; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; border: 0; background: transparent; color: var(--muted); cursor: pointer; transition: all .2s; }
.lrow-more:hover, .lrow-more.open { background: color-mix(in srgb, var(--cyan) 16%, transparent); color: var(--cyan); }

/* Inline Color Temperature & Nordic Mood Studio Drawer inside Popup */
.lrow-wrap { display: flex; flex-direction: column; gap: 6px; }
.lrow-studio {
  display: none;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 2.5%, var(--surface));
}
.lrow-studio.open { display: flex; }
.ls-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.ls-lbl { font-size: 9.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.ls-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.ls-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all .18s var(--ease);
}
.ls-chip:hover { border-color: color-mix(in srgb, var(--cyan) 55%, var(--hair)); }
.ls-chip.active { border-color: var(--cyan); background: color-mix(in srgb, var(--cyan) 18%, transparent); }
.ls-swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.24);
  background: rgb(var(--sw));
  cursor: pointer;
  transition: transform .18s var(--ease), border-color .18s;
}
.ls-swatch:hover { transform: scale(1.12); border-color: #fff; }
.ls-ext {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid var(--hair);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
}
.ls-ext:hover { color: var(--ink); border-color: var(--cyan); }
.ls-ext ha-icon { --mdc-icon-size: 13px; }

.ctrl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(162px, 1fr)); gap: 9px; }
.ctrl-tile {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 14px;
  border: 1px solid var(--hair);
  background: var(--tile);
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: all .2s var(--ease);
}
.ctrl-tile.armed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: var(--warn);
  transform-origin: left;
  animation: rsDrain 4000ms linear forwards;
  pointer-events: none;
}
.ctrl-tile:hover { border-color: color-mix(in srgb, var(--cyan) 50%, var(--hair)); transform: translateY(-1px); }
.ctrl-tile .ci { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; background: color-mix(in srgb, var(--ink) 5%, transparent); color: var(--muted); }
.ctrl-tile.on { border-color: color-mix(in srgb, var(--cyan) 54%, transparent); background: color-mix(in srgb, var(--cyan) 12%, transparent); }
.ctrl-tile.on .ci { background: color-mix(in srgb, var(--cyan) 22%, transparent); color: var(--cyan); }
.ctrl-tile.warn { border-color: color-mix(in srgb, var(--warn) 60%, transparent); background: color-mix(in srgb, var(--warn) 12%, transparent); }
.ctrl-tile.danger { border-color: color-mix(in srgb, var(--bad) 62%, transparent); background: color-mix(in srgb, var(--bad) 12%, transparent); }
.ctrl-meta { min-width: 0; }
.ctrl-name { font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ctrl-val { font-size: 10.5px; color: var(--muted); margin-top: 2px; }
.ctrl-fan-card {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 15px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 3.2%, transparent);
  transition: border-color .16s ease, background .16s ease;
}
.ctrl-fan-card.on {
  border-color: color-mix(in srgb, var(--cyan) 54%, transparent);
  background: color-mix(in srgb, var(--cyan) 10%, transparent);
}
.ctrl-fan-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ctrl-fan-card .ci { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; background: color-mix(in srgb, var(--ink) 5%, transparent); color: var(--muted); }
.ctrl-fan-card.on .ci { background: color-mix(in srgb, var(--cyan) 22%, transparent); color: var(--cyan); }
.ctrl-fan-pills { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 7px; }
.ctrl-fan-btn {
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  color: var(--ink);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background .15s ease, border-color .15s ease, color .15s ease;
}
.ctrl-fan-btn.on {
  border-color: color-mix(in srgb, var(--cyan) 64%, transparent);
  background: color-mix(in srgb, var(--cyan) 22%, transparent);
  color: var(--cyan);
}
.ctrl-fan-btn.on.off-pill {
  border-color: color-mix(in srgb, var(--ink) 28%, transparent);
  background: color-mix(in srgb, var(--ink) 10%, transparent);
  color: var(--ink);
}

/* Orbital Thermostat Dial & Indeklima */
.climate-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
.dial-wrap { position: relative; display: grid; place-items: center; width: 176px; height: 164px; margin: 0 auto 8px; }
.dial-svg { width: 176px; height: 164px; overflow: visible; }
.dial-tick { stroke: color-mix(in srgb, var(--ink) 16%, transparent); stroke-width: 1; }
.dial-tick.maj { stroke: color-mix(in srgb, var(--cyan) 58%, transparent); stroke-width: 1.5; }
.dial-ring-inner { fill: none; stroke: color-mix(in srgb, var(--ink) 8%, transparent); stroke-width: 1; }
.dial-track { fill: none; stroke: color-mix(in srgb, var(--ink) 10%, transparent); stroke-width: 8; stroke-linecap: round; }
.dial-fill { fill: none; stroke-width: 8; stroke-linecap: round; transition: stroke-dasharray .5s var(--ease); }
.dial-svg.heating .dial-fill { filter: drop-shadow(0 0 6px rgba(229, 149, 85, 0.45)); }
.dial-needle { fill: #fff; stroke: var(--surface); stroke-width: 2; }
.dial-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-top: 4px; }
.dial-cur { font-size: 32px; font-weight: 350; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
.dial-lbl { font-size: 10.5px; font-weight: 650; color: var(--muted); margin-top: 2px; }
.dial-lbl.heat { color: var(--heat); }
.thermo-ctrls { display: flex; align-items: center; justify-content: center; gap: 14px; }
.step-btn { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; border: 1px solid var(--hair); background: var(--tile); color: var(--ink); cursor: pointer; }
.step-btn:hover { border-color: var(--cyan); background: color-mix(in srgb, var(--cyan) 15%, transparent); }
.tgt-readout { text-align: center; min-width: 72px; }
.tgt-readout b { display: block; font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }
.tgt-readout small { font-size: 9px; font-weight: 750; color: var(--muted); text-transform: uppercase; letter-spacing: 0.12em; }

.aq-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(154px, 1fr)); gap: 9px; }
.aq-item { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 14px; background: color-mix(in srgb, var(--ink) 3%, transparent); border: 1px solid var(--hair); min-width: 0; }
.aq-ring-box { position: relative; width: 48px; height: 48px; flex: 0 0 48px; display: grid; place-items: center; }
.aq-ring { width: 48px; height: 48px; }
.aq-track { fill: none; stroke: color-mix(in srgb, var(--ink) 10%, transparent); stroke-width: 4.5; }
.aq-fill { fill: none; stroke-width: 4.5; stroke-linecap: round; }
.aq-ring-val { position: absolute; font-size: 10.5px; font-weight: 750; font-variant-numeric: tabular-nums; }
.aq-meta { min-width: 0; }
.aq-meta b { display: block; font-size: 12px; font-weight: 650; }
.aq-meta small { display: block; font-size: 10.5px; color: var(--muted); line-height: 1.25; }

.pop-chart-box, .fh-chart-box {
  position: relative;
  width: 100%;
  height: 112px;
  margin-top: 6px;
  overflow: hidden;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  cursor: crosshair;
}
.co2-chart-box {
  position: relative;
  width: 100%;
  height: 128px;
  margin-top: 8px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--hair);
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  cursor: crosshair;
}
.pop-chart-svg { width: 100%; height: 100%; display: block; overflow: hidden; }
.fh-chart-box .pop-chart-svg .stroke { stroke: var(--heat); }
.fh-chart-box .pop-chart-svg .s0 { stop-color: var(--heat); stop-opacity: 0.28; }
.fh-chart-box .pop-chart-svg .s1 { stop-color: var(--heat); stop-opacity: 0; }
.fh-chart-box .pop-chart-svg .tip { stroke: var(--heat); }
.co2-svg { overflow: hidden; display: block; }
.co2-svg .co2-stroke { fill: none; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
.co2-svg .co2-tip { fill: var(--surface); stroke-width: 2.4; }
.co2-svg .co2-thresh { stroke-width: 1; stroke-dasharray: 4 4; }
.co2-svg .co2-thresh.high { stroke: rgba(224, 108, 117, 0.55); }
.co2-svg .co2-thresh.mod { stroke: rgba(226, 169, 75, 0.48); }
.co2-svg .co2-tlabel { font-size: 9px; font-weight: 700; letter-spacing: 0.04em; }
.co2-svg .co2-tlabel.high { fill: rgba(224, 108, 117, 0.85); }
.co2-svg .co2-tlabel.mod { fill: rgba(226, 169, 75, 0.82); }
.co2-verdict {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: none;
}
.co2-verdict.good { background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); border: 1px solid color-mix(in srgb, var(--ok) 36%, transparent); }
.co2-verdict.mod { background: color-mix(in srgb, var(--warn) 16%, transparent); color: var(--warn); border: 1px solid color-mix(in srgb, var(--warn) 40%, transparent); }
.co2-verdict.high { background: color-mix(in srgb, var(--bad) 16%, transparent); color: var(--bad); border: 1px solid color-mix(in srgb, var(--bad) 45%, transparent); }
.co2-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}
.co2-stat {
  padding: 8px 10px;
  border-radius: 11px;
  border: 1px solid var(--hair);
  background: var(--tile);
}
.co2-stat small { display: block; font-size: 8.5px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--muted); }
.co2-stat b { display: block; margin-top: 2px; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.co2-stat.good b { color: var(--ok); }
.co2-stat.mod b { color: var(--warn); }
.co2-stat.high b { color: var(--bad); }
.co2-legend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  font-size: 10.5px;
  color: var(--muted);
}
.co2-dots { display: inline-flex; align-items: center; gap: 11px; flex-wrap: wrap; }
.co2-dot-item { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
.co2-dot-item i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.pop-chart-svg .gridline { stroke: color-mix(in srgb, var(--ink) 8%, transparent); stroke-dasharray: 3 4; }
.pop-chart-svg .stroke { fill: none; stroke: var(--cyan); stroke-width: 2; stroke-linecap: round; }
.pop-chart-svg .s0 { stop-color: var(--cyan); stop-opacity: 0.24; }
.pop-chart-svg .s1 { stop-color: var(--cyan); stop-opacity: 0; }
.pop-chart-svg .dot-min { fill: var(--cool); }
.pop-chart-svg .dot-max { fill: var(--heat); }
.pop-chart-svg .tip { fill: var(--surface); stroke: var(--cyan); stroke-width: 2; }
.chart-legend { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 10.5px; color: var(--muted); margin-top: 6px; }

/* Compact Animated Hvidevarer Studio Cards inside Room Popup */
.ap-studio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 12px;
}
.ap-studio-card {
  position: relative;
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 14px;
  align-items: center;
  padding: 14px 16px;
  border-radius: 20px;
  border: 1px solid var(--hair);
  background:
    radial-gradient(65% 95% at 14% 50%, color-mix(in srgb, var(--ap-accent, var(--cyan)) 10%, transparent), transparent 68%),
    var(--tile);
  transition: border-color .3s var(--ease), box-shadow .3s var(--ease);
}
.ap-studio-card.mode-running {
  border-color: color-mix(in srgb, var(--ap-accent, var(--cyan)) 55%, var(--hair));
  box-shadow: 0 18px 36px -24px color-mix(in srgb, var(--ap-accent, var(--cyan)) 55%, transparent);
}
.ap-studio-card.mode-done {
  border-color: color-mix(in srgb, var(--ok) 58%, var(--hair));
  box-shadow: 0 18px 36px -24px color-mix(in srgb, var(--ok) 48%, transparent);
}
.ap-studio-card.mode-paused, .ap-studio-card.mode-delay {
  border-color: color-mix(in srgb, var(--warn) 52%, var(--hair));
}
.ap-studio-visual {
  display: grid;
  place-items: center;
  width: 112px;
  height: 132px;
  contain: strict;
  border-radius: 15px;
  background: radial-gradient(65% 65% at 50% 52%, rgba(255, 255, 255, 0.04), rgba(6, 8, 13, 0.45));
  border: 1px solid color-mix(in srgb, var(--ink) 7%, transparent);
  overflow: hidden;
}
.ap-studio-visual .machine-svg { width: 102px; height: 122px; display: block; }
.ap-studio-info { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.ap-st-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.ap-st-title { min-width: 0; }
.ap-st-title b { display: block; font-size: 15px; font-weight: 650; letter-spacing: -0.02em; line-height: 1.15; }
.ap-st-title small { display: block; margin-top: 2px; font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap-st-pill {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 99px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
.ap-st-pill .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ap-st-pill.running { color: var(--ap-accent, var(--cyan)); border-color: color-mix(in srgb, var(--ap-accent, var(--cyan)) 48%, transparent); background: color-mix(in srgb, var(--ap-accent, var(--cyan)) 14%, transparent); }
.ap-st-pill.done { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 48%, transparent); background: color-mix(in srgb, var(--ok) 14%, transparent); }
.ap-st-pill.warn { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 48%, transparent); background: color-mix(in srgb, var(--warn) 14%, transparent); }
.ap-st-prog-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.ap-st-prog-name { font-size: 12.5px; font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap-st-eta { font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ink); white-space: nowrap; }
.ap-st-eta.done { color: var(--ok); }
.ap-st-bar { height: 5px; border-radius: 99px; background: color-mix(in srgb, var(--ink) 10%, transparent); overflow: hidden; }
.ap-st-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--ap-accent, var(--cyan)), var(--gold)); transition: width .5s var(--ease); }
.ap-studio-card.mode-done .ap-st-bar i { background: var(--ok); }
.ap-st-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  padding-top: 8px;
  border-top: 1px solid var(--hair);
}
.ap-st-m { min-width: 0; padding-right: 6px; }
.ap-st-m + .ap-st-m { padding-left: 8px; border-left: 1px solid var(--hair); }
.ap-st-m small { display: block; font-size: 8.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.ap-st-m b { display: block; margin-top: 2px; font-size: 12px; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap-st-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.ap-st-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--hair);
  background: color-mix(in srgb, var(--ink) 4%, transparent);
  color: var(--ink);
  font: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
  transition: all .18s var(--ease);
}
.ap-st-btn:hover { border-color: var(--cyan); color: var(--cyan); }
.ap-st-btn.ok { border-color: color-mix(in srgb, var(--ok) 55%, transparent); background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); }
.ap-st-btn ha-icon { --mdc-icon-size: 14px; }

/* Media & Batteries */
.ap-card { padding: 13px 14px; border-radius: 15px; border: 1px solid var(--hair); background: var(--tile); }
.ap-card.running { border-color: color-mix(in srgb, var(--ok) 48%, transparent); }
.ap-top { display: flex; align-items: center; gap: 10px; }
.media-card { padding: 15px; border-radius: 18px; border: 1px solid var(--hair); background: var(--tile); display: flex; flex-direction: column; gap: 12px; }
.media-card.active { border-color: color-mix(in srgb, var(--cyan) 50%, transparent); }
.media-head { display: flex; align-items: center; gap: 12px; }
.media-ic { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: color-mix(in srgb, var(--cyan) 15%, transparent); color: var(--cyan); }
.media-meta { min-width: 0; flex: 1; }
.media-meta b { display: block; font-size: 14px; font-weight: 650; }
.media-meta small { display: block; font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.media-btns { display: flex; align-items: center; gap: 8px; }
.mbtn { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; border: 1px solid var(--hair); background: var(--tile); color: var(--ink); cursor: pointer; }
.mbtn.primary { width: 42px; height: 42px; background: var(--cyan); color: #051320; border-color: transparent; }
.vol-row { display: flex; align-items: center; gap: 10px; }
.vol-slider { flex: 1; accent-color: var(--cyan); height: 5px; cursor: pointer; }
.bat-list { display: flex; flex-wrap: wrap; gap: 7px; }
.bat-pill { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 99px; border: 1px solid var(--hair); background: var(--tile); font-size: 11px; font-weight: 600; }
.bat-pill.low { border-color: color-mix(in srgb, var(--bad) 55%, transparent); color: var(--bad); }

@media (max-width: 720px) {
  .backdrop { padding: 0; align-items: end; }
  .deck { width: 100%; height: 90dvh; max-height: 92dvh; border-radius: 26px 26px 0 0; border-bottom: 0; transform: translateY(100%); }
  .ap-studio-grid { grid-template-columns: 1fr; }
  .ap-studio-card { grid-template-columns: 94px minmax(0, 1fr); padding: 12px; gap: 11px; }
  .ap-studio-visual { width: 94px; height: 112px; }
  .ap-studio-visual .machine-svg { width: 86px; height: 104px; }
  :host([visible]) .deck { transform: translateY(0); }
  .drag-handle { display: flex; }
  .deck-top { padding: 0 14px 8px; }
  .hero-stage { grid-template-columns: 1fr; gap: 7px; padding: 6px 14px 8px; touch-action: none; }
  .hero-scene { width: min(100%, 220px); aspect-ratio: 320 / 148; height: auto; margin: 0 auto; border-radius: 12px; }
  .hero-hud { gap: 7px; }
  .hero-title h2 { font-size: 19px; }
  .hero-insight { font-size: 11.5px; }
  .hero-metric { padding: 5px 9px; }
  .hero-metric b { font-size: 22px; }
  .hm-ctrl { gap: 4px; margin-top: 5px; padding-top: 5px; }
  .hm-step { width: 24px; height: 24px; font-size: 14px; }
  .hm-target { height: 24px; padding: 0 5px; font-size: 11.5px; }
  .hero-pills { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .hpill { min-height: 36px; padding: 4px 7px; border-radius: 9px; }
  .hplbl { font-size: 8.5px; }
  .hptxt { font-size: 11px; }
  .master-btn span { display: none; }
  .master-btn { height: 38px; padding: 0 10px; }
  .tabs-bar { padding: 0 14px; }
  .nav-chip { display: none; }
  .deck-body { padding: 14px 14px 18px; }
  .deck-dock { padding: 9px 12px calc(10px + env(safe-area-inset-bottom, 0px)); }
  .ribbon { display: flex; flex-wrap: nowrap; gap: 7px; overflow-x: auto; scroll-snap-type: x proximity; }
  .rpill { height: 40px; padding: 0 14px; border-radius: 12px; font-size: 12.5px; scroll-snap-align: center; }
  .ac-stage { grid-template-columns: 1fr; text-align: center; }
  .ac-sp-row, .ac-modes { justify-content: center; }
  .lights-list { grid-template-columns: 1fr; }
  .co2-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ctrl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@keyframes acFlap { 0%, 100% { transform: scaleY(0.75); } 50% { transform: scaleY(1.5) translateY(1px); } }
@keyframes acJet { 0% { transform: translateY(-6px); opacity: 0; } 25% { opacity: 0.9; } 100% { transform: translateY(48px); opacity: 0; } }
@keyframes rsSlide { from { opacity: 0; transform: translateX(8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
`;
