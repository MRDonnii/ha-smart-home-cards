// HA echoes emitted configurations and may reorder object keys along the way.
// Acknowledging an echo must update the editor's config without remounting its controls.
export function editorConfigSignature(value) {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]])) : item);
}
const configs = new WeakMap();
export function editorConfigChanged(editor, config, structure = null) {
  let state = configs.get(editor);
  if (!state) {
    state = {};
    configs.set(editor, state);
    editor.addEventListener("config-changed", (event) => {
      if (event.composedPath()[0] === editor && event.detail?.config) state.signature = editorConfigSignature(event.detail.config);
    }, { capture: true });
  }
  const signature = editorConfigSignature(config);
  const shape = editorConfigSignature(structure);
  if (state.signature === signature && state.structure === shape) return false;
  state.signature = signature;
  state.structure = shape;
  return true;
}
