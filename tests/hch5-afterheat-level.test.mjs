import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { build } from "esbuild";

// Bundles the level helpers and a server renderer of the thermostat, like hch5-frost-lock.test.mjs.
const source = fileURLToPath(new URL("../src/cards/ha-hch5-live-card/source/", import.meta.url));
const output = await build({
  stdin: {
    contents: `
      import { createElement } from "react";
      import { renderToStaticMarkup } from "react-dom/server";
      import { AfterheatThermostat } from "./AfterheatThermostat";
      export * from "./afterheatlevel";
      export const render = props => renderToStaticMarkup(createElement(AfterheatThermostat, props));
    `,
    resolveDir: source,
    loader: "tsx",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  loader: { ".css": "text" },
  banner: { js: `import { createRequire } from "node:module"; const require = createRequire(${JSON.stringify(fileURLToPath(import.meta.url))});` },
  write: false,
  logLevel: "silent",
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].contents).toString("base64")}`);
const { resolveValveEntity, afterheatLevelOf, levelLabel, wantedLabel, levelPercent, AFTERHEAT_LEVEL_MAX, render } = mod;

assert.equal(AFTERHEAT_LEVEL_MAX, 10);

// Older integrations: no attributes, or none of the new ones, show nothing.
assert.equal(afterheatLevelOf(undefined), null);
assert.equal(afterheatLevelOf({ temperature: 20, hvac_modes: ["heat", "off"] }), null);
// The gateway reports null while the level is stale; null must not read as level 0.
assert.equal(afterheatLevelOf({ hac1_level: null, level_wanted: null, control_reason: null }), null);
assert.equal(afterheatLevelOf({ hac1_level: "", control_reason: "  " }), null);

const reason = "Holder trin 3 · luft 21,2 °C mod mål 21,0 °C";
assert.deepEqual(afterheatLevelOf({ hac1_level: 3, level_wanted: 3.42, control_reason: reason }), { level: 3, wanted: 3.4, reason });
assert.deepEqual(afterheatLevelOf({ hac1_level: 0, level_wanted: 0 }), { level: 0, wanted: 0, reason: null });
// Numeric strings are accepted, out-of-range values are clamped to 0..10.
assert.deepEqual(afterheatLevelOf({ hac1_level: "12", level_wanted: -1 }), { level: 10, wanted: 0, reason: null });
// A reason alone (e.g. the level is stale) is still shown.
assert.deepEqual(afterheatLevelOf({ hac1_level: null, control_reason: "HAC1 styrer selv (forældet måling)" }),
  { level: null, wanted: null, reason: "HAC1 styrer selv (forældet måling)" });

assert.equal(levelLabel({ level: 3, wanted: null, reason: null }), "Trin 3/10");
assert.equal(levelLabel({ level: null, wanted: 2, reason: null }), "Trin —/10");
assert.equal(wantedLabel({ level: 3, wanted: 3.4, reason: null }), "mål 3,4");
assert.equal(wantedLabel({ level: 3, wanted: 4, reason: null }), "mål 4,0");
assert.equal(wantedLabel({ level: 3, wanted: null, reason: null }), null);
assert.equal(levelPercent(5), 50);
assert.equal(levelPercent(12), 100);

// Markup: bar with lit segments, the target marker and the reason under the thermostat.
const base = { value: 21, current: 21, onChange() {}, heating: true, lockout: false, cutoff: 15, outdoor: -2, airBefore: 14, airAfter: 21.2, registered: "21 °C", onConfirm() {}, onCancel() {} };
const html = render({ ...base, level: afterheatLevelOf({ hac1_level: 3, level_wanted: 3.4, control_reason: reason }) });
assert.match(html, /class="afterheat-thermostat tone-heating has-level"/);
assert.match(html, /<strong>Trin 3\/10<\/strong><em>mål 3,4<\/em>/);
assert.match(html, /role="meter" aria-label="HAC1-trin" aria-valuemin="0" aria-valuemax="10" aria-valuenow="3"/);
assert.equal((html.match(/<i class="lit"><\/i>/g) || []).length, 3);
assert.equal((html.match(/<i><\/i>/g) || []).length, 7);
assert.match(html, /class="thermostat-level-marker" style="left:34%"/);
assert.match(html, /<p class="thermostat-level-reason">Holder trin 3 · luft 21,2 °C mod mål 21,0 °C<\/p>/);

// Level 0 still draws the bar (no lit segments) and no marker without level_wanted.
const zero = render({ ...base, level: afterheatLevelOf({ hac1_level: 0 }) });
assert.match(zero, /Trin 0\/10/);
assert.doesNotMatch(zero, /<i class="lit">/);
assert.doesNotMatch(zero, /thermostat-level-marker/);
assert.doesNotMatch(zero, /thermostat-level-reason/);

// Reason only: no bar.
const reasonOnly = render({ ...base, level: afterheatLevelOf({ control_reason: "Frostsikring: mindst trin 1" }) });
assert.doesNotMatch(reasonOnly, /thermostat-level-bar/);
assert.match(reasonOnly, /Frostsikring: mindst trin 1/);

// A stale level (null) hides the bar and the wanted marker even when level_wanted is set; the reason stays.
const stale = render({ ...base, level: afterheatLevelOf({ hac1_level: null, level_wanted: 3.4, control_reason: "HAC1 styrer selv (forældet måling)" }) });
assert.doesNotMatch(stale, /thermostat-level-bar|thermostat-level-marker|Trin/);
assert.match(stale, /HAC1 styrer selv \(forældet måling\)/);

// Without the prop (older integrations) nothing changes.
for (const props of [base, { ...base, level: null }, { ...base, level: afterheatLevelOf({ temperature: 20 }) }]) {
  const plain = render(props);
  assert.doesNotMatch(plain, /has-level|thermostat-level|Trin/);
}

console.log("Validated HCH5 afterheat level");

// Valve opening: HAC1 level × 10 %, from the sensor, the climate attribute or the level.
{
  const { valvePercentOf, afterheatReadback } = mod;
  assert.equal(valvePercentOf("30", {}), 30);
  assert.equal(valvePercentOf(null, { valve_percent: 70, hac1_level: 3 }), 70);
  assert.equal(valvePercentOf(undefined, { hac1_level: 3 }), 30);
  assert.equal(valvePercentOf(undefined, { hac1_level: 14 }), 100);
  assert.equal(valvePercentOf("unknown", { hac1_level: null }), null);
  assert.equal(valvePercentOf(undefined, undefined), null);
  assert.equal(valvePercentOf(130, {}), 100);
  assert.equal(valvePercentOf("14.64", {}), 14.6);

  assert.deepEqual(afterheatReadback({ valvePercent: 20, level: 2, controlActive: "pi", heating: true, lockout: false }),
    { value: "Ventilåbning 20,0 %", note: "HAC1 trin 2/10 · Pi styrer" });
  assert.deepEqual(afterheatReadback({ valvePercent: 30, level: null, controlActive: "native", heating: true, lockout: false }),
    { value: "Ventilåbning 30,0 %", note: "HAC1 trin 3/10" });
  assert.deepEqual(afterheatReadback({ valvePercent: 0, level: 0, controlActive: "native", heating: false, lockout: true }),
    { value: "Ventilåbning 0,0 %", note: "Sommerstop: ude ≥ 15 °C" });
  assert.equal(afterheatReadback({ valvePercent: 14.6, level: null, heating: true, lockout: false }).value, "Ventilåbning 14,6 %");
  // Older integrations without level or valve keep the old texts.
  assert.deepEqual(afterheatReadback({ valvePercent: null, level: null, heating: true, lockout: false }),
    { value: "Aktiv", note: "Kun setpunkt styres" });
  assert.deepEqual(afterheatReadback({ valvePercent: null, level: null, heating: false, lockout: true }),
    { value: "Spærret", note: "Sommerstop: ude ≥ 15 °C" });
}

// Thermostat shows the exact valve opening, also without HAC1 level attributes (valve sensor only).
{
  const only = render({ ...base, valve: 13.4 });
  assert.match(only, /class="afterheat-thermostat tone-heating has-level"/);
  assert.match(only, /<span>Ventil<\/span><strong>13,4 %<\/strong>/);
  assert.match(only, /width:13\.4%/);
  const both = render({ ...base, valve: 18, level: afterheatLevelOf({ hac1_level: 2 }) });
  assert.match(both, /<strong>18,0 %<\/strong>/);
  assert.match(both, /Trin 2\/10/);
  assert.doesNotMatch(render({ ...base }), /thermostat-valve/);
  assert.match(render({ ...base, valve: 0 }), /<strong>0,0 %<\/strong>/);
}

// Auto-detect: configured wins; else same device prefix next to other afterheat entities.
{
  const states = { "sensor.dantherm_hch5_controller_eftervarme_ventil": {}, "sensor.other_eftervarme_ventil": {} };
  assert.equal(resolveValveEntity({ afterheat_valve: "sensor.mine" }, states), "sensor.mine");
  assert.equal(resolveValveEntity({ afterheat_frost: "binary_sensor.dantherm_hch5_controller_eftervarme_frost" }, states), "sensor.dantherm_hch5_controller_eftervarme_ventil");
  assert.equal(resolveValveEntity({ afterheat_active: "binary_sensor.dantherm_hch5_controller_eftervarme_aktiv", afterheat_climate: "climate.eftervarme_eftervarme" }, states), "sensor.dantherm_hch5_controller_eftervarme_ventil");
  assert.equal(resolveValveEntity({ afterheat_climate: "climate.eftervarme_eftervarme" }, states), null);
  assert.equal(resolveValveEntity({ afterheat_frost: "sensor.nope_eftervarme_frost" }, states), null);
}

// Who drives the valve: HAC1 in whole levels or the Shelly (with heat pulses).
{
  const { valveViewOf, zoomTop, valveHeadline, valveSubline, valveLegend, controllerChip, afterheatReadback } = mod;
  const shellyAttrs = { valve_controller: "shelly", valve_state: "shelly", valve_percent: 13.4, valve_effective_percent: 13.4, valve_pulse_active: false, valve_reason: "Holder luften på 22,0 °C" };
  const pulseAttrs = { valve_controller: "shelly", valve_state: "shelly", valve_percent: 16, valve_effective_percent: 12.1, valve_equivalent_percent: 12.1, valve_pulse_active: true, valve_pulse_duty: 22.4, valve_pulse_low_percent: 11, valve_pulse_high_percent: 16, valve_pulse_period_s: 120, valve_reason: "Varmestød" };
  const startingAttrs = { valve_controller: "starting", valve_state: "starting", valve_reason: "Shelly'en starter" };
  const hac1Attrs = { valve_controller: "hac1", valve_state: "hac1", hac1_level: 2, level_wanted: 2.3, control_reason: "Holder trin 2", control_active: "native" };

  // Legacy: no valve_controller -> controller null, only the real opening.
  assert.deepEqual(valveViewOf("13.4", { hac1_level: 1 }), { controller: null, effective: null, actual: 13.4, pulse: null, reason: null, zTop: 100, takeover: null, relayOk: null, online: null });
  assert.deepEqual(valveViewOf(null, undefined), { controller: null, effective: null, actual: null, pulse: null, reason: null, zTop: 100, takeover: null, relayOk: null, online: null });

  const steady = valveViewOf("13.4", shellyAttrs);
  assert.deepEqual(steady, { controller: "shelly", effective: 13.4, actual: 13.4, pulse: null, reason: "Holder luften på 22,0 °C", zTop: 30, takeover: null, relayOk: null, online: null });
  const pulse = valveViewOf("16", pulseAttrs);
  assert.deepEqual(pulse, { controller: "shelly", effective: 12.1, actual: 16, pulse: { low: 11, high: 16, duty: 22, periodMin: 2, periodS: 120 }, reason: "Varmestød", zTop: 30, takeover: null, relayOk: null, online: null });
  assert.equal(valveViewOf("16", { ...pulseAttrs, valve_pulse_duty: 0.4 }).pulse.duty, 0);
  // Shelly drives but the opening is unknown: never show HAC1's level x 10 as the valve opening.
  const unknownOpening = valveViewOf("unavailable", { ...shellyAttrs, valve_percent: null, valve_effective_percent: null, hac1_level: 3 });
  assert.equal(unknownOpening.actual, null);
  assert.equal(unknownOpening.effective, null);
  assert.equal(valveViewOf(null, { valve_controller: "starting", hac1_level: 3 }).actual, null);
  assert.equal(valveViewOf("16", { ...pulseAttrs, valve_pulse_duty: null }).pulse.duty, null);
  assert.equal(valveViewOf("16", { ...pulseAttrs, valve_pulse_period_s: null }).pulse.periodMin, 2);
  assert.equal(valveViewOf("16", { ...pulseAttrs, valve_pulse_period_s: 90 }).pulse.periodMin, 1.5);
  // Pulse attributes partly missing: no band, the real opening is the headline.
  const partial = valveViewOf("16", { ...pulseAttrs, valve_pulse_low_percent: null });
  assert.equal(partial.pulse, null);
  assert.equal(partial.effective, 16);
  const starting = valveViewOf(null, startingAttrs);
  assert.deepEqual(starting, { controller: "starting", effective: null, actual: null, pulse: null, reason: "Shelly'en starter", zTop: 30, takeover: null, relayOk: null, online: null });
  const hac1 = valveViewOf("20", hac1Attrs);
  assert.deepEqual(hac1, { controller: "hac1", effective: 20, actual: 20, pulse: null, reason: null, zTop: 100, takeover: null, relayOk: null, online: null });
  // cooldown/latched/unknown strings from a newer gateway count as HAC1; its reason is not shown.
  for (const state of ["cooldown", "latched", "whatever"]) assert.equal(valveViewOf("20", { valve_controller: state, valve_reason: "x" }).controller, "hac1");
  assert.equal(valveViewOf("20", { valve_controller: "cooldown", valve_reason: "x" }).reason, null);

  assert.equal(zoomTop(13.4), 30);
  assert.equal(zoomTop(12.1, 26), 40);
  assert.equal(zoomTop(95), 100);
  assert.equal(zoomTop(null), 30);

  assert.equal(controllerChip(steady), "Shelly styrer");
  assert.equal(controllerChip(starting), "Shelly tager over");
  assert.equal(controllerChip(hac1), "HAC1 styrer");
  assert.equal(valveHeadline(steady), "Ventilen er 13,4 % åben");
  assert.equal(valveHeadline(valveViewOf("13", { ...shellyAttrs, valve_percent: 13 })), "Ventilen er 13,0 % åben");
  assert.equal(valveHeadline(pulse), "Ventilen virker som 12,1 % åben");
  assert.equal(valveHeadline(starting), "Shelly'en overtager ventilen");
  assert.equal(valveHeadline(hac1), "Ventilen er 20 % åben");
  assert.equal(valveSubline(pulse), "Korte varmestød: den står på 11 % og åbner kort til 16 % hvert 2. minut. Det er helt normalt og giver samme varme som 12,1 %.");
  assert.equal(valveSubline(valveViewOf("16", { ...pulseAttrs, valve_pulse_period_s: 90 })), "Korte varmestød: den står på 11 % og åbner kort til 16 % hvert 90. sekund. Det er helt normalt og giver samme varme som 12,1 %.");
  assert.equal(valveSubline(valveViewOf("16", { ...pulseAttrs, valve_pulse_period_s: 60 })), "Korte varmestød: den står på 11 % og åbner kort til 16 % hvert minut. Det er helt normalt og giver samme varme som 12,1 %.");
  // The steady Shelly's reason moved into the details.
  assert.equal(valveSubline(steady), null);
  assert.equal(valveSubline(valveViewOf("13.4", { ...shellyAttrs, valve_reason: null })), null);
  assert.equal(valveSubline(starting), "Det tager et øjeblik. Ventilen står stille imens.");
  assert.equal(valveSubline(hac1), null);
  assert.equal(valveLegend(pulse), "▮ virker som 12,1 % · ▨ skifter 11–16 % · ● lige nu 16 %");
  assert.equal(valveLegend(steady), null);

  // Readback in the unit drawing.
  const rb = view => afterheatReadback({ valvePercent: view.actual, level: 2, controlActive: "native", heating: true, lockout: false, view });
  assert.deepEqual(rb(steady), { value: "Ventilåbning 13,4 %", note: "Shelly styrer" });
  assert.deepEqual(rb(pulse), { value: "Virker som 12,1 % (varmestød)", note: "Shelly styrer" });
  assert.deepEqual(rb(starting), { value: "Ventilåbning –", note: "Shelly tager over" });
  assert.deepEqual(rb(hac1), { value: "Ventilåbning 20,0 %", note: "HAC1 trin 2/10 · HAC1 styrer" });
  assert.deepEqual(afterheatReadback({ valvePercent: 20, level: 2, controlActive: "pi", heating: true, lockout: false, view: hac1 }), { value: "Ventilåbning 20,0 %", note: "HAC1 trin 2/10 · Pi styrer" });
  // Legacy view leaves the old note as it was.
  assert.deepEqual(afterheatReadback({ valvePercent: 20, level: 2, controlActive: "pi", heating: true, lockout: false, view: valveViewOf("20", { hac1_level: 2 }) }), { value: "Ventilåbning 20,0 %", note: "HAC1 trin 2/10 · Pi styrer" });

  // Rendered text: no HAC1 level or HAC1 wording while the Shelly drives.
  const text = html => html.replace(/<[^>]+>/g, " ");
  const levelInfo = afterheatLevelOf({ hac1_level: 2, level_wanted: 2.3, control_reason: "Holder trin 2" });
  for (const [view, needle] of [[steady, "Ventilen er 13,4 % åben"], [pulse, "Ventilen virker som 12,1 % åben"], [starting, "Shelly&#x27;en overtager ventilen"]]) {
    const out = render({ ...base, level: levelInfo, valveView: view });
    assert.match(out, new RegExp(needle));
    assert.doesNotMatch(text(out), /Trin|HAC1|mål 2,3|Holder trin 2/);
    assert.match(out, /Shelly · vandflade/);
  }
  const pulseHtml = render({ ...base, level: levelInfo, valveView: pulse });
  assert.match(pulseHtml, /valve-gauge-band/);
  assert.match(pulseHtml, /class="valve-gauge-now" style="left:53\.33/);
  assert.match(pulseHtml, /af 100 %/);
  assert.match(render({ ...base, valveView: starting }), /valve-gauge is-starting/);
  assert.doesNotMatch(render({ ...base, valveView: starting }), /valve-gauge-fill/);
  const hac1Html = render({ ...base, level: levelInfo, valveView: hac1 });
  assert.match(hac1Html, /Trin 2\/10/);
  assert.match(hac1Html, /HAC1 styrer/);
  assert.match(hac1Html, /Ventilen er 20 % åben/);
  assert.match(hac1Html, /Holder trin 2/);
  assert.match(hac1Html, /I HAC1/);
  // A legacy view renders byte-for-byte like the old valve prop.
  assert.equal(render({ ...base, level: levelInfo, valveView: valveViewOf("13.4", { hac1_level: 2 }) }), render({ ...base, level: levelInfo, valve: 13.4 }));
  console.log("Validated HCH5 valve controller");

  // Shelly is normal; HAC1 taking over from a configured Shelly is a warning with a plain reason.
  const { valveTakeoverOf, valveDetails, pulseLength, formatEvery } = mod;
  const fault = { valve_controller: "hac1", hac1_level: 2, valve_shelly_configured: true, valve_takeover: true };
  const cooldown = valveViewOf("20", { ...fault, valve_state: "cooldown", valve_handback_reason: "Shelly svarer ikke", valve_reason: "Shelly svarer ikke · HAC1 styrer 4 min endnu", valve_retry_seconds: 212 });
  assert.deepEqual(cooldown.takeover, { kind: "cooldown", text: "HAC1 har overtaget: Shelly svarer ikke", note: "Shelly'en prøver igen om ca. 4 min" });
  assert.equal(valveTakeoverOf({ ...fault, valve_state: "cooldown", valve_handback_reason: "x", valve_retry_seconds: 40 }).note, "Shelly'en prøver igen om lidt");
  assert.equal(valveTakeoverOf({ ...fault, valve_state: "cooldown", valve_handback_reason: "x" }).note, "Shelly'en prøver igen om lidt");
  // Without the handback reason, the gateway's sentence around it is taken off.
  assert.equal(valveTakeoverOf({ ...fault, valve_state: "cooldown", valve_reason: "Relæet svarer ikke · HAC1 styrer 3 min endnu" }).text, "HAC1 har overtaget: Relæet svarer ikke");
  const latched = valveViewOf("20", { ...fault, valve_state: "latched", valve_reason: "Slået fra til næste gem: for mange fejl" });
  assert.deepEqual(latched.takeover, { kind: "latched", text: "HAC1 har overtaget: for mange fejl", note: "Slået fra indtil indstillingerne gemmes igen" });
  assert.deepEqual(valveTakeoverOf({ ...fault, valve_state: "hac1", valve_reason: "HAC1 styrer ventilen" }), { kind: "hac1", text: "HAC1 har overtaget ventilen", note: null });
  // No Shelly set up (or an integration without the flag): HAC1 is neutral as before.
  assert.equal(valveViewOf("20", { valve_controller: "hac1", valve_state: "hac1", valve_shelly_configured: false, valve_handback_reason: "x" }).takeover, null);
  assert.equal(valveViewOf("20", { valve_controller: "hac1", valve_state: "cooldown", valve_handback_reason: "x" }).takeover, null);
  // A Shelly that drives is never a takeover, even with an old handback reason left.
  assert.equal(valveViewOf("13.4", { ...shellyAttrs, valve_shelly_configured: true, valve_handback_reason: "gammel" }).takeover, null);
  assert.equal(controllerChip(cooldown), "HAC1 har overtaget");
  assert.equal(controllerChip(hac1), "HAC1 styrer");
  assert.deepEqual(rb(cooldown), { value: "Ventilåbning 20,0 %", note: "HAC1 trin 2/10 · HAC1 har overtaget" });
  const cooldownHtml = render({ ...base, level: levelInfo, valveView: cooldown });
  assert.match(cooldownHtml, /valve-gauge is-hac1 is-takeover/);
  assert.match(cooldownHtml, /HAC1 har overtaget: Shelly svarer ikke/);
  assert.match(cooldownHtml, /Shelly&#x27;en prøver igen om ca\. 4 min/);
  assert.match(cooldownHtml, /Trin 2\/10/);
  assert.doesNotMatch(cooldownHtml, /valve-details/);
  assert.match(render({ ...base, level: levelInfo, valveView: latched }), /Slået fra indtil indstillingerne gemmes igen/);
  assert.doesNotMatch(hac1Html, /is-takeover|valve-takeover/);

  // The detailed Shelly view opens by itself while the Shelly drives.
  assert.equal(formatEvery(120), "hvert 2. minut");
  assert.equal(formatEvery(60), "hvert minut");
  assert.equal(formatEvery(90), "hvert 90. sekund");
  assert.equal(pulseLength(pulse.pulse), "ca. 26 sek.");
  assert.equal(pulseLength({ ...pulse.pulse, duty: 75, periodS: 300 }), "ca. 3,8 min");
  assert.equal(pulseLength({ ...pulse.pulse, duty: null }), null);
  const linkAttrs = { valve_relay_ok: true, valve_shelly_online: true };
  assert.deepEqual(valveDetails(valveViewOf("16", { ...pulseAttrs, ...linkAttrs })), [
    { label: "Virker som", value: "12,1 %" },
    { label: "Lige nu", value: "16,0 %" },
    { label: "Varmestød", value: "11 % ↔ 16 %" },
    { label: "Stød", value: "ca. 26 sek. hvert 2. minut" },
    { label: "Åben ekstra", value: "22 % af tiden" },
    { label: "Relæ", value: "OK", tone: undefined },
    { label: "Shelly", value: "Online", tone: undefined },
    { label: "Hvorfor", value: "Varmestød", tone: "wide" },
  ]);
  assert.deepEqual(valveDetails(valveViewOf("13.4", { ...shellyAttrs, valve_relay_ok: false, valve_shelly_online: false })), [
    { label: "Åbning", value: "13,4 %" },
    { label: "Varmestød", value: "Ingen lige nu" },
    { label: "Relæ", value: "Fejl", tone: "bad" },
    { label: "Shelly", value: "Svarer ikke", tone: "bad" },
    { label: "Hvorfor", value: "Holder luften på 22,0 °C", tone: "wide" },
  ]);
  assert.deepEqual(valveDetails(starting), [{ label: "Hvorfor", value: "Shelly'en starter", tone: "wide" }]);
  assert.equal(valveDetails(hac1), null);
  assert.equal(valveDetails(cooldown), null);
  const steadyHtml = render({ ...base, level: levelInfo, valveView: valveViewOf("13.4", { ...shellyAttrs, ...linkAttrs }) });
  assert.match(steadyHtml, /<dl class="valve-details"/);
  assert.match(steadyHtml, /<dt>Relæ<\/dt><dd>OK<\/dd>/);
  assert.match(steadyHtml, /Holder luften på 22,0 °C/);
  assert.doesNotMatch(steadyHtml, /is-takeover/);
  console.log("Validated HCH5 valve takeover and Shelly details");
}
