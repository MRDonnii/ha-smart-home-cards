# Card editor DOM stability

The GUI editor must retain its controls during Home Assistant state updates and configuration echoes. Helpers, entity/icon picker menus, search text, focus, caret position and nested editors must survive these updates.

- The generic list editor forwards `hass` to existing pickers. `setConfig` synchronizes field properties and headings in place. Only definition or collection-size changes rebuild the form. All legacy copies retain this behavior so standalone imports and the bundle behave consistently.
- `src/shared/editor-config.js` recognizes equivalent configurations with reordered keys and configurations just emitted by an editor. The owning editor still accepts the returned configuration. Its controls remain mounted. Optional structural keys allow changes such as switching card presets to rebuild the required fields.
- Native `ha-form` editors retain the form. HRV state updates forward `hass` without repeatedly replacing the form data. Room overview V2 retains its nested generic editor and forwards `hass`.
- Camera editors use order-independent configuration signatures. Loading entity registry metadata without discovering new detection fields does not rebuild the camera editor.
- The generic editor exposes its definition so the Room Climate editor can extend the radiator fields.

Validation covers the 23 custom editor types registered by the 107-card bundle. Cards that use the same editor share that implementation; cards without a custom GUI editor and built-in HA editors do not add another custom editor implementation.

Run `npm test` for the regular suite and configuration lifecycle regression tests. For real DOM validation, build first and run:

```sh
node tests/editor-lifecycle.browser.mjs
```

This browser runner requires Playwright with Chromium and WebKit installed. If Playwright is installed elsewhere, set `PLAYWRIGHT_MODULE` to its module URL. It runs both Waste Journey standalone/bundle tests and all registered custom editors. The tests exercise repeated state updates, reordered configuration echoes, the editors' change handlers, helper selection, focus/search/caret retention, and collection add/remove. The picker stand-ins deliberately keep menu state inside their DOM so node replacement loses that state and fails the test. The Waste Journey test fails against the old editor with `picker survives hass/config echo`.

Changing list structure or explicitly opening/closing an editor section can rebuild that section. Such changes must not be triggered by an unrelated entity update or by an echo of the user's own edit.
