// dantherm-studio-charts.js — High-craft cartoon-styled SVG charts for HA Dantherm Studio Card (V2):
// 30-day skyline, interactive Usage/Recovery bar chart, 48h air quality sparklines,
// 7-day 4-line thermal chart with shaded free-recovery & afterheat bands, and month-by-month ledger.

import { MONTHS_DA, esc, fmt, fmtKr, ventilationValue } from "./dantherm-studio-model.js";

const TEMP_LINES = [
  ["outdoor", "Ude", "#38bdf8"],
  ["before", "Efter veksler", "#22c55e"],
  ["supply", "Ind i huset", "#f97316"],
  ["extract", "Fra huset", "#c084fc"],
];

/** 30-day compact skyline inside the hero card. */
export function renderHeroSkyline(days) {
  if (!Array.isArray(days) || !days.length) {
    return `<div class="dt-skyline-empty">Henter 30 dages genvinding…</div>`;
  }
  const max = Math.max(1e-6, ...days.map((r) => r.rec || 0));
  const bars = days
    .map((r, i) => {
      const h = Math.max(8, Math.round(((r.rec || 0) / max) * 100));
      const d = new Date(r.start);
      const lbl = `${d.getDate()}. ${MONTHS_DA[d.getMonth()]}: ${fmt(r.rec || 0, 1)} kWh`;
      return `<span class="dt-sky-bar${i === days.length - 1 ? " is-today" : ""}" style="height:${h}%" title="${esc(lbl)}"><i></i></span>`;
    })
    .join("");
  return `<div class="dt-skyline" role="img" aria-label="Genvundet varme seneste 30 dage">${bars}</div><div class="dt-sky-cap">Genvundet varme pr. dag · seneste 30 dage</div>`;
}

