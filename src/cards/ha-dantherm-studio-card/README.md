# HA Dantherm Studio Card (V2)

Over-engineered, animated professional cartoon-illustrated V2 dashboard card for Dantherm ventilation units (`custom:ha-dantherm-studio-card`).

Combines a full-page interactive experience in one unified card (with optional `sections` filtering):

- **Hero stage**: live airflow, fan speeds, power, attic temperature, 30-day recovery skyline, animated heat recovery gauge, and 4 KPI tiles.
- **2.5D animated cutaway unit**: DOM-stable continuous 60 FPS animations for both centrifugal fans, color-coded airflow streamlines, pleated filters, diamond heat exchanger with frost alert, motorized bypass damper with travel gear, water afterheat coil with copper flow/return pipes & Shelly pulse ring, and Raspberry Pi / RS485 / HAC1 bus.
- **Command bridge & Frost-locked Thermostat**: full mode, fan level, standby dialog, quick boost, bypass, fireplace, bonfire, free cooling / active cool dialog, and circular drag thermostat with strict frost-lock protection, valve opening bar and learning model line.
- **Interactive charts & ledger**: usage/recovery bar chart (7 days / 30 days / 12 months), CO₂ & humidity meters with 48h sparklines, 7-day 4-line thermal ribbon chart, health tiles, and month-by-month savings ledger.

```yaml
type: custom:ha-dantherm-studio-card
title: Dantherm
unit_name: DANTHERM · HCH5
afterheat_coil: water
entities:
  outdoor_temperature: sensor.example_outdoor_temperature
  supply_temperature: sensor.example_supply_temperature
  extract_temperature: sensor.example_extract_temperature
  exhaust_temperature: sensor.example_exhaust_temperature
  afterheat_before: sensor.example_air_before_coil
  afterheat_climate: climate.example_afterheat
  water_flow: sensor.example_water_flow
  water_return: sensor.example_water_return
  supply_fan_rpm: sensor.example_supply_fan_rpm
  extract_fan_rpm: sensor.example_extract_fan_rpm
  bypass: binary_sensor.example_bypass_active
```
