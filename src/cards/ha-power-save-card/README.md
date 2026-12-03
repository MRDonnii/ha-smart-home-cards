# HA Power Save Card

The whole low power mode ("sparetilstand") page in one card: the state with a big on/off button, the level, light and
"when" choices as buttons, what the chosen level switches off – and, while it runs, what each part does right now – the
plan with the price chart (and which level each part of a period gets), which parts each level holds, and the limits.

The card holds no saving logic. Everything comes from the entities below, so a YAML package and an integration can feed
it the same way. All entity ids are examples.

```yaml
type: custom:ha-power-save-card
entity: input_boolean.power_save                 # main switch (on/off)
level: input_select.power_save_level             # chosen level: Let / Mellem / Fuld (+ any automatic option, e.g. "Automatisk efter pris")
active_level: input_select.power_save_level_now  # optional: the level in use now (Let/Mellem/Fuld); else parts.aktivt_niveau
light: input_select.power_save_light             # optional: Normalt / Svagt / Slukket
when: input_select.power_save_when               # optional: when the plan runs (any options)
parts: sensor.power_save_parts                   # what each part does (schema below)
parts_setup: input_text.power_save_levels        # optional: JSON with the level matrix; shows "Tilpas niveauer"
plan: sensor.power_save_plan                     # periods (schema below)
plan_active: binary_sensor.power_save_plan_now   # optional: on while a period runs; attribute `slut` = its end
follow_plan: input_boolean.power_save_follow     # optional switch "Følg planen efter pris"
notify: input_boolean.power_save_notify          # optional switch "Besked dagen før"
saved_today: sensor.power_save_saved_today       # optional, kr
saved_total: sensor.power_save_saved_total       # optional, kr
saved_power: sensor.power_save_saved_power       # optional, W
price_limit: input_number.power_save_price_limit # optional, shown above the plan
auto_medium: input_number.power_save_auto_medium # optional, kr – shown for the automatic level
auto_full: input_number.power_save_auto_full     # optional, kr
auto_hold: input_number.power_save_auto_hold     # optional, min (else <base>_auto_hold_min next to auto_medium)
prices: [sensor.price_today, binary_sensor.price_tomorrow]  # optional: price entities for the Automatik graph (else the price card's Strømligning ones)
resolution: quarter                              # optional: quarter | hour | an entity whose state is quarter/hour
settings:                                        # optional: input_numbers with − / + buttons under "Indstillinger"
  - { entity: input_number.power_save_price_limit, name: Prisgrænse, info: Over den er strømmen dyr }
price_card: { type: custom:th-electricity-price-card, planned: [{ entity: sensor.power_save_plan, name: Sparetilstand }] }
label_name: Sparetilstand sluk                   # the label name shown in "Tilføj et stik"
title: Sparetilstand
icon_url: /local/sparetilstand/icon.png         # optional: an image instead of the leaf (or icon: mdi:…)
sort: impact                                     # optional: parts biggest saving first (default: the parts' own order; a button switches)
history: true                                    # optional (default): a 7-day bar chart from saved_total's statistics
```

## What it shows

- **Automatik** (when the level select has an automatic option): one switch "Skift niveau efter pris" (sets the automatic option, or
  back to the last fixed level), the price ladder "Automatisk let fra" (`price_limit`) < "Automatisk mellem fra" (`auto_medium`) <
  "Automatisk høj fra" (`auto_full`) with − / + that keep that order, "Hold et niveau mindst" (`auto_hold`), a status line
  ("Nu: Automatisk mellem (6,18 kr) · Næste: Høj kl. 18.00–18.30") and a graph of today's and tomorrow's prices with the limits as
  lines and the planned level as a band. The band is worked out in the card with the integration's rule (a level is held at least
  `auto_hold` minutes, a jump up to Høj comes at once), so it moves at once when a limit changes; the integration recomputes its
  plan on every number change. Those three numbers are left out of "Indstillinger". With a fixed level the section is folded and
  shows what the automatic level would do.
- **Hold time** moves in 1-minute steps; holding − / + down repeats.
- **Integration 0.1.0b10 (1–5 levels):** when the parts sensor has `niveau_liste` ([{ id, navn, fra_kr, graense_entity, farve, dele }])
  and the service `sparetilstand.set_niveauer` exists, the price ladder has one row per level (name, colour, − / + on its
  `graense_entity`), tapping a name renames the level (`set_niveauer { navne }`), "Tilpas niveauer" gets "Antal niveauer 1–5"
  (`set_niveauer { antal }`) and one column per level; a cell is written with `set_niveauer { dele: { <id>: { <key>: value } } }`.
  Names and colours come from `niveau_navne` / `niveau_farver`. The local graph uses b10's rule (any step up at once, a step down
  waits for the hold time). Without these attributes (b9) the card works as before with the three numbers in the config.