/** Interactive Usage & Recovery bar chart (7 days / 30 days / 12 months; rec / aft / el). */
export function renderUsagePanel(stats, snap, ui) {
  const metric = ui.usageMetric || "rec";
  const range = ui.usageRange || "week";

  const metrics = [
    { key: "rec", label: "Genvundet", color: "#22c55e", price: snap.recovery.heatPrice, unit: "kWh" },
    { key: "aft", label: "Eftervarme", color: "#f97316", price: snap.recovery.heatPrice, unit: "kWh" },
    { key: "el", label: "Strøm", color: "#38bdf8", price: snap.recovery.elPrice, unit: "kWh" },
  ];
  const cur = metrics.find((m) => m.key === metric) || metrics[0];

  const days = stats?.days || [];
  const months = stats?.months || [];
  let rows = [];
  if (range === "week") rows = days.slice(-7);
  else if (range === "month") rows = days.slice(-30);
  else rows = months.slice(-12);

  const vals = rows.map((r) => (Number.isFinite(r[metric]) ? r[metric] : 0));
  const total = vals.reduce((a, b) => a + b, 0);
  const max = Math.max(0.1, ...vals);
  const totalKr = Number.isFinite(cur.price) ? total * cur.price : NaN;
  const digits = metric === "el" && range !== "year" ? 2 : 1;

  let chartSvg = `<div class="dt-chart-empty">Henter forbrugsstatistik…</div>`;
  if (rows.length) {
    const W = 720;
    const H = 196;
    const padL = 8;
    const padR = 8;
    const padT = 24;
    const padB = 30;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const n = rows.length;
    const step = innerW / n;
    const bw = Math.max(8, Math.min(46, step * 0.66));

    const gridLines = [0.25, 0.5, 0.75, 1].map((f) => {
      const y = (padT + innerH * (1 - f)).toFixed(1);
      return `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" class="dt-grid-line"/>`;
    });

    const bars = rows
      .map((r, i) => {
        const v = vals[i];
        const bh = Math.max(4, (v / max) * innerH);
        const x = padL + i * step + (step - bw) / 2;
        const y = padT + innerH - bh;
        const d = new Date(r.start);
        const xLabel =
          range === "year"
            ? MONTHS_DA[d.getMonth()]
            : range === "week"
              ? d.toLocaleDateString("da-DK", { weekday: "short" }).replace(".", "")
              : i === 0 || i === n - 1 || i % 5 === 0
                ? `${d.getDate()}/${d.getMonth() + 1}`
                : "";
        const isLast = i === n - 1;
        const tip =
          range === "year"
            ? `${MONTHS_DA[d.getMonth()]} ${d.getFullYear()}: ${fmt(v, digits)} kWh`
            : `${d.getDate()}. ${MONTHS_DA[d.getMonth()]}: ${fmt(v, digits)} kWh`;
        const showTopVal = range !== "month" || isLast;
        const rx = Math.min(10, bw / 2);
        return `
          <g class="dt-ubar${isLast ? " is-cur" : ""}">
            <title>${esc(tip)}</title>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${cur.color}" stroke="var(--dt-ink)" stroke-width="${bw > 16 ? 2 : 1.2}"/>
            ${bw > 14 ? `<line x1="${(x + 4).toFixed(1)}" y1="${(y + 4).toFixed(1)}" x2="${(x + bw - 4).toFixed(1)}" y2="${(y + 4).toFixed(1)}" stroke="rgba(255,255,255,0.45)" stroke-width="2.4" stroke-linecap="round"/>` : ""}
            ${showTopVal && v > 0 ? `<text class="dt-ubar-val" x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${fmt(v, range === "year" ? 0 : digits)}</text>` : ""}
            ${xLabel ? `<text class="dt-ubar-lbl" x="${(x + bw / 2).toFixed(1)}" y="${(H - 8).toFixed(1)}" text-anchor="middle">${esc(xLabel)}</text>` : ""}
          </g>`;
      })
      .join("");

    chartSvg = `<svg class="dt-usage-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(cur.label)}">${gridLines.join("")}${bars}</svg>`;
  }

  return `
    <div class="dt-panel-head">
      <div>
        <h3>Forbrug &amp; energigenvinding</h3>
        <p class="dt-panel-sub">Total i perioden: <strong>${fmt(total, digits)} kWh</strong>${Number.isFinite(totalKr) ? ` · ca. <strong>${fmtKr(totalKr)}</strong>` : ""}</p>
      </div>
      <div class="dt-chart-controls">
        <div class="dt-seg" role="group" aria-label="Metrik">
          ${metrics
            .map(
              (m) =>
                `<button type="button" class="dt-seg-btn${metric === m.key ? " is-on" : ""}" data-act="usage-metric" data-val="${m.key}" style="--seg-c:${m.color}">${m.label}</button>`
            )
            .join("")}
        </div>
        <div class="dt-seg" role="group" aria-label="Periode">
          ${[
            ["week", "7 dage"],
            ["month", "30 dage"],
            ["year", "12 mdr"],
          ]
            .map(
              ([k, lbl]) =>
                `<button type="button" class="dt-seg-btn${range === k ? " is-on" : ""}" data-act="usage-range" data-val="${k}">${lbl}</button>`
            )
            .join("")}
        </div>
      </div>
    </div>
    <div class="dt-usage-wrap">${chartSvg}</div>`;
}

