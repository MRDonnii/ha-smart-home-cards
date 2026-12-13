// appliances-render.js — Shared HTML rendering & interactive WashData Studio drawer for machine cards.
import {
  esc,
  formatDurationSeconds,
  formatKr,
  formatKwh,
  formatPower,
  formatShortDate,
  translatePhaseLabel,
} from "./appliances-model.js";
import { renderApplianceMachineSvg, renderPowerCurveSvg } from "./appliances-svg.js";

function renderStatusPill(m) {
  if (m.mode === "done") return `<span class="pill pill-done">✓ Færdig · Tøm maskine</span>`;
  if (m.mode === "running") return `<span class="pill pill-run"><span class="live-dot run"></span>${esc(m.modeLabel)}</span>`;
  if (m.mode === "paused") return `<span class="pill pill-warn">⏸ Sat på pause</span>`;
  if (m.mode === "delay") return `<span class="pill pill-warn">⏱ Udskudt start</span>`;
  if (m.mode === "error") return `<span class="pill pill-err">⚠ Fejl / opsyn</span>`;
  return `<span class="pill pill-muted">Standby</span>`;
}

function renderConfidenceBadges(m) {
  const out = [];
  if (m.mode === "running" || m.mode === "paused") {
    if (m.isManualProgram) {
      out.push(`<span class="pill pill-gold" title="Program valgt manuelt">Manuelt</span>`);
    } else if (m.isAmbiguous) {
      out.push(`<span class="pill pill-warn" title="Flere programmer ligner hinanden">Tvetydigt match${m.confidencePct !== null ? ` (${m.confidencePct} %)` : ""}</span>`);
    } else if (m.confidencePct !== null && m.confidencePct > 0) {
      const cls = m.confidencePct >= 75 ? "pill-done" : m.confidencePct >= 55 ? "pill-gold" : "pill-warn";
      out.push(`<span class="pill ${cls}">${m.confidencePct} % sikker</span>`);
    }
  }
  if (m.cycleAnomaly) {
    out.push(`<span class="pill pill-warn">Afvigelse: ${esc(m.cycleAnomaly)}</span>`);
  }
  if (m.suggestionsCount > 0) {
    out.push(`<span class="pill pill-gold">${m.suggestionsCount} WashData-forslag</span>`);
  }
  return out.join("");
}

function renderPhaseTimeline(m) {
  if (m.mode !== "running" && m.mode !== "paused") return "";
  if (m.phaseRanges && m.phaseRanges.length >= 2) {
    const activeLow = String(m.phase || "").toLowerCase();
    return `<div class="mc-phases">
      ${m.phaseRanges.map((pr) => {
        const label = translatePhaseLabel(pr.name);
        const isNow = activeLow && (label.toLowerCase() === activeLow || pr.name.toLowerCase() === activeLow);
        const isPast = !isNow && Number.isFinite(pr.end) && m.progress > pr.end;
        return `<div class="phase-step ${isNow ? "now" : isPast ? "past" : ""}">${esc(label)}</div>`;
      }).join("")}
    </div>`;
  }
  // Smart default phase strip per machine kind so active runs always show visual progression
  const presets = {
    washer: [
      { id: "heating", label: "Opvarmning", max: 28 },
      { id: "wash", label: "Hovedvask", max: 66 },
      { id: "rinse", label: "Skylning", max: 86 },
      { id: "spin", label: "Centrifugering", max: 100 },
    ],
    dryer: [
      { id: "tumble", label: "Opstart", max: 14 },
      { id: "drying", label: "Varmepumpe-tørring", max: 85 },
      { id: "cool", label: "Nedkøling / Anti-krøl", max: 100 },
    ],
    dishwasher: [
      { id: "spray", label: "Forvask & Skyl", max: 25 },
      { id: "heating", label: "Hovedvask", max: 72 },
      { id: "steam", label: "Tørring", max: 100 },
    ],
  };
  const steps = presets[m.kind];
  if (!steps) return "";
  let activeIdx = steps.findIndex((s) => s.id === m.animPhase);
  if (activeIdx < 0) {
    activeIdx = steps.findIndex((s) => m.progress <= s.max);
    if (activeIdx < 0) activeIdx = steps.length - 1;
  }
  return `<div class="mc-phases">
    ${steps.map((s, idx) => `<div class="phase-step ${idx === activeIdx ? "now" : idx < activeIdx ? "past" : ""}">${esc(s.label)}</div>`).join("")}
  </div>`;
}

