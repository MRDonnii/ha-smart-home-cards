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
show: [hero, usage, expected, days, lines, split, table]   # optional, parts to draw
outside: sensor.outdoor_at_the_house   # optional, shown in the hero
pressure: sensor.heating_pressure      # optional, shown in the hero
usage_kind: day                        # optional first period of the use chart (week)
split_day: { heat: sensor.heating_today, water: sensor.hot_water_today, extra: sensor.air_heating_today, extra_name: Of which air }
# or total: instead of heat:, then heat = total - water
split_month: { heat: sensor.heating_month, water: sensor.hot_water_month }
```

With `e8`/`e9` the cooling is exact; without them it is energy ÷ volume. Totals need long-term statistics.