/** 48-hour smooth area sparkline for CO2 or RH with limit line and peak badge. */
export function renderAirSparkline(rows, key, limit, color, unit) {
  const pts = (rows || []).filter((r) => Number.isFinite(r[key]));
  if (pts.length < 4) return `<div class="dt-spark-empty">Indsamler timehistorik…</div>`;
  const W = 540;
  const H = 84;
  const lo = Math.min(...pts.map((r) => r[key]), limit) * 0.93;
  const hi = Math.max(...pts.map((r) => r[key]), limit) * 1.05;
  const t0 = pts[0].start;
  const t1 = pts[pts.length - 1].start;
  const x = (t) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v) => H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 12);
  const d = pts.map((r, i) => `${i ? "L" : "M"}${x(r.start).toFixed(1)},${y(r[key]).toFixed(1)}`).join("");
  const top = pts.reduce((a, r) => (r[key] > a[key] ? r : a), pts[0]);
  const topDate = new Date(top.start);
  const ly = y(limit).toFixed(1);
  return `
    <div class="dt-spark">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d} L${W},${H} L0,${H} Z" fill="${color}" opacity="0.18"/>
        <line x1="0" x2="${W}" y1="${ly}" y2="${ly}" class="dt-limit-line"/>
        <path d="${d}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        <circle cx="${x(top.start).toFixed(1)}" cy="${y(top[key]).toFixed(1)}" r="4.5" fill="${color}" stroke="var(--dt-ink)" stroke-width="1.8"/>
      </svg>
    </div>
    <div class="dt-spark-cap">Seneste 48 timer · højest <strong>${fmt(top[key])} ${unit}</strong> (${topDate.toLocaleDateString("da-DK", { weekday: "short" })} kl. ${topDate.getHours()})</div>`;
}