function renderMetrics(m) {
  if (m.mode === "running" || m.mode === "paused" || m.mode === "delay") {
    const costMain = Number.isFinite(m.estimatedCost)
      ? formatKr(m.estimatedCost)
      : Number.isFinite(m.liveCost)
        ? formatKr(m.liveCost)
        : "—";
    const costSub = Number.isFinite(m.liveCost) && Number.isFinite(m.remainingCost)
      ? `Nu ${formatKr(m.liveCost)} · +${formatKr(m.remainingCost)}`
      : Number.isFinite(m.liveCost)
        ? `Brugt nu: ${formatKr(m.liveCost)}`
        : "Estimeret turpris";

    const energyVal = Number.isFinite(m.liveEnergyKwh)
      ? formatKwh(m.liveEnergyKwh)
      : Number.isFinite(m.lastEnergy)
        ? formatKwh(m.lastEnergy)
        : "—";
    const energySub = Number.isFinite(m.liveEnergyKwh)
      ? "Brugt i denne tur"
      : Number.isFinite(m.totalEnergy)
        ? `Total ${formatKwh(m.totalEnergy)}`
        : "Energiforbrug";

    return `<div class="mc-metrics">
      <div class="metric-tile">
        <div class="metric-lbl">Effekt nu</div>
        <div class="metric-val">${esc(formatPower(m.powerW))}</div>
        <div class="metric-sub">${esc(m.phase || m.modeLabel)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-lbl">Forløbet / Total</div>
        <div class="metric-val">${esc(m.elapsedText)}</div>
        <div class="metric-sub">Est. total ${esc(m.durationText)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-lbl">Est. pris</div>
        <div class="metric-val">${esc(costMain)}</div>
        <div class="metric-sub">${esc(costSub)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-lbl">Forbrug</div>
        <div class="metric-val">${esc(energyVal)}</div>
        <div class="metric-sub">${esc(energySub)}</div>
      </div>
    </div>`;
  }

  // Idle / Done telemetry
  const lastDur = m.lastDurationText !== "—"
    ? m.lastDurationText
    : m.lastCycleFromWs?.duration
      ? formatDurationSeconds(Number(m.lastCycleFromWs.duration))
      : "—";
  const lastKwh = Number.isFinite(m.lastEnergy)
    ? formatKwh(m.lastEnergy)
    : Number.isFinite(Number(m.lastCycleFromWs?.energy_wh))
      ? formatKwh(Number(m.lastCycleFromWs.energy_wh) / 1000)
      : "—";
  const lastProg = m.lastCycleFromWs?.profile_name || m.program || "Seneste program";
  const countVal = Number.isFinite(m.cycleCount) ? Math.round(m.cycleCount).toLocaleString("da-DK") : "—";

  return `<div class="mc-metrics">
    <div class="metric-tile">
      <div class="metric-lbl">Seneste tur</div>
      <div class="metric-val">${esc(lastDur)}</div>
      <div class="metric-sub">${esc(lastKwh)}</div>
    </div>
    <div class="metric-tile">
      <div class="metric-lbl">Sidst kørt</div>
      <div class="metric-val">${esc(m.lastStartRel || "—")}</div>
      <div class="metric-sub">${esc(lastProg)}</div>
    </div>
    <div class="metric-tile">
      <div class="metric-lbl">Total energi</div>
      <div class="metric-val">${esc(formatKwh(m.totalEnergy))}</div>
      <div class="metric-sub">${Number.isFinite(m.estimatedCost) ? `Est. tur ${formatKr(m.estimatedCost)}` : "Akkumuleret"}</div>
    </div>
    <div class="metric-tile">
      <div class="metric-lbl">Kørsler</div>
      <div class="metric-val">${esc(countVal)}</div>
      <div class="metric-sub">${m.profiles.length ? `${m.profiles.length} WashData-profiler` : "WashData"}</div>
    </div>
  </div>`;
}

