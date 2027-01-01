# HA Home Header Card

`custom:ha-home-header-card` – the "Hjemmet lige nu" header: clock and date, home status and alerts, the weather with
its animated weather effect (classic or V3 style), activities and quick insights.

```yaml
type: custom:ha-home-header-card
weather: weather.home
```

## Seasonal decoration

| Option | Default | Description |
|---|---|---|
| `seasonal_decor` | `true` | Seasonal decoration on the card. Set to `false` to turn it off. Also in the card editor. |
| `seasonal_date` | – | Hidden test option: force a date (`"YYYY-MM-DD"`) to preview the decoration, e.g. `"2026-12-31"`. Leave it out in normal use. |

Preview without changing the card: add `?jul=1` (Christmas), `?jul=nytaar` (New Year's Eve) or `?jul=YYYY-MM-DD` to the dashboard URL (only while it is in the address).

Optional helpers: `input_boolean.dashboard_juletema` turns the decoration off when `off`; `input_datetime.dashboard_juletema_start` / `input_datetime.dashboard_juletema_slut` (date only) set the Christmas period (month and day repeat every year and may cross New Year). Without them it is 1–30 December. 31 December and 1 January until 08:00 are always New Year.

The decoration follows the browser's local date and changes by itself at midnight, without a page reload:

- **1–30 December**: a garland of small twinkling lights along the top edge, a star with a holly sprig and a few
  hanging baubles. Light snowfall is added only when the weather effect is not already showing rain, snow, sleet or hail.
- **31 December**: small fireworks in the background corners, confetti and serpentines.
- **1 January (until 08:00)**: the same, plus a small sparkling "Godt nytår" at the top.
- **All other days**: nothing is added at all – no elements, styles, listeners or animations.

The decoration sits behind the text, alerts, clock and weather and never takes clicks. It is drawn with CSS and SVG
only (no images, no network). With `animation: false` or the system's reduced-motion setting it is shown without
animation, and the animations pause while the card is off screen or the browser tab is hidden. It works with both
weather styles (`weather_style_v3`), in light and dark themes and at all widths.

## The "næste" line (`next`)

One calm line under the status with the next thing worth knowing. When several apply they take turns
(`rotate_seconds`, default 8) with a soft fade, most important first: weather warning, rain, waste, car, appointment.
On phones (≤ 430 px), where the status is hidden, the line stands alone between the clock and the weather. It never
takes taps (a tap still opens the status). Leave `next` out and nothing changes.

```yaml
next:
  warnings: sensor.example_weather_warnings   # attribute `varsler`: [{overskrift, niveau, start, slut}]
  rain: true                                  # hourly forecast of `weather`: "Regn fra kl. 15" / "Tørt fra kl. 16"
  rain_now: binary_sensor.example_raining     # optional: on while it rains
  waste: sensor.example_waste_days            # days to pickup, attributes typer, kvitteret: "Affald i morgen: Rest/mad"
  waste_path: /dashboard/waste
  car_ready:                                  # the "Klar kl." helpers; shown only when a run is set within 24 h
    name: Bilen
    weekly: input_boolean.example_ready_weekly
    time: input_datetime.example_ready_time
    days: input_text.example_ready_days
    once: input_text.example_ready_once
    last_goal: input_text.example_ready_last
  calendars: [calendar.example_family]        # next timed appointment later today ("Kl. 17.00 · Møde")
  power_save:                                 # low power mode: first line while it runs ("Sparetilstand · Mellem til kl. 21.15 · sparet 6 kr"),
    entity: input_boolean.power_save          #   a calm line when a period starts within 24 h ("Sparetilstand i morgen kl. 07.15–21.15")
    saved_today: sensor.power_save_today      #   optional (default sensor.<name>_sparet_i_dag): "Sparede ca. 21 kr i dag – mest på varmepumperne"
    level: input_select.power_save_level_now  #   optional: the level in use now
    plan: sensor.power_save_plan              #   attribute blocks [{start, end}] = periods that will run
    plan_active: binary_sensor.power_save_now #   optional: attribute slut = end of the running period
```
