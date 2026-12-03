/*
 * HA Radiator Overview Card v2 - `custom:ha-radiator-overview-card-v2`
 * Redesign af Temperatur-fanen i Varme Center.
 *
 * Samme config og samme rum-popups som ha-radiator-overview-card v0.6.1 - kun hovedsiden er
 * bygget om: termostatzoner med udendørs først, termostat-skive og 24-timers kurve,
 * målepunkter som små kort i de tomme felter efter sidste termostatkort og et afsluttende overblik.
 *
 * Vedligeholdelse
 * - DOM'en bygges én gang pr. config (_build) og opdateres derefter kun målrettet: et rum får kun
 *   nye tekster/attributter, når dets viste værdier faktisk har ændret sig (_renderRoom).
 * - Ingen polling af states. 24-timers kurver hentes som timestatistik fra recorderen, når kortet
 *   vises, og igen lige efter hver hel time, mens det er synligt. Det aktuelle punkt tegnes live.
 * - AC-animationen er den delte ac-unit-visual (samme som ha-ac-climate-card og v1).
 * - Popups (Temperatur/AC/Optimering) er kopieret uændret fra v0.6.1.
 * - Luftkvalitet (valgfri co2/pm25/air_quality pr. rum) vises på rumkortet og som egen popup-fane
 *   med ha-air-quality-card. Niveauerne deles med de andre kort i ../shared/air-quality.js.
 */
import "./ha-card-list-editor.js";
import { AC_UNIT_VISUAL_STYLE, acUnitVisualMarkup } from "./ac-unit-visual.js";
import { AIR_COLORS, airQuality } from "../shared/air-quality.js";
import "../ha-air-quality-card/ha-air-quality-card.js";
import "./ha-room-control-card.js";
import { chartHover, nearestPoint, hoverTime } from "../../shared/chart-hover.js";

const VERSION = "2.7.0";
const TAG = "ha-radiator-overview-card-v2";
const DASH = "—";
const DIAL = { cx: 60, cy: 60, r: 47, start: 150, sweep: 240 };
const SPARK_W = 240;
const SPARK_H = 44;
const hasAir = (room) => [room?.co2, room?.pm25, room?.air_quality].some((id) => typeof id === "string" && id.includes("."));
const RADIATOR_MARKUP = '<div class="radiator" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';

const polar = (angle, radius = DIAL.r) => {
  const a = (angle * Math.PI) / 180;
  return [DIAL.cx + radius * Math.cos(a), DIAL.cy + radius * Math.sin(a)];
};
const DIAL_PATH = (() => {
  const [x1, y1] = polar(DIAL.start);
  const [x2, y2] = polar(DIAL.start + DIAL.sweep);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${DIAL.r} ${DIAL.r} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
})();

// Blød kurve gennem punkterne (Catmull-Rom som kubiske Bézier-segmenter).
const smoothPath = (points) => {
  if (points.length < 3) return points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
};

