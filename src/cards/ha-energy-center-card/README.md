# HA Energy Center Card

One energy page with tabs: **Oversigt** (overview), **Strøm** (electricity, phases, consumer groups),
**Fjernvarme** (district heating), **Vand** (water) and **Billader** (EV charger). Values update live and
"today" figures come from Home Assistant's statistics.

```yaml
type: custom:ha-energy-center-card
title: Energi
subtitle: Hjemmets energioverblik
entities:
  grid_power: sensor.main_meter_power          # W, required for the electricity tab
  grid_energy: sensor.main_meter_energy        # kWh total
  grid_price: sensor.electricity_price         # kr/kWh
phases:
  - name: A
    power: sensor.phase_a_power
    current: sensor.phase_a_current
    voltage: sensor.phase_a_voltage
groups:
  - name: Kitchen
    icon: mdi:fridge-outline
    entities:
      - entity: sensor.dishwasher_power
        name: Dishwasher
        icon: mdi:dishwasher
```

## Extra cards in the heat tab

`heat_hero:` (a card config) replaces the key figures at the top of **Fjernvarme**. `heat_history: false` leaves out the
built-in chart.

`tab_cards:` puts own cards at the bottom of a tab (`overview`, `power`, `heat`, `water`, `ev`, `bill`), same form as
`heat_cards`:

```yaml
tab_cards:
  power:
    - bare: true
      card: { type: custom:ha-elforbrug-historik-card, entity: sensor.energy_history }
```

`heat_cards:` puts your own cards under the chart in **Fjernvarme**. Each entry is a card, or a card with a heading. Add `bare: true` for a card
that draws its own panels:

```yaml
heat_cards:
  - title: Cooling per month
    icon: mdi:thermometer-minus
    card:
      type: entity
      entity: sensor.example_cooling
```

## Entities

Every key is optional and the card never fails on a missing sensor. Only what is set up is shown: a key counts
as set up when it is listed under `entities:` (shown as "—" while its entity is unavailable or missing). Tiles,
energy-flow nodes, charts and sections whose keys are not set up are hidden, and the remaining tiles share the
row. A home with only electricity and district heating, for example, gets no water or EV tiles, no "Målte
grupper"/"Umålt" flow nodes, no "Aktuel effekt" box without `heat_power`, no phase section with `phases: []` and
no group section without `groups`.

| Tab | Keys |
|---|---|
| Electricity | `grid_power` (W), `grid_energy` (kWh), `grid_cost`, `grid_price`, `grid_returned` (kWh exported), `grid_apparent` (VA), `meter_temperature`, `measured_power` (sum of measured consumers, W), `unmeasured_power` (W) |
| District heating | `heat_power`, `heat_energy`, `heat_cost`, `heat_price`, `heat_flow`, `heat_supply`, `heat_return`, `heat_cooling` |
| Water | `water_flow` (L/min), `water_total` (m³), `water_cost_today`, `water_price` |
| EV charger | `ev_power`, `ev_energy_today`, `ev_energy_month`, `ev_energy_total`, `ev_year` (EV Ledger's *charging cost this year*: the year view uses its month list), `ev_session`, `ev_cost_today`, `ev_mode` |

## Tabs

The district heating, water and EV tabs appear only when at least one of their entities exists in Home
Assistant, so an installation without district heating, a water meter or a car gets no empty tabs. To choose
the tabs yourself, list them: `tabs: [power, heat, water, ev]` (the overview is always shown).

The tab bar carries the class `swiper`, so with [hass-swipe-navigation](https://github.com/zanna-37/hass-swipe-navigation)
a sideways swipe on the tabs scrolls the tabs instead of switching dashboard view. No separate fix resource is needed.

## Other options

| Option | Default | Description |
|---|---|---|
| `phases` | three phases A/B/C | List of `{name, power, apparent, power_factor, current, voltage, frequency}`. |
| `groups` | none | Consumer groups `{name, icon, entities: [{entity, name, icon}]}`, shown on the electricity tab. |
| `default_tab` | `overview` | Tab that opens first. |
| `heat_subtitle` | meter line with `heat_power`, else none | Subtitle of the district heating tab; `""` hides it. |
| `accounting_tolerance_w` | 25 | Warn when measured consumers and the main meter differ by more than this. |
| `phase_moderate_a`, `phase_high_a` | 3, 6 | Phase imbalance thresholds in ampere. |
| `water_high_flow_lpm` | 15 | Water flow above this is shown as high (display only, no leak alarm). |
| `ev_charging_threshold_w` | 0 | EV power above this counts as charging. |

## Strøm-detaljer (Strøm-fanen)

Øverst i Strøm-fanen: nøgletal, døgnet time for time pr. gruppe (24 t / 7 dage / 30 dage, med eller uden billader),
elprisen i sin egen graf på samme tidsakse, pris pr. time, grundlast (laveste nattetime de sidste 30 dage, omregnet til
kWh og kr om året), umålt forbrug (hovedmåler minus alle målere) og top 10 forbrugere i dag. Effekt hentes som
timegennemsnit fra recorderens statistik; timeprisen regnes ud fra `grid_cost` ÷ `grid_energy`.

```yaml
power_detail:
  enabled: true            # false skjuler delen
  max_series: 7            # flere grupper samles i "Øvrigt"
  other_name: Øvrigt
  shiftable:               # udstyr der kan flyttes; tippet viser hvad seneste kørsel havde kostet i billigste time
    - sensor.dishwasher_power
groups:
  - name: Have
    chart_group: Øvrigt    # vis gruppen sammen med en anden i grafen
    entities: [...]
```

Billader-gruppen er den gruppe, der indeholder `ev_power` (eller har `ev: true`).
