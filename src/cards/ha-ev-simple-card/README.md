# HA EV Simple Card

`custom:ha-ev-simple-card` is a very simple phone card for one electric car and its wallbox, made for people who want big numbers and big buttons. It uses the EV Ledger integration, and every entity is a config key.

- A clean side-view drawing of a compact electric SUV, white by default (`paint` takes any CSS colour).
- Battery percent and range in big type. When the car has no data yet, it says "Bilen er ikke forbundet endnu".
- One status line in plain Danish: charging with power, plugged in and waiting for cheap power (with the start time), not plugged in, or done.
- Three big buttons, "Billigst", "Lad nu" and "Stop", that set EV Ledger's charge mode (`smart`, `now`, `off`). The active one is highlighted.
- "Lad op til" with big minus and plus buttons (steps of 10 %, limited by the number entity's range), sent after a short pause.
- A small footer with today's kWh and cost when `today_energy` / `today_cost` are set.

```yaml
type: custom:ha-ev-simple-card
name: Min elbil
paint: "#ffffff"
battery: sensor.car_battery
range: sensor.car_range
plugged: binary_sensor.car_plugged_in
charger_power: sensor.wallbox_power
session_energy: sensor.wallbox_session_energy
next_charge_start: sensor.car_next_charge_start
charge_status: sensor.car_charge_status
charge_mode: select.car_charge_mode
target_soc: number.car_target_soc
today_energy: sensor.car_charged_today
today_cost: sensor.car_charge_cost_today
```