const STYLE = `
:host{display:block;--rc-accent:var(--dashboard-accent,var(--info-color,#38bdf8));--rc-ok:var(--dashboard-success,var(--success-color,#5bc99a));--rc-hot:#ff8a3d;--rc-hot2:#ffca62;--rc-warm:#f2c14e;--rc-cool:var(--state-cool-icon,var(--info-color,#58aaf8));--rc-open:#a78bfa;--rc-danger:var(--dashboard-danger,var(--error-color,#ef4444));--rc-edge:var(--dashboard-border-neutral,var(--divider-color,rgba(255,255,255,.11)));--rc-muted:var(--secondary-text-color);--rc-surface:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color,#141a22)));--rc-glass:rgba(255,255,255,.035);--rc-glass2:rgba(255,255,255,.06);--rc-left:calc(var(--dashboard-left-accent-width, 0) * 3px)}
*{box-sizing:border-box}
ha-card{position:relative;overflow:hidden;background:none;border:0;border-radius:0;box-shadow:none;color:var(--primary-text-color);font-family:var(--primary-font-family,var(--paper-font-body1_-_font-family,inherit))}
.shell{position:relative;padding:22px;isolation:isolate;container-type:inline-size}
.head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:18px}
.eyebrow{display:flex;align-items:center;gap:8px;color:var(--rc-muted);font-size:10.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
.live{width:7px;height:7px;border-radius:50%;background:var(--rc-ok);animation:live 2.6s ease-out infinite}
h2{margin:6px 0 0;font-size:25px;font-weight:800;line-height:1.08;letter-spacing:-.035em}
.sub{margin:5px 0 0;color:var(--rc-muted);font-size:12px}
.flow{position:relative;display:flex;align-items:center;gap:11px;min-width:250px;padding:11px 15px 13px;overflow:hidden;border:1px solid var(--rc-edge);border-radius:15px;background:var(--rc-glass)}
.flow ha-icon{--mdc-icon-size:21px;color:var(--rc-muted);transition:color .3s ease}
.flow span{display:block;color:var(--rc-muted);font-size:9.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.flow strong{display:block;margin-top:2px;font-size:13px;font-weight:750}
.flow-line{position:absolute;left:12px;right:12px;bottom:5px;height:2px;border-radius:2px;background:color-mix(in srgb,var(--rc-muted) 22%,transparent)}
.flow.on{border-color:color-mix(in srgb,var(--rc-hot) 42%,var(--rc-edge))}
.flow.on ha-icon{color:var(--rc-hot)}
.flow.on .flow-line{background:linear-gradient(90deg,color-mix(in srgb,var(--rc-hot) 20%,transparent),var(--rc-hot2),var(--rc-hot),color-mix(in srgb,var(--rc-hot) 20%,transparent));background-size:200% 100%;animation:flow 1.6s linear infinite}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:12px;margin-top:24px}
.panel{position:relative;min-width:0;padding:16px 18px;overflow:hidden;border:1px solid var(--rc-edge);border-radius:20px;background:linear-gradient(160deg,var(--rc-glass2),rgba(255,255,255,.012) 55%,rgba(0,0,0,.05));box-shadow:0 10px 26px rgba(0,0,0,.12)}
.label{display:block;color:var(--rc-muted);font-size:10px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
.big{display:flex;align-items:flex-start;margin-top:8px;font-size:46px;font-weight:750;line-height:.95;letter-spacing:-.045em}
.big small{margin:4px 0 0 4px;color:var(--rc-muted);font-size:16px;font-weight:700;letter-spacing:0}
.indoor .big{color:var(--primary-text-color)}
.spread{position:relative;height:34px;margin:14px 0 4px}
.spread-track{position:absolute;left:0;right:0;top:16px;height:2px;border-radius:2px;background:color-mix(in srgb,var(--rc-muted) 26%,transparent)}
.spread-band{position:absolute;top:8px;height:18px;border-radius:7px;border:1px solid color-mix(in srgb,var(--rc-ok) 55%,transparent);background:color-mix(in srgb,var(--rc-ok) 14%,transparent)}
.spread-dot{position:absolute;top:0;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--room-color,var(--rc-ok));box-shadow:0 0 0 2px var(--rc-surface);transition:left .6s ease,top .3s ease}
.spread-dot[hidden]{display:none}
.spread-scale{display:flex;justify-content:space-between;gap:10px;color:var(--rc-muted);font-size:10.5px}
.spread-scale b{color:var(--primary-text-color);font-weight:700}
.outdoor{--room-color:var(--rc-accent);display:block;width:100%;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:transform .2s ease,border-color .25s ease}
.outdoor:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--rc-accent) 40%,var(--rc-edge))}
.outdoor .wx{position:absolute;right:16px;top:14px;--mdc-icon-size:30px;color:var(--rc-accent);opacity:.9}
.meta{margin-top:9px;color:var(--rc-muted);font-size:12px;line-height:1.55}
.meta b{color:var(--primary-text-color);font-weight:700}
.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
.stat{--stat-color:var(--rc-muted);display:flex;align-items:center;gap:11px;min-width:0;padding:12px 13px;border:1px solid var(--rc-edge);border-radius:16px;background:var(--rc-glass)}
.stat.hot{--stat-color:var(--rc-hot)}.stat.warn{--stat-color:var(--rc-warm)}.stat.cool{--stat-color:var(--rc-cool)}.stat.ok{--stat-color:var(--rc-ok)}.stat.accent{--stat-color:var(--rc-accent)}.stat.open{--stat-color:var(--rc-open)}
.stat .ic{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:color-mix(in srgb,var(--stat-color) 15%,transparent);color:var(--stat-color)}
.stat .ic ha-icon{--mdc-icon-size:20px}
.stat div{min-width:0}
.stat span{display:block;color:var(--rc-muted);font-size:9.5px;font-weight:800;letter-spacing:.11em;text-transform:uppercase}
.stat strong{display:block;margin-top:3px;font-size:17px;font-weight:750;line-height:1.1}
.stat em{display:-webkit-box;margin-top:2px;overflow:hidden;color:var(--rc-muted);font-size:11px;font-style:normal;line-height:1.35;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.notice{display:none;align-items:center;gap:10px;margin:-10px 0 20px;padding:10px 14px;border:1px solid color-mix(in srgb,var(--rc-warm) 45%,var(--rc-edge));border-radius:14px;background:color-mix(in srgb,var(--rc-warm) 10%,transparent);font-size:12px}
.notice.show{display:flex}.notice ha-icon{--mdc-icon-size:18px;color:var(--rc-warm)}
.group+.group{margin-top:24px}
.group-head{display:flex;align-items:center;gap:10px;margin:0 2px 12px}
.group-head h3{margin:0;color:var(--rc-muted);font-size:11px;font-weight:800;letter-spacing:.15em;text-transform:uppercase}
.count{min-width:24px;padding:2px 8px;border:1px solid var(--rc-edge);border-radius:99px;background:var(--rc-glass2);font-size:11px;font-weight:800;text-align:center}
.rule{flex:1;height:1px;background:linear-gradient(90deg,var(--rc-edge),transparent)}
.legend{display:flex;flex-wrap:wrap;gap:14px;color:var(--rc-muted);font-size:11px}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.zones{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,305px),1fr));gap:14px}
.zone,.tile{--room-color:var(--rc-ok);position:relative;min-width:0;overflow:hidden;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:transform .2s ease,border-color .25s ease,box-shadow .25s ease}
.zone{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto 1fr;grid-template-areas:"top top" "dial metrics" "foot foot";gap:12px 14px;padding:16px 16px 13px;border:1px solid color-mix(in srgb,var(--room-color) 26%,var(--rc-edge));border-left:var(--rc-left) solid var(--room-color);border-radius:20px;background:radial-gradient(110% 80% at 100% 0%,color-mix(in srgb,var(--room-color) 13%,transparent),transparent 58%),linear-gradient(160deg,var(--rc-glass2),rgba(255,255,255,.012) 55%,rgba(0,0,0,.05));box-shadow:0 10px 26px rgba(0,0,0,.14)}
.zone:hover,.tile:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--room-color) 52%,var(--rc-edge));box-shadow:0 16px 34px rgba(0,0,0,.2)}
.zone.outdoor{--room-color:var(--rc-accent);width:auto}
.zone.outdoor .dial .tick,.zone.outdoor .dial .halo{display:none}
.zone.outdoor [data-m="day"]{grid-column:1/-1}
.zone.outdoor .z-foot{padding-right:4px}
.zone:focus-visible,.tile:focus-visible,.outdoor:focus-visible{outline:2px solid var(--rc-accent);outline-offset:2px}
.a-ok{--room-color:var(--rc-ok)}.a-cold{--room-color:var(--rc-cool)}.a-warm,.a-warn{--room-color:var(--rc-warm)}.a-heating{--room-color:var(--rc-hot)}.a-open{--room-color:var(--rc-open)}.a-neutral{--room-color:color-mix(in srgb,var(--rc-muted) 75%,transparent)}.a-ac-cool{--room-color:var(--rc-cool)}.a-ac-hot{--room-color:var(--rc-hot)}.a-ac-dry{--room-color:#a68cff}.a-ac-fan{--room-color:#63d4c1}
.z-top{grid-area:top;display:flex;align-items:center;gap:11px;min-width:0;min-height:46px}
.z-icon{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:13px;background:color-mix(in srgb,var(--room-color) 15%,transparent);color:var(--room-color);transition:color .3s ease,background .3s ease}
.z-icon ha-icon{--mdc-icon-size:21px}
.z-title{flex:1;min-width:0}
.z-title strong{display:block;overflow:hidden;font-size:15px;font-weight:800;text-overflow:ellipsis;white-space:nowrap}
.z-status{display:flex;align-items:center;gap:6px;min-width:0;margin-top:3px;color:var(--rc-muted);font-size:10.5px;font-weight:750;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
.z-status b{flex:none;width:6px;height:6px;border-radius:50%;background:var(--room-color);box-shadow:0 0 8px var(--room-color)}
.z-status em{min-width:0;overflow:hidden;font-style:normal;text-overflow:ellipsis}
.badges{display:flex;flex:none;align-items:center;gap:6px}
.badge{display:none;place-items:center;width:26px;height:26px;border:1px solid var(--rc-edge);border-radius:9px;background:var(--rc-glass2);color:var(--rc-muted)}
.badge.show{display:grid}.badge ha-icon{--mdc-icon-size:15px}
.badge.window{color:var(--rc-open);border-color:color-mix(in srgb,var(--rc-open) 42%,var(--rc-edge))}
.badge.battery{color:var(--rc-danger);border-color:color-mix(in srgb,var(--rc-danger) 42%,var(--rc-edge))}
.badge.ac.on{color:var(--room-color);border-color:color-mix(in srgb,var(--room-color) 50%,var(--rc-edge));animation:badge 2.2s ease-in-out infinite}
.chev{--mdc-icon-size:18px;color:var(--rc-muted);opacity:.38;transition:opacity .2s ease,transform .2s ease}
.zone:hover .chev{opacity:.85;transform:translateX(2px)}
.dial{grid-area:dial;align-self:center;position:relative;width:124px;height:98px}
.dial svg{display:block;width:124px;height:98px;overflow:visible}
.dial .track{fill:none;stroke:color-mix(in srgb,var(--room-color) 15%,rgba(255,255,255,.07));stroke-width:8;stroke-linecap:round}
.dial .value{fill:none;stroke:var(--room-color);stroke-width:8;stroke-linecap:round;transition:stroke-dasharray .6s ease,stroke .3s ease}
.dial .halo{fill:none;stroke:var(--room-color);stroke-width:15;stroke-linecap:round;opacity:0;filter:blur(5px)}
.zone.is-heating .dial .halo{animation:halo 2.4s ease-in-out infinite}
.dial .tick{stroke:var(--primary-text-color);stroke-width:3;stroke-linecap:round;opacity:.9;transition:all .5s ease}
.dial-center{position:absolute;left:0;right:0;top:42px;text-align:center}
.dial-center strong{display:inline-flex;align-items:flex-start;font-size:26px;font-weight:750;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.dial-center strong small{margin:2px 0 0 2px;color:var(--rc-muted);font-size:12px;font-weight:700;letter-spacing:0}
.dial-target{display:block;margin-top:9px;color:var(--rc-muted);font-size:10px;font-weight:750;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
.metrics{grid-area:metrics;align-self:center;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:center;gap:7px}
.metric{min-width:0;padding:8px 9px 9px;border:1px solid var(--rc-edge);border-radius:12px;background:rgba(0,0,0,.08)}
.metric span{display:block;overflow:hidden;color:var(--rc-muted);font-size:9px;font-weight:800;line-height:1.2;letter-spacing:.05em;text-transform:uppercase;text-overflow:ellipsis;white-space:nowrap}
.metric strong{display:block;margin-top:4px;overflow:hidden;font-size:14px;font-weight:750;line-height:1.15;font-variant-numeric:tabular-nums;text-overflow:ellipsis;white-space:nowrap}
.metric.na strong{color:var(--rc-muted);font-weight:600}
.metric.low{border-color:color-mix(in srgb,var(--rc-danger) 45%,var(--rc-edge))}.metric.low strong{color:var(--rc-danger)}
.z-foot{grid-area:foot;align-self:end;display:flex;align-items:flex-end;gap:12px;min-width:0;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--rc-edge) 80%,transparent)}
.spark-wrap{position:relative;flex:1;min-width:0}
.spark-box{position:relative;height:var(--spark-h,44px)}
.spark{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}
.spark .area{fill:var(--room-color);opacity:.1}
.spark .line{fill:none;stroke:var(--room-color);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.spark .target{stroke:var(--primary-text-color);stroke-width:1;stroke-dasharray:3 4;opacity:.38;vector-effect:non-scaling-stroke}
.spark-dot{position:absolute;left:100%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--room-color);box-shadow:0 0 0 2px var(--rc-surface);pointer-events:none}
.spark-wrap.empty .spark,.spark-wrap.empty .spark-dot{visibility:hidden}
.spark-range{display:flex;justify-content:space-between;gap:8px;margin-top:7px;color:var(--rc-muted);font-size:10px;font-weight:650;line-height:1.2;font-variant-numeric:tabular-nums}
.visual{display:flex;flex:none;align-self:flex-start;align-items:flex-end;justify-content:center;width:70px;height:var(--spark-h,44px)}
.radiator{position:relative;display:flex;align-items:flex-end;gap:3px;height:40px;padding:0 4px 6px;color:color-mix(in srgb,var(--rc-muted) 65%,transparent)}
.radiator::before{content:"";position:absolute;left:2px;right:2px;bottom:3px;height:3px;border-radius:9px;background:currentColor;opacity:.45}
.radiator::after{content:"";display:none;position:absolute;left:2px;bottom:2px;width:13px;height:5px;border-radius:9px;background:linear-gradient(90deg,transparent,var(--rc-hot2),#fff,var(--rc-hot2),transparent);filter:drop-shadow(0 0 5px var(--rc-hot))}
.radiator i{display:block;width:6px;height:27px;border:1px solid currentColor;border-radius:3px;background:rgba(145,158,171,.10)}
.zone.is-heating .radiator{color:var(--rc-hot)}
.zone.is-heating .radiator::before{opacity:.8;box-shadow:0 0 6px rgba(255,138,61,.45)}
.zone.is-heating .radiator::after{display:block;animation:radiatorFlow 1.25s linear infinite}
.zone.is-heating .radiator i{background:linear-gradient(180deg,rgba(255,202,98,.72),rgba(255,138,61,.12) 46%,rgba(255,138,61,.03) 72%);background-size:100% 230%;box-shadow:inset 0 0 7px rgba(255,202,98,.45),0 0 7px rgba(255,138,61,.22);animation:radiatorFill 1.35s ease-in-out infinite}
.zone.is-heating .radiator i:nth-child(2){animation-delay:.12s}.zone.is-heating .radiator i:nth-child(3){animation-delay:.24s}.zone.is-heating .radiator i:nth-child(4){animation-delay:.36s}.zone.is-heating .radiator i:nth-child(5){animation-delay:.48s}
.ac-mini{position:relative;width:67px;height:50px;overflow:hidden}
.ac-mini .ac-unit-visual{transform:scale(.5);transform-origin:top left}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;min-width:0}
.tiles .tile{display:flex;flex-direction:column;min-width:0;min-height:0;padding:11px 11px 9px}.tiles .t-top{gap:6px}.tiles .t-top .t-ic{width:22px;height:22px;border-radius:7px}.tiles .t-top ha-icon{--mdc-icon-size:13px}.tiles .t-top strong{font-size:12.5px}.tiles .t-row{display:block;margin-top:7px}.tiles .t-temp{font-size:24px}.tiles .t-meta{margin-top:3px;overflow:hidden;font-size:10.5px;text-align:left;text-overflow:ellipsis}.tiles .t-air{margin-top:4px;font-size:10.5px}
.tile{display:block;padding:13px 14px 11px;border:1px solid color-mix(in srgb,var(--room-color) 20%,var(--rc-edge));border-radius:18px;background:linear-gradient(160deg,var(--rc-glass2),rgba(255,255,255,.01) 60%,rgba(0,0,0,.04))}
.t-top{display:flex;align-items:center;gap:9px;min-width:0}
.t-top .t-ic{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:color-mix(in srgb,var(--room-color) 14%,transparent);color:var(--room-color)}
.t-top ha-icon{--mdc-icon-size:17px}
.t-top strong{flex:1;overflow:hidden;font-size:13px;font-weight:800;text-overflow:ellipsis;white-space:nowrap}
.t-top b{flex:none;width:6px;height:6px;border-radius:50%;background:var(--room-color);box-shadow:0 0 8px var(--room-color)}
.t-row{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin-top:9px}
.t-temp{display:flex;align-items:flex-start;font-size:27px;font-weight:750;line-height:1;letter-spacing:-.04em}
.t-temp small{margin:3px 0 0 2px;color:var(--rc-muted);font-size:12px;font-weight:700;letter-spacing:0}
.t-meta{overflow:hidden;color:var(--rc-muted);font-size:11px;line-height:1.45;text-align:right;white-space:nowrap}
.t-air{display:flex;align-items:center;gap:6px;margin-top:7px;overflow:hidden;font-size:11px;line-height:1.3;white-space:nowrap}.t-air i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--aq,var(--rc-muted));box-shadow:0 0 8px var(--aq,transparent)}.t-air b{color:var(--aq,var(--rc-muted));font-weight:750}.t-air span{overflow:hidden;color:var(--rc-muted);text-overflow:ellipsis}
.metric.air{grid-column:1/-1;border-color:color-mix(in srgb,var(--aq,var(--rc-edge)) 38%,var(--rc-edge));border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid var(--aq,var(--rc-edge))}.metric.air strong{color:var(--aq)}.metric.air.na strong{color:var(--rc-muted)}
.tile .spark-wrap{--spark-h:30px;margin-top:auto;padding-top:7px}
.zone .z-foot{align-self:stretch;align-items:stretch}.zone .spark-wrap{display:flex;flex-direction:column}.zone .spark-box{flex:1 1 auto;height:auto;min-height:var(--spark-h,44px)}.zone .visual{align-self:flex-end;margin-bottom:19px}
.no-animation *,.no-animation *::before,.no-animation *::after{animation:none!important}
@keyframes live{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--rc-ok) 60%,transparent)}70%,100%{box-shadow:0 0 0 7px transparent}}
@keyframes flow{from{background-position:200% 0}to{background-position:0 0}}
@keyframes halo{0%,100%{opacity:0}50%{opacity:.4}}
@keyframes badge{50%{box-shadow:0 0 0 4px color-mix(in srgb,var(--room-color) 18%,transparent)}}
.metric>.mq{text-overflow:clip}.metric>.mq>.mq-track{display:inline-block;white-space:nowrap;animation:rcMarquee var(--mq-dur,8s) ease-in-out infinite alternate;will-change:transform}.mq-track{display:inline-block;white-space:nowrap}@keyframes rcMarquee{0%,18%{transform:translateX(0)}82%,100%{transform:translateX(calc(-1 * var(--mq-dist,0px)))}}@media(prefers-reduced-motion:reduce){.metric>.mq>.mq-track{animation:none}}.no-animation .metric>.mq>.mq-track{animation:none}
@keyframes radiatorFlow{from{transform:translateX(-13px)}to{transform:translateX(43px)}}
@keyframes radiatorFill{0%,100%{background-position:0 100%;opacity:.62}50%{background-position:0 0;opacity:1}}
@container (max-width:1180px){.hero{grid-template-columns:1fr}.hero .stats{grid-template-columns:repeat(4,minmax(0,1fr))}}
@container (max-width:760px){.shell{padding:16px}.head{flex-direction:column;align-items:stretch}.flow{min-width:0}.hero .stats{grid-template-columns:repeat(2,minmax(0,1fr))}.big{font-size:40px}.legend{display:none}}
@container (max-width:560px){.hero{grid-template-columns:1fr}.zones,.tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.zone{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto 1fr;grid-template-areas:"top" "dial" "metrics" "foot";gap:8px;padding:12px 11px 10px;border-radius:18px}.z-top{gap:8px}.z-icon{width:30px;height:30px;border-radius:10px}.z-icon ha-icon{--mdc-icon-size:17px}.z-title strong{font-size:13px}.z-status{align-items:flex-start;gap:5px;font-size:9px;letter-spacing:.03em}.z-status b{margin-top:2px}.z-status em{white-space:normal;line-height:1.25}.badges{gap:4px}.badge{width:22px;height:22px;border-radius:7px}.badge ha-icon{--mdc-icon-size:13px}.badges .badge.show:not(.window):not(.battery),.chev{display:none}.dial{justify-self:center}.dial,.dial svg{width:112px;height:89px}.dial-center{top:37px}.dial-center strong{font-size:23px}.dial-target{margin-top:8px}.metrics{gap:6px}.metric{padding:6px 7px;border-radius:10px}.metric span{font-size:8px;letter-spacing:.04em}.metric strong{margin-top:2px;font-size:12px}.z-foot{gap:6px;padding-top:8px}.spark-range span:first-child{display:none}.visual{width:56px}.radiator{height:34px;gap:2px}.radiator i{width:5px;height:23px}.ac-mini{width:56px;height:42px}.ac-mini .ac-unit-visual{transform:scale(.42)}.tile{padding:12px 12px 10px}.t-row{display:block}.t-meta{margin-top:5px;text-align:left}}
@container (max-width:360px){.t-temp{font-size:24px}}@container (max-width:300px){.zones{grid-template-columns:1fr}}
/* Tiles use the same design as the front page status buttons (custom:ha-home-status-card):
   accent edge, card surface, shadow and 15px corners; the small tiles also put the big value
   first with detail and label below, and a large faint drifting icon. */
.zone,.tile,.stat,.panel,.flow{--fp-surface:var(--surface,var(--ha-card-background,var(--card-background-color,#172536)));border:0;border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid color-mix(in srgb,var(--fp-accent,var(--room-color)) 78%,transparent);border-radius:15px;background:var(--fp-surface);box-shadow:var(--dashboard-shadow-strong,var(--ha-card-box-shadow,0 8px 22px rgba(0,0,0,.22)))}
.zone:hover,.tile:hover{border-color:transparent;border-left-color:var(--room-color);box-shadow:var(--dashboard-shadow-strong,var(--ha-card-box-shadow,0 8px 22px rgba(0,0,0,.22)))}
.panel{--fp-accent:var(--rc-accent)}
.flow{--fp-accent:color-mix(in srgb,var(--rc-muted) 75%,transparent)}.flow.on{--fp-accent:var(--rc-hot)}
.stat{--fp-accent:var(--stat-color)}
.metric{--m-accent:var(--room-color);position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;justify-content:center;min-height:48px;border:0;border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid color-mix(in srgb,var(--m-accent) 78%,transparent);border-radius:12px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,var(--surface,var(--ha-card-background,var(--card-background-color,#172536))));box-shadow:0 4px 12px rgba(0,0,0,.14)}
.metric.na{--m-accent:var(--dashboard-icon-muted,var(--disabled-text-color,#64748b))}
.metric.low{--m-accent:var(--rc-danger)}
.metric.air{--m-accent:var(--aq,var(--rc-edge));border:0;border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid color-mix(in srgb,var(--m-accent) 78%,transparent)}
.metric strong{order:1;position:relative;z-index:1;margin:0;padding-right:0;font-size:15px}
.metric span{order:2;position:relative;z-index:1;margin-top:2px;padding-right:0;color:var(--gray700,var(--secondary-text-color,#cbd5e1));font-size:10px;font-weight:700;letter-spacing:0;text-transform:none}
.metric .m-ic{position:absolute;right:-7px;bottom:-7px;z-index:0;width:36px;height:36px;--mdc-icon-size:36px;color:var(--m-accent);opacity:.12;pointer-events:none;animation:fpDrift 5s ease-in-out infinite}
.tile,.tiles .tile{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:center;min-height:85px;padding:10px 12px}
.tile .t-top,.tile .t-row{display:contents}
.tile .t-ic,.tiles .t-top .t-ic{position:absolute;right:-10px;bottom:-10px;z-index:0;width:58px;height:58px;border-radius:0;background:none;color:var(--room-color);opacity:.12;pointer-events:none;animation:fpDrift 5s ease-in-out infinite}
.tile .t-ic ha-icon,.tiles .t-top ha-icon{--mdc-icon-size:58px;width:58px;height:58px}
.tile .t-top b{position:absolute;top:10px;right:10px}
.tile .t-temp,.tiles .t-temp{order:1;position:relative;z-index:1;font-size:18px;font-weight:750;line-height:21px;letter-spacing:0}
.tile .t-temp small{margin:0 0 0 2px;font-size:11px}
.tile .t-meta,.tiles .t-meta,.tile .t-air,.tiles .t-air{order:3;position:relative;z-index:1;margin:0;padding-right:35px;color:var(--gray600,var(--secondary-text-color,#a7b2c2));font-size:11px;line-height:14px;text-align:left}
.tile .t-top strong,.tiles .t-top strong{order:4;flex:none;position:relative;z-index:1;padding-right:35px;color:var(--gray700,var(--secondary-text-color,#cbd5e1));font-size:11px;font-weight:700;line-height:14px}
.tile .spark-wrap{order:5}
.stat{position:relative;isolation:isolate;flex-direction:column;align-items:stretch;justify-content:center;gap:0;min-height:85px;padding:10px 12px;overflow:hidden}
.stat>div{position:relative;z-index:1;display:flex;flex-direction:column}
.stat strong{order:1;margin:0;font-size:18px;line-height:21px}
.stat em{order:3;margin:0;padding-right:35px;color:var(--gray600,var(--secondary-text-color,#a7b2c2));font-size:11px;line-height:14px}
.stat span{order:4;padding-right:35px;color:var(--gray700,var(--secondary-text-color,#cbd5e1));font-size:11px;font-weight:700;line-height:14px;letter-spacing:0;text-transform:none}
.stat .ic{position:absolute;right:-10px;bottom:-10px;z-index:0;width:58px;height:58px;border-radius:0;background:none;opacity:.12;pointer-events:none;animation:fpDrift 5s ease-in-out infinite}
.stat .ic ha-icon{--mdc-icon-size:58px;width:58px;height:58px}
@keyframes fpDrift{50%{transform:translate(-4px,-3px) scale(1.04) rotate(-4deg);opacity:.22}}
@container (max-width:560px){.zone{border-radius:15px}.tile,.tiles .tile,.stat{padding:9px}.tile .t-temp,.tiles .t-temp,.stat strong{font-size:16px}.tile .t-meta,.tile .t-air,.tile .t-top strong,.stat em,.stat span{font-size:10px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

/* compact (Claude AI, 2026-10-13; user: "et kompakt Varme Center-kort: kun bue, temperatur og kurve"): the rooms only,
   each with its name, the dial and the 24 h curve beside it; the header, hero, legend and number fields go. */
:host([compact]) .shell{padding:0}
:host([compact]) .head,:host([compact]) .notice,:host([compact]) .hero,:host([compact]) .group-head{display:none!important}
:host([compact]) .zones{grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:8px}
:host([compact]) .zone{grid-template-columns:86px minmax(0,1fr);grid-template-rows:auto 1fr;grid-template-areas:"top top" "dial foot";gap:2px 8px;padding:9px 11px 9px}
:host([compact]) .zone:hover,:host([compact]) .tile:hover{transform:none}
:host([compact]) .metrics,:host([compact]) .zone .visual,:host([compact]) .z-icon{display:none!important}
:host([compact]) .z-top{min-height:24px;gap:8px}:host([compact]) .z-title strong{font-size:13.5px}:host([compact]) .z-status{margin-top:1px;font-size:9.5px}
:host([compact]) .badge{width:22px;height:22px;border-radius:7px}:host([compact]) .badge ha-icon{--mdc-icon-size:13px}
:host([compact]) .dial{width:86px;height:68px;align-self:end}:host([compact]) .dial svg{width:86px;height:68px}
:host([compact]) .dial-center{top:27px}:host([compact]) .dial-center strong{font-size:20px}:host([compact]) .dial-target{margin-top:4px;font-size:8.5px}
:host([compact]) .z-foot{align-self:end;padding-top:0;border-top:0;--spark-h:48px}
:host([compact]) .tiles{grid-column:1/-1;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:8px}
:host([compact]) .tile{padding:8px 10px}

.z-room{display:none}
.zone.has-room{grid-template-rows:auto auto 1fr auto;grid-template-areas:"top top" "dial metrics" "foot foot" "room room"}
.zone.has-room .z-room{grid-area:room;display:flex;flex-wrap:wrap;gap:5px;margin:2px -16px -13px;padding:10px 16px 12px;border-top:1px solid color-mix(in srgb,var(--rc-edge) 80%,transparent);background:linear-gradient(180deg,rgba(0,0,0,.10),rgba(0,0,0,.18))}
.zone.has-room .z-foot{border-top:0;padding-top:4px}
.rc{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:4px 9px 4px 7px;overflow:hidden;border-radius:999px;font-size:10.5px;font-weight:750;color:var(--rc-muted);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);box-shadow:inset 0 0 0 1px var(--rc-edge);white-space:nowrap;text-overflow:ellipsis}
.rc ha-icon{flex:none;--mdc-icon-size:14px}
.rc.prof{color:#ffb454;background:rgba(255,180,84,.11);box-shadow:inset 0 0 0 1px rgba(255,180,84,.32)}
.rc.manual{color:#a78bfa;background:rgba(167,139,250,.13);box-shadow:inset 0 0 0 1px rgba(167,139,250,.38)}
.qrow .qa.more{margin-left:auto;color:var(--rc-accent)}
@container (max-width:560px){.zone.has-room{grid-template-rows:auto auto auto 1fr auto;grid-template-areas:"top" "dial" "metrics" "foot" "room"}.zone.has-room .z-room{margin:2px -11px -10px;padding:8px 11px 10px}.rc{font-size:9.5px;padding:3px 7px 3px 5px}.qa{flex-basis:32px;height:30px}.qa.light{padding:0 8px;font-size:11px}}
.rc.on{color:color-mix(in srgb,var(--rc-ok) 80%,var(--primary-text-color));background:color-mix(in srgb,var(--rc-ok) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rc-ok) 35%,transparent)}
.rc.media{color:color-mix(in srgb,#a78bfa 85%,var(--primary-text-color));background:rgba(167,139,250,.14);box-shadow:inset 0 0 0 1px rgba(167,139,250,.38)}
.rc.warn{color:var(--rc-warm);background:color-mix(in srgb,var(--rc-warm) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rc-warm) 38%,transparent)}
.qrow{display:flex;gap:6px;width:100%;margin-top:3px}
.qa{position:relative;display:grid;place-items:center;flex:0 0 36px;height:34px;padding:0;border:0;border-radius:11px;overflow:hidden;cursor:pointer;color:var(--rc-muted);background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);box-shadow:inset 0 0 0 1px var(--rc-edge);transition:transform .2s cubic-bezier(.2,1.4,.4,1)}
.qa:active{transform:scale(.9)}.qa ha-icon{position:relative;--mdc-icon-size:18px}
.qa.on{color:var(--rc-ok);background:color-mix(in srgb,var(--rc-ok) 15%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rc-ok) 45%,transparent),0 0 12px -4px var(--rc-ok)}
.qa.light{flex:1;display:flex;justify-content:flex-start;gap:7px;padding:0 11px;font-size:12px;font-weight:800}
.qa.light i{position:absolute;inset:0 auto 0 0;width:var(--lv,0%);background:var(--lfill,linear-gradient(90deg,rgba(var(--lc,255,190,110),.18),rgba(var(--lc,255,190,110),.45)));transition:width .4s ease,background .4s ease}
.qa.light span{position:relative}.qa.light.on{color:color-mix(in srgb,rgb(var(--lc,255,196,107)) 70%,#fff);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);box-shadow:inset 0 0 0 1px rgba(var(--lc,255,190,110),.5)}
.rc.lit{color:#ffc46b;background:rgba(255,190,110,.13);box-shadow:inset 0 0 0 1px rgba(255,190,110,.35)}.rc.lit ha-icon{filter:drop-shadow(0 0 5px rgba(255,190,110,.7))}
:host([compact]) .z-room{display:none!important}
`;