/** 7-day 4-line temperature journey chart with shaded free-recovery and afterheat ribbons. */
export function renderTempsChart(temps, liveTemps) {
  const pts = (temps || []).filter((r) => Number.isFinite(r.supply) || Number.isFinite(r.extract));
  if (pts.length < 6) {
    return `<div class="dt-panel-head"><div><h3>Temperaturrejse (7 dage)</h3><p class="dt-panel-sub">Henter temperaturhistorik…</p></div></div>`;
  }
  const active = TEMP_LINES.filter(([k]) => pts.some((r) => Number.isFinite(r[k])));
  const all = pts.flatMap((r) => active.map(([k]) => r[k])).filter(Number.isFinite);
  const lo = Math.floor(Math.min(...all) / 5) * 5;
  const hi = Math.ceil(Math.max(...all) / 5) * 5;
  const W = 720;
  const H = 228;
  const t0 = pts[0].start;
  const t1 = pts[pts.length - 1].start;
  const x = (t) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v) => H - ((v - lo) / (hi - lo || 1)) * H;

  const linePath = (k) => {
    let pen = false;
    return pts
      .map((r) => {
        if (!Number.isFinite(r[k])) {
          pen = false;
          return "";
        }
        const cmd = `${pen ? "L" : "M"}${x(r.start).toFixed(1)},${y(r[k]).toFixed(1)}`;
        pen = true;
        return cmd;
      })
      .join("");
  };

  // Shaded ribbon between two series (e.g. outdoor -> before = free recovered heat!)
  const bandPath = (kA, kB) => {
    const valid = pts.filter((r) => Number.isFinite(r[kA]) && Number.isFinite(r[kB]));
    if (valid.length < 3) return "";
    const top = valid.map((r, i) => `${i ? "L" : "M"}${x(r.start).toFixed(1)},${y(r[kB]).toFixed(1)}`).join("");
    const bot = valid
      .slice()
      .reverse()
      .map((r) => `L${x(r.start).toFixed(1)},${y(r[kA]).toFixed(1)}`)
      .join("");
    return `${top}${bot}Z`;
  };

  const grid = [];
  for (let v = lo; v <= hi; v += 5) grid.push(v);
  const days = [];
  for (const r of pts) {
    if (new Date(r.start).getHours() === 0) days.push(r.start);
  }

  const freeBand = bandPath("outdoor", "before");
  const heatBand = bandPath("before", "supply");

  return `
    <div class="dt-panel-head">
      <div>
        <h3>Temperaturrejse · 7 dage</h3>
        <p class="dt-panel-sub">Det grønne bånd mellem blå og grøn er <strong>gratis varme fra veksleren</strong>. Det orange bånd er eftervarmen.</p>
      </div>
    </div>
    <div class="dt-tlegend">
      ${active
        .map(([k, lbl, col]) => {
          const val = liveTemps?.[k];
          return `<span class="dt-tleg-item"><i style="background:${col}"></i>${lbl} <strong>${Number.isFinite(val) ? `${fmt(val, 1)}°` : "—"}</strong></span>`;
        })
        .join("")}
    </div>
    <div class="dt-tplot">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="7 dages temperaturgraf">
        ${grid.map((v) => `<line class="dt-grid-line" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`).join("")}
        ${freeBand ? `<path d="${freeBand}" fill="#22c55e" opacity="0.16"/>` : ""}
        ${heatBand ? `<path d="${heatBand}" fill="#f97316" opacity="0.16"/>` : ""}
        ${active.map(([k, , col]) => `<path d="${linePath(k)}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join("")}
      </svg>
      ${grid.map((v) => `<span class="dt-gl" style="top:${(((hi - v) / (hi - lo || 1)) * 100).toFixed(1)}%">${v}°</span>`).join("")}
    </div>
    <div class="dt-tax">
      ${days
        .map(
          (t) =>
            `<span style="left:${((x(t) / W) * 100).toFixed(1)}%">${new Date(t).toLocaleDateString("da-DK", { weekday: "short" }).replace(".", "")}</span>`
        )
        .join("")}
    </div>`;
}

/** Month-by-month recovery & savings ledger. */
export function renderMonthsPanel(months, heatPrice, elPrice) {
  const rows = (months || []).slice().reverse();
  if (!rows.length) {
    return `<div class="dt-panel-head"><div><h3>Måned for måned</h3><p class="dt-panel-sub">Ingen månedsdata endnu.</p></div></div>`;
  }
  const max = Math.max(1, ...rows.map((r) => r.rec || 0));
  const now = new Date();
  const tot = rows.reduce(
    (a, r) => ({ rec: a.rec + (r.rec || 0), el: a.el + (r.el || 0), aft: a.aft + (r.aft || 0) }),
    { rec: 0, el: 0, aft: 0 }
  );
  const tv = ventilationValue(tot, heatPrice, elPrice);

  return `
    <div class="dt-panel-head">
      <div>
        <h3>Måned for måned</h3>
        <p class="dt-panel-sub">Genvundet varme og beregnet værdi med dagens priser, minus anlæggets strøm.</p>
      </div>
    </div>
    <div class="dt-months">
      ${rows
        .map((r) => {
          const d = new Date(r.start);
          const v = ventilationValue(r, heatPrice, elPrice);
          const cur = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
          const pct = Math.max(3, ((r.rec || 0) / max) * 100).toFixed(1);
          const netTxt =
            Number.isFinite(r.rec) && Number.isFinite(v.net)
              ? `${v.net >= 0 ? "+" : "−"}${fmt(Math.abs(v.net))} kr`
              : "—";
          return `
            <div class="dt-mrow${cur ? " is-cur" : ""}">
              <div class="dt-mdate"><strong>${MONTHS_DA[d.getMonth()]}</strong><span>${d.getFullYear()}${cur ? " · nu" : ""}</span></div>
              <div class="dt-mbar"><i style="width:${pct}%"></i></div>
              <div class="dt-mkwh"><strong>${Number.isFinite(r.rec) ? `${fmt(r.rec)} kWh` : "—"}</strong><span>strøm ${fmt(r.el, 1)}${Number.isFinite(r.aft) ? ` · efterv. ${fmt(r.aft)}` : ""}</span></div>
              <div class="dt-mnet ${v.net >= 0 ? "is-pos" : "is-neg"}">${netTxt}</div>
            </div>`;
        })
        .join("")}
    </div>
    <div class="dt-mtotal">
      <div class="dt-mtot-item">
        <span>Genvundet i alt</span>
        <strong>${fmt(tot.rec)} kWh${Number.isFinite(tv.net) ? ` · ${fmtKr(tv.net)}` : ""}</strong>
      </div>
      <div class="dt-mtot-item">
        <span>Genvindingsfaktor</span>
        <strong>${Number.isFinite(tv.factor) ? `${fmt(tv.factor, 1)} kWh varme pr. kWh strøm` : "—"}</strong>
      </div>
    </div>`;
}
