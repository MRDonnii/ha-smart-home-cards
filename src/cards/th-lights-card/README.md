# TH Lights Card

`custom:th-lights-card` – a lighting page that anyone can use on a phone or a tablet. Danish UI in plain words.

- A count of the lights that are on ("4 lys tændt"), split into Inde / Ude / Jul.
- Quick buttons: *Sluk alt inde*, *Tænd udelys*, *Sluk udelys*, *Sluk alt*. They act at once and show a note for 6 s
  with *Fortryd*, which puts every lamp they changed back the way it was. They only touch lamps in the card.
- Filter chips *Alle · Inde · Ude · Jul* (only the zones in use); the choice is remembered on the device.
- One section per group with an icon, "2 af 3 tændt" and a switch for the whole group (also with *Fortryd*).
- One big tile per lamp: tap to switch on or off (the tile changes at once; if the lamp has not answered within 4 s it
  goes back and says *Svarede ikke*). Lamps that cannot be reached are greyed out (*Ikke forbundet*) and cannot be tapped.
- Dimmable lamps get a small slider button, and a long press opens the same panel: a large brightness slider,
  warm ↔ cold for lamps that support it, colour presets for colour lamps and *Flere indstillinger* (Home Assistant's own
  dialog). The panel closes on a tap outside it or with Escape.
- Works for `light.*`, `switch.*` and other on/off entities (`homeassistant.toggle`).
- The card is built once; Home Assistant updates only repaint the tiles that changed (no jump to the top on iPhone).
  No endless animations.

```yaml
type: custom:th-lights-card
title: Lys               # optional, default "Lys"
quick_actions: true      # optional, default true
style: new               # optional: new | classic (default new)
style_entity: input_boolean.example_look   # optional: on = new, off = classic
groups:
  - name: Stue
    icon: mdi:sofa
    zone: inde           # inde | ude | jul (default inde)
    entities:
      - entity: light.example_living_lamp
        name: Lampe
      - entity: switch.example_cabinet_light
        name: Underskab
        icon: mdi:lightbulb-outline
  - name: Indkørsel
    zone: ude
    entities:
      - entity: light.example_driveway
      - entity: switch.example_garden_light
        name: Have
        warning: Kan slå HPFI fra
  - name: Jul
    zone: jul
    entities:
      - switch.example_christmas_tree     # a plain entity id works too
```

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `title` | `Lys` | Heading. |
| `quick_actions` | `true` | Show the quick buttons (`false` hides them). |
| `style` / `style_entity` | `new` | New or classic look (see `src/shared/look.js`). |
| `groups[].name` | `Gruppe N` | Section name. |
| `groups[].icon` | by zone | Section icon. |
| `groups[].zone` | `inde` | `inde`, `ude` or `jul`: used by the quick buttons and the filter. |
| `groups[].entities[]` | – | An entity id, or `{ entity, name, icon, warning }`. `warning` is a short note shown on the tile. |

*Sluk alt inde* acts on groups with `zone: inde`, *Tænd/Sluk udelys* on `zone: ude`, *Sluk alt* on every lamp in the
card. A lamp listed in more than one group is counted once.