export class HARadiatorOverviewCardV2 extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
    this._built = false;
    this._refs = [];
    this._summary = undefined;
    this._roomIds = [];
    this._summaryIds = [];
    this._dirty = new Set();
    this._raf = 0;
    this._stats = {};
    this._statsRevision = 0;
    this._statsLoading = false;
    this._statsFetchedAt = 0;
    this._statsTimer = undefined;
    this._popupEl = undefined;
    this._popupRoomIndex = undefined;
    this._popupCards = [];
    this._escapeHandler = undefined;
    this._bodyOverflow = undefined;
    // Én delegeret lytter pr. hændelsestype for hele kortet - aldrig pr. rum.
    this.shadowRoot.addEventListener("click", (event) => {
      const ctl = event.target?.closest?.("[data-ctl]");
      if (ctl) { event.stopPropagation(); this._openRoomPopup(Number(ctl.dataset.ctl)); this._selectPopupTab("controls"); return; }
      const target = event.target?.closest?.("[data-room]");
      if (target) this._openRoomPopup(Number(target.dataset.room));
    });
    chartHover(this.shadowRoot, ".spark-box", (box, fraction) => this._sparkPoint(box, fraction));
  }

  static getStubConfig() {
    return { title: "Radiatorer & rumklima", rooms: [] };
  }

  static getConfigElement(){const e=document.createElement("ha-card-list-editor");e.definition={roots:[{key:"title",label:"Titel"},{key:"animation",label:"Animation",type:"boolean"}],collections:[{key:"rooms",label:"Radiatorer og rum",itemLabel:"rum",defaults:{name:"Nyt rum",icon:"mdi:radiator"},fields:[{key:"name",label:"Navn"},{key:"icon",label:"Ikon"},{key:"temperature",label:"Temperatur",type:"entity"},{key:"humidity",label:"Luftfugtighed",type:"entity"},{key:"comfort",label:"Komfortstatus",type:"entity"},{key:"climate",label:"Termostat",type:"entity"},{key:"window",label:"Vindue/dør",type:"entity"},{key:"co2",label:"CO₂",type:"entity"},{key:"pm25",label:"PM2,5",type:"entity"},{key:"air_quality",label:"Luftkvalitet (samlet)",type:"entity"}]}]};return e;}

  setConfig(config) {
    if (!config || !Array.isArray(config.rooms)) throw new Error("Radiatoroverblik kræver en rooms-liste");
    this._config = { title: "Radiatorer & rumklima", animation: true, history_hours: 24, dial_min: 14, dial_max: 30, ...config };
    this.toggleAttribute("compact", this._config.compact === true);
    this._stats = {};
    this._statsFetchedAt = 0;
    this._build();
    this._applyControls();
    if (this._hass && this.isConnected) {
      this._dirtyAll();
      this._ensureStats();
    }
  }

  connectedCallback() {
    if (this._built) this._observeLayout();
    // Kortet ligger bag en fane (local-conditional-card) og bliver løsnet, når fanen skjules.
    // Opdateringer springes over imens; her indhentes de i én samlet opdatering.
    if (this._built && this._hass) this._dirtyAll();
    this._ensureStats();
  }

  disconnectedCallback() {
    this._layoutObserver?.disconnect();
    this._layoutObserver = undefined;
    clearTimeout(this._statsTimer);
    this._statsTimer = undefined;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._closeRoomPopup();
  }

  set hass(hass) {
    const previous = this._hass;
    this._hass = hass;
    if (hass && this._config?.room_controls_dashboard && !this._ctlLoaded) this._loadControls();
    this._paintRoomInfo();
    this._updateRoomPopup();
    this._popupCards.forEach((card) => { card.hass = hass; });
    if (!this._built || !this.isConnected) return;
    if (!previous) {
      this._dirtyAll();
    } else {
      this._roomIds.forEach((ids, index) => {
        if (ids.some((id) => previous.states[id] !== hass.states[id])) this._dirty.add(index);
      });
      if (this._summaryIds.some((id) => previous.states[id] !== hass.states[id])) this._dirty.add("summary");
      if (this._dirty.size) {
        this._dirty.add("summary");
        this._schedule();
      }
    }
    this._ensureStats();
  }

  getCardSize() { return 14; }
  getGridOptions() { return { rows: "auto", columns: 12, min_columns: 6 }; }

  // ---------- Data ----------

  _entity(id) {
    const entity = id ? this._hass?.states?.[id] : undefined;
    return entity && !["unknown", "unavailable", ""].includes(entity.state) ? entity : undefined;
  }

  _number(value) {
    if (value === null || value === undefined || value === "") return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
  }

  _object(value) {
    if (value && typeof value === "object") return value;
    if (typeof value !== "string" || !value.trim()) return {};
    try { return JSON.parse(value); } catch { return {}; }
  }

  _acState(room) {
    const climate = this._entity(room?.ac?.climate);
    const mode = String(climate?.state || "off").toLowerCase();
    const active = !!climate && !["off", "unknown", "unavailable"].includes(mode);
    const tone = mode === "cool" ? "cool" : mode === "heat" ? "hot" : mode === "dry" ? "dry" : "fan";
    const label = mode === "cool" ? "Køler via AC" : mode === "heat" ? "Varmer via AC" : mode === "dry" ? "Affugter via AC" : mode === "fan_only" ? "Ventilerer via AC" : "";
    // Qlima Control checking the unit's Follow Me offset: minutes the running check has left.
    const learning = climate?.attributes?.follow_me_learning;
    const learnLeft = active && String(learning?.state || "").startsWith("checking_") ? Math.max(0, Number(learning.remaining_min) || 0) : null;
    return { climate, mode, active, tone, label, learnLeft };
  }

  _roomState(room) {
    const climate = this._entity(room.climate);
    const temperatureEntity = this._entity(room.temperature);
    const humidityEntity = this._entity(room.humidity);
    const comfortEntity = this._entity(room.comfort);
    const current = this._number(climate?.attributes?.current_temperature ?? temperatureEntity?.state);
    const target = this._number(climate?.attributes?.temperature);
    const humidity = this._number(climate?.attributes?.current_humidity ?? humidityEntity?.state);
    const windowOpen = ["on", "open", "opening"].includes(String(this._entity(room.window)?.state).toLowerCase()) || climate?.attributes?.window_open === true || climate?.attributes?.door_open === true;
    const off = climate ? climate.state === "off" : false;
    const delta = current !== undefined && target !== undefined ? current - target : undefined;
    const comfortable = comfortEntity?.attributes?.is_comfortable;
    const valveValues = Object.values(this._object(climate?.attributes?.calibration_balance))
      .map((entry) => this._number(entry?.["valve%"] ?? entry?.valve ?? entry?.position))
      .filter((value) => value !== undefined);
    const valve = valveValues.length ? Math.max(...valveValues) : undefined;
    // An open valve means the radiator heats. Better Thermostat's MPC v2 keeps the valve open at the target
    // (it holds the room there) while hvac_action already says "idle", so the valve decides when it is known
    // (user, 2026-11-23: garage valve at 95 % but the card did not show the radiator heating).
    const heating = !windowOpen && (valve !== undefined ? valve >= 3 : climate?.attributes?.hvac_action === "heating");
    const batteryValues = Object.entries(this._object(climate?.attributes?.batteries))
      .filter(([entityId]) => entityId.startsWith("climate."))
      // Better Thermostat's copy of a TRV battery is often "unavailable"; the TRV's own
      // battery sensor (battery_id) is the reliable source, so fall back to it.
      .map(([, entry]) => this._number(entry?.battery) ?? this._number(this._entity(entry?.battery_id)?.state))
      .filter((value) => value !== undefined);
    const batteries = batteryValues.length ? batteryValues : [];
    const ac = room.ac ? this._acState(room) : undefined;
    let tone = "neutral";
    if (delta !== undefined && delta < -0.4) tone = "cold";
    else if (delta !== undefined && delta > 0.7) tone = "warm";
    else if (target !== undefined && current !== undefined) tone = "ok";
    else if (comfortable === false) tone = "warn";
    else if (current !== undefined) tone = "ok";
    return { climate, current, target, humidity, windowOpen, heating, off, delta, comfortable, valve, batteries, tone, ac };
  }

  // Visningsmodel for et rum: alt det, hovedsiden viser, uden at røre DOM'en.
  _roomModel(room) {
    const state = this._roomState(room);
    const comfort = this._entity(room.comfort);
    const feels = this._number(comfort?.state);
    const kind = room.outdoor ? "outdoor" : room.climate ? "zone" : "sensor";
    const acActive = !!state.ac?.active;
    const batteryMin = state.batteries.length ? Math.min(...state.batteries) : undefined;
    let status;
    if (kind === "zone") {
      if (acActive) status = state.ac.label || "Kører via AC";
      else if (!state.climate) status = "Termostat offline";
      else if (state.windowOpen) status = "Vindue/dør åben";
      else if (state.off) status = "Slukket";
      else if (state.heating) status = "Varmer nu";
      else if (state.tone === "cold") status = `Under mål ${this._format(state.delta)}°`;
      else if (state.tone === "warm") status = `Over mål +${this._format(state.delta)}°`;
      else if (state.current === undefined) status = "Ingen data";
      else status = "På mål";
    } else if (state.current === undefined) status = "Ingen data";
    else status = state.comfortable === false ? "Uden for komfort" : state.comfortable === true ? "Komfortabel" : "Måling";
    let accent = state.tone;
    if (acActive) accent = `ac-${state.ac.tone}`;
    else if (state.heating) accent = "heating";
    else if (state.windowOpen) accent = "open";
    else if (state.off || (kind === "zone" && !state.climate)) accent = "neutral";
    const air = airQuality(this._hass, room);
    return { ...state, kind, feels, acActive, batteryMin, batteryLow: batteryMin !== undefined && batteryMin <= 20, status, accent, air };
  }

  _format(value, digits = 1) {
    if (value === undefined) return DASH;
    const language = this._hass?.locale?.language || this._hass?.language || "da";
    return value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  _escape(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  _setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  // ---------- Statistik til 24-timers kurverne ----------

  _statIds() {
    return [...new Set((this._config.rooms || []).map((room) => room.temperature).filter((id) => typeof id === "string" && id.includes(".")))];
  }

  _time(value) {
    if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  // Kurvens opløsning (Claude AI, 2026-11-23; bruger: "lidt mere opløst"): 5-minutters statistik som standard,
  // history_period: hour giver de gamle timepunkter.
  _period() { return this._config?.history_period === "hour" ? "hour" : "5minute"; }
  _periodMs() { return this._period() === "hour" ? 3600000 : 300000; }

  _ensureStats() {
    if (!this._hass?.callWS || this._statsLoading || !this.isConnected || !this._built) return;
    if (this._statsFetchedAt && Date.now() - this._statsFetchedAt < this._periodMs() - 60000) {
      if (!this._statsTimer) this._scheduleStatsRefresh();
      return;
    }
    this._fetchStats();
  }

  _scheduleStatsRefresh() {
    clearTimeout(this._statsTimer);
    if (!this.isConnected) { this._statsTimer = undefined; return; }
    // Statistikken skrives lige efter hver periode (5 min eller hel time); hent kort efter.
    const now = Date.now(), ms = this._periodMs();
    const next = Math.ceil(now / ms) * ms + (ms > 300000 ? 3 * 60000 : 45000);
    this._statsTimer = setTimeout(() => { this._statsTimer = undefined; this._fetchStats(); }, Math.max(next - now, ms > 300000 ? 5 * 60000 : 60000));
  }

  async _fetchStats() {
    const ids = this._statIds();
    if (!ids.length || !this._hass?.callWS) return;
    this._statsLoading = true;
    const hours = this._config.history_hours || 24;
    const end = new Date();
    const start = new Date(end.getTime() - hours * 3600000);
    const stats = {};
    try {
      const result = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: ids, period: this._period(), types: ["mean", "min", "max"] });
      for (const id of ids) {
        const rows = Array.isArray(result?.[id]) ? result[id] : [];
        const points = rows
          .map((row) => ({ t: this._time(row.start) + this._periodMs() / 2, v: this._number(row.mean), min: this._number(row.min), max: this._number(row.max) }))
          .filter((point) => Number.isFinite(point.t) && point.v !== undefined);
        if (points.length) stats[id] = points;
      }
      const missing = ids.filter((id) => !stats[id]);
      if (missing.length) Object.assign(stats, await this._historyFallback(missing, start, end));
    } catch (error) {
      console.warn("HA Radiator Overview Card v2: statistik kunne ikke hentes", error);
      try { Object.assign(stats, await this._historyFallback(ids, start, end)); } catch { /* kurverne vises bare uden historik */ }
    } finally {
      this._statsLoading = false;
    }
    this._stats = stats;
    this._statsRevision += 1;
    this._statsFetchedAt = Date.now();
    this._scheduleStatsRefresh();
    if (this._built && this._hass && this.isConnected) this._dirtyAll();
  }

  // Til sensorer uden langtidsstatistik: rå historik lagt i timespande.
  async _historyFallback(ids, start, end) {
    if (!this._hass?.callApi || !ids.length) return {};
    const path = `history/period/${encodeURIComponent(start.toISOString())}?end_time=${encodeURIComponent(end.toISOString())}&filter_entity_id=${encodeURIComponent(ids.join(","))}&minimal_response&no_attributes`;
    const result = await this._hass.callApi("GET", path);
    const out = {};
    for (const series of Array.isArray(result) ? result : []) {
      const entityId = series.find((entry) => entry.entity_id)?.entity_id;
      if (!entityId) continue;
      const buckets = new Map();
      for (const entry of series) {
        const value = this._number(entry.state);
        const time = this._time(entry.last_changed || entry.last_updated);
        if (value === undefined || !Number.isFinite(time)) continue;
        const hour = Math.floor(time / this._periodMs());
        const bucket = buckets.get(hour) || { sum: 0, n: 0, min: value, max: value };
        bucket.sum += value; bucket.n += 1; bucket.min = Math.min(bucket.min, value); bucket.max = Math.max(bucket.max, value);
        buckets.set(hour, bucket);
      }
      const points = [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([hour, b]) => ({ t: hour * this._periodMs() + this._periodMs() / 2, v: b.sum / b.n, min: b.min, max: b.max }));
      if (points.length) out[entityId] = points;
    }
    return out;
  }

  _sparkPoints(room, model) {
    const hours = this._config.history_hours || 24;
    const now = Date.now();
    const series = (this._stats[room.temperature] || []).filter((point) => point.t >= now - (hours + 1) * 3600000 && point.t < now);
    const points = series.map((point) => ({ t: point.t, v: point.v, min: point.min, max: point.max }));
    if (model.current !== undefined) points.push({ t: now, v: model.current, min: model.current, max: model.current, now: true });
    return points;
  }

  // ---------- Opbygning (én gang pr. config) ----------

  _build() {
    const rooms = this._config.rooms || [];
    const indexed = rooms.map((room, index) => ({ room, index }));
    const outdoor = indexed.find(({ room }) => room.outdoor);
    const zones = indexed.filter(({ room }) => !room.outdoor && room.climate);
    const sensors = indexed.filter(({ room }) => !room.outdoor && !room.climate);
    const isId = (id) => typeof id === "string" && id.includes(".");
    this._roomIds = rooms.map((room) => [room.climate, room.temperature, room.humidity, room.window, room.comfort, room.ac?.climate, room.co2, room.pm25, room.air_quality].filter(isId));
    this._summaryIds = [this._config.total_demand, this._config.data_problem].filter(isId);
    const spark = (small = false) => `<div class="spark-wrap"><div class="spark-box"><svg class="spark" viewBox="0 0 ${SPARK_W} ${SPARK_H}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d=""></path><line class="target" x1="0" x2="${SPARK_W}" y1="-9" y2="-9"></line><path class="line" d=""></path></svg><i class="spark-dot"></i></div>${small ? "" : `<div class="spark-range"><span>${this._config.history_hours || 24} t</span><span data-f="range">${DASH}</span></div>`}</div>`;
    const zoneMarkup = ({ room, index }) => `
      <button class="zone a-neutral" type="button" data-room="${index}">
        <div class="z-top">
          <span class="z-icon"><ha-icon icon="${this._escape(room.icon || "mdi:radiator")}"></ha-icon></span>
          <span class="z-title"><strong>${this._escape(room.name)}</strong><span class="z-status"><b></b><em data-f="status">${DASH}</em></span></span>
          <span class="badges">
            <span class="badge window" data-b="window" title="Vindue eller dør er åben"><ha-icon icon="mdi:window-open-variant"></ha-icon></span>
            <span class="badge battery" data-b="battery" title="Lavt batteri i termostat"><ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon></span>
            ${room.ac ? '<span class="badge ac show" data-b="ac" title="AC tilknyttet"><ha-icon icon="mdi:air-conditioner"></ha-icon></span>' : ""}
            ${room.optimization ? '<span class="badge show" title="Optimering tilknyttet"><ha-icon icon="mdi:chart-timeline-variant"></ha-icon></span>' : ""}
            <ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
          </span>
        </div>
        <div class="dial">
          <svg viewBox="0 0 120 95" aria-hidden="true"><path class="track" d="${DIAL_PATH}"></path><path class="halo" d="${DIAL_PATH}" pathLength="100" stroke-dasharray="0 100"></path><path class="value" d="${DIAL_PATH}" pathLength="100" stroke-dasharray="0 100"></path><line class="tick" x1="-20" y1="-20" x2="-20" y2="-20"></line></svg>
          <div class="dial-center"><strong><span data-f="temp">${DASH}</span><small>°C</small></strong><span class="dial-target" data-f="target">Mål ${DASH}</span></div>
        </div>
        <div class="metrics">
          <div class="metric na" data-m="humidity"><span>Fugt</span><strong>${DASH}</strong><ha-icon class="m-ic" icon="mdi:water-percent"></ha-icon></div>
          <div class="metric na" data-m="valve"><span>Ventil</span><strong>${DASH}</strong><ha-icon class="m-ic" icon="mdi:valve"></ha-icon></div>
          <div class="metric na" data-m="feels"><span title="Føles som">Føles</span><strong>${DASH}</strong><ha-icon class="m-ic" icon="mdi:thermometer"></ha-icon></div>
          <div class="metric na" data-m="battery"><span>Batteri</span><strong>${DASH}</strong><ha-icon class="m-ic" icon="mdi:battery-outline"></ha-icon></div>
          ${hasAir(room) ? `<div class="metric air na" data-m="air"><span>Luft</span><strong>${DASH}</strong><ha-icon class="m-ic" icon="mdi:leaf"></ha-icon></div>` : ""}
        </div>
        <div class="z-room" data-f="roominfo"></div>
        <div class="z-foot">${spark()}<div class="visual" data-f="visual"></div></div>
      </button>`;
    const outdoorMarkup = ({ room, index }) => `
      <button class="zone outdoor" type="button" data-room="${index}">
        <div class="z-top">
          <span class="z-icon"><ha-icon icon="${this._escape(room.icon || "mdi:weather-partly-cloudy")}"></ha-icon></span>
          <span class="z-title"><strong>${this._escape(room.name || "Udendørs")}</strong><span class="z-status"><b></b><em>Ude nu</em></span></span>
          <ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
        </div>
        <div class="dial">
          <svg viewBox="0 0 120 95" aria-hidden="true"><path class="track" d="${DIAL_PATH}"></path><path class="value" d="${DIAL_PATH}" pathLength="100" stroke-dasharray="0 100"></path></svg>
          <div class="dial-center"><strong><span data-f="temp">${DASH}</span><small>°C</small></strong><span class="dial-target">Lige nu</span></div>
        </div>
        <div class="metrics">
          <div class="metric" data-m="feels"><span title="Føles som">Føles</span><strong data-f="feels">${DASH}</strong><ha-icon class="m-ic" icon="mdi:thermometer"></ha-icon></div>
          <div class="metric" data-m="humidity"><span>Fugt</span><strong data-f="humidity">${DASH}</strong><ha-icon class="m-ic" icon="mdi:water-percent"></ha-icon></div>
          <div class="metric" data-m="day"><span>Døgnets spænd</span><strong data-f="day">${DASH}</strong><ha-icon class="m-ic" icon="mdi:arrow-expand-vertical"></ha-icon></div>
        </div>
        <div class="z-foot">${spark()}</div>
      </button>`;
    const tileMarkup = ({ room, index }) => `
      <button class="tile a-neutral" type="button" data-room="${index}">
        <div class="t-top"><span class="t-ic"><ha-icon icon="${this._escape(room.icon || "mdi:home-thermometer-outline")}"></ha-icon></span><strong>${this._escape(room.name)}</strong><b title="Status"></b></div>
        <div class="t-row"><div class="t-temp"><span data-f="temp">${DASH}</span><small>°C</small></div><div class="t-meta" data-f="meta">${DASH}</div></div>
        ${hasAir(room) ? `<div class="t-air" data-f="air"><i></i><b>${DASH}</b><span></span></div>` : ""}
        ${spark(true)}
      </button>`;
    const dots = indexed.filter(({ room }) => !room.outdoor).map(({ room, index }) => `<i class="spread-dot" data-dot="${index}" title="${this._escape(room.name)}" hidden></i>`).join("");
    const legend = [["var(--rc-cool)", "Under mål"], ["var(--rc-ok)", "På mål"], ["var(--rc-warm)", "Over mål"], ["var(--rc-hot)", "Varmer"], ["var(--rc-open)", "Åben"]]
      .map(([color, label]) => `<span><i style="--c:${color}"></i>${label}</span>`).join("");
    this.shadowRoot.innerHTML = `
      <style>${STYLE}${AC_UNIT_VISUAL_STYLE}</style>
      <ha-card class="${this._config.animation === false ? "no-animation" : ""}">
        <div class="shell">
          <header class="head">
            <div>
              <div class="eyebrow"><i class="live"></i>Rumklima · live</div>
              <h2>${this._escape(this._config.title)}</h2>
              <p class="sub">${zones.length} termostatzoner · ${sensors.length} målepunkter</p>
            </div>
            <div class="flow" data-s="flow"><ha-icon icon="mdi:heat-wave"></ha-icon><div><span>Varmekreds</span><strong data-s="flowText">${DASH}</strong></div><i class="flow-line"></i></div>
          </header>
          <div class="notice" data-s="notice"><ha-icon icon="mdi:alert-outline"></ha-icon><span>Rumoptimeringen melder et dataproblem – tallene for ventiler og varme kan være ufuldstændige.</span></div>
          ${(outdoor || zones.length || sensors.length) ? `<section class="group"><div class="group-head"><h3>${outdoor || zones.length ? "Termostatzoner" : "Målepunkter"}</h3><span class="count">${outdoor || zones.length ? zones.length : sensors.length}</span><i class="rule"></i><div class="legend">${legend}</div></div><div class="zones">${outdoor ? outdoorMarkup(outdoor) : ""}${zones.map(zoneMarkup).join("")}${sensors.length ? `<div class="tiles" role="group" aria-label="Målepunkter">${sensors.map(tileMarkup).join("")}</div>` : ""}</div></section>` : ""}
          <section class="hero" aria-label="Supplerende overblik">
            <div class="panel indoor">
              <span class="label">Indendørs gennemsnit</span>
              <div class="big"><span data-s="avg">${DASH}</span><small>°C</small></div>
              <div class="spread" data-s="spread"><i class="spread-track"></i><i class="spread-band" data-s="band"></i>${dots}</div>
              <div class="spread-scale"><span data-s="coldest">${DASH}</span><span data-s="warmest">${DASH}</span></div>
            </div>
            <div class="stats">
              <div class="stat" data-s="heat"><span class="ic"><ha-icon icon="mdi:radiator"></ha-icon></span><div><span>Varmer nu</span><strong>${DASH}</strong><em>${DASH}</em></div></div>
              <div class="stat" data-s="open"><span class="ic"><ha-icon icon="mdi:window-open-variant"></ha-icon></span><div><span>Åbninger</span><strong>${DASH}</strong><em>${DASH}</em></div></div>
              <div class="stat" data-s="ac"><span class="ic"><ha-icon icon="mdi:air-conditioner"></ha-icon></span><div><span>Aircondition</span><strong>${DASH}</strong><em>${DASH}</em></div></div>
              <div class="stat" data-s="demand"><span class="ic"><ha-icon icon="mdi:home-lightning-bolt-outline"></ha-icon></span><div><span>Varmebehov</span><strong>${DASH}</strong><em>${DASH}</em></div></div>
            </div>
          </section>
        </div>
      </ha-card>`;
    const root = this.shadowRoot;
    if (!this._qaBound) { this._qaBound = true; this.shadowRoot.addEventListener("click", (e) => { const b = e.target.closest?.("[data-act]"); if (!b) return; e.stopPropagation(); e.preventDefault(); const id = b.dataset.act; const d = id.split(".")[0];
      if (d === "media_player") this._hass.callService("media_player", "toggle", { entity_id: id }); else if (["scene", "script"].includes(d)) this._hass.callService(d, "turn_on", { entity_id: id }); else if (["button", "input_button"].includes(d)) this._hass.callService(d, "press", { entity_id: id }); else this._hass.callService("homeassistant", "toggle", { entity_id: id }); }, true); }
    const sparkRefs = (host) => {
      const wrap = host.querySelector(".spark-wrap");
      if (!wrap) return undefined;
      const refs = { wrap, area: wrap.querySelector(".area"), line: wrap.querySelector(".line"), target: wrap.querySelector(".target"), dot: wrap.querySelector(".spark-dot"), range: wrap.querySelector('[data-f="range"]'), data: [], scale: undefined };
      wrap._spark = refs;
      return refs;
    };
    this._refs = rooms.map((room, index) => {
      const host = root.querySelector(`[data-room="${index}"]`);
      if (!host) return undefined;
      const kind = room.outdoor ? "outdoor" : room.climate ? "zone" : "sensor";
      const f = (name) => host.querySelector(`[data-f="${name}"]`);
      const refs = { kind, host, view: "", air: f("air"), status: f("status"), temp: f("temp"), target: f("target"), meta: f("meta"), feels: f("feels"), humidity: f("humidity"), day: f("day"), visual: f("visual"), visualKind: "", spark: sparkRefs(host) };
      if (kind === "zone" || kind === "outdoor") {
        refs.value = host.querySelector(".dial .value");
        refs.halo = host.querySelector(".dial .halo");
        refs.tick = host.querySelector(".dial .tick");
        refs.metrics = Object.fromEntries(["humidity", "valve", "feels", "battery", "air"].map((name) => [name, host.querySelector(`[data-m="${name}"]`)]));
        refs.badges = { window: host.querySelector('[data-b="window"]'), battery: host.querySelector('[data-b="battery"]'), ac: host.querySelector('[data-b="ac"]') };
      }
      return refs;
    });
    const s = (name) => root.querySelector(`[data-s="${name}"]`);
    const stat = (name) => { const el = s(name); return el ? { el, value: el.querySelector("strong"), sub: el.querySelector("em") } : undefined; };
    this._summary = {
      view: "", flow: s("flow"), flowText: s("flowText"), avg: s("avg"), band: s("band"), coldest: s("coldest"), warmest: s("warmest"), notice: s("notice"),
      dots: [...root.querySelectorAll("[data-dot]")].map((el) => ({ el, index: Number(el.dataset.dot) })),
      heat: stat("heat"), open: stat("open"), ac: stat("ac"), demand: stat("demand"),
    };
    this._zonesEl = root.querySelector(".zones");
    this._tilesEl = root.querySelector(".zones > .tiles");
    this._built = true;
    this._observeLayout();
  }

  // ---------- Målepunkter i zonegitteret ----------

  // Zonegitteret har så mange kolonner, som bredden giver plads til. Målepunkterne udfylder de
  // tomme felter efter sidste termostatkort med to små kort stablet i hvert felt (fire pr. felt,
  // hvis der kun er ét). Er sidste række fuld, får målepunkterne en række for sig.
  _observeLayout() {
    this._layoutObserver?.disconnect();
    this._layoutObserver = undefined;
    cancelAnimationFrame(this._layoutRaf);
    if (!this._zonesEl || !this._tilesEl || typeof ResizeObserver === "undefined") return;
    // Placeringen ændrer gitterets højde; den udskydes til næste frame, så observeren ikke går i løkke.
    this._layoutObserver = new ResizeObserver((entries) => {
      const width = Math.round(entries[entries.length - 1]?.contentRect?.width || 0);
      if (!width || width === this._layoutWidth) return;
      this._layoutWidth = width;
      cancelAnimationFrame(this._layoutRaf);
      this._layoutRaf = requestAnimationFrame(() => this._layoutTiles());
      this._scheduleMetricFit();
    });
    this._layoutWidth = 0;
    this._layoutObserver.observe(this._zonesEl);
  }

  _layoutTiles() {
    const grid = this._zonesEl, block = this._tilesEl;
    if (!grid?.isConnected || !block) return;
    const tracks = getComputedStyle(grid).gridTemplateColumns;
    if (!tracks || tracks === "none" || tracks.includes("repeat(")) return;
    const cols = tracks.split(" ").filter(Boolean).length || 1;
    const used = (grid.children.length - 1) % cols;
    const empty = used ? cols - used : 0;
    const count = block.children.length;
    const perCell = empty ? Math.ceil(count / empty) : Infinity;
    let span = cols, columns = Math.min(count, cols), rows = 0;
    if (perCell <= 2) { span = empty; columns = empty; rows = 2; }
    else if (perCell <= 4) { span = empty; columns = empty * 2; rows = 2; }
    const layout = `${span}|${columns}|${rows}`;
    if (block.dataset.layout === layout) return;
    block.dataset.layout = layout;
    block.style.gridColumn = `span ${span}`;
    block.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    block.style.gridTemplateRows = rows ? `repeat(${rows}, minmax(0, 1fr))` : "";
    block.style.gridAutoFlow = rows ? "column" : "row";
  }

  // ---------- Målrettede opdateringer ----------

  _dirtyAll() {
    (this._config.rooms || []).forEach((_, index) => this._dirty.add(index));
    this._dirty.add("summary");
    this._schedule();
  }

  _schedule() {
    if (!this._raf) this._raf = requestAnimationFrame(() => this._flush());
  }

  _flush() {
    this._raf = 0;
    if (!this._built || !this._hass) { this._dirty.clear(); return; }
    const models = (this._config.rooms || []).map((room) => this._roomModel(room));
    for (const key of this._dirty) {
      if (key === "summary") this._renderSummary(models);
      else if (models[key]) this._renderRoom(key, models[key]);
    }
    this._dirty.clear();
  }

  _renderRoom(index, model) {
    const refs = this._refs[index];
    if (!refs) return;
    const room = this._config.rooms[index];
    const view = [model.accent, model.status, model.current, model.target, model.humidity, model.valve, model.feels, model.batteryMin, model.windowOpen, model.acActive, model.acActive ? this._acMiniLabel(model) : "", model.heating, model.air?.tone, model.air?.label, model.air?.text, this._statsRevision, Math.floor(Date.now() / 600000)].join("|");
    if (refs.view === view) return;
    refs.view = view;
    if (refs.kind === "zone") this._renderZone(room, refs, model);
    else if (refs.kind === "sensor") this._renderTile(room, refs, model);
    else this._renderOutdoor(room, refs, model);
    this._scheduleMetricFit();
  }

  _scheduleMetricFit() {
    cancelAnimationFrame(this._metricFitRaf);
    this._metricFitRaf = requestAnimationFrame(() => this._fitMetrics());
  }

  // Text that does not fit a small metric box scrolls back and forth instead of
  // ending in "…". Only direct children are touched, so the track is never wrapped twice.
  _fitMetrics() {
    this.shadowRoot?.querySelectorAll(".metric > strong, .metric > span").forEach((el) => {
      let track = el.firstElementChild;
      if (!track?.classList.contains("mq-track") || el.childNodes.length !== 1) {
        const text = el.textContent;
        track = document.createElement("span");
        track.className = "mq-track";
        track.textContent = text;
        el.replaceChildren(track);
      }
      const available = el.clientWidth;
      const distance = Math.ceil(track.scrollWidth - available);
      const scroll = available > 0 && distance > 1;
      el.classList.toggle("mq", scroll);
      if (scroll) {
        el.style.setProperty("--mq-dist", `${distance}px`);
        el.style.setProperty("--mq-dur", `${Math.max(6, 4 + distance / 12).toFixed(1)}s`);
      }
    });
  }

  _dialFraction(value) {
    const min = this._number(this._config.dial_min) ?? 14;
    const max = this._number(this._config.dial_max) ?? 30;
    return Math.min(1, Math.max(0, (value - min) / Math.max(max - min, 1)));
  }

  // The light slider takes the colour of the room's lit lights; several colours fade into each other (Claude AI,
  // 2026-10-19; user: "lys sliderern skal farves efter farven i rummet, hvis flere farver må den fade").
  _lightColors(l) {
    if (!l) return [];
    const ids = Array.isArray(l.attributes?.entity_id) ? l.attributes.entity_id : [l.entity_id];
    const out = [];
    for (const id of ids) {
      const s = this._hass?.states?.[id]; const c = s?.state === "on" ? s.attributes?.rgb_color : null;
      if (!Array.isArray(c) || c.length < 3) continue;
      if (out.some((x) => Math.abs(x[0] - c[0]) + Math.abs(x[1] - c[1]) + Math.abs(x[2] - c[2]) < 60)) continue;
      out.push(c.slice(0, 3).map((v) => Math.round(v))); if (out.length >= 4) break;
    }
    if (!out.length && l.state === "on" && Array.isArray(l.attributes?.rgb_color)) out.push(l.attributes.rgb_color.slice(0, 3).map((v) => Math.round(v)));
    return out;
  }
  _lightVars(l, on, pct) {
    const cols = on ? this._lightColors(l) : [];
    if (!cols.length) return `--lv:${on ? pct : 0}%`;
    const stops = cols.length === 1 ? [`rgba(${cols[0]},.18)`, `rgba(${cols[0]},.45)`] : cols.map((c, i) => `rgba(${c},${(.22 + (.23 * i) / (cols.length - 1)).toFixed(2)})`);
    return `--lv:${pct}%;--lc:${cols[cols.length - 1].join(",")};--lfill:linear-gradient(90deg,${stops.join(",")})`;
  }

  // The battery icon follows the level: full, 90 … 10, empty (Claude AI, 2026-10-19; user: "Batteri ikoner skal da følge
  // batteri niveau").
  _batteryIcon(icon, pct) {
    if (!icon) return;
    const name = !Number.isFinite(pct) ? "mdi:battery-unknown" : pct >= 95 ? "mdi:battery" : pct < 5 ? "mdi:battery-outline" : `mdi:battery-${Math.max(10, Math.floor(pct / 10) * 10)}`;
    if (icon.getAttribute("icon") !== name) icon.setAttribute("icon", name);
  }

  _metric(node, text, missing, low = false) {
    if (!node) return;
    this._setText(node.querySelector("strong"), text);
    node.classList.toggle("na", missing);
    node.classList.toggle("low", low);
  }

  // Luftkvalitet på rumkortet: niveau i farve og det målte tal ved siden af.
  _renderAir(node, air) {
    if (!node || !air?.configured) return;
    const color = air.offline ? "var(--rc-muted)" : AIR_COLORS[air.tone];
    node.style.setProperty("--aq", color);
    node.classList.toggle("na", !!air.offline);
    const detail = air.offline ? "" : air.co2 !== undefined ? `${this._format(air.co2, 0)} ppm` : air.pm25 !== undefined ? `PM2,5 ${this._format(air.pm25, 0)}` : "";
    if (node.classList.contains("metric")) this._setText(node.querySelector("strong"), air.offline ? "Offline" : `${air.label}${detail ? ` · ${detail}` : ""}`);
    else {
      this._setText(node.querySelector("b"), air.offline ? "Luftmåler offline" : `${air.label} luft`);
      this._setText(node.querySelector("span"), detail);
    }
    node.title = air.offline ? "Luftkvalitetsmåleren svarer ikke" : `Luftkvalitet: ${air.label}${detail ? ` (${detail})` : ""}`;
  }

  _renderZone(room, refs, model) {
    // has-room belongs to _paintRoomInfo; keep it, or the room dock vanishes on every repaint.
    refs.host.className = `zone a-${model.accent}${model.heating && !model.acActive ? " is-heating" : ""}${model.acActive ? " is-ac" : ""}${refs.host.querySelector('[data-f="roominfo"]')?._h ? " has-room" : ""}`;
    this._setText(refs.status, model.status);
    this._setText(refs.temp, this._format(model.current));
    this._setText(refs.target, model.target === undefined ? "Intet mål" : `Mål ${this._format(model.target)}°`);
    const dash = `${(model.current === undefined ? 0 : this._dialFraction(model.current) * 100).toFixed(2)} 100`;
    refs.value.setAttribute("stroke-dasharray", dash);
    refs.halo.setAttribute("stroke-dasharray", dash);
    if (model.target === undefined) refs.tick.style.display = "none";
    else {
      const angle = DIAL.start + this._dialFraction(model.target) * DIAL.sweep;
      const [x1, y1] = polar(angle, DIAL.r - 8);
      const [x2, y2] = polar(angle, DIAL.r + 8);
      refs.tick.style.display = "";
      refs.tick.setAttribute("x1", x1.toFixed(2)); refs.tick.setAttribute("y1", y1.toFixed(2));
      refs.tick.setAttribute("x2", x2.toFixed(2)); refs.tick.setAttribute("y2", y2.toFixed(2));
    }
    this._metric(refs.metrics.humidity, model.humidity === undefined ? DASH : `${this._format(model.humidity, 0)} %`, model.humidity === undefined);
    this._metric(refs.metrics.valve, model.valve === undefined ? DASH : `${this._format(model.valve, 0)} %`, model.valve === undefined);
    this._metric(refs.metrics.feels, model.feels === undefined ? DASH : `${this._format(model.feels)}°`, model.feels === undefined);
    this._metric(refs.metrics.battery, model.batteryMin === undefined ? DASH : `${this._format(model.batteryMin, 0)} %`, model.batteryMin === undefined, model.batteryLow);
    this._batteryIcon(refs.metrics.battery?.querySelector("ha-icon"), model.batteryMin);
    this._renderAir(refs.metrics.air, model.air);
    refs.badges.window?.classList.toggle("show", model.windowOpen);
    refs.badges.battery?.classList.toggle("show", model.batteryLow);
    refs.badges.ac?.classList.toggle("on", model.acActive);
    const visualKind = model.acActive ? "ac" : "radiator";
    if (refs.visualKind !== visualKind) {
      refs.visual.innerHTML = model.acActive ? this._acMiniMarkup(model) : RADIATOR_MARKUP;
      refs.visualKind = visualKind;
    } else if (model.acActive) {
      this._setText(refs.visual.querySelector('[data-role="ac-unit-display"]'), this._acMiniLabel(model));
    }
    this._renderSpark(refs.spark, this._sparkPoints(room, model), model.target);
    refs.host.setAttribute("aria-label", `${room.name}: ${this._format(model.current)} grader, ${model.status}. Åbn detaljer`);
  }

  _renderTile(room, refs, model) {
    refs.host.className = `tile a-${model.accent}`;
    this._setText(refs.temp, this._format(model.current));
    const parts = [];
    if (model.humidity !== undefined) parts.push(`Fugt ${this._format(model.humidity, 0)} %`);
    if (model.feels !== undefined) parts.push(`Føles ${this._format(model.feels)}°`);
    this._setText(refs.meta, parts.join(" · ") || model.status);
    this._renderAir(refs.air, model.air);
    refs.host.querySelector(".t-top b")?.setAttribute("title", model.status);
    this._renderSpark(refs.spark, this._sparkPoints(room, model), undefined);
    refs.host.setAttribute("aria-label", `${room.name}: ${this._format(model.current)} grader, ${model.status}. Åbn detaljer`);
  }

  _renderOutdoor(room, refs, model) {
    this._setText(refs.temp, this._format(model.current));
    const outdoorFraction = model.current === undefined ? 0 : Math.min(1, Math.max(0, (model.current + 20) / 60));
    refs.value.setAttribute("stroke-dasharray", `${(outdoorFraction * 100).toFixed(2)} 100`);
    this._setText(refs.feels, model.feels === undefined ? DASH : `${this._format(model.feels)}°`);
    this._setText(refs.humidity, model.humidity === undefined ? DASH : `${this._format(model.humidity, 0)} %`);
    const points = this._sparkPoints(room, model);
    const lows = points.map((point) => point.min ?? point.v);
    const highs = points.map((point) => point.max ?? point.v);
    this._setText(refs.day, points.length > 1 ? `${this._format(Math.min(...lows))}° – ${this._format(Math.max(...highs))}°` : DASH);
    this._renderSpark(refs.spark, points, undefined);
    refs.host.setAttribute("aria-label", `${room.name}: ${this._format(model.current)} grader. Åbn detaljer`);
  }

  _renderSpark(spark, points, target) {
    if (!spark) return;
    spark.data = points;
    if (points.length < 2) {
      spark.wrap.classList.add("empty");
      spark.scale = undefined;
      this._setText(spark.range, DASH);
      return;
    }
    spark.wrap.classList.remove("empty");
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    const values = points.map((point) => point.v);
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    const showTarget = target !== undefined && target > lo - 1.5 && target < hi + 1.5;
    if (showTarget) { lo = Math.min(lo, target); hi = Math.max(hi, target); }
    const span = Math.max(hi - lo, 1.2);
    const middle = (hi + lo) / 2;
    lo = middle - span * 0.62;
    hi = middle + span * 0.62;
    const x = (time) => ((time - t0) / Math.max(t1 - t0, 1)) * SPARK_W;
    const y = (value) => SPARK_H - ((value - lo) / (hi - lo)) * SPARK_H;
    // Smoother curve on the room tiles (user, 2026-11-25: "ikke så savtakket"): sensors now report every few
    // minutes, so the raw points are averaged into ~48 time buckets and then over 3 neighbours before drawing.
    const buckets = 48, step = Math.max(t1 - t0, 1) / buckets, sums = [];
    for (const point of points) {
      const i = Math.min(buckets - 1, Math.floor((point.t - t0) / step));
      if (!sums[i]) sums[i] = { t: 0, v: 0, n: 0 };
      sums[i].t += point.t;
      sums[i].v += point.v;
      sums[i].n += 1;
    }
    const coarse = sums.filter(Boolean).map((b) => ({ t: b.t / b.n, v: b.v / b.n }));
    const smooth = coarse.map((p, i) => { const a = coarse[Math.max(0, i - 1)], c = coarse[Math.min(coarse.length - 1, i + 1)]; return { t: p.t, v: (a.v + 2 * p.v + c.v) / 4 }; });
    const drawn = smooth.length >= 2 ? smooth : points;
    const line = smoothPath(drawn.map((point) => [x(point.t), y(point.v)]));
    spark.line.setAttribute("d", line);
    spark.area.setAttribute("d", `${line}L${SPARK_W} ${SPARK_H}L0 ${SPARK_H}Z`);
    if (showTarget) {
      const ty = y(target).toFixed(1);
      spark.target.setAttribute("y1", ty);
      spark.target.setAttribute("y2", ty);
      spark.target.style.display = "";
    } else spark.target.style.display = "none";
    const last = points[points.length - 1];
    spark.dot.style.top = `${((y(last.v) / SPARK_H) * 100).toFixed(2)}%`;
    spark.scale = { t0, t1, lo, hi };
    if (spark.range) {
      const lows = points.map((point) => point.min ?? point.v);
      const highs = points.map((point) => point.max ?? point.v);
      this._setText(spark.range, `${this._format(Math.min(...lows))}° – ${this._format(Math.max(...highs))}°`);
    }
  }

  _renderSummary(models) {
    const summary = this._summary;
    if (!summary) return;
    const rooms = this._config.rooms || [];
    const entries = models.map((model, index) => ({ model, index, room: rooms[index] }));
    const indoor = entries.filter(({ model }) => model.kind !== "outdoor" && model.current !== undefined);
    const zones = entries.filter(({ model }) => model.kind === "zone");
    const heating = zones.filter(({ model }) => model.heating && !model.acActive);
    const open = entries.filter(({ model }) => model.windowOpen);
    const acUnits = new Map();
    entries.filter(({ room }) => room.ac?.climate).forEach(({ room, model }) => {
      const unit = acUnits.get(room.ac.climate) || { names: [], active: false, label: "" };
      unit.names.push(room.name);
      if (model.acActive) { unit.active = true; unit.label = model.ac.label; }
      acUnits.set(room.ac.climate, unit);
    });
    const acOn = [...acUnits.values()].filter((unit) => unit.active);
    const average = indoor.length ? indoor.reduce((sum, { model }) => sum + model.current, 0) / indoor.length : undefined;
    const targets = zones.map(({ model }) => model.target).filter((value) => value !== undefined);
    const demandEntity = this._entity(this._config.total_demand);
    const demand = this._number(demandEntity?.state);
    const dataProblem = this._entity(this._config.data_problem)?.state === "on";
    const view = JSON.stringify([indoor.map(({ model, index }) => [index, model.current, model.accent]), heating.map(({ index }) => index), open.map(({ index }) => index), acOn.map((unit) => unit.names.join()), targets, demand, dataProblem, zones.length]);
    if (summary.view === view) return;
    summary.view = view;
    const names = (list) => list.map(({ room }) => room.name).join(", ");

    summary.flow?.classList.toggle("on", heating.length > 0);
    this._setText(summary.flowText, heating.length ? `Leverer varme · ${heating.length} ${heating.length === 1 ? "zone" : "zoner"}` : "I hvile");
    this._setText(summary.avg, this._format(average));

    // Temperaturspredning: ét punkt pr. rum på fælles akse, målområdet som grønt bånd.
    const values = indoor.map(({ model }) => model.current);
    if (values.length) {
      let lo = Math.floor(Math.min(...values, ...targets) - 0.6);
      let hi = Math.ceil(Math.max(...values, ...targets) + 0.6);
      if (hi - lo < 4) { const pad = (4 - (hi - lo)) / 2; lo -= pad; hi += pad; }
      const pos = (value) => ((value - lo) / (hi - lo)) * 100;
      if (targets.length) {
        const bandLo = Math.min(...targets) - 0.4;
        const bandHi = Math.max(...targets) + 0.7;
        summary.band.style.display = "";
        summary.band.style.left = `${pos(bandLo).toFixed(2)}%`;
        summary.band.style.width = `${Math.max(pos(bandHi) - pos(bandLo), 1).toFixed(2)}%`;
      } else summary.band.style.display = "none";
      const byIndex = new Map(indoor.map((entry) => [entry.index, entry]));
      const lanes = [-1e9, -1e9];
      const placed = summary.dots
        .map((dot) => ({ dot, entry: byIndex.get(dot.index) }))
        .sort((a, b) => (a.entry?.model.current ?? 1e9) - (b.entry?.model.current ?? 1e9));
      for (const { dot, entry } of placed) {
        if (!entry) { dot.el.hidden = true; continue; }
        const left = pos(entry.model.current);
        const lane = left - lanes[0] >= 3.2 ? 0 : left - lanes[1] >= 3.2 ? 1 : (lanes[0] <= lanes[1] ? 0 : 1);
        lanes[lane] = left;
        dot.el.hidden = false;
        dot.el.className = `spread-dot a-${entry.model.accent}`;
        dot.el.style.left = `${left.toFixed(2)}%`;
        dot.el.style.top = lane ? "20px" : "4px";
        dot.el.title = `${entry.room.name}: ${this._format(entry.model.current)}°`;
      }
      const coldest = indoor.reduce((a, b) => (b.model.current < a.model.current ? b : a));
      const warmest = indoor.reduce((a, b) => (b.model.current > a.model.current ? b : a));
      summary.coldest.innerHTML = `Koldest <b>${this._escape(coldest.room.name)} ${this._format(coldest.model.current)}°</b>`;
      summary.warmest.innerHTML = `Varmest <b>${this._escape(warmest.room.name)} ${this._format(warmest.model.current)}°</b>`;
    }

    const setStat = (stat, tone, value, sub) => {
      if (!stat) return;
      stat.el.className = `stat ${tone}`;
      this._setText(stat.value, value);
      this._setText(stat.sub, sub);
    };
    setStat(summary.heat, heating.length ? "hot" : "", `${heating.length} af ${zones.length}`, heating.length ? names(heating) : "Ingen zoner kalder på varme");
    setStat(summary.open, open.length ? "open" : "ok", String(open.length), open.length ? names(open) : "Alle vinduer og døre lukket");
    setStat(summary.ac, acOn.length ? "cool" : "", acOn.length ? `${acOn.length} kører` : "Slukket", acOn.length ? acOn.map((unit) => `${unit.names.join("/")} · ${unit.label.replace(" via AC", "").toLowerCase()}`).join(", ") : `${acUnits.size} ${acUnits.size === 1 ? "enhed" : "enheder"} klar`);
    if (demand !== undefined) {
      setStat(summary.demand, demand > 0 ? "hot" : "", demand >= 1000 ? `${this._format(demand / 1000, 1)} kW` : `${this._format(demand, 0)} W`, "Estimeret varmebehov i alt");
    } else {
      const under = zones.filter(({ model }) => model.tone === "cold").length;
      const over = zones.filter(({ model }) => model.tone === "warm").length;
      setStat(summary.demand, under + over ? "warn" : "ok", String(under + over), `${under} under · ${over} over mål`);
    }
    summary.notice?.classList.toggle("show", dataProblem);
  }

  // ---------- Hover på kurverne (én delegeret lytter) ----------

  // Hover: skiltet tegnes af den delte chart-hover inde i kurvens boks, så det ikke klippes af kortets kant.
  _sparkPoint(box, fraction) {
    const spark = box.closest(".spark-wrap")?._spark;
    if (!spark?.scale || spark.data.length < 2) return null;
    const { t0, t1, lo, hi } = spark.scale;
    const nearest = nearestPoint(spark.data, t0, t1, fraction);
    return {
      x: (nearest.t - t0) / Math.max(t1 - t0, 1),
      y: 1 - (nearest.v - lo) / Math.max(hi - lo, 0.001),
      color: "var(--room-color)",
      text: `${hoverTime(nearest.t, this._hass, { now: nearest.now })} · ${this._format(nearest.v)}°`,
    };
  }

  // ---------- AC-animation (delt med ha-ac-climate-card) ----------

  _acMiniLabel(state) {
    const climate = state.ac?.climate;
    const temp = climate?.attributes?.temperature ?? climate?.attributes?.current_temperature;
    return Number.isFinite(Number(temp)) ? `${Math.round(Number(temp))}°` : "AC";
  }

  _acMiniMarkup(state) {
    return `<div class="ac-mini" aria-hidden="true" style="--tone:var(--room-color)">${acUnitVisualMarkup(this._escape(this._acMiniLabel(state)), true)}</div>`;
  }

  // ---------- Rum-popup (uændret fra ha-radiator-overview-card v0.6.1) ----------
  _clampTarget(climate, value) {
    const min = this._number(climate?.attributes?.min_temp) ?? 5;
    const max = this._number(climate?.attributes?.max_temp) ?? 30;
    const step = this._number(climate?.attributes?.target_temp_step) ?? 0.5;
    return Math.min(max, Math.max(min, Math.round(value / step) * step));
  }

  async _setTarget(room, value) {
    const climate = this._entity(room?.climate);
    if (!room?.climate || !climate || !this._hass?.callService) return;
    const temperature = this._clampTarget(climate, value);
    await this._hass.callService("climate", "set_temperature", { entity_id: room.climate, temperature });
  }

  async _setHvac(room, hvacMode) {
    if (!room?.climate || !this._hass?.callService) return;
    await this._hass.callService("climate", "set_hvac_mode", { entity_id: room.climate, hvac_mode: hvacMode });
  }

  _openRoomPopup(index) {
    const room = this._config.rooms?.[index];
    if (!room) return;
    this._closeRoomPopup();
    this._popupRoomIndex = index;
    const backdrop = document.createElement("div");
    backdrop.className = "ha-radiator-room-popup";
    backdrop.style.cssText = "position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;padding:4px;background:rgba(5,9,15,.68);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)";
    const panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", `${room.name || "Rum"} varmestyring`);
    panel.tabIndex = -1;
    // Popuppen ruller selv, så indhold under skærmkanten (fx Optimering på en telefon) kan nås.
    panel.style.cssText = "position:relative;width:min(100%,900px);max-height:calc(100dvh - 8px);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;border-radius:24px;box-shadow:0 28px 80px rgba(0,0,0,.58);outline:none";
    const content = document.createElement("div");
    content.className = "room-popup-content";
    panel.appendChild(content);
    backdrop.appendChild(panel);
    backdrop.addEventListener("click", (event) => { if (event.target === backdrop) this._closeRoomPopup(); });
    // Popuppen ligger uden for Home Assistants app-element, så kortenes more-info-events sendes videre til appen.
    backdrop.addEventListener("hass-more-info", (event) => {
      const app = document.querySelector("home-assistant");
      if (!app) return;
      event.stopPropagation();
      app.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: event.detail }));
    });
    // Escape i Home Assistants egen dialog (fx more-info oven på popuppen) må ikke også lukke popuppen.
    this._escapeHandler = (event) => { if (event.key === "Escape" && !document.querySelector("home-assistant")?.contains(event.target)) this._closeRoomPopup(); };
    document.addEventListener("keydown", this._escapeHandler);
    this._bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.appendChild(backdrop);
    this._popupEl = backdrop;
    this._updateRoomPopup();
    panel.focus();
  }

  _closeRoomPopup() {
    this._popupEl?.remove();
    this._popupEl = undefined;
    this._popupRoomIndex = undefined;
    this._popupCards = [];
    if (this._bodyOverflow !== undefined) document.body.style.overflow = this._bodyOverflow;
    this._bodyOverflow = undefined;
    if (this._escapeHandler) document.removeEventListener("keydown", this._escapeHandler);
    this._escapeHandler = undefined;
  }

  _updateRoomPopup() {
    const content = this._popupEl?.querySelector(".room-popup-content");
    const room = this._config.rooms?.[this._popupRoomIndex];
    if (!content || !room) return;
    const state = this._roomState(room);
    const modes = Array.isArray(state.climate?.attributes?.hvac_modes) ? state.climate.attributes.hvac_modes : [];
    const target = state.target ?? state.current ?? 20;
    const batteryLow = state.batteries.some((value) => value <= 20);
    const acActive = !!state.ac?.active;
    const modeText = acActive ? state.ac.label : !state.climate ? "Måling" : state.off ? "Slukket" : state.heating ? "Varmer nu" : "Holder temperaturen";
    const tabs = [{ id: "temperature", label: "Temperatur" }];
    // Styring first and opened by default (user, 2026-10-17); added in front once known below.
    if (room.ac) tabs.push({ id: "ac", label: "AC" });
    if (room.optimization) tabs.push({ id: "optimization", label: "Optimering" });
    // Luftkvalitet has its own tab in Varme Center, so the room popup no longer repeats it (user, 2026-10-13).
    if (hasAir(room) && this._config.popup_air === true) tabs.push({ id: "air", label: "Luftkvalitet" });
    const hasControls = !!(room.controls && (room.controls.model || room.controls.light || room.controls.actions?.length || room.controls.alert));
    if (hasControls) tabs.unshift({ id: "controls", label: "Styring" });
    if (!content.dataset.ready) {
      content.dataset.ready = "true";
      // When AC is running it also switches the radiator off, so lead with the
      // AC tab instead of a temperature panel showing a dead radiator.
      content.dataset.defaultTab = hasControls ? "controls" : acActive ? "ac" : "temperature";
      const defaultTab = content.dataset.defaultTab;
      content.innerHTML = `
      <style>
        *{box-sizing:border-box}.popup{--accent:var(--dashboard-accent,var(--info-color,#38bdf8));--hot:#ff8a3d;--cool:var(--state-cool-icon, var(--info-color, #58aaf8));--ok:var(--dashboard-success,var(--success-color,#5bc99a));--edge:var(--dashboard-border-neutral,var(--divider-color,rgba(255,255,255,.12)));position:relative;overflow:hidden;padding:22px;color:var(--primary-text-color);background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 10%,transparent),transparent 42%),var(--dashboard-card-bg,var(--surface,var(--ha-card-background,var(--card-background-color,#111820))));border:1px solid color-mix(in srgb,var(--accent) 22%,var(--edge));border-radius:24px;font-family:var(--paper-font-body1_-_font-family,inherit)}
        .glow{position:absolute;width:240px;height:240px;right:-110px;top:-120px;border-radius:50%;background:var(--accent);opacity:.13;filter:blur(34px);pointer-events:none}.popup.heating .glow{background:var(--hot)}.popup.ac-cool .glow{background:var(--cool)}.popup.ac-hot .glow{background:var(--hot)}.top{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.eyebrow{display:flex;align-items:center;gap:7px;color:var(--secondary-text-color);font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.dot{width:7px;height:7px;border-radius:50%;background:var(--ok);box-shadow:0 0 12px currentColor}.popup.heating .dot{background:var(--hot)}.popup.ac-cool .dot{background:var(--cool)}.popup.ac-hot .dot{background:var(--hot)}h2{margin:5px 0 0;font-size:25px;line-height:1.05;letter-spacing:-.03em}.close{min-width:42px;min-height:42px;border:1px solid var(--edge);border-radius:50%;background:rgba(0,0,0,.16);color:var(--primary-text-color);font-size:21px;cursor:pointer}.tabs{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:18px 0}.tab{min-height:42px;border:1px solid var(--edge);border-radius:13px;background:rgba(255,255,255,.035);color:var(--secondary-text-color);font:inherit;font-size:12px;font-weight:800;cursor:pointer}.tab.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent)}.panel[hidden]{display:none}.hero{position:relative;display:grid;grid-template-columns:1fr auto;align-items:center;gap:16px;margin:0 0 20px;padding:18px;border:1px solid color-mix(in srgb,var(--accent) 18%,var(--edge));border-left:calc(var(--dashboard-left-accent-width, 0) * 4px) solid var(--accent);border-radius:18px;background:rgba(255,255,255,.035)}.popup.heating .hero{border-left-color:var(--hot)}.current span,.target-label{display:block;color:var(--secondary-text-color);font-size:10px;font-weight:800;letter-spacing:.09em;text-transform:uppercase}.current strong{display:block;margin-top:3px;font-size:42px;line-height:1}.target{text-align:right}.target strong{display:block;margin-top:3px;font-size:24px}.adjust{display:grid;grid-template-columns:52px 1fr 52px;gap:9px;margin-bottom:12px}.adjust button,.preset,.mode,.details{min-height:46px;border:1px solid var(--edge);border-radius:14px;background:rgba(255,255,255,.045);color:var(--primary-text-color);font:inherit;font-weight:800;cursor:pointer}.adjust .value{display:flex;align-items:center;justify-content:center;border:1px solid color-mix(in srgb,var(--accent) 24%,var(--edge));border-radius:14px;background:color-mix(in srgb,var(--accent) 8%,transparent);font-size:18px;font-weight:800}.presets{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.preset.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:18px 0}.metric{min-width:0;padding:11px;border:1px solid var(--edge);border-radius:14px;background:rgba(0,0,0,.08)}.metric span{display:block;color:var(--secondary-text-color);font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.08em}.metric strong{display:block;overflow:hidden;margin-top:4px;font-size:13px;text-overflow:ellipsis;white-space:nowrap}.metric.warn strong{color:var(--error-color,#db4437)}.actions{display:grid;grid-template-columns:1fr 1fr;gap:9px}.mode.on{border-color:color-mix(in srgb,var(--hot) 42%,var(--edge));background:color-mix(in srgb,var(--hot) 12%,transparent)}.details{border-color:color-mix(in srgb,var(--accent) 28%,var(--edge));color:var(--accent)}.empty{padding:30px 18px;text-align:center;border:1px dashed var(--edge);border-radius:16px;color:var(--secondary-text-color)}button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}@media(max-width:440px){.popup{padding:17px}.metrics{grid-template-columns:repeat(2,1fr)}.presets{grid-template-columns:repeat(2,1fr)}.tab{font-size:10px}}
        [data-card-host]{transform-origin:top center}.panel{min-height:0}@media(max-height:700px){.popup{padding:12px}.top h2{font-size:20px}.tabs{margin:8px 0}.tab{min-height:34px}[data-card-host]{zoom:.72}}@media(min-height:701px) and (max-height:820px){[data-card-host]{zoom:.86}}
      </style>
      <div class="popup"><div class="glow"></div><div class="top"><div><div class="eyebrow"><i class="dot"></i>Rumklima · <span data-value="mode-label"></span></div><h2>${this._escape(room.name)}</h2></div><button class="close" aria-label="Luk popup">×</button></div>
        ${tabs.length > 1 ? `<nav class="tabs" aria-label="Indhold for rummet" style="grid-template-columns:repeat(${tabs.length},1fr)">${tabs.map((tab) => `<button class="tab${tab.id === defaultTab ? " active" : ""}" data-tab="${tab.id}">${tab.label}</button>`).join("")}</nav>` : ""}
        ${tabs.map((tab) => `<section class="panel" data-panel="${tab.id}"${tab.id === defaultTab ? "" : " hidden"}><div data-card-host="${tab.id}"></div></section>`).join("")}
      </div>`;
      content.querySelector(".close")?.addEventListener("click", () => this._closeRoomPopup());
      content.querySelectorAll("[data-delta]").forEach((button) => button.addEventListener("click", () => {
        const latest = this._roomState(room);
        this._setTarget(room, (latest.target ?? latest.current ?? 20) + Number(button.dataset.delta));
      }));
      content.querySelectorAll("[data-target]").forEach((button) => button.addEventListener("click", () => this._setTarget(room, Number(button.dataset.target))));
      content.querySelectorAll("[data-mode]").forEach((button) => button.addEventListener("click", () => this._setHvac(room, button.dataset.mode)));
      content.querySelector(".details")?.addEventListener("click", () => this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles:true, composed:true, detail:{ entityId:room.climate } })));
      content.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => this._selectPopupTab(button.dataset.tab)));
      this._mountPopupCards(content, room);
    }
    const setText = (name, value) => { const node = content.querySelector(`[data-value="${name}"]`); if (node && node.textContent !== value) node.textContent = value; };
    const popup = content.querySelector(".popup");
    popup?.classList.toggle("heating", state.heating && !acActive);
    popup?.classList.toggle("ac-cool", acActive && state.ac.tone === "cool");
    popup?.classList.toggle("ac-hot", acActive && state.ac.tone === "hot");
    setText("mode-label", modeText); setText("mode", modeText);
    setText("current", `${this._format(state.current)}°`); setText("target", `${this._format(state.target)}°`); setText("target-control", `${this._format(target)} °C`);
    setText("humidity", `${this._format(state.humidity,0)}%`); setText("valve", `${this._format(state.valve,0)}%`); setText("window", state.windowOpen ? "Åben" : "Lukket");
    setText("delta", state.delta === undefined ? "—" : `${state.delta > 0 ? "+" : ""}${this._format(state.delta)}°`);
    setText("battery", state.batteries.length ? state.batteries.map((value)=>`${this._format(value,0)}%`).join(" · ") : "—");
    content.querySelector('[data-metric="window"]')?.classList.toggle("warn", state.windowOpen);
    content.querySelector('[data-metric="battery"]')?.classList.toggle("warn", batteryLow);
    content.querySelectorAll("[data-target]").forEach((button) => button.classList.toggle("active", Math.abs(target - Number(button.dataset.target)) < .1));
    content.querySelectorAll("[data-mode]").forEach((button) => { button.disabled = !modes.includes(button.dataset.mode); button.classList.toggle("on", button.dataset.mode === "heat" && !state.off); });
  }

  // ---------- room controls and room data (opt-in: room_controls_dashboard; Claude AI, 2026-10-13) ----------
  // The rooms get the whole Bubble pop-up of their room from that dashboard (a "Styring" tab in the popup) and the room
  // data of its "Alle rum" card (presence, light, media, scene) shown on the zone.
  async _loadControls() {
    if (!this._hass?.callWS) return;
    this._ctlLoaded = true;
    try {
      const lc = await this._hass.callWS({ type: "lovelace/config", url_path: this._config.room_controls_dashboard === "lovelace" ? null : this._config.room_controls_dashboard });
      let v3 = null; const pops = {}; const walk = (o) => { if (!o || typeof o !== "object") return; if (o.type === "custom:ha-home-room-overview-card-v3" && Array.isArray(o.rooms) && !v3) v3 = o.rooms; if (o.type === "custom:bubble-card" && o.card_type === "pop-up" && o.hash && Array.isArray(o.cards)) pops[o.hash] = o; Object.values(o).forEach(walk); }; walk(lc);
      if (!v3) return;
      this._ctlSource = { v3, pops };
      this._applyControls();
    } catch (e) { console.warn("HA Radiator Overview Card: room controls", e); this._ctlLoaded = false; }
  }
  // Kept apart from the config so a new setConfig (dashboard re-render) does not drop the room data again.
  _applyControls() {
    const src = this._ctlSource; if (!src || !this._config?.rooms) return;
    const key = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/(en|et)$/, "");
    this._config = { ...this._config, rooms: this._config.rooms.map((r) => {
      if (r.controls || r.outdoor) return r;
      const m = src.v3.find((x) => (r.climate && x.climate === r.climate) || (r.temperature && x.temperature === r.temperature) || key(x.name) === key(r.name));
      if (!m) return r;
      const pop = m.popup ? src.pops[m.popup] : Object.values(src.pops).find((x) => key(x.name) === key(r.name));
      const info = { presence: m.presence, light: m.light, status: m.status, alert: m.alert, actions: m.actions, opening: m.opening, co2: m.co2 };
      const ctl = { name: r.name, icon: r.icon, light: m.light, actions: m.actions, alert: m.alert, ...(pop ? this._popupControls(pop) : {}) };
      if (ctl.model?.profile) info.profile = ctl.model.profile;
      if (ctl.model) info.model = ctl.model;
      const has = ctl.model || ctl.light || ctl.actions?.length || ctl.alert;
      return { ...r, roomInfo: info, controls: has ? ctl : undefined };
    }) };
    this._roomInfoSig = ""; this._paintRoomInfo();
  }
  // What the room's pop-up on the rooms page controls: its Rumstatus model, the light profile buttons and the toggles.
  _popupControls(pop) {
    const found = []; const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk); found.push(o); Object.values(o).forEach(walk); }; walk(pop.cards);
    const model = found.find((o) => o.variables?.room_status_system)?.variables;
    const profiles = []; const profileIcons = {}; const toggles = [];
    for (const o of found) {
      if (o.type !== "custom:button-card" || !o.entity) continue;
      const tap = o.tap_action || {}; const svc = tap.perform_action || tap.service;
      const scene = /scene/.test(String(o.template || ""));
      if (svc === "input_select.select_option" && tap.data?.option !== undefined) { if (!profiles.some((p) => p.option === tap.data.option)) profiles.push({ option: tap.data.option, name: typeof o.name === "string" ? o.name : tap.data.option, icon: o.icon }); continue; }
      if (scene) { profileIcons[o.entity] = o.icon; continue; }
      if (typeof o.name !== "string" || o.name.includes("[[[") || !/^(automation|input_boolean|switch|script|scene|fan)\./.test(o.entity)) continue;
      if (model && [model.override].includes(o.entity)) continue;
      if (!toggles.some((t) => t.entity === o.entity)) toggles.push({ entity: o.entity, name: o.name, icon: typeof o.icon === "string" && !o.icon.includes("[[[") ? o.icon : undefined, desc: typeof o.label === "string" && !o.label.includes("[[[") ? o.label : undefined });
    }
    return { model, profiles, profileIcons, toggles };
  }
  _paintRoomInfo() {
    if (!this._built || !this._hass || !this._config?.rooms?.some((r) => r.roomInfo)) return;
    const st = (id) => (id ? this._hass.states[id] : undefined);
    const sig = JSON.stringify(this._config.rooms.map((r) => { const i = r.roomInfo; if (!i) return 0; return [st(i.presence)?.state, st(i.presence)?.last_changed, st(i.light)?.state, JSON.stringify(this._lightColors(st(i.light))), st(i.light)?.attributes?.brightness, ...(i.status || []).map((x) => [st(x.entity)?.state, st(x.entity)?.attributes?.media_title, st(x.entity)?.attributes?.app_name]), st(i.alert?.entity)?.state, st(i.opening)?.state, st(i.profile)?.state, st(i.model?.override)?.state, st(i.model?.timer)?.state, ...(i.actions || []).map((a) => st(a.entity)?.state)]; }));
    if (sig === this._roomInfoSig) return; this._roomInfoSig = sig;
    const ago = (t) => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t`; };
    this._config.rooms.forEach((r, i) => {
      const host = this.shadowRoot.querySelector(`.zone[data-room="${i}"] [data-f="roominfo"]`); if (!host) return;
      const info = r.roomInfo; const chips = [];
      if (info) {
        const p = st(info.presence); if (p) chips.push(p.state === "on" ? ["on", "mdi:motion-sensor", "Tilstede"] : ["", "mdi:motion-sensor-off", `Tomt ${ago(p.last_changed)}`]);
        const l = st(info.light); if (l) chips.push(l.state === "on" ? ["lit", "mdi:lightbulb-on", `Lys ${Math.round(((l.attributes?.brightness ?? 255) / 255) * 100)} %`] : ["", "mdi:lightbulb-outline", "Lys fra"]);
        (info.status || []).forEach((x) => { const s = st(x.entity); if (!s || !["on", "playing", "paused"].includes(s.state)) return;
          // Media say what plays (title or app), like the Alle rum cards.
          const what = x.kind === "media" ? (s.attributes?.media_title || s.attributes?.app_name || s.attributes?.source) : "";
          chips.push(["media", x.icon || (x.kind === "media" ? (s.state === "paused" ? "mdi:pause-circle-outline" : "mdi:play-circle-outline") : "mdi:power"), x.text || (what ? `${x.name || ""}${x.name ? " · " : ""}${what}` : `${x.name || s.attributes?.friendly_name} ${s.state === "playing" ? "spiller" : s.state === "paused" ? "pause" : "tændt"}`)]); });
        const a = st(info.alert?.entity); if (a?.state === "on") chips.push(["on", info.alert.icon || "mdi:star", info.alert.active || "Aktiv"]);
        const o = st(info.opening); if (o?.state === "on") chips.push(["warn", "mdi:window-open-variant", "Åbent"]);
        const pf = st(info.profile); if (pf && !["unknown", "unavailable"].includes(pf.state)) chips.push(["prof", "mdi:palette-outline", pf.state]);
        if (st(info.model?.override)?.state === "on" || st(info.model?.timer)?.state === "active") chips.push(["manual", "mdi:hand-back-right-outline", "Manuel"]);
        // Luftkvalitet has its own tab; only a real warning is repeated here.
        const c = Number(st(info.co2)?.state); if (!r.co2 && Number.isFinite(c) && c > 1200) chips.push(["warn", "mdi:molecule-co2", `Luft ud ${Math.round(c)} ppm`]);
      }
      // Quick buttons like the Alle rum cards: the light (tap toggles) and the room's actions; they act without opening the popup.
      const acts = [];
      if (info?.light && st(info.light)) { const l = st(info.light); const on = l.state === "on"; acts.push(`<button type="button" class="qa light ${on ? "on" : ""}" data-act="${this._escape(info.light)}" style="${this._lightVars(l, on, Math.round(((l.attributes?.brightness ?? 255) / 255) * 100))}"><i></i><ha-icon icon="${on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline"}"></ha-icon><span>${on ? `${Math.round(((l.attributes?.brightness ?? 255) / 255) * 100)} %` : "Lys"}</span></button>`); }
      (info?.actions || []).slice(0, 4).forEach((x) => { const s2 = st(x.entity); if (!s2) return; const on = ["on", "playing", "paused"].includes(s2.state); acts.push(`<button type="button" class="qa ${on ? "on" : ""}" data-act="${this._escape(x.entity)}" title="${this._escape(x.name || "")}"><ha-icon icon="${this._escape(x.icon || s2.attributes?.icon || "mdi:power")}"></ha-icon></button>`); });
      if (r.controls) acts.push(`<button type="button" class="qa more" data-ctl="${i}" title="Styring"><ha-icon icon="mdi:tune-variant"></ha-icon></button>`);
      const html = chips.map(([cls, ic, t]) => `<span class="rc ${cls}"><ha-icon icon="${this._escape(ic)}"></ha-icon>${this._escape(t)}</span>`).join("") + (acts.length ? `<div class="qrow">${acts.join("")}</div>` : "");
      if (host._h !== html) { host._h = html; host.innerHTML = html; }
      host.closest(".zone")?.classList.toggle("has-room", !!html);
    });
  }
  _selectPopupTab(selected) {
    const content = this._popupEl?.querySelector(".room-popup-content");
    content?.querySelectorAll("[data-tab]").forEach((button) => button.classList.toggle("active", button.dataset.tab === selected));
    content?.querySelectorAll("[data-panel]").forEach((panel) => { panel.hidden = panel.dataset.panel !== selected; });
  }

  async _mountPopupCards(content, room) {
    const definitions = {
      temperature: { type:"custom:ha-temperature-target-card", title:`Temperatur · ${room.name}`, hours:this._config.history_hours || 24, animation:this._config.animation, rooms:[{ name:room.name, icon:room.icon, temperature:room.temperature, climate:room.climate }] },
      ac: room.ac ? { type:"custom:ha-ac-climate-card", title:`AC · ${room.name}`, animation:this._config.animation, units:[room.ac] } : null,
      controls: room.controls ? { type:"custom:ha-room-control-card", ...room.controls } : null,
      air: hasAir(room) && this._config.popup_air === true ? { type:"custom:ha-air-quality-card", name:room.name, co2:room.co2, pm25:room.pm25, air_quality:room.air_quality, co2_warning:room.co2_warning, co2_critical:room.co2_critical, hours:this._config.history_hours || 24, animation:this._config.animation } : null,
      optimization: room.optimization ? { type:"custom:ha-heating-diagnostics-card", title:`Optimering · ${room.name}`, animation:this._config.animation, learning_hours:this._config.learning_hours || 48, total_demand:this._config.total_demand, data_problem:this._config.data_problem, rooms:[room.optimization] } : null,
    };
    try {
      const helpers = await window.loadCardHelpers();
      if (!this._popupEl || this._config.rooms?.[this._popupRoomIndex] !== room) return;
      for (const [key, definition] of Object.entries(definitions)) {
        const host = content.querySelector(`[data-card-host="${key}"]`);
        if (!host) continue;
        if (!definition) { host.innerHTML = `<div class="empty">${key === "ac" ? "Ingen AC er tilknyttet dette rum" : "Ingen optimeringsdata er tilknyttet dette rum"}</div>`; continue; }
        const card = helpers.createCardElement(definition);
        card.hass = this._hass;
        host.replaceChildren(card);
        this._popupCards.push(card);
      }
    } catch (error) {
      console.warn("HA Radiator Overview Card: popup cards could not be mounted", error);
    }
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, HARadiatorOverviewCardV2);
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === TAG)) {
  window.customCards.push({ type: TAG, name: "HA Radiator Overview Card v2", description: "Rumklima-overblik med termostat-skiver, 24-timers kurver og AC-animation", preview: true });
}
console.info(`%c HA RADIATOR OVERVIEW CARD V2 %c v${VERSION} `, "color:white;background:#ef7d32;font-weight:700", "color:#ef7d32;background:#161b22");
