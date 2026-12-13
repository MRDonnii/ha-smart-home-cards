// appliances-actions.js — Shared interactive action handler for machine cards & WashData Studio drawer.
import { washDataBridge } from "./appliances-model.js";

const CONFIRM_MS = 5000;

export function syncThemeAttr(host, hass) {
  const isLight = hass?.themes?.darkMode === false;
  if (isLight) host.setAttribute("data-theme", "light");
  else host.removeAttribute("data-theme");
}

export function fireMoreInfo(host, entityId) {
  if (!entityId) return;
  host.dispatchEvent(
    new CustomEvent("hass-more-info", {
      bubbles: true,
      composed: true,
      detail: { entityId },
    })
  );
}

export async function handleApplianceInteraction({
  event,
  host,
  hass,
  models,
  uiMap,
  rerender,
  scheduleConfirmTick,
}) {
  const target = event.target?.closest?.("[data-act]");
  if (!target) return;
  const act = target.dataset.act;
  const idx = Number(target.dataset.idx ?? 0);
  const m = models[idx];
  if (!m) return;

  const ui = uiMap.get(idx) || { open: false, tab: "match", confirmUntil: 0, toast: "" };
  uiMap.set(idx, ui);

  const showToast = (msg) => {
    ui.toast = msg;
    rerender();
    setTimeout(() => {
      if (ui.toast === msg) {
        ui.toast = "";
        rerender();
      }
    }, 3500);
  };

  if (act === "more-info" && event.type === "click") {
    fireMoreInfo(host, m.rawItem?.entity || m.rawItem?.plug_power_entity);
    return;
  }

  if (act === "toggle-studio" && event.type === "click") {
    ui.open = !ui.open;
    if (ui.open) {
      washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true });
    }
    rerender();
    return;
  }

  if (act === "open-studio" && event.type === "click") {
    ui.open = true;
    ui.tab = target.dataset.tab || "match";
    washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true });
    rerender();
    return;
  }

  if (act === "studio-tab" && event.type === "click") {
    ui.tab = target.dataset.tab || "match";
    ui.open = true;
    washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true });
    rerender();
    return;
  }

  if (act === "select-program" && event.type === "change") {
    const val = target.value;
    if (m.rawItem?.program_select_entity && hass?.callService) {
      await hass.callService("select", "select_option", {
        entity_id: m.rawItem.program_select_entity,
        option: val,
      });
      showToast(val === "auto_detect" ? "Skiftet til automatisk genkendelse" : `Program sat til ${val}`);
    } else if (m.entryId) {
      await washDataBridge.setProgram(hass, m.entryId, val === "auto_detect" ? null : val);
      showToast(val === "auto_detect" ? "Auto-genkend aktiveret" : `Program sat til ${val}`);
    }
    return;
  }

  if (act === "pick-program" && event.type === "click") {
    const prog = target.dataset.prog;
    if (!prog) return;
    if (m.rawItem?.program_select_entity && hass?.callService) {
      await hass.callService("select", "select_option", {
        entity_id: m.rawItem.program_select_entity,
        option: prog,
      });
    } else if (m.entryId) {
      await washDataBridge.setProgram(hass, m.entryId, prog);
    }
    showToast(`Program sat til ${prog}`);
    return;
  }

  if (act === "pause" && event.type === "click" && m.rawItem?.pause_entity) {
    await hass.callService("button", "press", { entity_id: m.rawItem.pause_entity });
    showToast("Cyklus sat på pause");
    return;
  }

  if (act === "resume" && event.type === "click" && m.rawItem?.resume_entity) {
    await hass.callService("button", "press", { entity_id: m.rawItem.resume_entity });
    showToast("Cyklus genoptaget");
    return;
  }

  if (act === "mark-unloaded" && event.type === "click" && m.rawItem?.mark_unloaded_entity) {
    await hass.callService("button", "press", { entity_id: m.rawItem.mark_unloaded_entity });
    showToast(`${m.name} markeret som tømt`);
    return;
  }

  if (act === "force-end" && event.type === "click" && m.rawItem?.force_end_entity) {
    const now = Date.now();
    if (ui.confirmUntil && ui.confirmUntil > now) {
      ui.confirmUntil = 0;
      await hass.callService("button", "press", { entity_id: m.rawItem.force_end_entity });
      showToast("Cyklus afsluttet");
    } else {
      ui.confirmUntil = now + CONFIRM_MS;
      scheduleConfirmTick();
      rerender();
    }
    return;
  }

  if (act === "label-cycle" && event.type === "change") {
    const cid = target.dataset.cid;
    const prof = target.value;
    if (m.entryId && cid) {
      await washDataBridge.labelCycle(hass, m.entryId, cid, prof || null);
      await washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true, force: true });
      showToast(prof ? `Cyklus mærket som ${prof}` : "Mærkning fjernet");
    }
    return;
  }

  if (act === "apply-suggestions" && event.type === "click") {
    if (m.entryId && m.suggestions?.length) {
      const res = await washDataBridge.applySuggestions(hass, m.entryId, m.suggestions);
      await washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true, force: true });
      showToast(res ? "WashData-forslag anvendt!" : "Kunne ikke anvende forslag");
    }
    return;
  }

  if (act === "dismiss-feedbacks" && event.type === "click") {
    if (m.entryId) {
      const res = await washDataBridge.dismissAllFeedbacks(hass, m.entryId);
      await washDataBridge.ensureDetails(hass, m.rawItem, { wantHeavy: true, force: true });
      showToast(res ? "Feedback-kø ryddet!" : "Kunne ikke rydde feedback-kø");
    }
  }
}
