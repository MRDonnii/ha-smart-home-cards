# TH Tesla Premium Card

`custom:th-tesla-premium-card` er hele Tesla-siden som én samlet flade. Den bruger præcis den samme
opsætning som [`th-tesla-dashboard-card`](../th-tesla-dashboard-card) og har de samme oplysninger og knapper.
Kun udseendet er nyt.

- **Ét billede af bilen** øverst. Når kablet er i, vises fotoet med kablet, og kablet lyser og flyder, mens bilen lader.
  Ellers vises bilen parkeret. Fotoet set ovenfra bruges ikke.
- **Batteriringen og bilknapperne** ligger rundt om bilen. Lys og farve bag bilen følger det, bilen gør: grønt, når den
  lader, blåt med kabel i og gult, når den er ude.
- **Sektioner, der åbner sig selv, når de er aktuelle**, og ellers står som én linje (fx "Klima · Slukket"):
  - Opladning: når kablet er i, bilen lader, "Lad nu" gælder eller en midlertidig plan er sat.
  - Klima: når klimaet er tændt, eller når "Klar kl." starter inden for 12 timer.
  - Placering: når bilen ikke er hjemme.
  - Dæktryk: når et dæk har for lavt eller for højt tryk.
  - Hjul: i månederne for hjulskifte (marts, april, oktober, november), eller når EV Ledger foreslår et skift.
  - Kørsel og økonomi: står åben på en stor skærm og er én linje på mobilen.
  - Offentlig ladning åbner sig efter en opladning ude, eller når en opladning mangler pris.
- **Advarsler kun, når noget er galt**: dæktryk, opladninger uden pris, bilen svarer ikke, eller målet nås ikke.
- **"Lad nu" til bilen tages fra** (EV Ledger 0.17, `manual_hold` på ladestatus): siden skriver
  "Lad nu gælder, til bilen tages fra" og spørger, før du skifter ladeplan.
- **Anslået batteri** (EV Ledger 0.17, `battery_level_estimated`): ringen bliver stiplet og skriver "anslået".
- **"Bilen er færdig"** (EV Ledger – Smart Charge, `binary_sensor.<bil>_charge_report`): når en opladning er færdig,
  vises en kort rapport lige under bilen, så længe rapporten er tændt (mens kablet sidder i og ca. 10 minutter efter, at
  stikket er taget ud). Den viser pris, energi, gennemsnitspris og hvad du sparede ved at vente, hvornår bilen ladede og
  hvor længe før "klar kl." den var færdig, og et lille søjlediagram over natten pr. kvarter (grøn = billig strøm,
  orange/rød = dyr). Tryk på rapporten for at se ladeperioderne, effekten og CO₂. Kortet finder selv rapporten ud fra
  `smart_charge`; vil du bruge en anden, så sæt `charge_report: binary_sensor.min_bil_charge_report`
  (`charge_report: false` skjuler den).

Tryk på en linje for at åbne eller lukke den. Alle knapper kan altid nås.

## Eksempel

```yaml
type: custom:th-tesla-premium-card
# resten som th-tesla-dashboard-card: name, vehicle, location_entity, entities,
# smart_charge, car_controls, ready_schedule …
# charge_report: binary_sensor.min_bil_charge_report   # valgfri, findes ellers selv
```

Et helt view med kortet ligger i [`docs/tesla-premium-view.example.json`](../../../docs/tesla-premium-view.example.json).
