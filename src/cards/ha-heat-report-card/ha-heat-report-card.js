import { keepScroll } from "../shared/keep-scroll.js";

// HA Heat Report Card (Claude AI, 2026-12-01). Monthly heating reports written by an AI task and kept as items in a to-do
// list: the text first, then "#DATA#" and the measured figures as JSON. The newest report is one closed card, older
// months are behind one line. Without an AI integration the card says what is missing instead of showing a dead button.
// Fjernvarmerapporten i Varme Center (Claude AI, 2026-12-01). Hentes af button-card i energi-overblik/varme-center. Kun kode, ingen data.
const CSS = `.fvr-over, .fvr-over * { pointer-events: auto; }
.fvr-title { font-size: 17px; font-weight: 850; margin-bottom: 10px; color: var(--primary-text-color); text-align: left; }
.fvr-loading, .fvr-note { font-size: 13px; line-height: 1.4; color: var(--secondary-text-color); white-space: normal; text-align: left; font-weight: 500; }
.fvr-over { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; margin-bottom: 12px; }
.fvr-panel, .fvr-block { border-radius: 12px; padding: 14px 16px; background: color-mix(in srgb, var(--card-background-color) 60%, transparent); box-sizing: border-box; min-width: 0; text-align: left; }
.fvr-ptitle, .fvr-h { font-size: 14px; font-weight: 800; color: var(--primary-text-color); text-align: left; white-space: normal; }
.fvr-cols { display: flex; align-items: flex-end; gap: 6px; margin-top: 10px; }
.fvr-col { flex: 1; min-width: 0; text-align: center; }
.fvr-cval { font-size: 12px; font-weight: 700; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
.fvr-cbox { height: 92px; display: flex; align-items: flex-end; justify-content: center; border-bottom: 1px solid color-mix(in srgb, var(--primary-text-color) 22%, transparent); }
.fvr-cbar { width: min(24px, 80%); background: #338ced; border-radius: 4px 4px 0 0; }
.fvr-cbar.svag { background: color-mix(in srgb, #338ced 35%, transparent); }
.fvr-clab { font-size: 12px; color: var(--secondary-text-color); margin-top: 4px; }
.fvr-list, .fvr-list * { pointer-events: auto; }
.fvr-list { display: flex; flex-direction: column; gap: 10px; width: 100%; }
.fvr-block { border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--fvr-color); }
.fvr-root { position: relative; border-radius: 20px; padding: 18px; white-space: normal; text-align: left; box-sizing: border-box; background: linear-gradient(165deg, rgba(217,119,87,.13), color-mix(in srgb, var(--primary-text-color) 4%, transparent) 45%); border: 1px solid color-mix(in srgb, var(--primary-text-color) 10%, transparent); }
.fvr-root, .fvr-root * { box-sizing: border-box; pointer-events: auto; }
.fvr-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.fvr-ic { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 13px; background: linear-gradient(135deg, #e08a5f, #c4481a); color: #fff; flex-shrink: 0; }
.fvr-ht { flex: 1; min-width: 0; } .fvr-ht b { display: block; font-size: 17px; font-weight: 850; color: var(--primary-text-color); } .fvr-ht small { font-size: 12.5px; color: var(--secondary-text-color); line-height: 1.35; display: block; }
.fvr-kor { display: inline-flex; align-items: center; gap: 7px; min-height: 42px; padding: 0 14px; border-radius: 13px; font: inherit; font-size: 13.5px; font-weight: 750; color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-text-color) 7%, transparent); border: 1px solid color-mix(in srgb, var(--primary-text-color) 12%, transparent); cursor: pointer; flex-shrink: 0; }
.fvr-kor:disabled { opacity: .6; } .fvr-kor:disabled svg { animation: fvrspin 1.2s linear infinite; } @keyframes fvrspin { to { transform: rotate(360deg); } }
.fvr-kort { border-radius: 16px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--fvr-color) 45%, transparent); background: linear-gradient(140deg, color-mix(in srgb, var(--fvr-color) 16%, transparent), color-mix(in srgb, var(--card-background-color, #191919) 55%, transparent) 60%); }
.fvr-kort + .fvr-kort, .fvr-tidl { margin-top: 12px; }
.fvr-kort > summary, .fvr-tidl > summary { display: block; list-style: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fvr-root summary::-webkit-details-marker { display: none; }
.fvr-root summary:focus-visible { outline: 2px solid #338ced; outline-offset: -2px; border-radius: 16px; }
.fvr-del { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 11px 16px; font-size: 13px; line-height: 1.4; color: var(--primary-text-color); background: repeating-linear-gradient(135deg, rgba(251,179,21,.20) 0 12px, rgba(251,179,21,.11) 12px 24px); border-bottom: 1px solid rgba(251,179,21,.5); } .fvr-del b { padding: 3px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 850; color: #231800; background: #fbb315; } .fvr-del span { flex: 1 1 220px; }
.fvr-kort.del { border-color: rgba(251,179,21,.6); }
.fvr-top { display: flex; align-items: flex-start; gap: 12px; padding: 16px 16px 0; }
.fvr-tl { flex: 1; min-width: 0; } .fvr-tl small { display: block; font-size: 12px; font-weight: 700; color: var(--secondary-text-color); margin-bottom: 2px; }
.fvr-tl .fvr-month { font-size: 22px; font-weight: 850; line-height: 1.15; } .fvr-tl .fvr-chip { display: inline-flex; align-items: center; gap: 7px; margin-top: 8px; padding: 4px 11px; } .fvr-chip i { width: 8px; height: 8px; border-radius: 50%; background: var(--fvr-color); }
.fvr-tr { text-align: right; flex-shrink: 0; } .fvr-tr b { font-size: 30px; font-weight: 850; line-height: 1; font-variant-numeric: tabular-nums; color: var(--primary-text-color); } .fvr-tr b span { font-size: 14px; margin-left: 4px; color: var(--secondary-text-color); } .fvr-tr small { display: block; margin-top: 6px; font-size: 12.5px; color: var(--secondary-text-color); }
.fvr-uddrag { margin: 12px 16px 0; font-size: 14px; line-height: 1.5; color: color-mix(in srgb, var(--primary-text-color) 82%, transparent); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
details[open] > summary .fvr-uddrag { display: none; }
.fvr-laes { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 52px; margin: 14px 12px 12px; border-radius: 13px; font-size: 15.5px; font-weight: 800; color: #fff; background: linear-gradient(135deg, #e5703a, #c4481a); box-shadow: 0 6px 18px rgba(196,72,26,.35), inset 0 1px 0 rgba(255,255,255,.22); transition: transform .15s; }
summary:active .fvr-laes { transform: scale(.985); } .fvr-laes svg, .fvr-pil svg { transition: transform .25s; display: block; }
.fvr-laes .l { display: none; } details[open] > summary .fvr-laes { color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); box-shadow: none; } details[open] > summary .fvr-laes svg, details[open] > summary .fvr-pil svg { transform: rotate(180deg); } details[open] > summary .fvr-laes .a { display: none; } details[open] > summary .fvr-laes .l { display: inline; }
.fvr-kort > .fvr-body { padding: 4px 16px 16px; } .fvr-root details[open] > .fvr-body, .fvr-root details[open] > .fvr-indhold { animation: fvrind .3s ease-out; } @keyframes fvrind { from { opacity: 0; transform: translateY(-6px); } }
.fvr-bund { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 48px; margin-top: 16px; border: 0; border-radius: 13px; font: inherit; font-size: 14.5px; font-weight: 800; color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); cursor: pointer; }
.fvr-tidl > summary { display: flex; align-items: center; gap: 14px; min-height: 68px; padding: 10px 14px; border-radius: 16px; border: 1px solid color-mix(in srgb, var(--primary-text-color) 12%, transparent); background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
.fvr-tt { min-width: 0; flex: 1; } .fvr-tt b { display: block; font-size: 15.5px; font-weight: 800; color: var(--primary-text-color); } .fvr-tt small { font-size: 12.5px; color: var(--secondary-text-color); }
.fvr-mini { display: flex; align-items: flex-end; gap: 4px; height: 40px; flex-shrink: 0; } .fvr-mini i { width: 9px; border-radius: 3px 3px 0 0; min-height: 3px; }
.fvr-pil { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; color: #fff; background: linear-gradient(135deg, #e5703a, #c4481a); flex-shrink: 0; } details[open] > summary > .fvr-pil { color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); }
.fvr-indhold { padding-top: 12px; }
.fvr-rk { border-radius: 14px; border: 1px solid color-mix(in srgb, var(--primary-text-color) 10%, transparent); background: color-mix(in srgb, var(--card-background-color, #191919) 45%, transparent); margin-top: 10px; overflow: hidden; } .fvr-rk[open] { border-color: color-mix(in srgb, var(--fvr-color) 55%, transparent); }
.fvr-rk > summary { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 10px 12px 10px 14px; list-style: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fvr-rk .fvr-bj { width: 5px; align-self: stretch; border-radius: 3px; background: var(--fvr-color); flex-shrink: 0; }
.fvr-rk .fvr-rt { flex: 1; min-width: 0; } .fvr-rt b { display: block; font-size: 15.5px; font-weight: 800; color: var(--primary-text-color); text-transform: capitalize; } .fvr-rt small { font-size: 12.5px; color: var(--secondary-text-color); }
.fvr-rk .fvr-rv { font-size: 16px; font-weight: 850; font-variant-numeric: tabular-nums; color: var(--primary-text-color); white-space: nowrap; } .fvr-rv span { font-size: 12px; color: var(--secondary-text-color); margin-left: 3px; }
.fvr-rk .fvr-pil { width: 40px; height: 40px; } .fvr-rk > .fvr-body { padding: 0 14px 14px; }
@media (max-width: 420px) { .fvr-root { padding: 14px; } .fvr-kor span { display: none; } .fvr-kor { padding: 0 12px; } .fvr-tr b { font-size: 25px; } .fvr-tl .fvr-month { font-size: 19px; } .fvr-mini i { width: 6px; } }
@media (prefers-reduced-motion: reduce) { .fvr-root * { animation: none !important; transition: none !important; } }
.fvr-dot { width: 11px; height: 11px; border-radius: 50%; background: var(--fvr-color); flex-shrink: 0; }
.fvr-month { font-size: 17px; font-weight: 800; color: var(--primary-text-color); text-transform: capitalize; }
.fvr-sum { margin-left: auto; font-size: 15px; font-weight: 800; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
.fvr-chip { font-size: 12px; font-weight: 700; color: var(--primary-text-color); border: 1px solid var(--fvr-color); border-radius: 999px; padding: 2px 9px; white-space: normal; }
.fvr-body { padding-top: 10px; cursor: default; }
.fvr-tals { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 8px; }
.fvr-tal { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); border-radius: 10px; padding: 8px 10px; text-align: left; }
.fvr-tv { font-size: 18px; font-weight: 800; color: var(--primary-text-color); white-space: nowrap; }
.fvr-tv span { font-size: 12px; font-weight: 600; color: var(--secondary-text-color); }
.fvr-tn { font-size: 12px; color: var(--secondary-text-color); white-space: normal; }
.fvr-sec { margin-top: 18px; }
.fvr-bullet { position: relative; height: 16px; border-radius: 4px; margin: 8px 0 6px; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); }
.fvr-bfill { height: 100%; border-radius: 0 4px 4px 0; }
.fvr-bmark { position: absolute; top: -4px; bottom: -4px; width: 3px; border-radius: 2px; background: var(--primary-text-color); transform: translateX(-50%); }
.fvr-stack { display: flex; gap: 2px; height: 18px; margin: 8px 0 6px; border-radius: 4px; overflow: hidden; }
.fvr-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--secondary-text-color); white-space: normal; text-align: left; }
.fvr-leg b { color: var(--primary-text-color); }
.fvr-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
.fvr-row { display: grid; grid-template-columns: 92px 1fr 104px; align-items: center; gap: 10px; min-height: 24px; font-size: 13px; }
.fvr-rn { color: var(--primary-text-color); text-align: left; overflow: hidden; text-overflow: ellipsis; }
.fvr-rv { color: var(--primary-text-color); font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fvr-rv em { font-style: normal; color: #f18a59; font-size: 12px; }
.fvr-rv em.graa { color: var(--secondary-text-color); font-weight: 500; }
.fvr-track { position: relative; height: 2px; border-radius: 1px; background: color-mix(in srgb, var(--primary-text-color) 16%, transparent); }
.fvr-track.tom { background: none; height: 14px; }
.fvr-track.tom b { position: absolute; top: 0; transform: translateX(-50%); font-size: 11px; font-weight: 500; color: var(--secondary-text-color); white-space: nowrap; }
.fvr-track.tom b:first-child { transform: none; }
.fvr-track.tom b:last-child { transform: translateX(-100%); }
.fvr-dotp { position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 0 2px var(--card-background-color, #191919); }
.fvr-maal { position: absolute; top: 50%; width: 3px; height: 16px; border-radius: 2px; background: var(--primary-text-color); transform: translate(-50%, -50%); opacity: .8; }
.fvr-bar { height: 10px; border-radius: 4px; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); overflow: hidden; }
.fvr-bar i { display: block; height: 100%; background: #338ced; border-radius: 0 4px 4px 0; }
.fvr-text { margin-top: 18px; font-size: 15px; font-weight: 500; line-height: 1.55; color: var(--primary-text-color); white-space: normal; overflow-wrap: break-word; text-align: left; }
.fvr-text p { margin: 0 0 12px; }
.fvr-text ul { margin: 6px 0 14px; padding-left: 20px; }
.fvr-text li { margin-bottom: 6px; }
.fvr-ukendt { font-size: 13px; line-height: 1.45; color: var(--secondary-text-color); border-left: 3px solid color-mix(in srgb, var(--primary-text-color) 25%, transparent); padding-left: 10px; }
`;
const PIL = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LAES = `<div class="fvr-laes"><span class="a">Læs rapporten</span><span class="l">Luk rapporten</span>${PIL}</div>`;
const BUND = `<button class="fvr-bund" data-close>Luk rapporten</button>`;
const head = (o) => `<div class="fvr-head"><div class="fvr-ic"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" fill="currentColor"/></svg></div><div class="fvr-ht"><b>AI-rapporter</b><small>${o.subtitle || "Skrevet af Claude hver måned ud fra målte tal"}</small></div>${o.ready ? `<button class="fvr-kor" data-run ${o.busy ? "disabled" : ""} aria-label="Lav en ny rapport nu"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${o.busy ? "Laver rapport…" : "Ny rapport"}</span></button>` : ""}</div>${o.error ? `<div class="fvr-note" role="alert" style="color:var(--error-color,#db4437);margin:0 0 8px">${o.error}</div>` : ""}`;
const notice = (o) => `<div class="fvr-kort" style="--fvr-color:#9c9c9c"><div class="fvr-top"><div class="fvr-tl"><span class="fvr-month" style="text-transform:none">${o.notice?.[0] || "Ingen rapporter endnu"}</span></div></div><div class="fvr-uddrag" style="-webkit-line-clamp:unset;margin-bottom:16px">${o.notice?.[1] || ""}</div></div>`;

