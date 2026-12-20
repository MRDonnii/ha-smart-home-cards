const VERSION = "0.1.0";

const DEFAULTS = {
  enhedsvagt_problem: ["binary_sensor.enhedsvagt_problem"],
  enhedsvagt_issues: ["sensor.enhedsvagt_issues", "sensor.enhedsvagt_problemer"],
  enhedsvagt_detail: [
    "sensor.enhedsvagt_batteriadvarsler",
    "sensor.enhedsvagt_tavse_sensorer",
    "sensor.enhedsvagt_fastlaaste_radarer",
  ],
  vandvagt_status: ["sensor.vandvagt_status"],
  vandvagt_leak: ["binary_sensor.vandvagt_leak"],
  vandvagt_abnormal_flow: ["binary_sensor.vandvagt_abnormal_flow"],
  vandvagt_reset: ["button.vandvagt_reset_alarm", "button.vandvagt_nulstil_alarm"],
  apparat_problem: ["binary_sensor.apparat_helbred_problem"],
  apparat_issues: ["sensor.apparat_helbred_problemer", "sensor.apparat_helbred_issues"],
  servicebog_required: ["binary_sensor.hus_servicebog_service_paakraevet"],
  servicebog_due: ["sensor.hus_servicebog_forfaldne", "sensor.hus_servicebog_due_tasks"],
  vejr_action: ["binary_sensor.vejr_tjekliste_handling_pakraevet"],
  vejr_open: ["sensor.vejr_tjekliste_abne_punkter"],
  tilbudsjaeger: ["sensor.tilbudsjaeger_overview"],
};

