# HA EV Simple Card

`custom:ha-ev-simple-card` is a simple, polished phone card for one electric car and its wallbox, made for people who want big numbers and big buttons. It has the same dark glass look as `th-energy-card` (its own colours, so it reads the same in every theme), uses the EV Ledger integration, and every entity is a config key. On a phone it is one column, at most 560 px wide.

- **Top line**: "ELBIL · name", one plain Danish sentence ("Bilen lader – fuld ca. kl. 04:30", "Sat til – venter på billig strøm", "Ikke sat til", "Bilen er ikke forbundet endnu") and a status pill.
- **Battery ring** with the percent in big, light type, the range under it and a gold marker at the charge target. An optional `image` (a photo URL such as `/local/car.png`) stands under the ring and glows softly while charging; without it only the ring shows. When the car has no data yet, the ring is empty with "—" and "Bilen er ikke forbundet endnu", and everything else still works.
- **Tiles**: "Lader nu" (kW), "Denne ladning" (kWh), "Næste start" (from the plan) and "I dag" (kWh and cost). A tile is hidden when its entity is not set.
- **Strømpris** (`price`, optional `price_forecast`): the price now in big type (kr/kWh) with "Billig nu", "Normal pris" or "Dyr nu" compared with today's lowest and highest price, and small bars for the next 24 hours (quarter-hour prices averaged per hour). The current hour is gold, the cheapest three hours in a row are green with "Billigst kl. 02–05 · ca. 1,92 kr" under the chart, and the hours EV Ledger plans to charge are blue. Both sensors use a `prices` attribute: a list of `{price, start, end}` (ISO times). Without prices only the price now is shown.
- **Ladeplan** (from `next_charge_start`'s `blocks`, `deadline`, `shortfall_kwh` and `charge_now`): the planned charging periods in plain words ("I nat 01:00–04:30 · 18 kWh · ca. 42 kr"), the running one marked "Lader nu", estimated prices marked "anslået pris", the total ("I alt 40 kWh for ca. 100 kr", from `planned_energy` / `planned_cost` when set, else the sum of the periods) and "Klar kl. 07:00" from the deadline. The "Næste start" tile is left out while this block shows. A calm warning shows when the car will not reach the target in time; an empty plan says "Ingen ladning planlagt". Shown only while EV Ledger runs the charger (not in `manual`) and the sensor has `blocks`.
- **Klar til** (`ready_by`, EV Ledger's ready-by `time` entity): the time in big type with a word for the part of the day (nat, morgen, formiddag, eftermiddag, aften) and "I dag" / "I morgen". A big "Morgen | Eftermiddag" toggle moves the same clock time 12 hours (05:00 ↔ 17:00), and minus/plus move it 30 minutes. It is sent with `time.set_value` one second after the last tap. With `week_plan` (EV Ledger's week plan switch, the same one the Tesla page uses) the block also shows when the car is next ready and why ("i morgen kl. 06:30 · fra ugeplanen", with the target when it differs from normal). A one-time time is shown as "Kun denne gang klar" with a big "Slet" button (`evledger.clear_ready_by_once`); setting one is left to the Tesla page.
- **Opladning**: three big buttons, "Billigst", "Lad nu" and "Stop", that set EV Ledger's charge mode (`smart`, `now`, `off`). The active one is highlighted.
- **Hvem styrer laderen?**: "EV Ledger" or the charger's own app (`manual_app`, e.g. `FusionSolar`). Choosing the app sets the charge mode to `manual`, so EV Ledger leaves the charger alone. The card then shows a calm banner ("FusionSolar styrer laderen – EV Ledger er slået fra") and dims the three buttons; tapping any of them hands control back to EV Ledger. Shown when the select has a `manual` option.
- **Lad op til** with big minus and plus buttons (steps of 10 %, limited by the number entity's range), sent after a short pause.

- **Forbrug** (`month_energy`, `month_cost` with `today_energy`, `today_cost`): "I dag" and "Denne måned" side by side in kWh and kr. When this block is shown, the "I dag" tile moves into it.
- **Sidste ladning** (`last_session_energy`, `last_session_cost`, `last_session_end` as an `input_datetime`): "23,4 kWh · 61 kr" and when it ended ("i går kl. 07:10"). Hidden when the energy is 0 or unknown.
- **Laderen**: the charger's status code (`charger_status`: 0 Klar, 1 Bilen er sat til, 2 Venter på start, 3 Lader, 4 Færdig, 5 Fejl, 6 Venter, 7 Opdaterer, 8 Starter, 9 Alarm, 10 Venter på solstrøm, 11 Lader på solstrøm) as a pill, and a short list with `charger_temperature` (°C), `charger_max_current` (A, read only) and `charger_total` (kWh in all). With `charger_phase_currents` (a list of up to three current sensors) three small bars show the current on each phase while the car charges.

- **Bilen** (`car_info`, a list of entities or `{entity, name}`): read-only facts about the car, such as lock, windows, odometer, where it is and tyre pressure (kPa is shown in bar).

Every block is optional: it shows only when its key is set and the entity exists, and unknown values show "—".

**Tablet and PC.** The layout follows the card's own width, so the phone look stays the same and the card still works in a narrow column on a big screen:

- **700 px and wider** (tablet): the ring and the tiles side by side, the price block across the full width, and the rest in two columns (Opladning, Lad op til, Klar til on the left; Ladeplan, Forbrug, Laderen on the right).
- **1060 px and wider** (PC): a hero row with the ring, the tiles stacked beside it and a large price block. Below it three columns (Opladning + Lad op til, Klar til, Ladeplan) with Forbrug and Laderen side by side under them.
- **1600 px and wider** (e.g. 1920 × 1080): four columns (Opladning + Lad op til, Klar til, Ladeplan, Forbrug + Laderen), so the whole card fits on the screen. The blocks in a row have the same height.

From 700 px the price block shows a bigger chart: all of today (past hours dimmed) and tomorrow when `price_forecast` has it (up to 48 hours), labels every 3 hours, a line at midnight marked "I morgen", the lowest and highest price written over their bars, and four facts: Billigst (the cheapest three hours), Laveste, Højeste and tomorrow's average price ("kommer ca. kl. 13" until it is known). The top and bottom space for the phone (notch and bottom bar) is only used up to 1100 px, as before; on a PC the page layout gives the spacing.

All buttons are at least 74 px on a phone (84 px on wider screens) and the "Slet" button 60 px. Animations stop when the phone asks for reduced motion.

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
price: sensor.electricity_price          # optional, with a "prices" attribute
price_forecast: sensor.electricity_price_forecast
week_plan: switch.car_week_plan
planned_energy: sensor.car_planned_energy
planned_cost: sensor.car_planned_cost
month_energy: sensor.car_charged_this_month
month_cost: sensor.car_charge_cost_this_month
last_session_energy: sensor.car_last_session_energy
last_session_cost: sensor.car_last_session_cost
last_session_end: input_datetime.car_last_session_end
charger_status: sensor.wallbox_status
charger_temperature: sensor.wallbox_temperature
charger_max_current: number.wallbox_max_current
charger_total: sensor.wallbox_total_energy
charger_phase_currents:
  - sensor.wallbox_current_l1
  - sensor.wallbox_current_l2
  - sensor.wallbox_current_l3
```
