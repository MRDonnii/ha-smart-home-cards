import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Flame, Power, Snowflake } from "./icons";
import { type AfterheatModel } from "./afterheatmodel";
import { AFTERHEAT_LEVEL_MAX, controllerChip, formatValvePercent, levelLabel, levelPercent, shellyDrives, valveDetails, valveHeadline, valveLegend, valveSubline, wantedLabel, type AfterheatLevel, type ValveView } from "./afterheatlevel";
import { AFTERHEAT_MAX as MAX, AFTERHEAT_MIN as MIN, FROST_LOCK_NOTE, NO_FROST_LOCK, allowedWhileLocked, canStepDown, clampSetpoint, frostRefusal, snap, stepDown, stepUp, type AfterheatValue, type FrostLock } from "./frostlock";

// Thermostat-style control for the HAC1 afterheat setpoint. The value is only
// a local draft here; nothing is sent until the user confirms the change.
export type { AfterheatValue } from "./frostlock";

const START = 135; // degrees, 0 = right, clockwise; the scale opens at the bottom
const SWEEP = 270;
const CX = 100, CY = 100, R = 78;

function point(angle: number, radius = R) {
  const rad = (angle * Math.PI) / 180;
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)] as const;
}
function arc(from: number, to: number, radius = R) {
  const [x1, y1] = point(from, radius);
  const [x2, y2] = point(to, radius);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
const angleOf = (value: number) => START + ((value - MIN) / (MAX - MIN)) * SWEEP;

function fmt(value: number | null, digits = 1) {
  return value === null ? "—" : `${value.toLocaleString("da-DK", { minimumFractionDigits: digits, maximumFractionDigits: digits })} °C`;
}

export interface AfterheatThermostatProps {
  value: AfterheatValue;
  onChange: (value: AfterheatValue) => void;
  /** Setpoint step in °C (0.5 with integration 0.9.0-beta.24+). */
  step?: number;
  heating: boolean;
  lockout: boolean;
  cutoff: number;
  outdoor: number | null;
  airBefore: number | null;
  airAfter: number | null;
  /** What HAC1 reports back, e.g. "20 °C" or "OFF". */
  registered: string;
  /** The last value switched off from, restored by the power button. */
  lastOn?: number;
  /** The saved setpoint; a different value is an unconfirmed draft. */
  current: AfterheatValue;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** Readings without an entity behind them are left out: T2 before the coil (and so the lift) and HAC1's readback. */
  showBefore?: boolean;
  showRegistered?: boolean;
  /** Frost lock from the Pi: no "off" and nothing below `floor` while it freezes. */
  frostLock?: FrostLock;
  /** HAC1 output level and the Pi controller's reason; left out with older integrations. */
  level?: AfterheatLevel | null;
  /** Exact valve opening in % (one decimal), shown as "Ventil 13,4 %"; null/undefined leaves it out. */
  valve?: number | null;
  /** Who drives the valve and its opening (newer integrations); a null controller keeps the old "Ventil x %" block. */
  valveView?: ValveView | null;
  /** Is the afterheat control model learning? Null hides the line. */
  model?: AfterheatModel | null;
}

const at = (value: number, top: number) => `${Math.min(100, Math.max(0, (value / top) * 100))}%`;

/**
 * The valve opening as one big sentence with a bar. The Shelly bar is zoomed
 * (0-30 % etc.), so 11-16 % can be read; "af 100 %" keeps the zoom honest.
 * While the Shelly pulses, the hatched band shows the two openings it switches
 * between and the dot where it is right now.
 */
export function ValveGauge({ view }: { view: ValveView }) {
  const { controller, effective, actual, pulse, zTop } = view;
  const headline = valveHeadline(view);
  const subline = valveSubline(view);
  const legend = valveLegend(view);
  const details = valveDetails(view);
  const { takeover } = view;
  const tickStep = zTop <= 30 ? 5 : 10;
  const labelStep = zTop <= 50 ? 10 : zTop === 100 ? 25 : 20;
  const ticks = Array.from({ length: Math.floor(zTop / tickStep) - 1 }, (_, i) => (i + 1) * tickStep);
  const labels = Array.from({ length: Math.floor(zTop / labelStep) }, (_, i) => i * labelStep).filter(v => v < zTop);
  return <div className={`valve-gauge is-${controller}${pulse ? " is-pulse" : ""}${takeover ? " is-takeover" : ""}`} role="group" aria-label="Ventilåbning">
    <div className="valve-gauge-head"><span>Ventilåbning</span><b className="valve-chip"><i aria-hidden="true"/>{controllerChip(view)}</b></div>
    {takeover && <div className={`valve-takeover is-${takeover.kind}`} role="status">
      <b aria-hidden="true">!</b><span><strong>{takeover.text}</strong>{takeover.note && <em>{takeover.note}</em>}</span>
    </div>}
    <strong className="valve-gauge-headline">{headline}</strong>
    {subline && <p className="valve-gauge-sub">{subline}</p>}
    <div className="valve-gauge-bar" role="meter" aria-label="Ventilåbning i procent" aria-valuemin={0} aria-valuemax={zTop}
      aria-valuenow={effective ?? undefined} aria-valuetext={headline}>
      {ticks.map(tick => <i key={tick} className="valve-gauge-tick" style={{ left: at(tick, zTop) }}/>)}
      {pulse && <span className="valve-gauge-band" style={{ left: at(pulse.low, zTop), width: `calc(${at(pulse.high, zTop)} - ${at(pulse.low, zTop)})` }}/>}
      {effective !== null && <span className="valve-gauge-fill" style={{ width: at(effective, zTop) }}/>}
      {effective !== null && <span className="valve-gauge-marker" style={{ left: at(effective, zTop) }}/>}
      {pulse && actual !== null && <span className="valve-gauge-now" style={{ left: at(actual, zTop) }}/>}
    </div>
    <div className="valve-gauge-scale" aria-hidden="true">
      {labels.map(v => <span key={v} style={{ left: at(v, zTop) }}>{v} %</span>)}
      <span className="valve-gauge-top">{zTop} %{zTop < 100 && <em> af 100 %</em>}</span>
    </div>
    {legend && <p className="valve-gauge-legend">{legend.split(" · ").map((part, i) => <span key={i}>{i > 0 && " · "}<b className={`valve-gauge-glyph g${i}`}>{part.slice(0, 1)}</b>{part.slice(1)}</span>)}</p>}
    {details && details.length > 0 && <dl className="valve-details" aria-label="Det gør Shelly'en lige nu">
      {details.map(row => <div key={row.label} className={row.tone ? `is-${row.tone}` : undefined}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
    </dl>}
  </div>;
}

/** "Trin N/10" with a bar, the controller's wanted level as a marker, and its reason. */
export function AfterheatLevelBar({ info, valve = null, view = null }: { info: AfterheatLevel | null; valve?: number | null; view?: ValveView | null }) {
  const wanted = info ? wantedLabel(info) : null;
  if (view && view.controller !== null) {
    // HAC1's level, wanted level and reason are only shown while HAC1 really drives the valve.
    const hac1 = view.controller === "hac1";
    return <div className="thermostat-level has-gauge">
      <ValveGauge view={view}/>
      {hac1 && info && <>
        {info.level !== null && <>
          <div className="thermostat-level-head"><strong>{levelLabel(info)}</strong>{wanted && <em>{wanted}</em>}</div>
          <div className="thermostat-level-bar" role="meter" aria-label="HAC1-trin" aria-valuemin={0} aria-valuemax={AFTERHEAT_LEVEL_MAX}
            aria-valuenow={info.level} aria-valuetext={wanted ? `${levelLabel(info)}, ${wanted}` : levelLabel(info)}>
            {Array.from({ length: AFTERHEAT_LEVEL_MAX }, (_, i) => <i key={i} className={info.level !== null && i < info.level ? "lit" : undefined}/>)}
            {info.wanted !== null && <b className="thermostat-level-marker" style={{ left: `${levelPercent(info.wanted)}%` }}/>}
          </div>
        </>}
        {info.reason && <p className="thermostat-level-reason">{info.reason}</p>}
      </>}
    </div>;
  }
  return <div className="thermostat-level">
    {valve !== null && <div className="thermostat-valve" role="status" aria-label={`Ventilåbning ${formatValvePercent(valve)} procent`}>
      <span>Ventil</span><strong>{formatValvePercent(valve)} %</strong>
      <div className="thermostat-valve-bar" aria-hidden="true"><i style={{ width: `${valve}%` }}/></div>
    </div>}
    {info && <>
    {/* A stale level is null: the controller has fallen back, so its wanted level means nothing either. */}
    {info.level !== null && <>
      <div className="thermostat-level-head"><strong>{levelLabel(info)}</strong>{wanted && <em>{wanted}</em>}</div>
      <div className="thermostat-level-bar" role="meter" aria-label="HAC1-trin" aria-valuemin={0} aria-valuemax={AFTERHEAT_LEVEL_MAX}
        aria-valuenow={info.level} aria-valuetext={wanted ? `${levelLabel(info)}, ${wanted}` : levelLabel(info)}>
        {Array.from({ length: AFTERHEAT_LEVEL_MAX }, (_, i) => <i key={i} className={info.level !== null && i < info.level ? "lit" : undefined}/>)}
        {info.wanted !== null && <b className="thermostat-level-marker" style={{ left: `${levelPercent(info.wanted)}%` }}/>}
      </div>
    </>}
    {info.reason && <p className="thermostat-level-reason">{info.reason}</p>}
    </>}
  </div>;
}

/** One compact line: state word + plain text, and a thin bar only while learning. */
export function AfterheatModelLine({ model }: { model: AfterheatModel }) {
  return <div className={`thermostat-model is-${model.state}`} role="status">
    <p className="thermostat-model-text"><strong>{model.word}</strong> {model.text}</p>
    {model.progress !== null && <div className="thermostat-model-bar" role="progressbar" aria-label="Styringen lærer anlægget at kende"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={model.progress}><i style={{ width: `${model.progress}%` }}/></div>}
  </div>;
}

export function AfterheatThermostat({ value, onChange, heating, lockout, cutoff, outdoor, airBefore, airAfter, registered, lastOn = 20, current, onConfirm, onCancel, busy = false, showBefore = true, showRegistered = true, frostLock = NO_FROST_LOCK, level = null, valve: valveProp = null, valveView = null, step = 1, model = null }: AfterheatThermostatProps) {
  // A view without a controller comes from an older integration: show exactly the old block.
  const gauge = valveView && valveView.controller !== null ? valveView : null;
  const valve = valveView && !gauge ? valveView.actual : valveProp;
  const shelly = shellyDrives(gauge);
  const locked = frostLock.locked;
  const floor = locked ? frostLock.floor : MIN;
  const pending = value !== current;
  // A draft made before the lock engaged cannot be confirmed while it freezes.
  const confirmable = allowedWhileLocked(value, frostLock);
  const label = (v: AfterheatValue) => v === "off" ? "OFF" : `${v} °C`;
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const off = value === "off";
  const tone = off ? "off" : lockout ? "lockout" : heating ? "heating" : "idle";
  const status = off ? "Slukket" : lockout ? "Sommerstop" : heating ? "Varmer" : "Klar";

  const valueFromPointer = (event: ReactPointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 200 - CX;
    const y = ((event.clientY - box.top) / box.height) * 200 - CY;
    let angle = (Math.atan2(y, x) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    let offset = angle - START;
    if (offset < 0) offset += 360;
    // The gap at the bottom snaps to the nearest end.
    if (offset > SWEEP) offset = offset - SWEEP < (360 - SWEEP) / 2 ? SWEEP : 0;
    return clampSetpoint(snap(MIN + (offset / SWEEP) * (MAX - MIN), step), frostLock);
  };
  const pick = (event: ReactPointerEvent) => {
    const next = valueFromPointer(event);
    if (next !== null && next !== value) onChange(next);
  };

  const ticks = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i);
  const knob = off ? null : point(angleOf(value));

  return <div className={`afterheat-thermostat tone-${tone}${gauge || level || valve != null ? " has-level" : ""}`}>
    <div className="thermostat-dial">
      <svg ref={svgRef} viewBox="0 0 200 200" role="slider" aria-label="Eftervarme setpunkt" aria-valuemin={floor} aria-valuemax={MAX}
        aria-valuenow={off ? undefined : value} aria-valuetext={off ? "Slukket" : `${value.toLocaleString("da-DK")} grader`} tabIndex={0}
        onKeyDown={event => {
          if (event.key === "ArrowUp" || event.key === "ArrowRight") { event.preventDefault(); onChange(stepUp(value, frostLock, step)); }
          if (event.key === "ArrowDown" || event.key === "ArrowLeft") { event.preventDefault(); if (canStepDown(value, frostLock)) onChange(stepDown(value, frostLock, step)); }
        }}
        onPointerDown={event => { dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); pick(event); }}
        onPointerMove={event => { if (dragging.current) pick(event); }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}>
        <defs>
          <linearGradient id="thermostatHeat" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stopColor="#ffb057"/><stop offset="1" stopColor="#ff6a3d"/></linearGradient>
          <linearGradient id="thermostatIdle" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stopColor="#58b9ff"/><stop offset="1" stopColor="#7de0c4"/></linearGradient>
          <filter id="thermostatGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
        </defs>
        {ticks.map(tick => {
          const angle = angleOf(tick);
          const major = tick % 5 === 0;
          const [x1, y1] = point(angle, R + 11);
          const [x2, y2] = point(angle, R + (major ? 18 : 15));
          return <line key={tick} className={`thermostat-tick${major ? " major" : ""}${!off && tick <= value ? " lit" : ""}`} x1={x1} y1={y1} x2={x2} y2={y2}/>;
        })}
        {[10, 20, 30].map(label => { const [x, y] = point(angleOf(label), R + 27); return <text key={label} className="thermostat-scale" x={x} y={y + 3} textAnchor="middle">{label}</text>; })}
        <path className="thermostat-track" d={arc(START, START + SWEEP)}/>
        {!off && <>
          {tone === "heating" && <path className="thermostat-glow" d={arc(START, angleOf(value))} filter="url(#thermostatGlow)"/>}
          <path className="thermostat-value" d={arc(START, Math.max(START + 0.5, angleOf(value)))} stroke={tone === "heating" ? "url(#thermostatHeat)" : tone === "lockout" ? "#b88a52" : "url(#thermostatIdle)"}/>
        </>}
        {knob && <circle className="thermostat-knob" cx={knob[0]} cy={knob[1]} r="9"/>}
      </svg>
      <div className="thermostat-center" aria-hidden="true">
        <span className="thermostat-state">{tone === "heating" ? <Flame size={13}/> : tone === "lockout" ? <Snowflake size={13}/> : null}{status}</span>
        <strong>{off ? "OFF" : <>{value.toLocaleString("da-DK")}<small>°C</small></>}</strong>
        <span className="thermostat-sub">Luft ind {fmt(airAfter)}</span>
      </div>
    </div>
    <div className="thermostat-side">
      <div className="thermostat-head"><span>Eftervarme</span><em>{shelly ? "Shelly · vandflade" : "HAC1 · vandflade"}</em></div>
      <div className="thermostat-readings">
        {showBefore && <div><small>Før flade</small><strong>{fmt(airBefore)}</strong></div>}
        <div><small>Efter flade</small><strong>{fmt(airAfter)}</strong></div>
        {showBefore && <div><small>Løft</small><strong>{airBefore === null || airAfter === null ? "—" : fmt(airAfter - airBefore)}</strong></div>}
        {showRegistered && !shelly && <div><small>I HAC1</small><strong>{registered}</strong></div>}
      </div>
      {locked && <p className="thermostat-note frost-lock-note" role="note"><Snowflake size={12}/> {FROST_LOCK_NOTE}{floor > MIN ? ` (mindst ${floor} °C)` : ""}.</p>}
      {lockout && !off && <p className="thermostat-note">Sommerstop: udetemperaturen er {fmt(outdoor)}. {shelly ? "Der varmes" : "HAC1 varmer"} først under {cutoff}{" "}°C ude.</p>}
      {model && <AfterheatModelLine model={model}/>}
      <div className="thermostat-actions">
        <button type="button" aria-label="Sænk eftervarme" disabled={!canStepDown(value, frostLock)} onClick={() => onChange(stepDown(value, frostLock, step))}>−</button>
        <button type="button" className={`thermostat-power${off ? "" : " on"}`} aria-pressed={!off} disabled={locked && !off} title={locked && !off ? FROST_LOCK_NOTE : undefined}
          onClick={() => onChange(off ? clampSetpoint(lastOn, frostLock) : locked ? value : "off")}><Power size={15}/>{off ? "Tænd" : "Sluk"}</button>
        <button type="button" aria-label="Hæv eftervarme" disabled={!off && value >= MAX} onClick={() => onChange(stepUp(value, frostLock, step))}>+</button>
      </div>
    </div>
    {(gauge || level || valve != null) && <AfterheatLevelBar info={level ?? null} valve={valve ?? null} view={gauge}/>}
    {pending && <div className="thermostat-confirm" role="alertdialog" aria-modal="true" aria-label="Bekræft ændring af eftervarme">
      <div className="thermostat-confirm-box">
        <span className="thermostat-confirm-title">Eftervarme</span>
        <div className="thermostat-confirm-values"><span>{label(current)}</span><em>→</em><strong>{label(value)}</strong></div>
        <div className="thermostat-confirm-adjust">
          <button type="button" aria-label="Sænk eftervarme" disabled={busy || !canStepDown(value, frostLock)} onClick={() => onChange(stepDown(value, frostLock, step))}>−</button>
          <button type="button" aria-label="Hæv eftervarme" disabled={busy || (!off && value >= MAX)} onClick={() => onChange(stepUp(value, frostLock, step))}>+</button>
        </div>
        {!confirmable && <p className="thermostat-note frost-lock-note" role="note">{frostRefusal(value, frostLock)}</p>}
        <div className="thermostat-confirm-actions">
          <button type="button" className="thermostat-cancel" disabled={busy} onClick={onCancel}>Fortryd</button>
          <button type="button" className="thermostat-ok" disabled={busy || !confirmable} onClick={onConfirm}>Bekræft</button>
        </div>
      </div>
    </div>}
  </div>;
}
