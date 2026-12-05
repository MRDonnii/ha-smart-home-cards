# Waste Journey – opsætning og helpers

Korttype: `custom:ha-waste-journey-card`. Installeres med den samlede **HA Smart Home Cards**-pakke.

Kortet viser dine eksisterende afhentningsdata. Det opretter ikke sensorer, helpers, kalenderaftaler eller påmindelsesautomationer.

## Det skal være klar

| Funktion | Hvad skal du have? | Krævet? |
|---|---|---|
| Skraldebiler og antal dage | En sensor pr. affaldstype med et helt antal dage som tilstand, fx `0`, `1` eller `14` | Ja, for at vise afhentninger |
| Datoer og afhentninger i kortets kalender | Attributten `date` på hver sensor, i formatet `YYYY-MM-DD` | Ja, for dato/kalendervisning |
| Samlet næste afhentning | En tilsvarende sensor valgt under **Næste afhentning** (`next_entity`) | Valgfri; ellers vælger kortet den nærmeste af affaldstyperne |
| Knappen **Sat ud / Fortryd** | En **Tekst**-helper (`input_text`) under **Kvittering** (`confirm_entity`) | Valgfri; den næste afhentning skal også have en `date` |
| Klokkeslæt og nedtælling | En eksisterende kalender (`calendar_entity`) med næste aftale på afhentningsdatoen og med start-/sluttid | Valgfri; heldagsaftaler giver ikke klokkeslæt |
| Dag/nat i illustrationen | `sun.sun` eller en anden sol-entitet under **Sol** | Valgfri; standard er `sun.sun` |
| Egen handling ved kvittering | Et script under **Kvittering: script** (`confirm_script`) | Valgfri; lad feltet være tomt ved normal opsætning |

**Du behøver ikke en helper til hver affaldstype.** Affaldssensorerne skal komme fra din affaldsintegration eller en anden kilde med dine faktiske tømmedatoer. En tom Tal-helper ved ikke, hvornår skraldebilen kommer.

## Kontrollér affaldssensorerne

Åbn HA's **Værktøjer → Tilstande** (i ældre HA: **Udviklerværktøjer → Tilstande**) og find sensoren. Den skal eksempelvis vise:

```yaml
# Eksempel på sensorens tilstand og attributter – dette er ikke kortets YAML.
entity_id: sensor.affald_pap
state: "5"
attributes:
  date: "2026-12-10"
  name: "Pap og papir"
  description: "Tømmes hver 14. dag"
  date_short: "10. dec."
  date_long: "Torsdag den 10. december"
```

`name`, `description`, `date_short`, `date_long` og `icon` er valgfrie. Sensorens tilstand skal være et antal dage; en dato eller en tekst som “i morgen” kan ikke bruges direkte som nedtælling. Viser din integration kun datoer eller kalenderaftaler, skal dens data først omsættes til sensorer med formatet ovenfor. Kortet laver ikke selv den omsætning.

Datoen i eksemplet er kun et format-eksempel. Dine egne sensorer skal opdatere antal dage og dato automatisk fra din datakilde.

## Opret den valgfrie “Sat ud”-helper

1. Åbn **Indstillinger → Enheder og tjenester → Hjælpere → Opret hjælper**.
2. Vælg **Tekst**.
3. Giv den fx navnet **Affald sat ud**. En maksimal længde på mindst **10** tegn er nok til datoen.
4. Gem og kontrollér dens faktiske entity-id, fx `input_text.affald_sat_ud`.
5. Vælg helperen i korteditorens **Kvittering: input_text med datoen for “sat ud”**.
6. Lad **Kvittering: script** være tomt, medmindre du allerede har et script til formålet.

Når næste afhentning er i dag eller i morgen, vises knappen. **Sat ud** skriver afhentningsdatoen til helperen, og **Fortryd** skriver en tom tekst. Kortet viser kvitteringen, når helperens indhold matcher den næste afhentnings `date`. Når datoen skifter, gælder den gamle kvittering ikke længere; en nulstillingsautomation er derfor ikke nødvendig.

Hvis du har egne påmindelsesautomationer, skal de selv kontrollere, om helperens værdi matcher næste afhentningsdato, før de sender en påmindelse. Kortet deaktiverer ingen automationer.

## Sæt kortet op i GUI

1. Tilføj **HA Waste Journey Card** på dashboardet.
2. Vælg evt. sensoren for **Næste afhentning**.
3. Tryk **Tilføj affaldstype** for hver type og vælg dens **Sensor**. Angiv navn, ikon og farve.
4. Angiv evt. **Dage mellem tømninger**, fx `14`. Det styrer den tegnede fyldningsgrad og behøver ingen helper.
5. Tilføj evt. Tekst-helperen og kalenderen i felterne ovenfor.
6. Gem kortet.

**Hører til** kan udfyldes med kommasepareret tekst, fx `Aviser, Papkasser, Æggebakker`. Det er vejledningstekst på kortet og kræver ingen helper.

## Komplet korteksempel

Udskift alle entity-id'er med dine egne. Fjern `next_entity`, `calendar_entity` og `confirm_entity`, hvis du ikke bruger dem.

```yaml
type: custom:ha-waste-journey-card
title: Affald & genbrug
subtitle: Se hvornår skraldebilen kommer
animation: true
next_entity: sensor.affald_naeste
calendar_entity: calendar.affald
confirm_entity: input_text.affald_sat_ud
waste_types:
  - name: Pap og papir
    entity: sensor.affald_pap
    icon: mdi:package-variant
    color: "#3b82f6"
    interval: 14
    items: Aviser, Papkasser, Æggebakker
  - name: Restaffald
    entity: sensor.affald_rest
    icon: mdi:trash-can-outline
    color: "#64748b"
    interval: 14
```

## Eget kvitteringsscript

Hvis `confirm_script` er valgt, kalder kortet scriptet med variablen `fortryd: true/false` **i stedet for** selv at skrive til Tekst-helperen. Scriptet skal derfor selv skrive afhentningsdatoen eller en tom tekst til den valgte `confirm_entity`. Kortet sender ikke datoen som scriptvariabel. `confirm_entity` skal stadig være valgt, da kortet læser kvitteringsstatus derfra.

## Hvis noget mangler

- **“Dato ukendt” / tom kalender:** Kontrollér `date` på affaldssensorerne.
- **Forkert antal dage:** Kontrollér sensorens tilstand. Den skal være numerisk og holde sig ajour.
- **“Sat ud” mangler:** Vælg en `input_text`-helper, kontrollér `date`, og kontrollér at næste afhentning er i dag eller i morgen. Ved en kalender med klokkeslæt skjules knappen, når afhentningsvinduet er slut.
- **“Sat ud” gemmes ikke:** Kontrollér at helperen er af typen Tekst. Hvis du har valgt et script, er det scriptet, der skal skrive til helperen.
- **Intet afhentningsklokkeslæt:** Kalenderens næste aftale skal være på samme dato som næste afhentning og må ikke være en heldagsaftale.
- **Entity-vælgeren lukker med det samme:** Opdatér den samlede kortpakke til **0.5.434 eller nyere** og genindlæs browseren/HA-appens frontend.
