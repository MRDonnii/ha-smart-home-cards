// ha-power-save-card b26 (Claude AI 2026-12-03): Sundhedstjek, Prøv i morgen, Kopiér opsætning – the HTML builders.
process.env.TZ = "Europe/Copenhagen";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const D = await import("../src/cards/ha-power-save-card/drift.js");
await import("../src/cards/ha-power-save-card/ha-power-save-card.js"); // the card still loads with the hooks

// health
assert.equal(D.healthSub(null), "Ikke tjekket endnu");
assert.equal(D.healthSub({ tid: "2026-12-03T14:00:00+01:00", antal: 0 }), "Alt klar");
assert.equal(D.healthSub({ tid: "2026-12-03T14:00:00+01:00", antal: 2 }), "2 ting skal ses efter");
const bad = { tid: "2026-12-03T14:00:00+01:00", antal: 4, tjekket: 30, problemer: [
  { entity_id: "switch.a", navn: "Stik <A>", tekst: "svarer ikke" }, { entity_id: "sensor.b", navn: "B", tekst: "har ikke meldt noget i over et døgn" },
  { entity_id: "switch.c", navn: "C", tekst: "findes ikke i Home Assistant" }, { entity_id: "switch.d", navn: "D", tekst: "svarer ikke" }] };
assert.equal(D.healthWarn({ tid: "x", antal: 0 }), "");
const w = D.healthWarn(bad);
assert.match(w, /4 ting skal ses efter/); assert.match(w, /og 1 mere/); assert.match(w, /Stik &lt;A&gt;/, "names are escaped");
assert.match(D.healthHtml({ tid: "2026-12-03T14:00:00+01:00", antal: 0, tjekket: 12 }), /Alt klar/);
assert.match(D.healthHtml({ tid: "2026-12-03T14:05:00+01:00", antal: 0 }), /3\. december 2026 kl\. 14\.05/);
assert.match(D.healthHtml(bad), /data-act="hc-run"/);
assert.match(D.healthHtml(null), /hver dag kl\. 14/);

// Prøv i morgen
assert.match(D.tryHtml(null), /Prøv i morgen/);
const r = { dag: "2026-12-04", dato_tekst: "4. december 2026", priser: true, koerer: true, beregnet: "2026-12-03T21:00:00+01:00",
  perioder: [{ fra: "12.00", til: "21.00", koerer: true, niveauer: [{ fra: "12.00", navn: "Let" }, { fra: "17.00", navn: "Høj" }] }],
  tidslinje: [{ tid: "12.00", slags: "start", tekst: "Sparetilstand starter på Let" }, { tid: "12.00", slags: "til", navn: "Pynt", tekst: "slukkes" },
    { tid: "21.00", slags: "tilbage", navn: "Pynt", tekst: "Tilbage som nu – Lys: tændt" }, { tid: "21.00", slags: "slut", tekst: "Perioden slutter" }],
  dele: [{ id: "pynt", navn: "Pynt", gange: [{ fra: "12.00", til: "21.00", gor: "slukkes", enheder: ["Lys"] }] }], noter: [] };
const h = D.tryHtml(r);
assert.match(h, /4\. december 2026/); assert.match(h, /Høj fra 17\.00/); assert.match(h, /Tilbage som nu/); assert.match(h, /12\.00–21\.00/);
assert.match(h, /tr-tilbage/);
const rp = { ...r, forbered: [{ del: "custom_frz", navn: "Fryser", fra: "16.30", til: "17.00", tekst: "2 grader koldere i 30 min" }],
  tidslinje: [{ tid: "16.30", slags: "forbered", navn: "Fryser", tekst: "Forbereder: 2 grader koldere" }, ...r.tidslinje] };
const hp = D.tryHtml(rp);
assert.match(hp, /Forberedes før perioden/); assert.match(hp, /16\.30–17\.00/); assert.match(hp, /tr-forbered/); assert.match(hp, /mdi:snowflake-thermometer/);
assert.doesNotMatch(h, /Forberedes før perioden/, "nothing when no row is prepared");
const np = D.tryHtml({ ...r, priser: false, perioder: [], tidslinje: [], dele: [], noter: ["Priserne for i morgen er ikke kommet endnu."] });
assert.match(np, /tr-today/, "without tomorrow's prices: try the rest of today");
assert.match(D.tryHtml(null, { busy: true }), /Regner/);

// Kopiér opsætning
const chk = { gyldig: true, lavet: "2026-12-03T20:00:00+01:00", enheder_i_alt: 12, fra_version: "0.1.0b26",
  mangler: [{ entity_id: "switch.heater", forslag: ["switch.heater_2"] }, { entity_id: "switch.router", forslag: [], kun_roer_aldrig: true }],
  rum_mangler: [{ id: "vaerksted", forslag: [] }], noter: [], telefoner_i_filen: ["notify.mobile_app_x"], spaerret: null };
assert.equal(D.canApply(chk, {}), false);
assert.equal(D.canApply(chk, { "switch.heater": "switch.heater_2" }), false, "the room must be chosen too");
assert.equal(D.canApply(chk, { "switch.heater": "switch.heater_2", vaerksted: "" }), true, "the never-touch only one is optional");
assert.equal(D.canApply({ ...chk, spaerret: "Slå Sparetilstand fra først" }, { "switch.heater": "", vaerksted: "" }), false);
assert.deepEqual(D.mapForService({ a: "switch.b", c: "", d: null }), { a: "switch.b", c: "" });
const opts = { names: { "switch.heater_2": "Varmer 2" }, others: (id) => (id.includes(".") ? [{ id: "switch.x", name: "X (switch.x)" }] : [{ id: "garage", name: "Garage" }]) };
const cp = D.copyHtml({ check: chk, map: { "switch.heater": "" } }, opts);
assert.match(cp, /3 findes ikke her/); assert.match(cp, /Varmer 2 \(forslag\)/); assert.match(cp, /value="__skip" selected/);
assert.match(cp, /Tag også telefonerne/); assert.match(cp, /data-act="cp-apply" disabled/);
assert.match(cp, /beholdes/);
const cp2 = D.copyHtml({ check: chk, map: { "switch.heater": "switch.heater_2", vaerksted: "garage" } }, opts);
assert.doesNotMatch(cp2, /data-act="cp-apply" disabled/);
assert.match(D.copyHtml({}), /Hent som fil/);
console.log("power-save-drift ok");
