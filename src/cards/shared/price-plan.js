/* Shared plan/marker layer for every price graph (Claude AI, 2026-12-03; bruger: "Det er alle steder, de grafer skal være de samme").
   One source for: the plans (sparetilstand per level, planned loads, the car only when plugged in AND with a real plan), the bands and
   icons that lie on top of the bars, the sparetilstand icon that follows "now", the legend row and the colours.
   A card gives the time window of its bars; the layer positions everything in percent of that window. */
import { levelName as psName, levelNames, levelColors } from './power-save.js';

/** Level parts of a sparetilstand plan (attribute perioder[].niveauer) → [{ t, e, n }] in ms; [] when there are none. */
export function planLevels(perioder) {
  if (!Array.isArray(perioder)) return [];
  const out = [];
  for (const p of perioder) for (const x of Array.isArray(p?.niveauer) ? p.niveauer : []) {
    const t = Date.parse(x?.start), e = Date.parse(x?.slut);
    if (Number.isFinite(t) && Number.isFinite(e) && e > t && x.niveau) out.push({ t, e, n: String(x.niveau) });
  }
  return out.sort((a, b) => a.t - b.t);
}
/** One run [a, z) cut into level pieces; parts without a level keep n = null (the plan's own colour). */
export function runPieces(a, z, lv) {
  const out = []; let c = a;
  for (const x of lv || []) { if (x.e <= c || x.t >= z) continue; if (x.t > c) out.push({ t: c, e: x.t, n: null }); const e = Math.min(x.e, z); out.push({ t: Math.max(x.t, c), e, n: x.n }); c = e; if (c >= z) break; }
  if (c < z) out.push({ t: c, e: z, n: null });
  return out;
}
export const TI = {
  bolt: '<path d="M13 2.5 5.5 13.5H11L9.8 21.5 18.5 9.5H13l1-7Z"/>', line: '<path d="M3 17l5-6 4 3 6-8 3 3"/>', bars: '<path d="M5 20v-7M10 20V8M15 20v-5M20 20V5"/>',
  car: '<path d="M5 16.5V12l2-5.2A2 2 0 0 1 8.9 5.5h6.2a2 2 0 0 1 1.9 1.3l2 5.2v4.5"/><path d="M3.5 16.5h17v2.5a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1Z"/><path d="M5 12h14M7.5 14.5h1M15.5 14.5h1"/>',
  evc: '<rect x="4.5" y="3.5" width="9" height="17" rx="1.8"/><path d="M13.5 9h2.2a1.8 1.8 0 0 1 1.8 1.8V16a1.5 1.5 0 0 0 3 0V8.5L18.5 6.5"/><path d="M9.6 7.5 7.8 12h2.4l-1 4.5"/>',
  plug: '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0Z"/><path d="M12 17v4"/>',
  wash: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13.5" r="4.3"/><path d="M7.5 6.5h2M13 6.5h3.5"/>',
  dry: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13.5" r="4.3"/><path d="M9.7 13.8c.8-1.4 1.6-1.4 2.3 0s1.6 1.4 2.3 0"/><path d="M7.5 6.5h2M13 6.5h3.5"/>',
  dish: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 8h16M7.5 5.5h.01M10.5 5.5h.01"/><circle cx="12" cy="14.5" r="3.4"/>',
  heat: '<path d="M12 3.5c1 3-3.5 4.6-3.5 9a3.5 3.5 0 0 0 7 0c0-1.7-.7-2.7-1.4-3.7-.3 1-.9 1.6-1.6 1.7.5-2.5-.1-5-.5-7Z"/><path d="M8 20.5h8"/>',
  tip: '<path d="M12 3.5a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3.5Z"/><path d="M9.8 19.5h4.4M10.6 21.5h2.8"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', chev: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 14.5-14.5C18.5 14 13 19 5 19Z"/><path d="M5 19c3-4 6-7 9.5-9"/>',
  peak: '<path d="M12 3.5 21 19.5H3Z"/><path d="M12 10v4.5M12 17.2v.01"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-7.5 10-9"/>',
};
export const ti = (k, s = 16, sw = 1.7) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none" aria-hidden="true">${TI[k] || ''}</svg>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p2 = (n) => String(n).padStart(2, '0');
export const clockTxt = (d) => `${p2(d.getHours())}.${p2(d.getMinutes())}`;
export function dayWord(s, now) { const d = new Date(s), dd = Math.round((new Date(s).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  return dd <= 0 ? '' : dd === 1 ? (d.getHours() < 6 ? ' i nat' : ' i morgen') : ' ' + d.toLocaleDateString('da-DK', { weekday: 'short' }); }

/** The car's plug sensor: charge.cable, else EV Ledger's "<car>_plugged_in" beside the plan (same device, else from the id). */
export function plugId(hass, charge) { const c = charge || {}; if (c.cable) return c.cable;
  const reg = hass?.entities, own = reg?.[c.plan] || reg?.[c.mode];
  if (own?.device_id) { const hit = Object.values(reg).find((e) => e.device_id === own.device_id && e.platform === own.platform && /^binary_sensor\..*_plugged_in$/.test(e.entity_id)); if (hit) return hit.entity_id; }
  const m = /^(?:sensor|select)\.(.+?)_(?:next_charge_start|charge_mode)$/.exec(c.plan || '') || /^select\.(.+)_charge_mode$/.exec(c.mode || '');
  return m ? `binary_sensor.${m[1]}_plugged_in` : ''; }
/** Plugged in? Unknown/unavailable count as not plugged. Without any plug sensor the card's own verdict (fallback) is used. */
export function plugOn(hass, charge, fallback = false) { const id = plugId(hass, charge); return id && hass?.states?.[id] ? hass.states[id].state === 'on' : !!fallback; }

/** Plans to draw: sparetilstand (default when the integration is there), extra planned consumers, and the car only when it is plugged in
    AND has a real plan. cfg = { planned, power_save, charge: { plan, mode, cable, name } }; carFallback = card's own "plugged" verdict. */
export function collectPlans(hass, cfg = {}, carFallback = false) {
  if (!hass) return [];
  const P = cfg.planned, out = [], now = Date.now(), st = hass.states || {};
  const add = (id, name, icon, extra = {}) => {
    const bl = st[id]?.attributes?.blocks; if (!Array.isArray(bl)) return;
    const blocks = bl.map((b) => ({ t: Date.parse(b.start), e: Date.parse(b.end) })).filter((b) => Number.isFinite(b.t) && Number.isFinite(b.e) && b.e > now).sort((a, b) => a.t - b.t);
    const runs = []; for (const b of blocks) { const l = runs[runs.length - 1]; if (l && b.t - l.e < 20 * 6e4) l.e = Math.max(l.e, b.e); else runs.push({ ...b }); }
    const lv = planLevels(st[id]?.attributes?.perioder), base = id.replace(/^sensor\./, '').replace(/_plan$/, '');
    const da = st[`sensor.${base}_dele`]?.attributes || {};
    const col = { ...levelColors(levelNames(st[id]?.attributes?.niveauer, da.niveauer)), ...(da.niveau_farver || {}) };
    const lvName = (n) => da.niveau_navne?.[n] || psName(n);
    if (runs.length) out.push({ id, name, icon, blocks, runs, lv, col, lvName, ...extra });
  };
  const ps = cfg.power_save === false ? null : typeof cfg.power_save === 'string' ? cfg.power_save : 'sensor.sparetilstand_plan';
  const psOn = ps && st[ps]?.attributes?.perioder && !(Array.isArray(P) && P.some((x) => x?.entity === ps));
  if (!P && !psOn) return [];
  const c = cfg.charge;
  if (P && c?.plan) { const mode = (c.mode && st[c.mode]?.state) || st[c.plan]?.attributes?.mode;
    const live = plugOn(hass, c, carFallback);
    if (live && mode && !['off', 'manual', 'unknown', 'unavailable'].includes(mode)) add(c.plan, c.name || 'Bilen', 'car', { car: true, live: true }); }
  if (Array.isArray(P)) for (const x of P) if (x?.entity && x.entity !== c?.plan) add(x.entity, x.name || st[x.entity]?.attributes?.friendly_name || 'Plan', TI[x.icon] ? x.icon : 'bolt');
  if (psOn) add(ps, 'Sparetilstand', 'leaf', { sav: slotSavings(st[ps]?.attributes?.forventet_pr_time) });
  // b22: machines planned with "Start når det er billigst" (sparetilstand plan sensor, attribute hvidevare_start)
  const hv = ps && st[ps]?.attributes?.hvidevare_start;
  if (Array.isArray(hv)) for (const j of hv) { const t = Date.parse(j?.start), e = Date.parse(j?.slut);
    if (!Number.isFinite(t) || !Number.isFinite(e) || e <= now) continue;
    out.push({ id: `${ps}#${j.del}`, name: j.navn || 'Maskine', icon: TI[j.plan_ikon] ? j.plan_ikon : 'wash', blocks: [{ t, e }], runs: [{ t, e }], lv: [], col: {}, lvName: (n) => n, machine: true }); }
  return out;
}

/** b25: the integration's expected saving per price slot (plan attribute forventet_pr_time) → [{ t, e, kr }] in ms. */
export function slotSavings(list) {
  if (!Array.isArray(list)) return null;
  const out = list.map((x) => ({ t: Date.parse(x?.start), e: Date.parse(x?.slut), kr: Number(x?.kr) })).filter((x) => Number.isFinite(x.t) && Number.isFinite(x.e) && x.e > x.t && Number.isFinite(x.kr));
  return out.length ? out.sort((a, b) => a.t - b.t) : null;
}
/** Expected saving (kr) in [t, e): the slots that overlap, each by the part that overlaps. null without data. */
export function savingIn(sav, t, e) {
  if (!Array.isArray(sav) || !sav.length) return null;
  let s = 0; for (const x of sav) { const a = Math.max(x.t, t), z = Math.min(x.e, e); if (z > a) s += x.kr * (z - a) / (x.e - x.t); }
  return s;
}
const savTxt = (v) => (v >= 10 ? Math.round(v).toLocaleString('da-DK') : v.toLocaleString('da-DK', { minimumFractionDigits: v < 1 ? 2 : 1, maximumFractionDigits: v < 1 ? 2 : 1 }));
/** Layer html for the time window [t0,t1] (ms): band per run (level colours), icon on the longest run, and for sparetilstand a
    progress marker that follows "now" (+ the dimmed passed stretch). The car ring is full colour on top of the bars. Returns { html, mk, tw }. */
export function overlay(plans, t0, t1, now = Date.now(), opts = {}) {
  const pos = (t) => Math.max(0, Math.min(100, (t - t0) / (t1 - t0) * 100)); const mk = []; let h = '';
  const psStyle = opts.powerSaveStyle || 'classic';
  for (const p of plans) { const vis = p.runs.filter((r) => r.e > t0 && r.t < t1); if (!vis.length) continue;
    const prog = !p.car && p.lv.length > 0, mark = prog || p.car;
    const big = mark ? (vis.find((r) => r.t <= now && r.e > now) || vis[0]) : vis.reduce((m, r) => (r.e - r.t > m.e - m.t ? r : m));
    if (!p.car) for (const r of vis) { const a = Math.max(r.t, t0), z = Math.min(r.e, t1), mid = (r.t + r.e) / 2;
      const pcs = runPieces(a, z, p.lv);
      for (const pc of pcs) { const l = pos(pc.t), rr = pos(pc.e), icon = !prog && r === big && pc.t <= Math.max(a, Math.min(z, mid)) && pc.e >= Math.max(a, Math.min(z, mid));
        const extraFx = !pc.n ? ''
          : psStyle === 'flow' ? `<i class="ppsf"></i>${[18, 52, 82].map((px, k) => `<i class="ppsd" style="left:${px}%;animation-delay:${(k * 1.05).toFixed(2)}s"></i>`).join('')}`
          : psStyle === 'rails' ? '<i class="ppsf"></i><i class="ppsr"></i>'
          : psStyle === 'leaves' ? [16, 44, 72, 88].map((px, k) => `<i class="ppsl-m" style="left:${px}%;animation-delay:${(k * 0.85).toFixed(2)}s"></i>`).join('')
          : psStyle === 'breathe' ? '<i class="ppsp"></i>'
          : '';
        h += `<div class="ppb${p.car ? ' ppcar' : ''}${pc.n ? ' ppsv' : ''}" style="left:${l}%;width:${Math.max(.3, rr - l)}%${pc.n ? `;--lvc:${p.col[pc.n] || 'var(--ppo-ev)'}` : ''}">${extraFx}${icon ? `<span>${ti(p.icon, 11, 2.2)}</span>` : ''}</div>`; }
      if (prog && r === big && (psStyle === 'zone' || psStyle === 'glass' || psStyle === 'frame')) {
        const activePc = pcs.find((x) => x.n && now >= x.t && now < x.e) || pcs.find((x) => x.n);
        if (activePc) {
          const zl = pos(a), zr = pos(z), zc = p.col[activePc.n] || 'var(--ppo-ev)';
          h += `<div class="ppz-wrap" style="position:absolute;top:0;bottom:0;left:${zl}%;width:${Math.max(.6, zr - zl)}%;--lvc:${zc}"><span class="ppz-lbl">${ti(p.icon, 9, 2.3)}SPARE · ${esc(p.lvName(activePc.n))}</span></div>`;
        }
      } }
    if (mark) { const i = mk.length, a = Math.max(big.t, t0), z = Math.min(big.e, t1);
      mk.push({ a, z, pieces: p.car ? [] : runPieces(a, z, p.lv), col: p.col, car: !!p.car });
      // the car gets a round marker of its own (no stripe): ppc* classes, so it never meets the sparetilstand ones
      h += p.car ? `<div class="ppm ppmc" data-i="${i}"><span>${ti('evc', 12, 2)}</span></div>`
        : `<div class="ppp" data-i="${i}"></div><div class="ppm" data-i="${i}"><span>${ti(p.icon, 11, 2.2)}</span></div>`; } }
  return { html: h, mk, tw: { t0, t1 } };
}
/** Moves the sparetilstand icon to "now" every 15 s (and once now). Safe to call after each render; the timer dies with the element. */
export function mountTick(layer, o) {
  if (!layer) return; layer._ppo = o;
  const tick = () => { const s = layer._ppo; if (!s) return; const now = Date.now(), pos = (t) => Math.max(0, Math.min(100, (t - s.tw.t0) / (s.tw.t1 - s.tw.t0) * 100));
    const W = layer.clientWidth || 0, xs = [];
    s.mk.forEach((m, i) => { const c = Math.max(m.a, Math.min(m.z, now)), pm = layer.querySelector(`.ppm[data-i="${i}"]`), pp = layer.querySelector(`.ppp[data-i="${i}"]`);
      if (pm) { const pc = m.pieces.find((x) => x.n && c >= x.t && c < x.e) || m.pieces.find((x) => x.n && x.e >= c) || m.pieces.find((x) => x.n);
        const lp = Math.max(1.5, Math.min(98.5, pos(c))); if (!m.car) xs.push(lp * W / 100); pm.style.left = `${lp}%`; pm.style.opacity = now >= m.z ? 0 : 1; if (pc?.n) pm.style.setProperty('--lvc', m.col[pc.n] || 'var(--ppo-ev)'); }
      if (pp) { const l = pos(m.a); pp.style.left = `${l}%`; pp.style.width = `${Math.max(0, pos(Math.min(now, m.z)) - l)}%`; } });
    // car marker lies on top of a sparetilstand marker that is closer than one icon: stack it above instead of overlapping
    s.mk.forEach((m, i) => { if (!m.car) return; const pm = layer.querySelector(`.ppm[data-i="${i}"]`); if (!pm) return;
      const x = (Math.max(1.5, Math.min(98.5, pos(Math.max(m.a, Math.min(m.z, now))))) * W / 100);
      pm.classList.toggle('ppmu', xs.some((v) => Math.abs(v - x) < 22)); }); };
  tick();
  if (!layer._ppoT) layer._ppoT = setInterval(() => { if (!layer.isConnected) { clearInterval(layer._ppoT); layer._ppoT = 0; return; } tick(); }, 15000);
}
/** Keeps icons inside the chart's edges (same rule as the price card). */
export function keepInside(layer, box) { if (!layer || !box?.width) return; for (const sp of layer.querySelectorAll('.ppb span')) { const b = sp.getBoundingClientRect(), over = b.right - (box.right - 4), under = box.left + 4 - b.left;
  if (over > 0) sp.style.marginLeft = `${-over}px`; else if (under > 0) sp.style.marginLeft = `${under}px`; } }

/** The cheapest stretch (>= 1 h) of the next 24 h: all = [{t,e,p,f?}], level = (price) => 0..4. */
export function nextCheap(all, now, level) {
  const fut = all.filter((p) => p.e > now && p.t < now + 24 * 36e5).sort((a, b) => a.t - b.t); if (!fut.length) return null;
  const L = Math.min(...fut.map((p) => level(p.p))), inL = fut.filter((p) => level(p.p) === L), lo = Math.min(...inL.map((p) => p.p)), top = Math.max(...inL.map((p) => p.p));
  const long = (r) => r && r.e - r.t >= 36e5 - 1000, fin = (r) => ({ ...r, L, avg: r.s / r.d, f: fut.some((q) => q.f && q.t < r.e && q.e > r.t) });
  for (let k = 0; k < 40; k++) {
    const lim = Math.min(top, lo + Math.max(.15, lo * .1) * (1 + k * .5)); let run = null;
    for (const p of fut) {
      const a = Math.max(p.t, now), d = p.e - a;
      if (level(p.p) !== L || p.p > lim + 1e-9) { if (long(run)) return fin(run); run = null; continue; }
      if (run && p.t - run.e < 1000) { run.e = p.e; run.s += p.p * d; run.d += d; continue; }
      if (long(run)) return fin(run);
      run = { t: a, e: p.e, s: p.p * d, d };
    }
    if (long(run)) return fin(run);
    if (lim >= top) break;
  }
  return null;
}
const tn = (v, d = 2) => (Number.isFinite(v) ? v : 0).toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d });
export const LEVEL_NAME = ['Billig', 'Normal pris', 'Dyrt', 'Meget dyrt', 'Ekstremt dyrt'], LEVEL_COL = ['var(--good,#50d6a0)', 'var(--warn,#f0b45a)', 'var(--bad,#ff7a8a)', 'var(--bad,#ff7a8a)', 'var(--xbad,#ff4d8d)'];
/** The line(s) under the graph: next cheap period (opts.cheap = { all, level }) and one line per plan. */
export function legendHtml(plans, now = Date.now(), opts = {}) {
  let h = '';
  if (opts.cheap) { const w = nextCheap(opts.cheap.all, now, opts.cheap.level);
    if (w) { const hm = (d) => (d.getMinutes() ? clockTxt(d) : p2(d.getHours())), a = new Date(w.t), b = new Date(w.e);
      const txt = w.t <= now + 6e4 ? `Billigste strøm nu – til kl. ${hm(b)}` : `Næste billige periode${dayWord(w.t, now)} kl. ${hm(a)}–${hm(b)}`;
      h += `<span class="ppn" style="--c:${LEVEL_COL[w.L]}" title="${LEVEL_NAME[w.L]} · snit ${tn(w.avg)} kr/kWh${w.f ? ' · prognose' : ''}">${ti('leaf', 12, 2)}<span>${txt}</span><b>${tn(w.avg)} kr</b></span>`; } }
  for (const p of plans) { const r = p.runs.find((x) => x.e > now); if (!r) continue; const last = p.runs.filter((x) => x.t < r.t + 24 * 36e5).pop();
    const when = `${r.t <= now ? 'nu' : `${dayWord(r.t, now).trim() ? dayWord(r.t, now).trim() + ' ' : ''}${clockTxt(new Date(r.t))}`}–${clockTxt(new Date(last.e))}`;
    const segs = runPieces(Math.max(r.t, now), last.e, p.lv).filter((x) => x.n), lvTxt = segs.map((x) => `${p.lvName(x.n).toLowerCase()} ${clockTxt(new Date(x.t))}–${clockTxt(new Date(x.e))}`).join(', ');
    const bar = segs.length ? `<i class="pplv" aria-hidden="true">${segs.map((x) => `<i style="flex:${x.e - x.t};background:${p.col[x.n] || 'var(--ppo-ev)'}"></i>`).join('')}</i>` : '';
    const lv0 = segs[0]?.n, lvB = lv0 ? ` <b style="color:${p.col[lv0] || 'var(--ppo-ev)'}">${esc(p.lvName(lv0).toLowerCase())}</b>` : '';
    const sv = savingIn(p.sav, r.t, last.e), svB = sv != null && sv >= 0.05 ? `<em class="ppsk">sparer ca. ${savTxt(sv)} kr</em>` : '';
    h += `<span class="ppl${segs.length ? ' ppsl' : ''}" title="${esc(p.name)}: ${p.car ? 'ladning planlagt' : 'planlagt'} ${when}${lvTxt ? ` · ${esc(lvTxt)}` : ''}${svB ? ` · forventet besparelse ca. ${savTxt(sv)} kr` : ''}">${ti(p.icon, 12, 2)}<span>${esc(p.name)}${lvB} ${when}</span>${bar}${svB}</span>`; }
  return h;
}
/** Hover text lines for the plans that cover [t,e). */
export function hoverHtml(plans, t, e) {
  return plans.filter((q) => q.runs.some((b) => b.t < e && b.e > t)).map((q) => { const x = (q.lv || []).find((v) => v.t < e && v.e > t);
    const sv = savingIn(q.sav, t, e), svT = sv != null && sv >= 0.005 ? ` · sparer ca. ${savTxt(sv)} kr` : '';
    return x ? `<br><em class="pt2" style="--ev:${q.col[x.n] || 'var(--ppo-ev)'}">${esc(q.name)}: ${esc(q.lvName(x.n).toLowerCase())} ${clockTxt(new Date(x.t))}–${clockTxt(new Date(x.e))}${svT}</em>` : `<br><em class="pt2">${esc(q.name)}${q.car ? ': ladning planlagt' : ' kører (planlagt)'}${svT}</em>`; }).join(''); }

