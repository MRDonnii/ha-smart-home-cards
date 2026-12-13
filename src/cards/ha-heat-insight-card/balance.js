// The heat balance of Room Energy Optimizer: what the metered heat of the last 24 hours went to, and what nothing explains.
const n = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const PARTS = { radiators: ["pr", "Radiatorer"], hot_water: ["pw", "Varmt vand"], other: ["po", "Andet målt"], unaccounted: ["pu", "Resten"] };

/** `cfg` is the entity of the unaccounted heat, or { entity, other_name }. */
export function balanceHtml(cfg, state) {
  const id = typeof cfg === "string" ? cfg : cfg?.entity, a = state?.attributes || {}, total = Number(a.total_kwh);
  const head = (right) => `<div class="sph"><b>Seneste 24 timer</b><span>${right}</span></div>`;
  const hours = Number(a.coverage_hours);
  if (!state || ["unknown", "unavailable"].includes(state.state) || !Array.isArray(a.breakdown) || !(total > 0)) return `${head("—")}<p class="why">Måler stadig. Tallene kommer, når der er målt i en time.</p>`;
  const parts = a.breakdown.filter((p) => PARTS[p.key] && Number.isFinite(p.kwh));
  const bar = parts.map((p) => `<i class="${PARTS[p.key][0]}" style="flex-grow:${Math.max(p.kwh, p.kwh > 0 ? total * 0.015 : 0)}"></i>`).join("");
  const name = (p) => (p.key === "other" && cfg?.other_name) || PARTS[p.key][1];
  const legend = parts.map((p) => `<span data-entity="${esc(id)}"><i class="${PARTS[p.key][0]}"></i>${esc(name(p))} <b>${n(p.kwh, 1)} kWh · ${n((p.kwh / total) * 100)} %</b></span>`).join("");
  const why = [
    a.estimate_exceeds_meter ? "Radiatorernes skøn er højere end måleren, så resten kan ikke regnes ud lige nu." : "Resten er varme uden egen måler: rør, badeværelser, gulvvarme og lignende. Radiatorerne er et skøn.",
    hours < 23.5 ? `Der er målt i ${n(hours)} af 24 timer endnu.` : "",
  ].filter(Boolean).join(" ");
  return `${head(`${n(total, 1)} kWh`)}<div class="sbar">${bar}</div><div class="lg">${legend}</div><p class="why">${why}</p>`;
}
