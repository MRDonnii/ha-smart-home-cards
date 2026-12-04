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

Tryk på en linje for at åbne eller lukke den. Alle knapper kan altid nås.

## Eksempel

```yaml
type: custom:th-tesla-premium-card
# resten som th-tesla-dashboard-card: name, vehicle, location_entity, entities,
# smart_charge, car_controls, ready_schedule …
```

Et helt view med kortet ligger i [`docs/tesla-premium-view.example.json`](../../../docs/tesla-premium-view.example.json).