/** CSS for the layer (.ppo, put it as a child of a position:relative chart wrapper; --ppo-b = bottom inset) and the legend (.ppo-lg). */
export const PLAN_CSS = `
.ppo{--ppo-ev:var(--ev,#b7a4ff);position:absolute;left:0;right:0;top:0;bottom:var(--ppo-b,0);pointer-events:none;z-index:3}
.ppo .ppb{position:absolute;top:0;bottom:0;background:linear-gradient(to top,color-mix(in srgb,var(--ppo-ev) 22%,transparent),transparent 28%)}
.ppo .ppb::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;border-radius:3px;background:var(--ppo-ev);box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 8px color-mix(in srgb,var(--ppo-ev) 60%,transparent)}
.ppo .ppb.ppsv::after{border-radius:0;background:var(--lvc);box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 8px color-mix(in srgb,var(--lvc) 60%,transparent)}
.ppo .ppb.ppcar{background:none}.ppo .ppb.ppcar::after{display:none}
.ppo .ppb span{position:absolute;bottom:5px;left:50%;transform:translateX(-50%);display:grid;place-items:center;width:19px;height:19px;border-radius:50%;color:#10131a;background:var(--ppo-ev);box-shadow:0 0 0 2px rgba(255,255,255,.92),0 0 0 3px rgba(10,12,18,.55),0 2px 8px rgba(0,0,0,.5)}
.ppo .ppb.ppsv span{background:var(--lvc,var(--ppo-ev))}
.ppo svg{display:block}.ppo .ppb span svg,.ppo .ppm span svg{width:11px;height:11px}
.ppo .ppm{position:absolute;z-index:4;bottom:5px;transform:translateX(-50%);transition:left 1.2s linear,opacity .6s;width:19px;height:19px}
.ppo .ppm span{display:grid;place-items:center;width:19px;height:19px;border-radius:50%;color:#10131a;background:var(--lvc,var(--ppo-ev));box-shadow:0 0 0 2px rgba(255,255,255,.92),0 0 0 3px rgba(10,12,18,.55),0 2px 8px rgba(0,0,0,.5)}
.ppo .ppm.ppmc span{background:var(--ppo-ev)}.ppo .ppm.ppmc{transition:left 1.2s linear,opacity .6s,bottom .3s}.ppo .ppm.ppmu{bottom:28px}
.ppo .ppp{position:absolute;bottom:0;height:4px;background:color-mix(in srgb,var(--surface,#0e1218) 45%,transparent);transition:width 1.2s linear}
.ppo-lg{display:none;align-items:center;gap:5px 16px;flex-wrap:wrap;margin-top:10px;font-size:11px;line-height:14px;color:var(--secondary-text-color,rgba(244,241,234,.58));min-width:0}
.ppo-lg.on{display:flex}
.ppo-lg>span{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%;white-space:nowrap}.ppo-lg>span>span{overflow:hidden;text-overflow:ellipsis}.ppo-lg svg{flex:none}
.ppo-lg .ppn svg{color:var(--c)}.ppo-lg .ppn>span{color:var(--primary-text-color,#f4f1ea);font-weight:600}.ppo-lg .ppn b{font-weight:700;color:var(--c);font-variant-numeric:tabular-nums}
.ppo-lg .ppl svg{color:var(--ev,#b7a4ff)}.ppo-lg .ppl b{font-weight:700}
.ppo-lg .ppsk{font-style:normal;font-variant-numeric:tabular-nums;opacity:.85}
.ppo-lg .pplv{display:inline-flex;flex:none;gap:1px;width:38px;height:6px;border-radius:3px;overflow:hidden}.ppo-lg .pplv i{display:block;min-width:2px}
`;
