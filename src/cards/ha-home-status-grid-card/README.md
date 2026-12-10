# Home Status Card (`custom:ha-home-status-card`)

A single status tile for one topic. Pick the topic with `preset`.

## Ventilation preset: frost protection snowflake

The unit's own exchanger frost protection lowers the supply fan. That is a normal function, not a fault, so it is shown
as a small cool-blue snowflake on the tile icon (new look only), never in red or amber. Hover text:
"Frostsikring: tilluften skruet ned" (with the percent when `frost_supply_entity` is set).

```yaml
type: custom:ha-home-status-card
preset: ventilation
entity: sensor.ventilation_level
frost_protection_entity: binary_sensor.ventilation_frost_protection_active   # on = snowflake
frost_supply_entity: sensor.ventilation_reduced_supply_percent               # optional, adds "til 60 %" to the hover text
```

`frost_entity` is a different option: it is the frost risk state from the diagnostics ("risk" gives an amber warning).