const SEV_RANK = { critical: 0, warning: 1, info: 2 };
const SEV_META = {
  critical: { label: "Kritisk", tone: "danger" },
  warning: { label: "Advarsel", tone: "warn" },
  info: { label: "Info", tone: "info" },
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

function isUsableState(stateObj) {
  if (!stateObj) return false;
  const s = String(stateObj.state ?? "").toLowerCase();
  return s !== "" && s !== "unknown" && s !== "unavailable";
}

function resolveEntityId(hass, overrideId, fallbacks) {
  if (overrideId) return overrideId;
  if (!hass?.states) return fallbacks[0] || "";
  for (const candidate of fallbacks) {
    if (hass.states[candidate]) return candidate;
  }
  return "";
}

function deriveApplianceId(entityId, attrs) {
  if (attrs?.appliance_id) return String(attrs.appliance_id);
  if (attrs?.id) return String(attrs.id);
  const m = String(entityId || "").match(/^sensor\.apparat_helbred_(.+?)_status$/);
  return m ? m[1] : String(entityId || "");
}

function classifyApplianceSeverity(stateVal) {
  const s = String(stateVal || "").toLowerCase();
  if (["alarm", "critical", "fault", "error", "danger", "alert"].includes(s)) return "critical";
  if (["warning", "warn", "degraded", "attention"].includes(s)) return "warning";
  return null;
}

function classifyServiceTask(task) {
  const status = String(task?.status || "").toLowerCase();
  const remPct = Number(task?.remaining_pct ?? task?.remaining_percent);
  if (status === "overdue" || (Number.isFinite(remPct) && remPct <= 0)) {
    return { severity: "critical", label: "Forfalden" };
  }
  if (status === "due" || (Number.isFinite(remPct) && remPct <= 10)) {
    return { severity: "critical", label: "Snart forfalden" };
  }
  if (status === "soon" || (Number.isFinite(remPct) && remPct <= 25)) {
    return { severity: "warning", label: "Kommende" };
  }
  return null;
}

function formatServiceRemaining(task) {
  if (task?.remaining_text) return String(task.remaining_text);
  if (task?.remaining_cycles != null && Number.isFinite(Number(task.remaining_cycles))) {
    const c = Math.round(Number(task.remaining_cycles));
    return c < 0
      ? `${Math.abs(c)} cyklusser over`
      : c === 0
        ? "0 cyklusser tilbage"
        : `${c} cyklusser tilbage`;
  }
  if (task?.remaining_days != null && Number.isFinite(Number(task.remaining_days))) {
    const d = Math.round(Number(task.remaining_days));
    if (d < 0) return `${Math.abs(d)} dage over tid`;
    if (d === 0) return "Forfalder i dag";
    if (d === 1) return "1 dag tilbage";
    return `${d} dage tilbage`;
  }
  const pct = Number(task?.remaining_pct ?? task?.remaining_percent);
  if (Number.isFinite(pct)) return `${Math.round(pct)} % tilbage`;
  return "";
}

class HAHusHelbredCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAHusHelbredCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._scanning = false;
    this._feedback = new Map();
  }

  static getStubConfig() {
    return {
      title: "Husets Helbred",
      show_deals: true,
      show_guard_dots: true,
      max_items: 12,
    };
  }

  static getConfigElement() {
    return document.createElement("ha-hus-helbred-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HAHusHelbredCard.getStubConfig(),
      ...(config || {}),
    };
    this._sig = "";
    this._render();
  }

  _resolveIds(hass) {
    const cfg = this._config || {};
    const enhedsvagtProblem = resolveEntityId(hass, cfg.enhedsvagt_problem_entity, DEFAULTS.enhedsvagt_problem);
    const enhedsvagtIssues = resolveEntityId(hass, cfg.enhedsvagt_issues_entity, DEFAULTS.enhedsvagt_issues);
    const enhedsvagtDetails = DEFAULTS.enhedsvagt_detail.filter((id) => Boolean(hass?.states?.[id]));

    const vandvagtStatus = resolveEntityId(hass, cfg.vandvagt_status_entity, DEFAULTS.vandvagt_status);
    const vandvagtLeak = resolveEntityId(hass, cfg.vandvagt_leak_entity, DEFAULTS.vandvagt_leak);
    const vandvagtFlow = resolveEntityId(hass, cfg.vandvagt_abnormal_flow_entity, DEFAULTS.vandvagt_abnormal_flow);
    const vandvagtReset = resolveEntityId(hass, cfg.vandvagt_reset_entity, DEFAULTS.vandvagt_reset);

    const apparatProblem = resolveEntityId(hass, cfg.apparat_problem_entity, DEFAULTS.apparat_problem);
    const apparatIssues = resolveEntityId(hass, cfg.apparat_issues_entity, DEFAULTS.apparat_issues);
    const apparatStatuses = hass?.states
      ? Object.keys(hass.states)
          .filter((id) => /^sensor\.apparat_helbred_.+_status$/.test(id))
          .sort((a, b) => a.localeCompare(b, "da"))
      : [];

    const servicebogRequired = resolveEntityId(hass, cfg.servicebog_required_entity, DEFAULTS.servicebog_required);
    const servicebogDue = resolveEntityId(hass, cfg.servicebog_due_entity, DEFAULTS.servicebog_due);

    const vejrAction = resolveEntityId(hass, cfg.vejr_action_entity, DEFAULTS.vejr_action);
    const vejrOpen = resolveEntityId(hass, cfg.vejr_open_entity, DEFAULTS.vejr_open);

    const tilbudsjaeger = resolveEntityId(hass, cfg.tilbudsjaeger_entity, DEFAULTS.tilbudsjaeger);

    return {
      enhedsvagtProblem,
      enhedsvagtIssues,
      enhedsvagtDetails,
      vandvagtStatus,
      vandvagtLeak,
      vandvagtFlow,
      vandvagtReset,
      apparatProblem,
      apparatIssues,
      apparatStatuses,
      servicebogRequired,
      servicebogDue,
      vejrAction,
      vejrOpen,
      tilbudsjaeger,
    };
  }

  set hass(hass) {
    this._hass = hass;
    const ids = this._resolveIds(hass);
    const watched = [
      ids.enhedsvagtProblem,
      ids.enhedsvagtIssues,
      ...ids.enhedsvagtDetails,
      ids.vandvagtStatus,
      ids.vandvagtLeak,
      ids.vandvagtFlow,
      ids.vandvagtReset,
      ids.apparatProblem,
      ids.apparatIssues,
      ...ids.apparatStatuses,
      ids.servicebogRequired,
      ids.servicebogDue,
      ids.vejrAction,
      ids.vejrOpen,
      ids.tilbudsjaeger,
    ].filter(Boolean);

    const sig = JSON.stringify(
      watched.map((id) => {
        const s = hass?.states?.[id];
        const a = s?.attributes || {};
        return [
          id,
          s?.state,
          s?.last_updated,
          a.items?.length,
          a.issues?.length,
          a.tasks?.length,
          a.active_alarms?.length,
          a.open_items?.length,
          a.good_deals_count,
          a.reason,
        ];
      }),
    );

    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  _s(id) {
    return id ? this._hass?.states?.[id] : undefined;
  }

  _setFeedback(key, text) {
    this._feedback.set(key, text);
    this._render();
    window.setTimeout(() => {
      this._feedback.delete(key);
      this._render();
    }, 2400);
  }

  _moreInfo(entityId) {
    if (!entityId || !this._hass?.states?.[entityId]) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  async _scanEnhedsvagt() {
    if (!this._hass || this._scanning) return;
    this._scanning = true;
    this._render();
    try {
      await this._hass.callService("enhedsvagt", "scan_now", {});
    } catch (_) {
      // Ignorér fejl
    } finally {
      window.setTimeout(() => {
        this._scanning = false;
        this._render();
      }, 900);
    }
  }

  async _snoozeEnhedsvagt(entityId) {
    if (!this._hass || !entityId) return;
    try {
      await this._hass.callService("enhedsvagt", "snooze_entity", {
        entity_id: entityId,
        hours: 24,
      });
      this._setFeedback(`ev:${entityId}`, "Snoozet 24t ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _resetVandvagt(resetEntity) {
    if (!this._hass) return;
    try {
      if (resetEntity && this._hass.states?.[resetEntity]) {
        await this._hass.callService("button", "press", { entity_id: resetEntity });
      } else {
        await this._hass.callService("vandvagt", "reset_alarm", {});
      }
      this._setFeedback("vand:reset", "Nulstillet ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _snoozeApparat(applianceId, entityId) {
    if (!this._hass || (!applianceId && !entityId)) return;
    const payload = { hours: 24 };
    if (applianceId) payload.appliance_id = applianceId;
    if (entityId) payload.entity_id = entityId;
    try {
      await this._hass.callService("apparat_helbred", "snooze_appliance", payload);
      this._setFeedback(`app:${entityId || applianceId}`, "Snoozet 24t ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _completeTask(taskId) {
    if (!this._hass || !taskId) return;
    try {
      await this._hass.callService("hus_servicebog", "complete_task", { task_id: taskId });
      this._setFeedback(`srv-done:${taskId}`, "Udført ✓");
    } catch (_) {
      // Ignorér fejl
    }
  }

  async _snoozeTask(taskId, days = 7) {
    if (!this._hass || !taskId) return;
    try {
      await this._hass.callService("hus_servicebog", "snooze_task", {
        task_id: taskId,
        days,
      });
      this._setFeedback(`srv-snooze:${taskId}`, `+${days}d ✓`);
    } catch (_) {
      // Ignorér fejl
    }
  }

  _collectState(ids) {
    const items = [];
    const guards = [];

    // 1. Vandvagt
    const vandStatus = this._s(ids.vandvagtStatus);
    const vandLeak = this._s(ids.vandvagtLeak);
    const vandFlow = this._s(ids.vandvagtFlow);
    if (vandStatus || vandLeak || vandFlow) {
      const rawStatus = String(vandStatus?.state || "").toLowerCase();
      const isLeak = vandLeak?.state === "on" || rawStatus === "leak" || rawStatus === "valve_closed";
      const isFlow = vandFlow?.state === "on" || rawStatus === "warning";
      const isPaused = rawStatus === "paused";
      const reason = vandStatus?.attributes?.reason || "";
      let guardTone = isPaused ? "muted" : "good";

      if (isLeak) {
        guardTone = "danger";
        items.push({
          key: "vand:leak",
          source: "Vandvagt",
          icon: "mdi:water-alert",
          severity: "critical",
          title: rawStatus === "valve_closed" ? "Vandlækage — ventil lukket" : "Vandlækage registreret",
          subtitle: reason || "Kontrollér vandinstallationen med det samme",
          entityId: ids.vandvagtLeak || ids.vandvagtStatus,
          action: { type: "vand_reset", resetEntity: ids.vandvagtReset },
        });
      } else if (isFlow) {
        guardTone = "warn";
        items.push({
          key: "vand:flow",
          source: "Vandvagt",
          icon: "mdi:waves",
          severity: "warning",
          title: "Unormalt vandforbrug",
          subtitle: reason || "Vedvarende eller usædvanligt vandflow registreret",
          entityId: ids.vandvagtFlow || ids.vandvagtStatus,
          action: { type: "vand_reset", resetEntity: ids.vandvagtReset },
        });
      }

      guards.push({
        id: "vandvagt",
        label: "Vand",
        icon: "mdi:water-check",
        tone: guardTone,
        entityId: ids.vandvagtStatus || ids.vandvagtLeak,
      });
    }

    // 2. Enhedsvagt
    const evProblem = this._s(ids.enhedsvagtProblem);
    const evIssues = this._s(ids.enhedsvagtIssues);
    if (evProblem || evIssues || ids.enhedsvagtDetails.length) {
      const paused = Boolean(evIssues?.attributes?.paused);
      const rawList = [];
      const seenEv = new Set();

      const pushEv = (entry) => {
        if (!entry || typeof entry !== "object") return;
        const dedup = `${entry.entity_id || ""}:${entry.name || ""}:${entry.message || entry.reason || ""}`;
        if (seenEv.has(dedup)) return;
        seenEv.add(dedup);
        rawList.push(entry);
      };

      const directItems = evIssues?.attributes?.items || evIssues?.attributes?.issues;
      if (Array.isArray(directItems)) directItems.forEach(pushEv);
      for (const detailId of ids.enhedsvagtDetails) {
        const dState = this._s(detailId);
        if (Array.isArray(dState?.attributes?.items)) {
          dState.attributes.items.forEach(pushEv);
        }
      }

      const evCount =
        evIssues && Number.isFinite(Number(evIssues.state))
          ? Number(evIssues.state)
          : rawList.length;
      const evHasProblem = !paused && (evProblem?.state === "on" || evCount > 0 || rawList.length > 0);
      let guardTone = paused ? "muted" : "good";

      if (evHasProblem) {
        if (rawList.length > 0) {
          for (const entry of rawList) {
            const sev = String(entry.severity || "").toLowerCase() === "critical" ? "critical" : "warning";
            if (sev === "critical") guardTone = "danger";
            else if (guardTone !== "danger") guardTone = "warn";
            const valueText =
              entry.value != null
                ? `${entry.value}${entry.unit ? ` ${entry.unit}` : ""}`
                : entry.age_hours != null
                  ? `${entry.age_hours} t`
                  : "";
            const msg = entry.message || entry.reason || "";
            items.push({
              key: `ev:${entry.entity_id || entry.name || items.length}`,
              source: "Enhedsvagt",
              icon: "mdi:shield-alert-outline",
              severity: sev,
              title: entry.name || entry.entity_id || "Enhedsproblem",
              subtitle: [msg, valueText].filter(Boolean).join(" · "),
              entityId: entry.entity_id || ids.enhedsvagtIssues || ids.enhedsvagtProblem,
              action: { type: "enhedsvagt", entityId: entry.entity_id || "" },
            });
          }
        } else {
          const critCount = Number(evIssues?.attributes?.critical_count || 0);
          const sev = critCount > 0 ? "critical" : "warning";
          guardTone = sev === "critical" ? "danger" : "warn";
          items.push({
            key: "ev:summary",
            source: "Enhedsvagt",
            icon: "mdi:shield-alert-outline",
            severity: sev,
            title: evCount === 1 ? "1 enhedsproblem" : `${evCount || 1} enhedsproblemer`,
            subtitle: "Tryk for detaljer eller kør en ny scanning",
            entityId: ids.enhedsvagtIssues || ids.enhedsvagtProblem,
            action: { type: "enhedsvagt", entityId: "" },
          });
        }
      }

      guards.push({
        id: "enhedsvagt",
        label: "Enheder",
        icon: "mdi:shield-check",
        tone: guardTone,
        entityId: ids.enhedsvagtIssues || ids.enhedsvagtProblem,
      });
    }

    // 3. Apparat-Helbred
    const appProblem = this._s(ids.apparatProblem);
    const appIssues = this._s(ids.apparatIssues);
    if (appProblem || appIssues || ids.apparatStatuses.length) {
      let guardTone = "good";
      const seenApp = new Set();

      for (const statusId of ids.apparatStatuses) {
        const st = this._s(statusId);
        const sev = classifyApplianceSeverity(st?.state);
        if (!sev) continue;
        if (sev === "critical") guardTone = "danger";
        else if (guardTone !== "danger") guardTone = "warn";
        const attrs = st?.attributes || {};
        const applianceId = deriveApplianceId(statusId, attrs);
        seenApp.add(applianceId);
        const name =
          attrs.appliance_name ||
          attrs.friendly_name?.replace(/^Apparat Helbred\s*/i, "").replace(/\s*Status$/i, "") ||
          applianceId;
        const dev = attrs.baseline_deviation_pct ?? attrs.deviation_pct ?? attrs.baseline_diff_pct;
        const devNote = Number.isFinite(Number(dev))
          ? `Baseline ${Number(dev) > 0 ? "+" : ""}${Math.round(Number(dev))} %`
          : "";
        items.push({
          key: `app:${statusId}`,
          source: "Apparat",
          icon: attrs.icon || "mdi:fridge-alert-outline",
          severity: sev,
          title: name,
          subtitle: attrs.message || attrs.reason || devNote || `Status: ${st?.state}`,
          entityId: statusId,
          action: { type: "apparat", applianceId, entityId: statusId },
        });
      }

      const activeAlarms = Array.isArray(appIssues?.attributes?.active_alarms)
        ? appIssues.attributes.active_alarms
        : Array.isArray(appIssues?.attributes?.items)
          ? appIssues.attributes.items
          : [];

      for (const alarm of activeAlarms) {
        if (!alarm) continue;
        const isObj = typeof alarm === "object";
        const applianceId = isObj ? String(alarm.appliance_id || alarm.id || alarm.name || "") : String(alarm);
        if (applianceId && seenApp.has(applianceId)) continue;
        if (applianceId) seenApp.add(applianceId);
        const sev =
          isObj && ["critical", "alarm", "danger", "error"].includes(String(alarm.severity || alarm.status || "").toLowerCase())
            ? "critical"
            : "warning";
        if (sev === "critical") guardTone = "danger";
        else if (guardTone !== "danger") guardTone = "warn";
        items.push({
          key: `app:alarm:${applianceId || items.length}`,
          source: "Apparat",
          icon: "mdi:fridge-alert-outline",
          severity: sev,
          title: isObj ? alarm.appliance_name || alarm.name || applianceId || "Apparatalarm" : String(alarm),
          subtitle: isObj ? alarm.message || alarm.reason || "Afvigelse i apparatforbrug" : "Afvigelse i apparatforbrug",
          entityId: (isObj && alarm.entity_id) || ids.apparatIssues || ids.apparatProblem,
          action: {
            type: "apparat",
            applianceId,
            entityId: (isObj && alarm.entity_id) || "",
          },
        });
      }

      const appCount =
        appIssues && Number.isFinite(Number(appIssues.state)) ? Number(appIssues.state) : 0;
      if ((appProblem?.state === "on" || appCount > 0) && seenApp.size === 0) {
        guardTone = "warn";
        items.push({
          key: "app:summary",
          source: "Apparat",
          icon: "mdi:fridge-alert-outline",
          severity: "warning",
          title: appCount === 1 ? "1 apparat-advarsel" : `${appCount || 1} apparat-advarsler`,
          subtitle: "Kontrollér apparat-helbred for detaljer",
          entityId: ids.apparatIssues || ids.apparatProblem,
          action: null,
        });
      }

      guards.push({
        id: "apparat",
        label: "Apparater",
        icon: "mdi:fridge-outline",
        tone: guardTone,
        entityId: ids.apparatIssues || ids.apparatProblem,
      });
    }

    // 4. Husets Servicebog
    const srvReq = this._s(ids.servicebogRequired);
    const srvDue = this._s(ids.servicebogDue);
    if (srvReq || srvDue) {
      const rawTasks = Array.isArray(srvDue?.attributes?.tasks) ? srvDue.attributes.tasks : [];
      let guardTone = "good";
      let addedTasks = 0;

      for (const task of rawTasks) {
        const cls = classifyServiceTask(task);
        if (!cls) continue;
        addedTasks += 1;
        if (cls.severity === "critical") guardTone = "danger";
        else if (guardTone !== "danger") guardTone = "warn";
        const taskId = String(task.id || task.task_id || task.name || "");
        const rem = formatServiceRemaining(task);
        items.push({
          key: `srv:${taskId || addedTasks}`,
          source: "Servicebog",
          icon: "mdi:wrench-clock",
          severity: cls.severity,
          title: task.name || task.title || taskId || "Serviceopgave",
          subtitle: [cls.label, rem].filter(Boolean).join(" · "),
          entityId: ids.servicebogDue || ids.servicebogRequired,
          action: taskId ? { type: "servicebog", taskId } : null,
        });
      }

      const dueCount =
        srvDue && Number.isFinite(Number(srvDue.state)) ? Number(srvDue.state) : 0;
      if ((srvReq?.state === "on" || dueCount > 0) && addedTasks === 0) {
        guardTone = "danger";
        items.push({
          key: "srv:summary",
          source: "Servicebog",
          icon: "mdi:wrench-clock",
          severity: "critical",
          title: dueCount === 1 ? "1 forfalden serviceopgave" : `${dueCount || 1} forfaldne serviceopgaver`,
          subtitle: "Åbn Husets Servicebog for at markere udført",
          entityId: ids.servicebogDue || ids.servicebogRequired,
          action: null,
        });
      }

      guards.push({
        id: "servicebog",
        label: "Servicebog",
        icon: "mdi:wrench-clock",
        tone: guardTone,
        entityId: ids.servicebogDue || ids.servicebogRequired,
      });
    }

    // 5. Regn-/blæst-tjekliste (Vejr-tjekliste)
    const vejrAction = this._s(ids.vejrAction);
    const vejrOpen = this._s(ids.vejrOpen);
    if (vejrAction || vejrOpen) {
      const attrs = vejrOpen?.attributes || vejrAction?.attributes || {};
      const openList =
        (Array.isArray(attrs.items) && attrs.items) ||
        (Array.isArray(attrs.open_items) && attrs.open_items) ||
        (Array.isArray(attrs.checklist) && attrs.checklist) ||
        (Array.isArray(attrs.tasks) && attrs.tasks) ||
        [];
      const openCount =
        vejrOpen && Number.isFinite(Number(vejrOpen.state))
          ? Number(vejrOpen.state)
          : openList.length;
      const actionNeeded = vejrAction?.state === "on" || openCount > 0;
      let guardTone = "good";

      if (actionNeeded) {
        if (openList.length > 0) {
          for (let i = 0; i < openList.length; i += 1) {
            const entry = openList[i];
            const isObj = entry && typeof entry === "object";
            const rawSev = isObj ? String(entry.severity || entry.priority || "").toLowerCase() : "";
            const sev = ["critical", "high", "danger"].includes(rawSev)
              ? "critical"
              : rawSev === "info" || rawSev === "low"
                ? "info"
                : "warning";
            if (sev === "critical") guardTone = "danger";
            else if (sev === "warning" && guardTone !== "danger") guardTone = "warn";
            else if (guardTone === "good") guardTone = "info";

            items.push({
              key: `vejr:${i}:${isObj ? entry.id || entry.name || entry.title || "" : entry}`,
              source: "Vejr-tjekliste",
              icon: "mdi:weather-windy-variant",
              severity: sev,
              title: isObj ? entry.name || entry.title || entry.label || "Vejr-punkt" : String(entry),
              subtitle: isObj ? entry.message || entry.reason || entry.note || "Regn-/blæst-tjekliste" : "Regn-/blæst-tjekliste",
              entityId: (isObj && entry.entity_id) || ids.vejrOpen || ids.vejrAction,
              action: null,
            });
          }
        } else {
          guardTone = vejrAction?.state === "on" ? "warn" : "info";
          items.push({
            key: "vejr:summary",
            source: "Vejr-tjekliste",
            icon: "mdi:weather-windy-variant",
            severity: vejrAction?.state === "on" ? "warning" : "info",
            title: openCount === 1 ? "1 åbent punkt på vejr-tjeklisten" : `${openCount || 1} åbne punkter på vejr-tjeklisten`,
            subtitle: attrs.reason || attrs.summary || "Tjek vinduer, døre og udendørs udstyr",
            entityId: ids.vejrOpen || ids.vejrAction,
            action: null,
          });
        }
      }

      guards.push({
        id: "vejr",
        label: "Vejr",
        icon: "mdi:weather-windy",
        tone: guardTone,
        entityId: ids.vejrOpen || ids.vejrAction,
      });
    }

    // 6. Tilbudsjæger (valgfri info-chip)
    let dealsChip = null;
    if (this._config.show_deals !== false && ids.tilbudsjaeger) {
      const dealsObj = this._s(ids.tilbudsjaeger);
      if (isUsableState(dealsObj)) {
        const count = Number(dealsObj.attributes?.good_deals_count ?? dealsObj.state ?? 0) || 0;
        if (count > 0) {
          dealsChip = {
            count,
            entityId: ids.tilbudsjaeger,
          };
        }
      }
    }

    items.sort((a, b) => (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9));

    return { items, guards, dealsChip };
  }

  _renderActionButtons(item) {
    const act = item.action;
    if (!act) return "";

    if (act.type === "enhedsvagt") {
      const snoozeFb = act.entityId ? this._feedback.get(`ev:${act.entityId}`) : "";
      return `
        <div class="row-actions">
          <button class="act-btn accent ${this._scanning ? "spinning" : ""}" data-ev-scan title="Kør Enhedsvagt-scanning nu">
            <ha-icon icon="mdi:radar"></ha-icon>
            <span>${this._scanning ? "Scanner..." : "Scan nu"}</span>
          </button>
          ${act.entityId ? `
            <button class="act-btn ${snoozeFb ? "saved" : ""}" data-ev-snooze="${esc(act.entityId)}" title="Snooze denne enhed i 24 timer">
              <ha-icon icon="${snoozeFb ? "mdi:check" : "mdi:bell-sleep-outline"}"></ha-icon>
              <span>${esc(snoozeFb || "Snooze 24t")}</span>
            </button>
          ` : ""}
        </div>
      `;
    }

    if (act.type === "vand_reset") {
      const fb = this._feedback.get("vand:reset");
      return `
        <div class="row-actions">
          <button class="act-btn danger ${fb ? "saved" : ""}" data-vand-reset="${esc(act.resetEntity || "")}" title="Nulstil Vandvagt-alarm">
            <ha-icon icon="${fb ? "mdi:check" : "mdi:water-check-outline"}"></ha-icon>
            <span>${esc(fb || "Nulstil alarm")}</span>
          </button>
        </div>
      `;
    }

    if (act.type === "apparat") {
      const key = `app:${act.entityId || act.applianceId}`;
      const fb = this._feedback.get(key);
      return `
        <div class="row-actions">
          <button class="act-btn ${fb ? "saved" : ""}" data-app-snooze-id="${esc(act.applianceId || "")}" data-app-snooze-ent="${esc(act.entityId || "")}" title="Snooze apparat-advarsler i 24 timer">
            <ha-icon icon="${fb ? "mdi:check" : "mdi:bell-sleep-outline"}"></ha-icon>
            <span>${esc(fb || "Snooze 24t")}</span>
          </button>
        </div>
      `;
    }

    if (act.type === "servicebog") {
      const doneFb = this._feedback.get(`srv-done:${act.taskId}`);
      const snoozeFb = this._feedback.get(`srv-snooze:${act.taskId}`);
      return `
        <div class="row-actions">
          <button class="act-btn good ${doneFb ? "saved" : ""}" data-srv-complete="${esc(act.taskId)}" title="Markér opgave som udført">
            <ha-icon icon="mdi:check-circle-outline"></ha-icon>
            <span>${esc(doneFb || "Udført ✓")}</span>
          </button>
          <button class="act-btn accent ${snoozeFb ? "saved" : ""}" data-srv-snooze="${esc(act.taskId)}" title="Udsæt opgave 7 dage">
            <ha-icon icon="mdi:calendar-plus"></ha-icon>
            <span>${esc(snoozeFb || "+7d")}</span>
          </button>
        </div>
      `;
    }

    return "";
  }

  _renderItem(item) {
    const meta = SEV_META[item.severity] || SEV_META.info;
    const clickable = Boolean(item.entityId && this._hass?.states?.[item.entityId]);
    const actionsHtml = this._renderActionButtons(item);

    return `
      <div class="item-row tone-${meta.tone}">
        <div class="item-main ${clickable ? "clickable" : ""}" ${clickable ? `data-more="${esc(item.entityId)}"` : ""}>
          <div class="item-top">
            <span class="sev-badge">${esc(meta.label)}</span>
            <span class="src-tag"><ha-icon icon="${esc(item.icon)}"></ha-icon>${esc(item.source)}</span>
            <strong class="item-title">${esc(item.title)}</strong>
          </div>
          ${item.subtitle ? `<div class="item-sub">${esc(item.subtitle)}</div>` : ""}
        </div>
        ${actionsHtml}
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) return;
    const ids = this._resolveIds(this._hass);
    const { items, guards, dealsChip } = this._collectState(ids);

    const critCount = items.filter((i) => i.severity === "critical").length;
    const warnCount = items.filter((i) => i.severity === "warning").length;
    const infoCount = items.filter((i) => i.severity === "info").length;
    const isAllOk = items.length === 0;

    const cardTone = critCount > 0 ? "danger" : warnCount > 0 ? "warn" : infoCount > 0 ? "info" : "good";
    const headIcon = isAllOk
      ? "mdi:shield-check"
      : critCount > 0
        ? "mdi:shield-alert"
        : warnCount > 0
          ? "mdi:shield-alert-outline"
          : "mdi:information-outline";

    const countParts = [];
    if (critCount > 0) countParts.push(`${critCount} kritisk${critCount === 1 ? "" : "e"}`);
    if (warnCount > 0) countParts.push(`${warnCount} advarsel${warnCount === 1 ? "" : "er"}`.replace("advarseler", "advarsler"));
    if (infoCount > 0) countParts.push(`${infoCount} info`);
    const statusText = isAllOk ? "Alt OK" : countParts.join(" · ");

    const maxItems = Number(this._config.max_items);
    const visible = Number.isFinite(maxItems) && maxItems > 0 ? items.slice(0, maxItems) : items;
    const showDots = this._config.show_guard_dots !== false && guards.length > 0;

    const dotsHtml = showDots
      ? `<div class="guard-dots">${guards
          .map((g) => {
            const clickable = Boolean(g.entityId && this._hass?.states?.[g.entityId]);
            return `
              <span class="guard-dot tone-${g.tone} ${clickable ? "clickable" : ""}" ${clickable ? `data-more="${esc(g.entityId)}"` : ""} title="${esc(g.label)}">
                <span class="dot"></span>
                <span>${esc(g.label)}</span>
              </span>
            `;
          })
          .join("")}</div>`
      : "";

    const dealsHtml = dealsChip
      ? `
        <button class="deals-chip" data-more="${esc(dealsChip.entityId)}" title="Åbn Tilbudsjæger">
          <ha-icon icon="mdi:tag-heart-outline"></ha-icon>
          <span>${dealsChip.count} gode tilbud</span>
        </button>
      `
      : "";

    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --good: var(--dashboard-success, var(--success-color, #22c55e));
        --warn: var(--dashboard-warning, var(--warning-color, #f59e0b));
        --danger: var(--dashboard-danger, var(--error-color, #ef4444));
        --info: var(--dashboard-info, var(--accent, #38bdf8));
        --muted: var(--secondary-text-color, #8b99aa);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111820)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(127, 145, 165, .22)));
      }
      * { box-sizing: border-box; }
      button { font: inherit; color: inherit; }
      ha-card {
        --tone: var(--good);
        overflow-x: clip;
        padding: 15px 16px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--tone);
        border-radius: 20px;
        background:
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--tone) 13%, transparent), transparent 36%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      ha-card.calm { padding: 13px 15px; }
      ha-card.warn { --tone: var(--warn); }
      ha-card.danger { --tone: var(--danger); }
      ha-card.info { --tone: var(--info); }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .header.has-list { margin-bottom: 12px; }
      .head-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .head-icon {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        background: color-mix(in srgb, var(--tone) 16%, transparent);
        color: var(--tone);
        flex: 0 0 auto;
      }
      .head-icon ha-icon { --mdc-icon-size: 20px; }
      .head-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .head-title-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .title {
        font-size: 15.5px;
        font-weight: 800;
        line-height: 1.2;
      }
      .calm-title {
        color: var(--good);
      }
      .status-pill {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 800;
        background: color-mix(in srgb, var(--tone) 18%, transparent);
        color: var(--tone);
        white-space: nowrap;
      }
      .head-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .guard-dots {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 6px;
      }
      .guard-dot {
        --dot-tone: var(--good);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border: 1px solid color-mix(in srgb, var(--dot-tone) 24%, var(--edge));
        border-radius: 999px;
        background: color-mix(in srgb, var(--dot-tone) 8%, transparent);
        font-size: 11px;
        font-weight: 700;
        color: var(--muted);
        white-space: nowrap;
      }
      .guard-dot.clickable { cursor: pointer; }
      .guard-dot.clickable:hover { border-color: var(--dot-tone); color: var(--primary-text-color); }
      .guard-dot.tone-warn { --dot-tone: var(--warn); color: var(--warn); }
      .guard-dot.tone-danger { --dot-tone: var(--danger); color: var(--danger); }
      .guard-dot.tone-info { --dot-tone: var(--info); color: var(--info); }
      .guard-dot.tone-muted { --dot-tone: var(--muted); }
      .guard-dot .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--dot-tone);
        flex: 0 0 auto;
      }
      .deals-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border: 1px solid color-mix(in srgb, var(--good) 38%, var(--edge));
        border-radius: 999px;
        background: color-mix(in srgb, var(--good) 14%, transparent);
        color: var(--good);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      .deals-chip:hover { filter: brightness(1.08); }
      .deals-chip ha-icon { --mdc-icon-size: 14px; }
      .list {
        display: grid;
        gap: 8px;
      }
      .item-row {
        --row-tone: var(--info);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--row-tone) 26%, var(--edge));
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--row-tone);
        border-radius: 13px;
        background: linear-gradient(135deg, color-mix(in srgb, var(--row-tone) 8%, transparent), transparent 60%);
      }
      .item-row.tone-warn { --row-tone: var(--warn); }
      .item-row.tone-danger { --row-tone: var(--danger); }
      .item-row.tone-info { --row-tone: var(--info); }
      .item-main {
        min-width: 0;
        flex: 1 1 200px;
        display: grid;
        gap: 3px;
      }
      .item-main.clickable { cursor: pointer; }
      .item-top {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .sev-badge {
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: .04em;
        background: color-mix(in srgb, var(--row-tone) 20%, transparent);
        color: var(--row-tone);
        white-space: nowrap;
      }
      .src-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 7px;
        border-radius: 999px;
        border: 1px solid var(--edge);
        font-size: 10px;
        font-weight: 700;
        color: var(--muted);
        white-space: nowrap;
      }
      .src-tag ha-icon { --mdc-icon-size: 12px; }
      .item-title {
        font-size: 12.5px;
        font-weight: 800;
        line-height: 1.25;
      }
      .item-sub {
        font-size: 11px;
        color: var(--muted);
        line-height: 1.3;
      }
      .row-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        flex: 0 0 auto;
      }
      .act-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 5px 10px;
        border: 1px solid var(--edge);
        border-radius: 9px;
        background: rgba(255, 255, 255, .04);
        color: var(--primary-text-color);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      .act-btn:hover { filter: brightness(1.1); }
      .act-btn ha-icon { --mdc-icon-size: 14px; }
      .act-btn.good {
        border-color: color-mix(in srgb, var(--good) 36%, var(--edge));
        background: color-mix(in srgb, var(--good) 12%, transparent);
        color: var(--good);
      }
      .act-btn.accent {
        border-color: color-mix(in srgb, var(--accent) 32%, var(--edge));
        background: color-mix(in srgb, var(--accent) 10%, transparent);
        color: var(--accent);
      }
      .act-btn.danger {
        border-color: color-mix(in srgb, var(--danger) 40%, var(--edge));
        background: color-mix(in srgb, var(--danger) 14%, transparent);
        color: var(--danger);
      }
      .act-btn.saved {
        border-color: color-mix(in srgb, var(--good) 50%, var(--edge));
        background: color-mix(in srgb, var(--good) 20%, transparent);
        color: var(--good);
      }
      .act-btn.spinning ha-icon { animation: spin 1s linear infinite; }
      .more-note {
        margin-top: 8px;
        text-align: center;
        font-size: 11px;
        color: var(--muted);
      }
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @media (max-width: 560px) {
        ha-card { padding: 13px; }
        .row-actions { width: 100%; }
        .act-btn { flex: 1; justify-content: center; }
      }
    </style>
    <ha-card class="${cardTone} ${isAllOk ? "calm" : ""}">
      <div class="header ${isAllOk ? "" : "has-list"}">
        <div class="head-left">
          <span class="head-icon"><ha-icon icon="${headIcon}"></ha-icon></span>
          <div class="head-text">
            <div class="head-title-row">
              ${isAllOk
                ? `<span class="title calm-title">Alt i huset er OK ✓</span>`
                : `<span class="title">${esc(this._config.title || "Husets Helbred")}</span>
                   <span class="status-pill">${esc(statusText)}</span>`}
            </div>
            ${dotsHtml}
          </div>
        </div>
        ${dealsHtml ? `<div class="head-right">${dealsHtml}</div>` : ""}
      </div>

      ${!isAllOk ? `
        <div class="list">
          ${visible.map((item) => this._renderItem(item)).join("")}
        </div>
        ${items.length > visible.length ? `<div class="more-note">Viser ${visible.length} af ${items.length} punkter</div>` : ""}
      ` : ""}
    </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-ev-scan]").forEach((btn) => {
      btn.addEventListener("click", () => this._scanEnhedsvagt());
    });
    this.shadowRoot.querySelectorAll("[data-ev-snooze]").forEach((btn) => {
      btn.addEventListener("click", () => this._snoozeEnhedsvagt(btn.dataset.evSnooze));
    });
    this.shadowRoot.querySelectorAll("[data-vand-reset]").forEach((btn) => {
      btn.addEventListener("click", () => this._resetVandvagt(btn.dataset.vandReset));
    });
    this.shadowRoot.querySelectorAll("[data-app-snooze-id]").forEach((btn) => {
      btn.addEventListener("click", () =>
        this._snoozeApparat(btn.dataset.appSnoozeId, btn.dataset.appSnoozeEnt),
      );
    });
    this.shadowRoot.querySelectorAll("[data-srv-complete]").forEach((btn) => {
      btn.addEventListener("click", () => this._completeTask(btn.dataset.srvComplete));
    });
    this.shadowRoot.querySelectorAll("[data-srv-snooze]").forEach((btn) => {
      btn.addEventListener("click", () => this._snoozeTask(btn.dataset.srvSnooze, 7));
    });
  }

  getCardSize() {
    const ids = this._resolveIds(this._hass);
    const { items } = this._collectState(ids);
    return items.length === 0 ? 2 : Math.min(8, 2 + items.length);
  }
}

class HAHusHelbredCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HAHusHelbredCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HAHusHelbredCard.getStubConfig(), ...(config || {}) };
    if (!this._built) this._build();
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot?.querySelectorAll("ha-entity-picker").forEach((el) => {
      el.hass = hass;
    });
  }

  _emit() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: structuredClone(this._config) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _build() {
    if (!this.shadowRoot) return;
    this._built = true;
    this.shadowRoot.innerHTML = `<style>
      * { box-sizing: border-box; }
      .editor { display: grid; gap: 11px; padding: 8px 0; color: var(--primary-text-color); }
      .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"], input[type="number"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      .check { display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color); }
      .check input { width: 18px; height: 18px; }
      .hint { font-size: 11.5px; color: var(--secondary-text-color); line-height: 1.35; }
      details {
        border: 1px solid var(--divider-color);
        border-radius: 11px;
        padding: 8px 11px;
        background: rgba(0, 0, 0, .04);
      }
      summary {
        cursor: pointer;
        font-size: 12.5px;
        font-weight: 700;
        color: var(--primary-text-color);
      }
      .overrides { display: grid; gap: 10px; margin-top: 10px; }
      ha-entity-picker { display: block; }
      @media (max-width: 560px) { .row { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <div class="hint">Zero-config: Kortet auto-opdager automatisk Enhedsvagt, Vandvagt, Apparat-Helbred, Husets Servicebog, Regn-/blæst-tjekliste og Tilbudsjæger.</div>
      <div class="row">
        <label><span>Titel (ved problemer)</span><input type="text" data-key="title" /></label>
        <label><span>Maks antal punkter (0 = alle)</span><input type="number" min="0" max="50" data-key="max_items" /></label>
      </div>
      <label class="check"><input type="checkbox" data-bool-key="show_guard_dots" /><span>Vis status-prikker for aktive vagter</span></label>
      <label class="check"><input type="checkbox" data-bool-key="show_deals" /><span>Vis Tilbudsjæger info-chip ved gode tilbud</span></label>

      <details>
        <summary>Valgfri entity-overrides (lad stå tom for auto-opdagelse)</summary>
        <div class="overrides">
          <label><span>Enhedsvagt problem (binary_sensor)</span><ha-entity-picker data-entity-key="enhedsvagt_problem_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Enhedsvagt issues (sensor)</span><ha-entity-picker data-entity-key="enhedsvagt_issues_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vandvagt status (sensor)</span><ha-entity-picker data-entity-key="vandvagt_status_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vandvagt lækage (binary_sensor)</span><ha-entity-picker data-entity-key="vandvagt_leak_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vandvagt unormalt flow (binary_sensor)</span><ha-entity-picker data-entity-key="vandvagt_abnormal_flow_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vandvagt nulstil-knap (button)</span><ha-entity-picker data-entity-key="vandvagt_reset_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Apparat-Helbred problem (binary_sensor)</span><ha-entity-picker data-entity-key="apparat_problem_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Apparat-Helbred problemer (sensor)</span><ha-entity-picker data-entity-key="apparat_issues_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Husets Servicebog påkrævet (binary_sensor)</span><ha-entity-picker data-entity-key="servicebog_required_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Husets Servicebog forfaldne (sensor)</span><ha-entity-picker data-entity-key="servicebog_due_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vejr-tjekliste handling påkrævet (binary_sensor)</span><ha-entity-picker data-entity-key="vejr_action_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Vejr-tjekliste åbne punkter (sensor)</span><ha-entity-picker data-entity-key="vejr_open_entity" allow-custom-entity></ha-entity-picker></label>
          <label><span>Tilbudsjæger overview (sensor)</span><ha-entity-picker data-entity-key="tilbudsjaeger_entity" allow-custom-entity></ha-entity-picker></label>
        </div>
      </details>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.key] =
          input.type === "number" ? Number(input.value) : input.value;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.boolKey] = input.checked;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.addEventListener("value-changed", (ev) => {
        const val = ev.detail?.value ?? "";
        const key = picker.dataset.entityKey;
        if (val) {
          if (this._config[key] !== val) {
            this._config[key] = val;
            this._emit();
          }
        } else if (key in this._config) {
          delete this._config[key];
          this._emit();
        }
      });
    });
  }

  _sync() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      const val = this._config[input.dataset.key] ?? "";
      if (document.activeElement !== input) input.value = val;
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.checked = Boolean(this._config[input.dataset.boolKey]);
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.value = this._config[picker.dataset.entityKey] || "";
    });
  }
}

if (!customElements.get("ha-hus-helbred-card")) {
  customElements.define("ha-hus-helbred-card", HAHusHelbredCard);
}
if (!customElements.get("ha-hus-helbred-card-editor")) {
  customElements.define("ha-hus-helbred-card-editor", HAHusHelbredCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-hus-helbred-card",
  name: "HA Husets Helbred Card",
  description: "Samlet zero-config forside-kort for Enhedsvagt, Vandvagt, Apparat-Helbred, Husets Servicebog, Vejr-tjekliste og Tilbudsjæger",
  preview: true,
});
console.info(
  `%c HA-HUS-HELBRED-CARD %c v${VERSION} `,
  "color:#fff;background:#16a34a;font-weight:800",
  "color:#86efac;background:#102030",
);
