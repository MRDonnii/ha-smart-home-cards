# HA Front Studio V2 Card

Unified, animated Bento front page card (`custom:ha-front-studio-v2-card`) and standalone cinematic weather hero (`custom:ha-front-hero-v2-card`).

## Features

- **Cinematic animated weather hero**: Live `sun.sun` twilight/day/night palettes, WebGL volumetric clouds, high-DPI 2D particle physics (multi-layer rain with splashes, bokeh snow with ground accumulation rim, rolling fog, storm lightning, wind streaks, sun god-rays, twinkling night starfield with lunar phase and shooting stars), and bespoke animated SVG weather icons.
- **Top menu button for both mobile and desktop**: Triggers `hass-toggle-menu` with `desktop_sidebar: "drawer"` support and a live update indicator dot, so navigation remains accessible even when headers and sidebars are hidden via kiosk mode.
- **Full weather telemetry & 6-hour forecast**: Live temperature, feels-like, wind speed (`m/s`), gusts, rotating wind direction compass, humidity, pressure (or snow depth), sunrise/sunset, and a live 6-hour forecast strip.
- **Alerts, Alarm Center popup, robots & next-line**: Reuses the shared alert rules engine (single entities, regex filters, snooze, priority sorting, Alarm Center popup), active robot badges, notes, insights, and next-line highlights.
- **Single-instance responsive Bento shell**: Wraps all front-page sections in one cohesive card without duplicating card instances between desktop and mobile, with built-in native conditional/visibility evaluation, automatic status-row column reflow, weather-synced ambient lighting, and a mobile quick-jump pill bar.