function renderBanners(m, idx) {
  const out = [];
  if (m.mode === "done" && m.canMarkUnloaded) {
    out.push(`<div class="mc-banner ok">
      <div class="mc-banner-text">
        <strong>${esc(m.name)} er færdig!</strong>
        Klar til tømning${m.lastStartRel ? ` · færdig ${esc(m.lastStartRel)}` : ""}.
      </div>
      <button class="ap-btn primary" data-act="mark-unloaded" data-idx="${idx}">✓ Markér tømt</button>
    </div>`);
  }
  if (m.programMismatch) {
    out.push(`<div class="mc-banner warn">
      <div class="mc-banner-text">
        <strong>Program-afvigelse opdaget af WashData</strong>
        Kurven ligner mere <b>${esc(m.mismatchLooksLike || "et andet program")}</b> end det valgte.
      </div>
      ${m.mismatchLooksLike ? `<button class="ap-btn gold sm" data-act="pick-program" data-idx="${idx}" data-prog="${esc(m.mismatchLooksLike)}">Skift til ${esc(m.mismatchLooksLike)}</button>` : ""}
    </div>`);
  }
  if (m.maintenanceDue) {
    const tasks = m.dueTasks.map((t) => (typeof t === "string" ? t : t?.name || t?.title || t?.id || "")).filter(Boolean);
    out.push(`<div class="mc-banner warn">
      <div class="mc-banner-text">
        <strong>Vedligeholdelse forfalden</strong>
        ${tasks.length ? esc(tasks.join(" · ")) : "Tjek filter, tromlerens eller salt/afspænding i WashData."}
      </div>
      <button class="ap-btn sm" data-act="open-studio" data-tab="profiles" data-idx="${idx}">Se vedligehold</button>
    </div>`);
  }
  if (m.standbyAboveStop && m.mode === "idle") {
    out.push(`<div class="mc-banner warn">
      <div class="mc-banner-text">
        <strong>Standby-effekt ligger over stop-grænsen</strong>
        WashData ser ${esc(formatPower(m.powerW))} i standby, hvilket kan udløse falske starter.
      </div>
    </div>`);
  }
  return out.join("");
}

