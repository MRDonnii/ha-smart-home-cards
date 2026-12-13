# HA Heat Insight Card

Cooling of the district heating water: flow-weighted cooling against your requirement, day by day and month by month,
supply and return, where the heat goes and the cost.

```yaml
type: custom:ha-heat-insight-card
goal: 20                               # K, the utility's requirement
energy: sensor.heat_meter_energy       # kWh, total
volume: sensor.heat_meter_volume       # m³, total
e8: sensor.heat_meter_e8               # optional: volume × supply temperature
e9: sensor.heat_meter_e9               # optional: volume × return temperature
supply: sensor.heat_meter_supply
return: sensor.heat_meter_return
cooling: sensor.heat_meter_cooling     # optional
power: sensor.heat_meter_power         # optional
flow: sensor.heat_meter_flow           # optional
price: sensor.heat_price               # optional, kr/kWh
outdoor: sensor.outdoor_temperature   # optional: expected use this month
weather: weather.home                  # optional: daily forecast for it
# normals: [1.6, 1.5, …]               # optional: 12 monthly mean temperatures (default Denmark)
today: sensor.heat_today              # optional, kWh
today_cost: sensor.heat_cost_today    # optional, kr
cost: sensor.heat_cost_total           # optional, kr (statistics) for the use chart
show: [hero, usage, expected, limit, days, lines, split, table]   # optional, parts to draw
outside: sensor.outdoor_at_the_house   # optional, shown in the hero
pressure: sensor.heating_pressure      # optional, shown in the hero
usage_kind: day                        # optional first period of the use chart (week)
split_day: { heat: sensor.heating_today, water: sensor.hot_water_today, extra: sensor.air_heating_today, extra_name: Of which air }
# or total: instead of heat:, then heat = total - water
split_month: { heat: sensor.heating_month, water: sensor.hot_water_month }
balance: { entity: sensor.heat_balance_unaccounted, other_name: Ventilation }   # optional, Room Energy Optimizer 1.13: the last 24 hours set up as radiators, hot water, other measured and the rest; drawn in the split part
```

### Return limit (Wavin Calefa)

The `limit` part draws the radiator return against the unit's return limit for 24 hours or 7 days and marks the time the
return was above it. With the [Wavin Calefa integration](https://github.com/MRDonnii/wavin-calefa) 0.8.1 or newer it also
shows what the automatic return limit does. Only `return` and `limit` are required. Use `show: [limit]` for a card of its own,
and `inset: true` when it stands under the Calefa flow card, so it lines up with the tiles. `inset: wide` does so on wide screens only. It works for every part.

```yaml
limiter:
  return: sensor.calefa_radiator_return
  limit: number.calefa_max_return
  calculated: sensor.calefa_calculated_return_limit
  switch: switch.calefa_automatic_return_limit
  status: sensor.calefa_automatic_return_limit_status
  held_back: sensor.calefa_heat_held_back_last_day
  cooling: sensor.calefa_metered_cooling_last_day
  wanted: number.calefa_wanted_cooling
  last_change: sensor.calefa_latest_return_limit_change
  year: sensor.calefa_metered_cooling_last_12_months       # optional, Wavin Calefa 0.10.0
  requirement: number.calefa_yearly_cooling_requirement   # optional: shown next to the 12 months
  target: sensor.calefa_cooling_it_steers_for             # optional: shown while the year is being caught up
  learning:                                  # optional, Wavin Calefa 0.9.0: what the brake learning does
    status: sensor.calefa_brake_learning_status
    result: sensor.calefa_brake_learning_latest_result
    progress: sensor.calefa_brake_learning_trial_progress
    strength: sensor.calefa_brake_strength_now
    best: sensor.calefa_brake_strength_best_found
    swing: sensor.calefa_return_swing_last_day
  controls:                                  # optional fold-out: [entity, label, hint]; switch, number, select, button
    - title: Return limit
      items:
        - [switch.calefa_automatic_return_limit, Automatic return limit, Follows the cooling]
```

With `e8`/`e9` the cooling is exact; without them it is energy ÷ volume. Totals need long-term statistics.
