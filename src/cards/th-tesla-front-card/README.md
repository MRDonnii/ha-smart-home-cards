# TH Tesla Front Card

`custom:th-tesla-front-card` puts the car and its charge plan in one front page card, no taller than the Tesla Glance card (about 130 px on a phone, 138 px on a PC).

- **Top:** the battery ring (with the charge target, dashed when EV Ledger estimates the level), what the car does right now, and the time that matters: full at, starts at, ready at, or the cheapest time tonight. A small photo of the car with the animated cable while it is plugged in.
- **Plan (lower part):** a mini timeline over tonight's prices: the planned blocks, a now marker and the "Klar kl." line, the savings hint, and the buttons Lad nu / Stop / Følg planen / Plan.
- **Bil (lower part):** lock, sentry, inside temperature, place, and today's charging, this month, price per km and consumption.

Swipe, the dots or the wheel switch between Plan and Bil. The card picks the part that matters: Plan while the car is plugged in at home, Bil otherwise.

Lad nu, Stop and Følg planen take a second tap within a few seconds. While EV Ledger holds Lad nu or Pause until the car is unplugged, another plan asks first. The card never turns on "Vent med resten" or "Vent på billigere dag": a tap on the hint opens the charge sheet, where those choices are. A tap on the card opens the charge sheet while the car is plugged in at home (a long press opens it at any time), otherwise `navigation_path`.

Motion: numbers count up and the ring and the timeline draw in when the page is entered; while the car charges the cable, the ring and the running block flow; a new plan morphs into place. Nothing moves when the car is idle, with reduced motion, or with the entry animation switch off.

```yaml
type: custom:th-tesla-front-card
name: Model 3
navigation_path: /lovelace/tesla
image: /local/tesla/parked.webp
image_charging: /local/tesla/charging.webp
cable:                      # optional: the cable in the charging photo, in its pixels
  path: "M524 252 L500 282 L480 354 L460 438 L436 467 L364 490"
  width: 889
  height: 504
smart_charge: select.model_3_charge_mode   # EV Ledger's plan select; its other entities are found from it
battery: sensor.model_3_battery
range: sensor.model_3_range
charging: sensor.model_3_charging
charger_power: sensor.model_3_home_charging_power
energy_added: sensor.charger_session_energy
charge_finish: sensor.model_3_time_charge_complete
plugged: binary_sensor.model_3_plugged_in
charger_mode: sensor.charger_mode           # optional
location: device_tracker.model_3_location
lock: lock.model_3_lock
sentry: switch.model_3_sentry_mode
inside_temperature: sensor.model_3_inside_temperature
shift_state: sensor.model_3_shift_state
away_charger_power: sensor.model_3_charger_power
away_energy_added: sensor.model_3_charge_energy_added
energy_today: sensor.model_3_home_charging_energy_today
cost_today: sensor.model_3_home_charging_cost_today
energy_month: sensor.model_3_home_charging_energy_this_month
cost_per_km: sensor.model_3_cost_per_km
efficiency: sensor.model_3_efficiency
```

A Tesla Glance config with `popup:` also works: the photos, the cable and the plan select are taken from it.