function renderStudioDrawer(m, idx, uiState) {
  const tab = uiState.tab || "match";
  const profileNames = Array.from(
    new Set([
      ...m.profiles.map((p) => p?.name).filter(Boolean),
      ...m.selectOptions.filter((o) => o && o !== "auto_detect" && o !== "none"),
    ])
  );

  let body = "";
  if (tab === "match") {
    const cands = (m.candidates || []).slice(0, 5);
    const candHtml = cands.length
      ? cands.map((c) => {
          const name = c.name || c.profile || c.profile_name || "Ukendt";
          const rawScore = Number(c.score ?? c.confidence ?? 0);
          const pct = Math.max(0, Math.min(100, Math.round(rawScore <= 1 ? rawScore * 100 : rawScore)));
          return `<div class="cand-row">
            <div class="cand-head">
              <span>${esc(name)}</span>
              <strong>${pct} %</strong>
            </div>
            <div class="cand-bar"><i style="width:${pct}%"></i></div>
          </div>`;
        }).join("")
      : `<div class="cycle-muted" style="font-size:0.76rem">Ingen live match-kandidater lige nu — vises automatisk under drift.</div>`;

    const suggHtml = m.suggestions && m.suggestions.length
      ? `<div class="sugg-list">
          ${m.suggestions.slice(0, 6).map((s) => {
            const key = s.key || s.option || s.name || "";
            const val = s.value ?? s.suggested ?? "";
            const reason = s.reason || "";
            return `<div class="sugg-item"><b>${esc(key)}</b> → <code>${esc(val)}</code>${reason ? `<div class="cycle-muted">${esc(reason)}</div>` : ""}</div>`;
          }).join("")}
        </div>
        <div class="mc-action-group" style="margin-top:6px">
          <button class="ap-btn gold sm" data-act="apply-suggestions" data-idx="${idx}">⚡ Anvend alle ${m.suggestions.length} WashData-forslag</button>
        </div>`
      : `<div class="cycle-muted" style="font-size:0.76rem">Ingen åbne WashData-forslag — indstillingerne ser fine ud.</div>`;

    const fbHtml = m.feedbackCount > 0
      ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--ap-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:0.75rem">
          <span><b>${m.feedbackCount}</b> gamle ubesvarede feedback-spørgsmål i køen</span>
          <button class="ap-btn sm" data-act="dismiss-feedbacks" data-idx="${idx}">Ryd feedback-kø</button>
        </div>`
      : "";

    body = `<div class="studio-grid">
      <div class="studio-box">
        <h4>Match-kandidater (Live)</h4>
        ${candHtml}
      </div>
      <div class="studio-box">
        <h4>WashData Optimering & Sundhed</h4>
        ${suggHtml}
        ${fbHtml}
      </div>
    </div>`;
  } else if (tab === "history") {
    const cycles = (m.recentCycles || []).slice(0, 8);
    if (!cycles.length) {
      body = `<div class="studio-box"><div class="cycle-muted" style="font-size:0.78rem">Henter seneste cyklusser fra WashData… (kræver WashData WebSocket)</div></div>`;
    } else {
      body = `<div class="studio-box">
        <h4>Seneste cyklusser · 1-kliks program-mærkning</h4>
        <div class="cycle-list">
          ${cycles.map((c) => {
            const cid = c.id || "";
            const prof = c.profile_name || "";
            const unlabeled = !prof;
            const dur = formatDurationSeconds(Number(c.duration || 0));
            const kwh = Number.isFinite(Number(c.energy_wh)) ? formatKwh(Number(c.energy_wh) / 1000) : "—";
            const maxW = Number.isFinite(Number(c.max_power)) ? `${Math.round(Number(c.max_power))} W` : "—";
            return `<div class="cycle-row ${unlabeled ? "unlabeled" : ""}">
              <span>${esc(formatShortDate(c.start_time))}</span>
              <span>${esc(dur)}</span>
              <span class="c-hide-sm cycle-muted">${esc(kwh)}</span>
              <span class="c-hide-sm cycle-muted">${esc(maxW)} · ${esc(c.status || "ok")}</span>
              <select class="ap-select sm" data-act="label-cycle" data-idx="${idx}" data-cid="${esc(cid)}" aria-label="Mærk cyklus">
                <option value=""${unlabeled ? " selected" : ""}>Ukendt / Mærk…</option>
                ${profileNames.map((pn) => `<option value="${esc(pn)}"${pn === prof ? " selected" : ""}>${esc(pn)}</option>`).join("")}
              </select>
            </div>`;
          }).join("")}
        </div>
      </div>`;
    }
  } else {
    const profs = m.profiles || [];
    const trained = profs.filter((p) => Number(p.sample_count || p.cycle_count || 0) > 0).length;
    body = `<div class="studio-box">
      <h4>WashData-profiler (${trained} trænede / ${profs.length} i alt)</h4>
      ${profs.length
        ? `<div class="prof-grid">
            ${profs.map((p) => {
              const cnt = Number(p.sample_count ?? p.cycle_count ?? 0);
              const avg = formatDurationSeconds(Number(p.avg_duration || 0));
              return `<div class="prof-chip ${cnt === 0 ? "empty" : ""}">
                <div class="prof-name">${esc(p.name || "Profil")}</div>
                <div class="prof-meta">${cnt > 0 ? `${cnt} kørsler · gns. ${esc(avg)}` : "0 kørsler · ikke trænet endnu"}</div>
              </div>`;
            }).join("")}
          </div>`
        : `<div class="cycle-muted" style="font-size:0.76rem">Ingen profiler indlæst fra WashData endnu.</div>`}
    </div>`;
  }

  return `<div class="studio-drawer">
    <div class="studio-tabs">
      <button class="studio-tab ${tab === "match" ? "active" : ""}" data-act="studio-tab" data-tab="match" data-idx="${idx}">WashData Match & Forslag${m.suggestionsCount ? ` (${m.suggestionsCount})` : ""}</button>
      <button class="studio-tab ${tab === "history" ? "active" : ""}" data-act="studio-tab" data-tab="history" data-idx="${idx}">Historik & Mærkning</button>
      <button class="studio-tab ${tab === "profiles" ? "active" : ""}" data-act="studio-tab" data-tab="profiles" data-idx="${idx}">Profiler (${m.profiles.length})</button>
    </div>
    ${body}
  </div>`;
}

/** Stable visual key for the animated SVG machine so watt ticks never restart CSS animations. */
export function machineVisualKey(m) {
  const led = m.mode === "running"
    ? (m.endTime || (m.progress > 0 ? `${Math.round(m.progress)}%` : "RUN"))
    : m.mode;
  return `${m.kind}|${m.mode}|${m.animPhase}|${m.accent}|${led}`;
}

/** Patch a mounted machine card in-place so the animated SVG stays untouched across power ticks. */
export function patchMachineCardDom(root, m, idx, uid, opts = {}) {
  const hostEl = root.querySelector(`[data-mc-idx="${idx}"]`);
  const nextKey = machineVisualKey(m);
  if (!hostEl) return false;

  const shell = hostEl.querySelector(".ap-shell");
  if (shell) {
    shell.classList.toggle("is-running", m.mode === "running");
    shell.classList.toggle("is-done", m.mode === "done");
    shell.style.setProperty("--ap-accent", m.accent);
  }
  const stage = hostEl.querySelector(".mc-stage");
  if (stage) stage.classList.toggle("is-done", m.mode === "done");

  const svgSlot = hostEl.querySelector(".mc-svg-slot");
  if (svgSlot && svgSlot.dataset.vkey !== nextKey) {
    svgSlot.dataset.vkey = nextKey;
    svgSlot.innerHTML = renderApplianceMachineSvg(m, `${uid}-m`);
  }

  const wattEl = hostEl.querySelector(".mc-watt-pill");
  if (wattEl) {
    const wattCls = m.powerW >= 1000 ? "hot" : m.powerW >= 12 ? "active" : "";
    wattEl.className = `mc-watt-pill ${wattCls}`;
    wattEl.textContent = `⚡ ${formatPower(m.powerW)}`;
  }

  const bodySlot = hostEl.querySelector(".mc-dynamic-body");
  const extraSlot = hostEl.querySelector(".mc-dynamic-extra");
  if (!bodySlot || !extraSlot) return false;

  const { infoHtml, extraHtml } = buildMachineDynamicParts(m, idx, uid, opts);
  if (bodySlot._h !== infoHtml) {
    bodySlot._h = infoHtml;
    bodySlot.innerHTML = infoHtml;
  }
  if (extraSlot._h !== extraHtml) {
    extraSlot._h = extraHtml;
    extraSlot.innerHTML = extraHtml;
  }
  return true;
}

function buildMachineDynamicParts(m, idx, uid, { showChart = true, showPhases = true, showStudio = true, uiState = {}, localTrace = [] } = {}) {
  const isConfirming = uiState.confirmUntil && uiState.confirmUntil > Date.now();
  const confirmSec = isConfirming ? Math.max(1, Math.ceil((uiState.confirmUntil - Date.now()) / 1000)) : 0;

  const etaHeadline =
    m.mode === "done"
      ? "Færdig"
      : m.mode === "running"
        ? m.endTime
          ? `Kl. ${m.endTime}`
          : m.remainingText !== "—"
            ? m.remainingText
            : "I gang"
        : m.mode === "paused"
          ? "Pause"
          : m.mode === "delay"
            ? "Planlagt"
            : "Klar";

  const etaSub =
    m.mode === "running"
      ? m.endTime && m.remainingText !== "—"
        ? `${m.remainingText} tilbage`
        : m.progress > 0
          ? `${Math.round(m.progress)} % færdig`
          : "Beregner resttid…"
      : m.mode === "done"
        ? "Klar til tømning"
        : m.lastStartRel
          ? `Sidst kørt ${m.lastStartRel}`
          : "Ingen aktiv kørsel";

  const programDisplay =
    m.mode === "idle"
      ? m.lastCycleFromWs?.profile_name
        ? `Sidst: ${m.lastCycleFromWs.profile_name}`
        : m.program || "Venter på næste kørsel"
      : m.program || "Analyserer program…";

  const choicesHtml =
    m.mode === "running" && m.isAmbiguous && m.matchChoices && m.matchChoices.length
      ? `<div class="mc-choices">
          <span class="mc-choices-lbl">WashData er i tvivl — vælg rigtigt program:</span>
          ${m.matchChoices.slice(0, 4).map((ch) => `<button class="choice-btn" data-act="pick-program" data-idx="${idx}" data-prog="${esc(ch)}">${esc(ch)}</button>`).join("")}
        </div>`
      : "";

  const curveHtml = showChart ? renderPowerCurveSvg(m, `${uid}-c`, localTrace) : "";
  const selectOpts = m.selectOptions.length
    ? m.selectOptions
    : m.profiles.map((p) => p?.name).filter(Boolean);

  const infoHtml = `
    <div class="mc-header">
      <div class="mc-title-col">
        <div class="mc-title-row">
          <h3 class="mc-name">${esc(m.name)}</h3>
          ${renderStatusPill(m)}
        </div>
        ${m.subtitle ? `<div class="mc-sub">${esc(m.subtitle)}</div>` : ""}
      </div>
      <div class="mc-badges">${renderConfidenceBadges(m)}</div>
    </div>

    <div class="mc-program-bar">
      <div class="mc-prog-left">
        <div class="mc-prog-label">${m.mode === "idle" ? "Seneste / klar" : "WashData Program"}</div>
        <div class="mc-prog-name">${esc(programDisplay)}</div>
      </div>
      <div class="mc-prog-right">
        <div class="mc-eta-big ${m.mode === "done" ? "done" : ""}">${esc(etaHeadline)}</div>
        <div class="mc-eta-sub">${esc(etaSub)}</div>
      </div>
    </div>

    ${m.mode === "running" || m.mode === "done" || m.mode === "paused" ? `
    <div class="mc-progress-wrap">
      <div class="mc-progress-track">
        <div class="mc-progress-fill ${m.mode === "done" ? "done" : m.mode === "running" ? "running" : ""}" style="width:${Math.max(m.mode === "running" ? 4 : 0, Math.round(m.progress))}%"></div>
      </div>
      <div class="mc-progress-meta">
        <span>${m.elapsedText !== "—" ? `Forløbet ${esc(m.elapsedText)}` : "Startet"}</span>
        <span><strong>${Math.round(m.progress)} %</strong>${m.remainingText !== "—" && m.mode === "running" ? ` · ${esc(m.remainingText)} igen` : ""}</span>
      </div>
    </div>` : ""}

    ${choicesHtml}
    ${showPhases ? renderPhaseTimeline(m) : ""}
    ${renderMetrics(m)}
  `;

  const extraHtml = `
    ${curveHtml}
    ${renderBanners(m, idx)}
    ${uiState.toast ? `<div class="toast-bar">${esc(uiState.toast)}</div>` : ""}

    <div class="mc-actions">
      <div class="mc-action-group">
        ${selectOpts.length ? `
        <select class="ap-select" data-act="select-program" data-idx="${idx}" aria-label="Vælg program for ${esc(m.name)}">
          <option value="auto_detect"${!m.selectCurrent || m.selectCurrent === "auto_detect" ? " selected" : ""}>Auto-genkend program</option>
          ${selectOpts.filter((o) => o !== "auto_detect").map((o) => `<option value="${esc(o)}"${o === m.selectCurrent || o === m.program ? " selected" : ""}>${esc(o)}</option>`).join("")}
        </select>` : ""}
        ${m.mode === "running" && m.canPause ? `<button class="ap-btn" data-act="pause" data-idx="${idx}">⏸ Pause</button>` : ""}
        ${m.mode === "paused" && m.canResume ? `<button class="ap-btn gold" data-act="resume" data-idx="${idx}">▶ Genoptag</button>` : ""}
        ${m.mode === "done" && m.canMarkUnloaded ? `<button class="ap-btn primary" data-act="mark-unloaded" data-idx="${idx}">✓ Tømt</button>` : ""}
      </div>

      <div class="mc-action-group">
        ${(m.mode === "running" || m.mode === "paused") && m.canForceEnd ? `
        <button class="ap-btn danger ${isConfirming ? "confirm" : ""}" data-act="force-end" data-idx="${idx}">
          ${isConfirming ? `Tryk igen for stop (${confirmSec}s)` : "Afslut cyklus"}
        </button>` : ""}
        ${showStudio ? `
        <button class="ap-btn ${uiState.open ? "gold" : ""}" data-act="toggle-studio" data-idx="${idx}">
          ${uiState.open ? "Skjul WashData Studio ▲" : `WashData Studio${m.suggestionsCount ? ` (${m.suggestionsCount})` : ""} ▼`}
        </button>` : ""}
      </div>
    </div>

    ${showStudio && uiState.open ? renderStudioDrawer(m, idx, uiState) : ""}
  `;

  return { infoHtml, extraHtml };
}

/** Render one complete bespoke machine card shell. */
export function renderMachineCardHtml(m, idx, uid, opts = {}) {
  const shellCls = `ap-shell ${m.mode === "running" ? "is-running" : m.mode === "done" ? "is-done" : ""}`;
  const wattCls = m.powerW >= 1000 ? "hot" : m.powerW >= 12 ? "active" : "";
  const vkey = machineVisualKey(m);
  const { infoHtml, extraHtml } = buildMachineDynamicParts(m, idx, uid, opts);

  return `<div data-mc-idx="${idx}"><section class="${shellCls}" style="--ap-accent:${esc(m.accent)}" data-machine-anchor="${esc(m.rawItem?.entity || m.name)}">
    <div class="mc-wrap">
      <div class="mc-hero">
        <div class="mc-stage ${m.mode === "done" ? "is-done" : ""}" data-act="more-info" data-idx="${idx}" title="Vis detaljer for ${esc(m.name)}">
          <div class="mc-svg-slot" data-vkey="${esc(vkey)}">${renderApplianceMachineSvg(m, `${uid}-m`)}</div>
          <div class="mc-watt-pill ${wattCls}">⚡ ${esc(formatPower(m.powerW))}</div>
        </div>
        <div class="mc-info mc-dynamic-body">${infoHtml}</div>
      </div>
      <div class="mc-dynamic-extra" style="display:flex;flex-direction:column;gap:14px">${extraHtml}</div>
    </div>
  </section></div>`;
}
