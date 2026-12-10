import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { build } from "esbuild";

const source = fileURLToPath(new URL("../src/cards/ha-hch5-live-card/source/", import.meta.url));
const output = await build({
  stdin: {
    contents: `
      import { createElement } from "react";
      import { renderToStaticMarkup } from "react-dom/server";
      import { AfterheatThermostat } from "./AfterheatThermostat";
      export * from "./afterheatmodel";
      export const render = props => renderToStaticMarkup(createElement(AfterheatThermostat, props));
    `,
    resolveDir: source,
    loader: "tsx",
  },
  bundle: true, platform: "node", format: "esm", jsx: "automatic", loader: { ".css": "text" },
  banner: { js: `import { createRequire } from "node:module"; const require = createRequire(${JSON.stringify(fileURLToPath(import.meta.url))});` },
  write: false, logLevel: "silent",
});
const { afterheatModelOf, render } = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].contents).toString("base64")}`);

const learningText = "Lærer anlægget at kende: 40 % · skruer forsigtigt op imens · rammer luften inden for 0,4 °C";
const learning = afterheatModelOf({ model_state: "learning", learning_progress: 40, learning_text: learningText });
assert.deepEqual(learning, { state: "learning", progress: 40, word: "Lærer", text: learningText });
assert.equal(afterheatModelOf({ model_state: "ready", learning_progress: 100 }).progress, null);
assert.equal(afterheatModelOf({ model_state: "ready" }).word, "Klar");
assert.equal(afterheatModelOf({ model_state: "uncertain", learning_text: "  Usikker nu  " }).text, "Usikker nu");
assert.equal(afterheatModelOf({ model_state: "learning", learning_progress: 250 }).progress, 100);
assert.equal(afterheatModelOf({ model_state: "learning", learning_progress: "abc" }).progress, null);
assert.equal(afterheatModelOf({ model_state: "learning", learning_progress: null }).progress, null);
// No data -> hidden
assert.equal(afterheatModelOf(undefined), null);
assert.equal(afterheatModelOf({}), null);
assert.equal(afterheatModelOf({ model_state: "bogus" }), null);
// Fallback sensor
const fb = afterheatModelOf({}, { state: "55", attributes: { model_state: "learning", text: "Lærer" } });
assert.deepEqual(fb, { state: "learning", progress: 55, word: "Lærer", text: "Lærer" });
assert.equal(afterheatModelOf({ model_state: "ready" }, { state: "10", attributes: { model_state: "learning" } }).state, "ready");

const base = { value: 21, onChange() {}, heating: false, lockout: false, cutoff: 15, outdoor: 5, airBefore: 18, airAfter: 21, registered: "21 °C", current: 21, onConfirm() {}, onCancel() {} };
const html = render({ ...base, model: learning });
assert.match(html, /class="thermostat-model is-learning"/);
assert.match(html, /role="progressbar"[^>]*aria-valuenow="40"/);
assert.match(html, /width:40%/);
const ready = render({ ...base, model: afterheatModelOf({ model_state: "ready" }) });
assert.match(ready, /is-ready/);
assert.doesNotMatch(ready, /progressbar/);
assert.match(render({ ...base, model: afterheatModelOf({ model_state: "uncertain" }) }), /is-uncertain/);
assert.doesNotMatch(render({ ...base, model: null }), /thermostat-model/);
assert.doesNotMatch(render(base), /thermostat-model/);
console.log("Validated HCH5 afterheat model line");
