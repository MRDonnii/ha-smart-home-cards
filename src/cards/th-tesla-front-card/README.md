# TH Tesla Front Card

`custom:th-tesla-front-card` puts the car and its charge plan in one front page card, no taller than the Tesla Glance card (about 130 px on a phone, 138 px on a PC).

- **Top:** the battery ring (with the charge target, dashed when EV Ledger estimates the level), what the car does right now, and the time that matters: full at, starts at, ready at, or the cheapest time tonight. A small photo of the car with the animated cable while it is plugged in.
- **Plan (lower part):** a mini timeline over tonight's prices: the planned blocks, a now marker and the "Klar kl." line, the savings hint, and the buttons Lad nu / Stop / Følg planen / Plan.
- **Bil (lower part):** Lås / Lås op and Klima til / fra as two-tap chips (the `car_controls` lists of the Tesla premium card: Bluetooth first, Tesla Fleet after it, and a failed command goes the next way), Sentry, a tyre pressure warning only when there is one, odometer, today's charging, this month, price per km and consumption. The top shows where the car is and when it was last seen, inside and outside temperature, and the next "Klar kl." of the ready schedule.
- **Battery tank** beside the car: the level in kWh (EV Ledger's battery capacity), tonight's reach as a striped ghost ("→ 100 % kl. 05.36"), the target as a tick. It fills from empty on entry and flows while charging.
- **Cable:** pulses run into the car while it charges, a slow blue standby breath while it waits, a steady green glow when it is full.
- **Driving:** "Kører · 72 km/t · mod Hjem", arrival time, road streaks under the car (faster with the speed) and a slight bob.
- **Charging away:** Supercharger / DC-lynlader in Tesla red with dense, fast pulses, public AC in gold; place, kW, added kWh, the price per kWh and an estimate from EV Ledger's public prices. A chip opens EV Ledger's list of charges that still need a price.

Swipe, the dots or the wheel switch between Plan and Bil, round like a carousel. Plan comes first while the car charges or is plugged in at home with a plan; Bil otherwise.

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
outside_temperature: sensor.model_3_outside_temperature
odometer: sensor.model_3_odometer
last_update: sensor.model_3_last_update
speed: sensor.model_3_speed                 # optional, else the tracker's speed attribute
destination: text.model_3_trip_destination  # optional
arrival_time: sensor.model_3_arrival_time   # optional
distance_to_arrival: sensor.model_3_distance_to_arrival
car_controls:
  lock: [lock.model_3_ble_doors, lock.model_3_lock]
  climate: [climate.model_3_ble_climate, climate.model_3_climate]
  sentry: [switch.model_3_ble_sentry_mode, switch.model_3_sentry_mode]
ready_schedule:                              # optional: the Tesla page's "Klar kl." helpers
  weekly: input_boolean.model_3_ready_on
  time: input_datetime.model_3_ready_time
  days: input_text.model_3_ready_days
  once: input_text.model_3_ready_once
```

Found by themselves when not set: tyre pressure (`sensor.<car>_tpms_front_left` …), the charger attributes (`binary_sensor.<car>_charger`), and EV Ledger's charge session, public prices and the charges that need a price (named after the plan select).

A Tesla Glance config with `popup:` also works: the photos, the cable and the plan select are taken from it.
