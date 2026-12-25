// Hjemmesimulering: logbog, plan og hukommelse for lys, musik og TV.
import assert from "node:assert/strict";
globalThis.HTMLElement ??= class { attachShadow() { return {}; } };
globalThis.customElements ??= { get: () => undefined, define() {} };
globalThis.window ??= globalThis;
const { parseSimLine, planSpans, buildSpans, litAt, parseActive, toggleDeny, showAt } = await import("../src/cards/ha-presence-sim-card/ha-presence-sim-card.js");

const T = 1798200000; // sek
const light = parseSimLine(`on|kokken|Køkkenet|60|20|${T}|light.a,light.b`);
assert.deepEqual([light.kind, light.type, light.lights, light.title], ["lys", "on", ["light.a", "light.b"], ""]);
const radio = parseSimLine(`lyd_on|kokken|Køkkenet|22|40|${T + 60}|DR P3`);
assert.deepEqual([radio.kind, radio.type, radio.lights, radio.title, radio.pct], ["lyd", "on", [], "DR P3", 22]);
assert.equal(parseSimLine(`tv_off|vaerelse|Værelset|||${T}`).kind, "tv");
for (const bad of ["test_on|a|b|1|1|1", "lyd_fejl|a|b|1|1|5", "", null]) assert.equal(parseSimLine(bad), null);

// Lys og musik i samme rum må ikke lukke hinanden.
const events = [light, radio, parseSimLine(`off|kokken|Køkkenet|||${T + 600}`), parseSimLine(`lyd_off|kokken|Køkkenet|||${T + 1800}`)];
const spans = buildSpans(events, (T + 4000) * 1000, true);
assert.deepEqual(spans.map((s) => [s.kind, (s.end - s.start) / 1000]), [["lys", 600], ["lyd", 1740]]);
const at = litAt(spans, (T + 900) * 1000);
assert.equal(at.on.length, 1); assert.deepEqual(at.lights, {}, "musik må ikke tænde lamper i husbilledet");

// Stadig i gang, og efter en stoppet simulering.
assert.equal(buildSpans([radio], (T + 300) * 1000, true)[0].live, true);
assert.equal(buildSpans([radio], (T + 9000) * 1000, false)[0].end, (T + 60 + 2400) * 1000);

assert.equal(litAt(buildSpans([light], (T + 300) * 1000, true), (T + 300) * 1000).on.length, 1, "live: det der er tændt nu, skal kunne ses");
const plan = planSpans([{ t: T, m: 30, s: "tv", r: "vaerelse", v: "abc", n: "En video" }, { t: T - 100, m: 5, r: "stue", l: "light.x", p: 40 }], [{ key: "vaerelse", name: "Værelset" }], T * 1000);
assert.deepEqual(plan.map((s) => [s.kind, s.name, s.title]), [["lys", "stue", ""], ["tv", "Værelset", "En video"]]);

assert.deepEqual(parseActive("lyd.kokken:1798157211:48:1;tv.vaerelse:1798157000::0;skidt"), [
  { kind: "lyd", key: "kokken", t: 1798157211000, test: true }, { kind: "tv", key: "vaerelse", t: 1798157000000, test: false }]);
assert.equal(toggleDeny("tv.stue", "lyd.vaerelse"), "tv.stue,lyd.vaerelse");
assert.equal(toggleDeny("tv.stue,lyd.vaerelse", "tv.stue"), "lyd.vaerelse");
assert.equal(toggleDeny("unknown", "tv.stue"), "tv.stue");
// Hvad der blev vist på TV'et, også når YouTube selv går videre.
const tv = buildSpans([`tv_on|vaerelse|Værelset|16|45|${T}|How Do Polar Bears Hunt? (Full Episode)|aOgfoEH_iPI`, `tv_nu|vaerelse|Værelset|||${T + 20}|How Do Polar Bears Hunt? (Full Episode) | Predator`.replace(" | ", " – "), `tv_nu|vaerelse|Værelset|||${T + 900}|Næste video`, `tv_off|vaerelse|Værelset|||${T + 1800}`].map(parseSimLine), (T + 4000) * 1000, false);
assert.deepEqual(tv[0].shows.map((x) => [x.title, x.video]), [["How Do Polar Bears Hunt? (Full Episode)", "aOgfoEH_iPI"], ["Næste video", ""]]);
assert.equal(showAt(tv[0], (T + 100) * 1000).video, "aOgfoEH_iPI"); assert.equal(showAt(tv[0], (T + 901) * 1000).title, "Næste video");
assert.equal(parseSimLine(`tv_on|vaerelse|M|1|1|${T}|x|"><script>`).video, "", "kun rigtige id'er bliver til billedadresser");
assert.equal(plan[1].shows[0].video, "", "abc er ikke et YouTube-id");
console.log("presence-sim-card ok");
