# HA EV History Card

Bilens forbrug fra [EV Ledger](https://github.com/MRDonnii/evledger): hvad der er ladet og hvad det har kostet pr. måned eller pr. dag (hjemme og ude, med året før som skygge), hvornår på døgnet der lades, og en liste over alle opladninger og ture med tider, batteri og afstand.

```yaml
type: custom:ha-ev-history-card
entity: sensor.bil_charges          # EV Ledger: opladninger
# trips_entity: sensor.bil_trips     # standard: samme bil, _trips
# year_entity: sensor.bil_charging_cost_this_year
# efficiency_entity: sensor.bil_efficiency_vs_rated   # batteriets størrelse, til kWh pr. tur
title: Forbrug
```

Med EV Ledger 0.16.3 eller nyere henter kortet hele historikken (`evledger/history`). Med en ældre version viser det de seneste 20 opladninger og ture og årets måneder fra `year_entity`.
