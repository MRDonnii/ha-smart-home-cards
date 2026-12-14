# TH Electricity Price Card

`custom:th-electricity-price-card` – Danish electricity prices from [Strømligning](https://github.com/MTrab/stromligning)
as bars or a line for 24 h, 48 h or 7 days, the price breakdown, the cheapest window, advice per appliance and an
optional car charging plan (EV Ledger).

```yaml
type: custom:th-electricity-price-card
# Strømligning sensors (these are the defaults)
current: sensor.stromligning_current_price_vat
mean: sensor.stromligning_today_mean_vat
forecast: sensor.stromligning_forecasts_vat
tomorrow: binary_sensor.stromligning_tomorrow_available_vat
levels:                  # fixed price levels, see below
  cheap: input_number.elpris_billig_under
  dear: input_number.elpris_dyrt_fra
  very_dear: input_number.elpris_meget_dyrt_fra
  extreme: input_number.elpris_ekstremt_dyrt_fra
days: true               # day averages below the chart (never on phones)
advice: true             # tap the price badge for advice
fill_height: true
```

## Price levels

What counts as cheap or dear is a fixed price in kr/kWh (the total price including tariffs, taxes and VAT), not the
day's own range – so the dearest hour of a cheap day is not called "very dear".

| Level | Price | Bars | Badge |
|---|---|---|---|
| Cheap | below `cheap` | green | "Billig nu" |
| Normal | `cheap` – `dear` | yellow-green | "Normal pris" |
| Dear | from `dear` | yellow | "Dyrt nu" |
| Very dear | from `very_dear` | red, pulsing | "Meget dyrt nu", MEGET DYRT over the period |
| Extremely dear | from `extreme` | magenta | "Ekstremt dyrt nu", EKSTREMT DYRT over the period |

Each level is a number or an entity (an `input_number`, `number` or `sensor`), so the thresholds can be changed from
Home Assistant without editing the card. Without `levels` the card uses **1.50 / 3.00 / 3.75 / 5.00 kr/kWh**.
The MEGET/EKSTREMT DYRT badge only shows when the whole dear period (above `dear`) is inside the chart.

The helpers in a package (`packages/elpris_niveauer.yaml`), then set the values once in Settings → Helpers:

```yaml
input_number:
  elpris_billig_under:
    name: Elpris – billig under
    min: 0
    max: 10
    step: 0.05
    unit_of_measurement: kr/kWh
    mode: box
  elpris_dyrt_fra:
    name: Elpris – dyrt fra
    min: 0
    max: 10
    step: 0.05
    unit_of_measurement: kr/kWh
    mode: box
  elpris_meget_dyrt_fra:
    name: Elpris – meget dyrt fra
    min: 0
    max: 15
    step: 0.05
    unit_of_measurement: kr/kWh
    mode: box
  elpris_ekstremt_dyrt_fra:
    name: Elpris – ekstremt dyrt fra
    min: 0
    max: 20
    step: 0.05
    unit_of_measurement: kr/kWh
    mode: box
```

The levels can also be picked in the card's visual editor under "Prisniveauer (kr/kWh)", or written as plain numbers:

```yaml
levels: { cheap: 1.5, dear: 3, very_dear: 3.75, extreme: 5 }
```

## Car charging

`charge: { plan, mode, cost, energy, cable, tracker, charger_mode, charging, soc, target, name }` – EV Ledger's plan as
bubbling bars while the car is plugged in at home. `charger_mode` (e.g. Zaptec's `sensor.<charger>_charger_mode`)
decides whether the car charges; `charging` (the car's charging sensor) is only used when the charger reports nothing.

## Planned loads and the next cheap period

Both are off unless set, so a card without them looks as before.

```yaml
planned: true        # the car's EV Ledger plan (charge.plan) as a soft band with a small car icon, also before the car is plugged in (dashed then; shown as "cheapest to charge – car not plugged in", never as planned; the plug sensor is `charge.cable` or auto-found as EV Ledger's `binary_sensor.<car>_plugged_in`, unknown = not plugged in)
# planned:           # or extra real plans: any entity with a `blocks` attribute ([{start, end}])
#   - { entity: sensor.example_plan, name: Opvasker, icon: dish }   # icon: car | bolt | wash | dry | dish | heat
next_cheap: true     # a line over the chart: "Næste billige periode kl. 02–05" and its average price
```

The next cheap period is the next run of at least one hour, within the next 24 hours, in the cheapest price level ahead and
at most 10 % (at least 0.15 kr) above the lowest price there. Each price keeps its own length, so quarter and hour prices both work.
The planned loads are also listed next to it, and the chart's pointer label names them. A plan whose periods carry levels (the sparetilstand plan: `perioder[].niveauer` with `start`/`slut`/`niveau`) gets its band coloured by level – Let green, Mellem amber, Fuld (shown as "Høj") red, the same colours as the power save card – with a small level bar in the list and "Sparetilstand: mellem 14.30–17.00" in the pointer label; without levels the band keeps one colour. The sparetilstand plan (`sensor.sparetilstand_plan`) is shown this way by default wherever the card is used, also without `planned` – only while a period is planned or running; `power_save: false` hides it, `power_save: sensor.x_plan` picks another plan. Only the thin line at the bottom takes the level colours (the bars are unchanged), and the list line says the level now ("Sparetilstand mellem nu–21.15"). With 1–5 levels (`niveauer` on the plan or the `_dele` sensor) the colours follow the number of levels: 1 red; 2 yellow, red; 3 green, yellow, red; 4 + orange; 5 + purple.

## Chart animations & power-save styles

Open the card's visual editor under **Animationer & visning** (or configure directly in YAML) to choose a quick preset or mix individual styles for cheap hours, expensive peaks, power save and line chart motion:

```yaml
animation_preset: classic          # classic | nordic | luxury | vivid | zone | cyber | nature | spotlight | cinema | calm
cheap_animation: auto              # auto | bubbles | bolts | aurora | shimmer | wave | fireflies | rays | prism | spotlight | ripple | pulse | off
expensive_animation: auto          # auto | sparks | ember | beacon | electric | hazard | lava | laser | heartbeat | flame | pulse | off
power_save_animation: auto         # auto | classic | flow | aurora | zone | wave | rails | leaves | glass | frame | breathe | minimal
line_animation: auto               # auto | comet | plasma | flow | stars | pulse | off
ev_animation: auto                 # auto | same | bubbles | bolts | aurora | shimmer | wave | fireflies | rays | prism | spotlight | ripple | pulse | off
now_animation: auto                # auto | pulse | radar | glow | static
animation_preview: false           # true temporarily shows cheap, expensive and power-save demos together
animation_switcher: false          # true adds a compact quick-switcher bar above the chart to cycle styles live
```

Without any of these keys, the card uses `classic` (`bubbles`, `sparks`, `classic`, `comet`) — unchanged from earlier versions.

## New or classic look

`style: new | classic` or `style_entity: input_boolean.…` (on = this card, off = `custom:ha-electricity-price-card`
configured under `classic:`), as described in the main README.