- **Sluk med bekræft (integration b11):** rows the integration marks with `advarsel` get a bell next to the name
  (shown when a level uses "Sluk med bekræft" or a speaker is set; tinted while a question is open). It opens a small
  panel: speaker in the room (any `media_player`), the spoken text, quiet hours, Gem and "Prøv beskeden" (calls
  `sparetilstand.proev_advarsel` only when pressed). The choice itself is the action "Sluk med bekræft" in the table.
  Without `advarsel` (b10) nothing changes.
- **Table per device (b10 `del_matrix`):** "Tilpas niveauer" shows one row per device (sections by `gruppe`: rooms, decorations,
  screen, heat pumps, ventilation, plugs, extractor, outdoor lights, own devices) and one column per level with a small choice of
  the row's `handlinger`; own cells (`egne`) are marked and offer "↺ Standard". A change calls `sparetilstand.set_del_niveau
  { del, niveau, handling | "standard" }`. "Fjern" (tap twice) on rows with `kan_fjernes` calls `fjern_enhed { del }`;
  "Tilføj enhed" searches the entities in `kan_tilfoejes.domains` (not `forbudte`, not already in the list), asks for a value for
  select/number (and a temperature or off for climate) and calls `tilfoej_enhed { entity_id, navn, vaerdi }`. On a phone the table
  becomes one level at a time (level buttons on top). Without `del_matrix` the old table per kind of part is shown.
- **1–5 levels:** the level names come from the `niveauer` attribute (parts or plan sensor), else Let / Mellem / Fuld. Colours follow
  the number of levels (1 red; 2 yellow, red; 3 green, yellow, red; 4 green, yellow, orange, red; 5 + purple), shared with the header,
  the status tile and the price card. With other levels than the classic three the band is the integration's own plan.
- **Names:** the level "Fuld" is shown as "Høj" everywhere (also in the header line and the status tile); the stored value stays "Fuld".
- **Parts without a meter:** the integration's warning "N del(e) uden måler" is counted again from `dele` (left out: the light row,
  parts with `ingen_maaler_noedvendig: true`, and Adaptive Lighting switches) and opens to show the names.

- **Running:** "Kører nu", the level in use as a coloured chip (Let green, Mellem amber, Fuld red), a bar through the period
  (coloured by the period's `niveauer`, the elapsed part solid, a dot at now, time left), price now against `price_limit`,
  "Sparet indtil nu" (only the measured saved_today – no guess added between updates) and "Sparer lige nu".
- **Pause (integration b21):** while it runs, or when a period is still ahead later today, a row "Pause: 1 t · 2 t · 3 t · 4 t ·
  Resten af dagen" calls `sparetilstand.pause { timer }` or `{ resten_af_dagen: true }`. While paused the top shows "Pause",
  until when ("Til kl. 15.30 – så fortsætter planen af sig selv") and a "Fortsæt nu" button (`sparetilstand.genoptag`). The (i)
  says it plainly: a pause puts everything back at once, the plan goes on by itself afterwards, and the pause holds after a
  restart. The header line and the front status tile show "pause til kl. 15.30" too.
- **Questions on the card (b21):** when a device asks "Skal den slukkes?" ("Sluk med bekræft"), the question shows under the top
  with one button per answer (e.g. "Sluk nu", "30 min mere", "Lad den køre"), so a wall tablet can answer
  (`sparetilstand.svar_spoergsmaal { del, svar }`). The buttons wait after a tap until the answer is seen. "30 min mere" asks
  again after half an hour; "Lad den køre" does not ask again until the device has been off and on again.
- **Plan for tomorrow (b21):** "I morgen · 4. december" shows the day as a 24-hour bar (each period coloured by its levels,
  skipped periods striped), one row per period with its levels and the expected saving, and "Spring over" / "Kør alligevel"
  (`sparetilstand.spring_periode { start, spring }`; today's periods have the same button). Under it: what each level turns off,
  "Niveau i morgen: Som valgt | Let | …" (`sparetilstand.laas_niveau { dato, niveau }`, empty = as chosen), and the expected
  saving for the day. Before the prices are out it says they normally come around 13.
- **Afterwards:** "Sparede ca. 21 kr i dag – mest på varmepumperne" from saved_today (attributes `dato` and `dele`
  `{ group: { kr } }`), and a 7-day bar chart from the recorder statistics of `saved_total` (`change` per day; fetched at most
  every 15 minutes, shared by all cards, hidden while it is all zero).
- **Each part:** what it does, its status while it runs, and its number on the right ("2,31 kr · sparet" or "· forventet");
  totals under the list (from `besparelse`, else the sum of the rows).
- **Errors:** an unavailable main switch shows "Svarer ikke" with a plain explanation and a disabled button; a missing parts
  or plan sensor says so in its own section.

The front status tile (`custom:ha-home-status-card`) shows the same state by itself when its entity is the integration's
`sensor.<name>_status` (next to `switch.<name>` and `sensor.<name>_plan`), or with `type_name: power_save` and
`power_save: { entity, level, plan, plan_active, saved_today }`: running = level + "Til kl. 21.15 · sparet 6,43 kr" with the
ring filling through the period, "Planlagt" + when, afterwards what the day saved.

## Attributes the card reads

`parts` (any state):

| attribute | shape |
|---|---|
| `niveauer` | `["Let", "Mellem", "Fuld"]` |
| `niveau_dele` | `{ "Let": {"l": "Normalt", "p": 1, "s": 1, "k": 1, "u": 1, "v": 0, "e": 0}, "Mellem": {...}, "Fuld": {...} }` – the level matrix. `l` light (Normalt/Svagt/Slukket), `p` decorations, `s` screen, `k` standby plugs, `u` extractor fan, `v` heat pumps, `e` ventilation; 1 = part of the level |
| `aktivt_niveau` | `"Mellem"` – the level in use now (used when `active_level` is not set) |
| `pris_nu` | `2.79` – the price the automatic level uses now (kr/kWh) |
| `dele` | list of parts, in display order (below) |

Each item of `dele`:

| key | meaning |
|---|---|
| `id` | unique id |
| `navn` | name, e.g. "Varmepumpe stuen" |
| `ikon` | mdi icon |
| `del` | matrix key (`l p s k u v e`); the part is on a level when `niveau_dele[level][del] == 1` (for `l`: light ≠ Normalt) |
| `med` | optional `{ "Let": true, ... }` – overrides the matrix for this part |
| `gor` | what it does when on the level, e.g. "Slukkes", "Ét trin ned i dyre timer" |
| `info` | one plain line under the name |
| `gor_lys`, `info_lys` | for `del: "l"` only: `{ "Normalt": ..., "Svagt": "Tænder svagt 20 %", "Slukket": "Tænder ikke selv" }` |
| `status` | while the mode runs: what it does right now, e.g. "Slukket nu", "Venter – i brug 80 W", "Var slukket i forvejen"; empty = nothing to say |
| `tone` | `ok` (done), `wait` (waiting) or empty |

`plan` (any state):

| attribute | shape |
|---|---|
| `perioder` | `[{ "start": iso, "slut": iso, "maks": 10.26, "kor": true, "niveauer": [{ "start": iso, "slut": iso, "niveau": "Let" }] }]` – expensive periods today and tomorrow; `kor` = the day is expensive enough to run; `niveauer` = the level through the period (one item for a fixed level) |
| `blocks` | `[{ "start": iso, "end": iso }]` – the periods that will actually run (also drawn by the price card) |
| `perioder[].id`, `perioder[].sprunget_over` | b21: the period's id (its start) for `spring_periode`, and whether it is skipped |
| `i_morgen` | b21, optional: `{ dag, dato, priser_klar, laast_niveau, laast_navn, kan_laase: [{ id, navn, farve }], perioder: [{ id, start, slut, kor, korer, sprunget_over, maks, niveauer: [{ start, slut, niveau, navn, farve }], forventet_kr }], niveau_enheder: { level: ["Pynt: slukkes", …] }, forventet_kr, tekst }` |

b21 also reads, all optional: `pause` and `spoergsmaal` on the parts sensor (`pause: { til, fra, resten_af_dagen, genoptager }`,
`spoergsmaal: [{ del, navn, titel, besked, spurgt, udsat_til, knapper: [{ svar, titel }] }]`) and `pause_til` on the main switch
or `sensor.<name>_status`. The new buttons only show when the integration has the matching service, so an older integration
looks as before.

`parts_setup` is written as compact JSON of `niveau_dele` (it must stay within 255 characters). Taps call the service of
each entity's own domain: `input_boolean`/`switch` `turn_on`/`turn_off`, `input_select`/`select` `select_option`,
`input_text`/`text` and `input_number`/`number` `set_value`. `active_level` may be an `input_select` or a `sensor`.
Extra attributes on the parts sensor (e.g. `valgt_niveau`, `lys_valg`) are ignored; the card reads those from the entities.

## Optional: savings, suggestions and problems

All optional – with none of them the card looks as before. Read from the `parts` sensor (else the `plan` sensor).

| where | key | meaning |
|---|---|---|
| each `dele` item | `forventet_kwh`, `forventet_kr` | expected saving in the next/current period (number or null) |
| | `sparet_kwh`, `sparet_kr` | saved today |
| | `aktiv` | true while it counts – shows "sparet ca. 3,20 kr · 0,6 kWh", else "forventet …" (hidden when 0/null) |
| | `sparet_i_alt_kr`, `sparet_i_alt_kwh`, `kilde`, `metode` | all-time total, meter entity and method text (carried, not shown per row) |
| `besparelse` | `fase` (`forventet`/`sparet`), `dag`, `periode`, `forventet_kwh/kr`, `sparet_kwh/kr`, `sparet_i_alt_kr`, `metode` | one total line in the top block, `metode` as a small line under it |
| `forslag` | `[{ navn, ikon, tekst, start, besparelse_kr }]` | the section "Gode tidspunkter" (hidden when empty) |
| `fejl` | `["Mangler: sensor.x"]` | a small warning box under the top block |
| `forslag_nye` | `{ tid, status, afviste, enheder: [...], standby: [...], graenser: { dage, niveauer: [{ id, navn, nu, forslag, top_pct, timer_om_ugen }] } }` | b24: the panel "Forslag" – suggested devices (`navn`, `tekst`, `kategori_navn`, `handling_tekst`, `kr_aar`, `forsigtig`) with "Tilføj"/"Afvis", the high standby section and the limit table with "Brug forslaget" (hidden when absent) |

## Optional: light profiles and extras

Read from the `parts` sensor; all optional. `lysprofiler` (list of rooms `{ rum, navn, aktiv, lamper: [{ id, navn, gruppe }], profil: null | { lys, pct, mork, altid, niveauer, lux, lux_max } }`) gives the collapsed section "Lysprofiler"; tapping a room edits it inline (lamps, brightness, "only when dark", "always dim") and calls `sparetilstand.set_lysprofil` `{ area_id, lys, pct, mork, altid }` or `sparetilstand.slet_lysprofil` `{ area_id }`. `funktioner` (`lysprofiler`, `dagsrapport`, `tomt_hus_fuld`, `maskineforslag`, `forvarmning`, booleans) gives the "Ekstra" switches, which toggle `switch.sparetilstand_<name>`.

## Optional: overview (Sparetilstand 0.1.0b25)

Found by the main entity's base name (`switch.sparetilstand` → `sensor.sparetilstand_…`), or set `off_now` / `history`.

- **Slukket lige nu** – `sensor.<base>_slukket_nu`, attribute `liste`: `[{ id, navn, ikon, status: slukket|billig|venter|fejl|overstyret, tekst, siden, kan_taendes }]` and `aktiv`. Each row that can be switched on gets "Tænd igen" (a waiting device "Lad være"), which calls `sparetilstand.taend_igen { del: id }`.
- **Besparelse over tid** – `sensor.<base>_besparelse_historik`: `dage` (`[[date, kr, kWh], …]`, up to 400 days), `maaneder` (the last 12 months), `aar_kr`, `top_maaned`, `top_aar`. Month view (one bar per day, ‹ › between months) and year view (12 months); tap a bar to read it.
- **Front card** `custom:ha-power-save-off-card` (`entity`, `max` = 3, `navigation_path`): a small "Slukket lige nu" list that only takes space while Sparetilstand saves and something is held.
- The shared price charts (`shared/price-plan.js`) read the plan attribute `forventet_pr_time` (`[{ start, slut, kr, kwh }]` per price slot): the tooltip says "sparer ca. X kr" for the hovered hour and the plan line under the chart ends with the expected total for the period.

## Optional: Sundhedstjek, Prøv i morgen, Kopiér opsætning (Sparetilstand 0.1.0b26)

Shown only when the parts sensor has a `sundhed` attribute (the integration from 0.1.0b26):

- `sundhed`: `{ ok, tid, antal, tjekket, problemer: [{ entity_id, navn, tekst, slags }], besked_sendt_for }`. The panel
  "Sundhedstjek" shows "Alt klar" or the list, and a warning at the top of the card lists what must be looked at.
  "Tjek nu" calls `sparetilstand.sundhedstjek`.
- "Prøv i morgen" calls `sparetilstand.proev_i_morgen` (response only, touches nothing) and shows the levels, a
  timeline of what is switched and put back, and a table per part.
- "Kopiér opsætning": `sparetilstand.eksporter_opsaetning` (download as a file or copy as text, or the backup from
  before the last import) and `sparetilstand.importer_opsaetning` (check first, then map or skip each device or room
  this Home Assistant does not have, then import; the phones only when ticked).

## Optional: Forbered før perioden (Sparetilstand 0.1.0b27)

Rows the integration can prepare carry `forbered`: `{ valg: [{ id, navn }], enhed: "°C"|"trin"|"", minutter, min, maal, vaerdi, tekst, nu }`
(`min` 0 = off, the default). The row's (i) shows "Forbered før perioden" (when, what, degrees/step) and saves with
`sparetilstand.set_forbered { del, minutter, maal, vaerdi }`. "Prøv i morgen" shows the result's `forbered` list
(`[{ del, navn, fra, til, tekst }]`) and the timeline kind `forbered`.
