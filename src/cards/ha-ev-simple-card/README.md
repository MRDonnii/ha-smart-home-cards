# HA EV Simple Card

`custom:ha-ev-simple-card` is a simple, polished phone card for one electric car and its wallbox, made for people who want big numbers and big buttons. It has the same dark glass look as `th-energy-card` (its own colours, so it reads the same in every theme), uses the EV Ledger integration, and every entity is a config key. On a wide screen it stays at most 560 px wide and centred.

- **Top line**: "ELBIL · name", one plain Danish sentence ("Bilen lader – fuld ca. kl. 04:30", "Sat til – venter på billig strøm", "Ikke sat til", "Bilen er ikke forbundet endnu") and a status pill.
- **Battery ring** with the percent in big, light type, the range under it and a gold marker at the charge target. An optional `image` (a photo URL such as `/local/car.png`) stands under the ring and glows softly while charging; without it only the ring shows. When the car has no data yet, the ring is empty with "—" and "Bilen er ikke forbundet endnu", and everything else still works.
- **Tiles**: "Lader nu" (kW), "Denne ladning" (kWh), "Næste start" (from the plan) and "I dag" (kWh and cost). A tile is hidden when its entity is not set.
- **Klar til** (`ready_by`, EV Ledger's ready-by `time` entity): the time in big type with a word for the part of the day (nat, morgen, formiddag, eftermiddag, aften) and "I dag" / "I morgen". A big "Morgen | Eftermiddag" toggle moves the same clock time 12 hours (05:00 ↔ 17:00), and minus/plus move it 30 minutes. It is sent with `time.set_value` one second after the last tap.
- **Opladning**: three big buttons, "Billigst", "Lad nu" and "Stop", that set EV Ledger's charge mode (`smart`, `now`, `off`). The active one is highlighted.
- **Hvem styrer laderen?**: "EV Ledger" or the charger's own app (`manual_app`, e.g. `FusionSolar`). Choosing the app sets the charge mode to `manual`, so EV Ledger leaves the charger alone. The card then shows a calm banner ("FusionSolar styrer laderen – EV Ledger er slået fra") and dims the three buttons; tapping any of them hands control back to EV Ledger. Shown when the select has a `manual` option.
- **Lad op til** with big minus and plus buttons (steps of 10 %, limited by the number entity's range), sent after a short pause.

All buttons are at least 64 px. Animations stop when the phone asks for reduced motion.

```yaml
type: custom:ha-ev-simple-card
name: Min elbil
image: /local/car.png  # optional
battery: sensor.car_battery
range: sensor.car_range
plugged: binary_sensor.car_plugged_in
charger_power: sensor.wallbox_power
session_energy: sensor.wallbox_session_energy
next_charge_start: sensor.car_next_charge_start
charge_status: sensor.car_charge_status
charge_mode: select.car_charge_mode
target_soc: number.car_target_soc
ready_by: time.car_ready_by_time
today_energy: sensor.car_charged_today
today_cost: sensor.car_charge_cost_today
manual_app: FusionSolar
```
