# HA Ventilation Insight Card

Ventilation with heat recovery: savings, air paths, CO2 and humidity, a week of temperatures, month by month, condition.

```yaml
type: custom:ha-ventilation-insight-card
show: [hero, usage, air, temps, condition, months]   # optional
recovered_energy: sensor.recovered_heat_energy       # kWh, total
afterheat_energy: sensor.afterheat_energy            # optional
unit_energy: sensor.ventilation_energy               # kWh, total
heat_price: sensor.heat_price                        # kr/kWh
electricity_price: sensor.electricity_price
outdoor: sensor.outdoor_air
before: sensor.air_after_exchanger                   # optional
supply: sensor.supply_air
extract: sensor.extract_air
exhaust: sensor.exhaust_air                          # optional
efficiency: sensor.recovery_percent
airflow: sensor.supply_airflow                       # optional, m³/h
extract_percent: sensor.extract_fan
supply_percent: sensor.supply_fan
power: sensor.ventilation_power
level: sensor.level
reason: sensor.reason
co2: sensor.highest_co2
co2_room: sensor.highest_co2_room
co2_limit_entity: number.co2_setpoint                # or co2_limit: 800
humidity: sensor.highest_humidity
humidity_room: sensor.highest_humidity_room
humidity_limit_entity: number.humidity_setpoint      # or humidity_limit: 55
pm25: sensor.pm25
filter: sensor.filter_life
filter_hours: sensor.filter_hours
diagnostics: sensor.diagnostics
diagnostics_text: sensor.diagnostics_text
frost: sensor.frost
bypass: binary_sensor.bypass
balance: sensor.air_balance
sfp: sensor.sfp
extra:                                               # optional, more tiles in the condition panel
  - { entity: sensor.attic, name: Attic, digits: 1 }
  - { entity: binary_sensor.bus, name: Bus, ok: "on", ok_text: Healthy, bad_text: Waiting }
```