/** The whole panel as HTML. items: todo items; o: {subtitle, busy, ready, notice, error}. */
export function reportHtml(items0, o = {}) {
  const ym = (s) => ((s || '').match(/\d{4}-\d{2}/) || [''])[0];
  const items = (items0 || []).slice().sort((a, b) => ym(b.summary).localeCompare(ym(a.summary)));
  const HOVED = head(o);
  if (!items.length) return `<style>${CSS}</style><div class="fvr-root">${HOVED}${notice(o)}</div>`;

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v.toLocaleString('da-DK', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }) : '–';
  const navne = ['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'];
  const FARVE = { '🔴': ['#dc3c3d', 'Højt'], '🟡': ['#fbb315', 'Lidt højt'], '🔵': ['#338ced', 'Lavt'], '🟢': ['#0aac23', 'Normalt'], '☀️': ['#9c9c9c', 'Sommer'] };
  const rows = items.map((it) => {
    const s = it.summary || '';
    const m = s.match(/(\d{4})-(\d{2})/);
    const parts = (it.description || '').split('#DATA#');
    let d = {};
    try { d = parts[1] ? JSON.parse(parts[1]) : {}; } catch (e) { d = {}; }
    const tekst = parts[0].trim();
    const brud = tekst.indexOf('\n\n');
    const key = Object.keys(FARVE).find((k) => s.includes(k));
    return { aar: m ? m[1] : '', md: m ? Number(m[2]) - 1 : 0, navn: m ? navne[Number(m[2]) - 1] : s, d, stats: brud > 0 ? tekst.slice(0, brud) : tekst,
      tekst: brud > 0 ? tekst.slice(brud + 2) : '', farve: key ? FARVE[key][0] : '#9c9c9c', status: (s.split('–')[1] || '').trim() || (key ? FARVE[key][1] : '') };
  });

  /* Oversigt: søjler med tal på */
  const soejler = (titel, note, liste, dec, enhed) => {
    const maks = Math.max(1, ...liste.map((x) => x.v || 0));
    return `<div class="fvr-panel"><div class="fvr-ptitle">${titel}</div><div class="fvr-note">${note}</div><div class="fvr-cols">${liste.map((x) =>
      `<div class="fvr-col" title="${esc(x.navn)}: ${num(x.v, dec)} ${enhed}"><div class="fvr-cval">${num(x.v, dec)}</div><div class="fvr-cbox"><div class="fvr-cbar${x.svag ? ' svag' : ''}" style="height:${Math.max(2, (x.v || 0) / maks * 100)}%"></div></div><div class="fvr-clab">${esc(x.navn.slice(0, 3))}</div></div>`).join('')}</div></div>`;
  };
  const gammel = rows.slice().reverse().slice(-12);
  const prDag = gammel.filter((r) => r.d.kwh && r.d.dage).map((r) => ({ navn: r.navn, v: r.d.kwh / r.d.dage, svag: r.d.faerdig === false }));
  const rpg = gammel.filter((r) => typeof r.d.rpg === 'number').map((r) => ({ navn: r.navn, v: r.d.rpg, svag: r.d.gd < 100 }));
  const oversigt = `<div class="fvr-over">${prDag.length ? soejler('Forbrug pr. dag', 'kWh i snit pr. dag. Lys søjle = måneden er ikke slut.', prDag, 0, 'kWh pr. dag') : ''}${rpg.length ? soejler('Varme i forhold til kulden', 'kWh pr. graddag uden varmt vand. Lavere er bedre. Lys søjle = for lidt kulde til at stole på tallet.', rpg, 1, 'kWh pr. graddag') : ''}</div>`;

  const tal = (navn, v, enhed) => `<div class="fvr-tal"><div class="fvr-tv">${v}<span>${enhed}</span></div><div class="fvr-tn">${navn}</div></div>`;
  const brod = (t) => {
    let ud = '', liste = [];
    const luk = () => { if (liste.length) { ud += `<ul>${liste.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; liste = []; } };
    t.split('\n').map((x) => x.trim()).filter(Boolean).forEach((l) => {
      if (l.startsWith('•')) { liste.push(l.slice(1).trim()); return; }
      luk();
      if (/^(Det viser målingerne|Hold øje med):$/.test(l)) ud += `<div class="fvr-h">${esc(l.slice(0, -1))}</div>`;
      else if (l.startsWith('Kan ikke afgøres:')) ud += `<div class="fvr-ukendt"><b>Kan ikke afgøres</b><br>${esc(l.slice(17).trim())}</div>`;
      else ud += `<p>${esc(l)}</p>`;
    });
    luk();
    return ud;
  };

  const blok = rows.map((r, i) => {
    const d = r.d;
    let ud = '';
    if (d.forv > 0) {
      const m = Math.max(d.kwh, d.forv) * 1.08;
      ud += `<div class="fvr-sec"><div class="fvr-h">Forbrug mod forventet</div><div class="fvr-bullet" title="Faktisk ${num(d.kwh)} kWh, forventet ${num(d.forv)} kWh"><div class="fvr-bfill" style="width:${d.kwh / m * 100}%;background:${r.farve}"></div><div class="fvr-bmark" style="left:${d.forv / m * 100}%"></div></div><div class="fvr-leg"><span>Faktisk <b>${num(d.kwh)} kWh</b></span><span>Streg = forventet <b>${num(d.forv)} kWh</b></span><span><b>${d.afv > 0 ? '+' : ''}${num(d.afv)} %</b></span></div></div>`;
    }
    if (d.kwh && typeof d.vv === 'number') {
      const rest = d.kwh - d.vv - (d.ev || 0);
      const seg = [['Varmt vand (skøn)', d.vv, '#338ced']].concat(typeof d.ev === 'number' ? [['Eftervarme', d.ev, '#e76624']] : []).concat([[typeof d.ev === 'number' ? 'Radiatorer, gulvvarme og tab' : 'Radiatorer, gulvvarme, eftervarme og tab', rest, '#00a888']]);
      ud += `<div class="fvr-sec"><div class="fvr-h">Hvor blev varmen brugt</div><div class="fvr-stack">${seg.map((s) => `<div title="${s[0]}: ${num(s[1])} kWh" style="flex:${Math.max(s[1], d.kwh * 0.012)};background:${s[2]}"></div>`).join('')}</div><div class="fvr-leg">${seg.map((s) => `<span><i style="background:${s[2]}"></i>${s[0]} <b>${num(s[1])} kWh</b> (${num(s[1] / d.kwh * 100)} %)</span>`).join('')}</div></div>`;
    }
    if (d.rum && d.rum.length) {
      const alle = d.rum.map((x) => x[1]).concat(d.rum.map((x) => x[2]).filter((x) => typeof x === 'number'));
      const lo = Math.floor(Math.min(...alle) - 0.5), hi = Math.ceil(Math.max(...alle) + 0.5);
      const pos = (v) => (v - lo) / (hi - lo) * 100;
      ud += `<div class="fvr-sec"><div class="fvr-h">Rumtemperatur</div><div class="fvr-note">Prik = snit i måneden. Streg = ønsket temperatur i dag.</div>${d.rum.map((x) => { const over = typeof x[2] === 'number' ? x[1] - x[2] : 0; return `<div class="fvr-row"><span class="fvr-rn">${esc(x[0])}</span><span class="fvr-track" title="${esc(x[0])}: ${num(x[1], 1)} °C${typeof x[2] === 'number' ? ', ønsket ' + num(x[2], 1) + ' °C' : ''}">${typeof x[2] === 'number' ? `<i class="fvr-maal" style="left:${pos(x[2])}%"></i>` : ''}<i class="fvr-dotp" style="left:${pos(x[1])}%;background:${over >= 0.8 ? '#f18a59' : '#338ced'}"></i></span><span class="fvr-rv">${num(x[1], 1)} °C${over >= 0.8 ? ` <em>▲ ${num(over, 1)}</em>` : ''}</span></div>`; }).join('')}<div class="fvr-row fvr-akse"><span class="fvr-rn"></span><span class="fvr-track tom"><b style="left:0">${lo}</b><b style="left:50%">${num((lo + hi) / 2, (lo + hi) % 2 ? 1 : 0)}</b><b style="left:100%">${hi} °C</b></span><span class="fvr-rv"></span></div></div>`;
    }
    if (d.ventil && d.ventil.length) {
      const del = d.dage && d.ventil_dage < d.dage * 0.85 - 1;
      const and = Object.fromEntries(d.andel || []);
      ud += `<div class="fvr-sec"><div class="fvr-h">Radiatorventiler, åbne i snit</div><div class="fvr-note">${del ? `Kun målt ${d.ventil_dage} af ${num(d.dage)} dage. ` : ''}I parentes: radiatorens andel af radiatorvarmen (skøn).</div>${d.ventil.map((x) => `<div class="fvr-row"><span class="fvr-rn">${esc(x[0])}</span><span class="fvr-bar" title="${esc(x[0])}: ${x[1]} %"><i style="width:${x[1]}%"></i></span><span class="fvr-rv">${x[1]} %${and[x[0]] !== undefined ? ` <em class="graa">(${and[x[0]]} %)</em>` : ''}</span></div>`).join('')}</div>`;
    }
    const hp = (d.hp || []).filter((x) => x[1] >= 0.1);
    const fakta = [tal('pr. dag', d.kwh && d.dage ? num(d.kwh / d.dage, 0) : '–', ' kWh'), tal('ude', num(d.ude, 1), ' °C'), tal('afkøling', num(d.afk, 1), ' K'), tal('genvinding', num(d.genv), ' %')].concat(hp.length ? [tal('varmepumper', num(hp.reduce((a, x) => a + x[1], 0), 0), ' kWh el')] : []).join('');
    const krop = `<div class="fvr-body">${d.kwh ? `<div class="fvr-tals">${fakta}</div>` : `<div class="fvr-note">${esc(r.stats)}</div>`}${ud}<div class="fvr-text">${brod(r.tekst)}</div>${BUND}</div>`;
    const afv = d.forv > 0 && d.kwh ? Math.round((d.kwh - d.forv) / d.forv * 100) : null;
    const mod = afv === null ? (d.dage ? `${num(d.kwh / d.dage)} kWh pr. dag` : '') : afv === 0 ? 'som forventet' : `${Math.abs(afv)} % ${afv > 0 ? 'over' : 'under'} forventet`;
    const del = d.faerdig === false;
    const iMd = r.aar ? new Date(Number(r.aar), r.md + 1, 0).getDate() : 0;
    const naeste = r.aar ? `1. ${navne[(r.md + 1) % 12]} ${Number(r.aar) + (r.md === 11 ? 1 : 0)}` : 'når måneden er slut';
    const delBar = del ? `<div class="fvr-del"><b>Delrapport</b><span>Ikke den endelige. Dækker ${num(d.dage, 1)} af ${iMd} dage. Den endelige rapport kommer ${naeste}.</span></div>` : '';
    const laes = del ? LAES.replace('Læs rapporten', 'Læs delrapporten').replace('Luk rapporten', 'Luk delrapporten') : LAES;
    if (i === 0) return `<details class="fvr-kort${del ? " del" : ""}" style="--fvr-color:${r.farve}"><summary>${delBar}<div class="fvr-top"><div class="fvr-tl"><small>${del ? 'Indtil nu' : 'Nyeste rapport'}</small><span class="fvr-month">${esc(r.navn)} ${r.aar}</span><br><span class="fvr-chip"><i></i>${del ? 'Foreløbigt: ' : ''}${esc(r.status)}</span></div><div class="fvr-tr"><b>${num(d.kwh)}<span>kWh</span></b><small>${mod}</small></div></div><div class="fvr-uddrag">${esc((r.tekst || '').split('\n')[0])}</div>${laes}</summary>${krop}</details>`;
    return `<details class="fvr-rk" style="--fvr-color:${r.farve}"><summary><span class="fvr-bj"></span><span class="fvr-rt"><b>${esc(r.navn)} ${r.aar}</b><small>${del ? 'Delrapport · foreløbigt: ' : ''}${esc(r.status)}</small></span><span class="fvr-rv">${num(d.kwh)}<span>kWh</span></span><span class="fvr-pil">${PIL}</span></summary>${krop}</details>`;
  });
  const maxKwh = Math.max(1, ...rows.map((r) => r.d.kwh || 0));
  const mini = rows.slice(1, 9).reverse().map((r) => `<i style="height:${Math.round((r.d.kwh || 0) / maxKwh * 100)}%;background:${r.farve}"></i>`).join('');
  const antal = blok.length - 1;
  return `<style>${CSS}</style><div class="fvr-root">${HOVED}${o.ready === false ? notice(o) : ""}${blok[0]}${antal > 0 ? `<details class="fvr-tidl"><summary><span class="fvr-tt"><b>Tidligere måneder</b><small>${antal} ${antal === 1 ? 'rapport' : 'rapporter'} og oversigt</small></span><span class="fvr-mini">${mini}</span><span class="fvr-pil">${PIL}</span></summary><div class="fvr-indhold">${oversigt}${blok.slice(1).join('')}</div></details>` : ''}</div>`;
}

class HAHeatReportCard extends HTMLElement {
  static getStubConfig() { return { todo: "todo.heat_reports", button: "input_button.heat_report_now" }; }
  setConfig(c) {
    if (!c.todo) throw new Error("todo is required");
    this._config = { ai_platform: "anthropic", ...c };
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this.shadowRoot.addEventListener("click", (ev) => this._click(ev)); }
    this._sig = "";
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const st = hass.states[this._config.todo];
    const stamp = st ? `${st.state}|${st.last_updated}` : "";
    if (stamp !== this._stamp || Date.now() - (this._at || 0) > 600000) { this._stamp = stamp; this._load(); }
    else if (this._ready() !== this._was) this._draw();
  }
  connectedCallback() { if (this._hass && this._items) this._draw(); }
  disconnectedCallback() { clearTimeout(this._runTimer); this._runTimer = null; this._busy = false; }
  getCardSize() { return 5; }
  getGridOptions() { return { rows: "auto", columns: 12, min_columns: 6 }; }
  /** true: an AI task of the wanted integration exists (or none is asked for). */
  _ready() {
    const p = this._config.ai_platform;
    return !p || Object.values(this._hass?.entities || {}).some((e) => e.platform === p && e.entity_id.startsWith("ai_task."));
  }
  async _load() {
    this._at = Date.now();
    if (!this._hass.states[this._config.todo]) { this._items = []; this._draw(); return; }
    try { const r = await this._hass.callWS({ type: "todo/item/list", entity_id: this._config.todo }); this._items = r?.items || []; } catch { this._items = this._items || []; }
    if (this._items.length !== this._count) { this._busy = false; clearTimeout(this._runTimer); this._runTimer = null; }
    this._count = this._items.length;
    this._draw();
  }
  _draw() {
    const ready = this._was = this._ready();
    const notice = ready ? ["Ingen rapporter endnu", "Den første kommer den 1. i måneden. Tryk på Ny rapport for at få en delrapport nu."]
      : ["Klar, men Claude mangler", "Alt er sat op, og tallene er målt. Når Claude er sat op i Home Assistant (Indstillinger → Enheder og tjenester → Anthropic), laves rapporterne automatisk den 1. i hver måned."];
    const html = reportHtml(this._items, { subtitle: this._config.subtitle, ready, busy: this._busy, notice, error: this._error });
    if (html === this._sig) return; // an open report stays open
    this._sig = html;
    keepScroll(this, () => { this.shadowRoot.innerHTML = html; });
  }
  _click(ev) {
    const close = ev.target.closest?.("[data-close]"), run = ev.target.closest?.("[data-run]");
    if (close) { const d = close.closest("details"); if (d) { d.open = false; d.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }
    if (run && this._config.button && !this._busy) {
      this._busy = true; this._error = "";
      run.disabled = true;
      const label = run.querySelector("span"); if (label) label.textContent = "Laver rapport…";
      clearTimeout(this._runTimer);
      this._runTimer = setTimeout(() => { this._runTimer = null; this._busy = false; this._load(); }, 150000);
      Promise.resolve()
        .then(() => this._hass.callService(this._config.button.split(".")[0], "press", {}, { entity_id: this._config.button }))
        .catch(() => {
          clearTimeout(this._runTimer); this._runTimer = null; this._busy = false;
          this._error = "Rapporten kunne ikke laves lige nu. Prøv igen om lidt.";
          this._draw();
        });
    }
  }
}

if (!customElements.get("ha-heat-report-card")) customElements.define("ha-heat-report-card", HAHeatReportCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-heat-report-card", name: "HA Heat Report Card", description: "Månedlige varmerapporter skrevet af en AI ud fra målte tal", preview: false });
