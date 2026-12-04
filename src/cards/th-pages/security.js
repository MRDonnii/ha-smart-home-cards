// th-security-card: alarm panel, lock, doors, freezers, printer ink and warnings. Alarm, lock, doors, freezers and
// printers come from the config; the "no solar data" warning uses the Huawei Solar integration's standard PV sensor
// (shared helper). Every block is optional; blocks without config are left out.
import { VBase } from './base.js';
import { vn, vesc, vh2, vi } from './util.js';
import { normalizeSecurityConfig } from './config.js';
import { SECURITY_CSS } from './security-styles.js';
import { onEnter, paint } from '../../shared/entry-anim.js';

const NOTHING = '<div class="t s6"><div class="hd">Sikkerhed</div><div style="font-size:13px;color:var(--mut)">Tilføj <b>alarm</b>, <b>lock</b> og <b>doors</b> i kortets konfiguration.</div></div>';
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const OFF = ['unavailable', 'unknown'];
/** Ink colours in display order: Danish name and bar colour. */
const INK = { black: ['Sort', '#d9dde3'], cyan: ['Cyan', '#22d3ee'], magenta: ['Magenta', '#e879f9'], yellow: ['Gul', '#facc15'] };
/** Alarm states: headline, short status word, colour. */
const ALARM = {
  disarmed: ['Alarmen er slået fra', 'Slået fra', 'var(--ice)'],
  armed_home: ['Alarmen er slået til', 'Til · hjemme', 'var(--emer)'], armed_away: ['Alarmen er slået til', 'Til · ude', 'var(--emer)'],
  armed_night: ['Alarmen er slået til', 'Til · nat', 'var(--emer)'], armed_vacation: ['Alarmen er slået til', 'Til · ferie', 'var(--emer)'],
  armed_custom_bypass: ['Alarmen er slået til', 'Til', 'var(--emer)'],
  arming: ['Alarmen slår til…', 'Slår til', 'var(--amber)'], disarming: ['Alarmen slår fra…', 'Slår fra', 'var(--amber)'],
  pending: ['Alarmen venter…', 'Venter', 'var(--amber)'], triggered: ['ALARMEN ER UDLØST', 'Udløst', 'var(--red)'],
};
const LOCK = { locked: ['Låst', 'var(--emer)'], unlocked: ['Ulåst', 'var(--coral)'], open: ['Står åben', 'var(--coral)'], opening: ['Åbner…', 'var(--amber)'],
  locking: ['Låser…', 'var(--amber)'], unlocking: ['Låser op…', 'var(--amber)'], jammed: ['Sidder fast!', 'var(--red)'] };

export class ThSecurityCard extends VBase {
  static normalize(c) { return normalizeSecurityConfig(c); }
  static get css() { return SECURITY_CSS; }
  static getStubConfig() { return { alarm: 'alarm_control_panel.home_alarm', lock: { entity: 'lock.front_door', name: 'Hoveddør' }, doors: [{ entity: 'binary_sensor.front_door', name: 'Hoveddør' }] }; }
  build() {
    const c = this._c, al = c.alarm, lk = c.lock, dr = c.doors.length, fz = c.freezers.length, pr = c.printers.length;
    const fzTitle = fz > 1 ? 'Frysere' : 'Fryser';
    this.$('g').innerHTML = `${al ? `
      <div class="t${lk ? ' s8' : ''} hero" id="alarm"><div class="aur"><i></i><i></i></div>
        <div class="htop"><div class="kick">${al.name ? `${vesc(al.name)} alarm` : 'Alarm'}</div><span class="chip" id="achip"></span></div>
        <div class="hmain"><div class="sh" id="shi"></div><div class="hx"><div class="st" id="ast">–</div><div class="sub" id="asub"></div></div></div>
        <div class="arm" id="arm">
          <button data-a="disarm"><span class="bi">${vi('shieldOff', 22)}</span><b>Fra</b><small>Slå alarmen fra</small></button>
          <button data-a="arm_home"><span class="bi">${vi('home', 22)}</span><b>Hjemme</b><small>Til, mens I er hjemme</small></button>
          <button data-a="arm_away"><span class="bi">${vi('shield', 22)}</span><b>Ude</b><small>Til, når alle er ude</small></button></div></div>` : ''}${lk ? `
      <div class="t${al ? ' s4' : ''} lockc" id="lockc"><div class="hd"><span class="ic">${vi('lock', 15)}</span>${vesc(lk.name)}</div>
        <div class="lk"><button class="lockbtn" id="lockb"></button><div class="lx"><div class="st" id="lst">–</div><div class="sub" id="lsub"></div></div></div>
        <button class="act" id="lact"></button></div>` : ''}${dr ? `
      <div class="t s6 doors"><div class="hd"><span class="ic">${vi('door', 15)}</span>Døre<span class="r" id="dsum"></span></div>
        <div class="line" id="dline"></div><div class="drs" id="drs"></div></div>` : ''}${al || lk || dr ? '' : NOTHING}
      <div class="stack${dr ? ' half' : ' wide'}">
        <div class="t wrn" id="warn"><div class="hd"><span class="ic">${vi('alert', 15)}</span>Advarsler<span class="r" id="wsum"></span></div><div class="alerts" id="als"></div></div>${fz ? `
        <div class="t frz"><div class="hd"><span class="ic">${vi('temp', 15)}</span>${fzTitle}</div><div class="fzs" id="fz"></div></div>` : ''}${pr ? `
        <div class="t prs"><div class="hd"><span class="ic">${vi('printer', 15)}</span>Printere · blæk</div><div class="pl" id="prs"></div></div>` : ''}
      </div>`;
    this.$('g').querySelectorAll('.t').forEach(e => e.setAttribute('data-rv', ''));
    this._dirty = true;
    if (al) this.$('arm').querySelectorAll('button').forEach(b => b.onclick = () => this.armPad(b.dataset.a));
    if (lk) this.$('lockb').onclick = this.$('lact').onclick = () => this.lockPad();
  }
  /** Opens the code pad for an alarm action (disarm / arm_home / arm_away). */
  armPad(a) { const L = { disarm: 'Slå alarmen fra', arm_home: 'Slå til · hjemme', arm_away: 'Slå til · ude' };
    this.keypad(L[a], a === 'disarm' ? 'var(--coral)' : 'var(--emer)', code => this._h.callService('alarm_control_panel', 'alarm_' + a, { entity_id: this._c.alarm.entity, ...(code ? { code } : {}) })); }
  /** Opens the code pad to lock or unlock the configured lock. */
  lockPad() { const k = this._c.lock, lk = this.st(k.entity) === 'locked', act = lk ? 'unlock' : 'lock', d = vesc(k.definite);
    this.keypad(lk ? `Lås ${d} op` : `Lås ${d}`, lk ? 'var(--coral)' : 'var(--emer)', code => this._h.callService('lock', act, { entity_id: k.entity, ...(code ? { code } : {}) })); }
  /** "kl. 17.26" within the last day, else the date ("2. dec."). */
  since(iso) { if (!iso) return '–'; const d = new Date(iso); return Date.now() - d < 864e5 ? `kl. ${vh2(d)}` : d.toLocaleDateString('da-DK', { day: 'numeric', month: 'short' }); }
  /** Ink sensors of one printer as [key, label, colour, value], black/cyan/magenta/yellow first. */
  inks(p) { const re = new RegExp(`^sensor\\.${reEsc(p.prefix)}(.*)_ink$`), order = Object.keys(INK);
    return Object.keys(this._h.states).map(k => re.exec(k)).filter(Boolean)
      .map(([k, col]) => [k, ...(INK[col] || [cap(col.replace(/_/g, ' ')), '#b7a4ff']), this.n(k), order.indexOf(col) < 0 ? 9 : order.indexOf(col)])
      .sort((a, b) => a[4] - b[4]); }
  /** Entry animation (shared/entry-anim.js): blocks slide in, freezer numbers count, scale/ink bars fill, door rows cascade. */
  connectedCallback() { this._ea = {}; this._en?.dispose(); this._en = onEnter(this, () => paint(this._r, this._ea, true)); this._en.poke(); }
  disconnectedCallback() { this._en?.dispose(); super.disconnectedCallback(); }
  set(id, h) { const e = this.$(id); if (e && e._v !== h) this._dirty = true; super.set(id, h); }
  update() {
    this._update();
    if (!this._en) return;
    if (!this._en.armed && this._dirty) paint(this._r, this._ea, false);
    this._dirty = false; this._en.poke();
  }
  _update() {
    const c = this._c;
    const al = c.alarm ? this.st(c.alarm.entity) || 'unknown' : null;
    if (c.alarm) {
      const s = this.s(c.alarm.entity), off = OFF.includes(al);
      const A = ALARM[al] || (off ? ['Ingen kontakt til alarmen', 'Ingen forbindelse', 'var(--mut)'] : [cap(al), al, 'var(--mut)']);
      const box = this.$('alarm'); box.style.setProperty('--c', A[2]); box.classList.toggle('trig', al === 'triggered');
      this.set('shi', vi(al === 'disarmed' || off ? 'shieldOff' : 'shield', 44, 1.4)); this.set('ast', A[0]);
      this.set('achip', `<i></i>${vesc(A[1])}`);
      const hint = al === 'disarmed' ? 'Tryk på <b>Hjemme</b> eller <b>Ude</b> for at slå den til.' : al === 'triggered' ? 'Kontrollér huset nu.' : off ? 'Alarmen svarer ikke lige nu.' : 'Huset er beskyttet.';
      this.set('asub', `${hint}<span>Ændret ${s ? this.ago(s.last_changed) : '–'}</span>`);
      this.$('arm').querySelectorAll('button').forEach(b => b.classList.toggle('on', ({ disarm: 'disarmed', arm_home: 'armed_home', arm_away: 'armed_away' })[b.dataset.a] === al));
    }
    const lk = c.lock ? this.st(c.lock.entity) : undefined;
    if (c.lock) {
      const s = this.s(c.lock.entity), locked = lk === 'locked', d = vesc(c.lock.definite);
      const L = LOCK[lk] || [OFF.includes(lk) || !lk ? 'Ingen forbindelse' : cap(lk), 'var(--mut)'];
      this.$('lockc').style.setProperty('--c', L[1]); this.set('lockb', vi(locked ? 'lock' : 'unlock', 40, 1.4)); this.set('lst', L[0]);
      this.$('lockb').setAttribute('aria-label', locked ? `Lås ${c.lock.definite} op` : `Lås ${c.lock.definite}`);
      this.set('lsub', s ? `${locked ? 'Låst' : lk === 'unlocked' ? 'Ulåst' : 'Ændret'} siden ${this.since(s.last_changed)}` : '–');
      const act = this.$('lact'); act.classList.toggle('go', !locked);
      this.set('lact', locked ? `${vi('unlock', 18)}Lås ${d} op` : `${vi('lock', 18)}Lås ${d}`);
    }
    // doors
    if (c.doors.length) {
      let open = 0;
      this.set('drs', c.doors.map(ref => { const s = this.s(ref.entity), o = s?.state === 'on', off = !s || OFF.includes(s.state); if (o) open++; const mins = s ? (Date.now() - new Date(s.last_changed)) / 6e4 : 0;
        const sub = off ? 'Ingen forbindelse' : o ? `Åben siden ${this.since(s.last_changed)}` : `Lukket for ${this.ago(s.last_changed)}`;
        return `<div data-rv="row" class="dr ${o ? 'open' : ''} ${o && mins > 30 ? 'long' : ''} ${off ? 'off' : ''}"><div class="ic">${vi(o ? 'doorOpen' : 'door', 20)}</div><div class="dx"><b>${vesc(this.nm(ref))}</b><small>${sub}</small></div><span class="pill">${off ? '–' : o ? 'Åben' : 'Lukket'}</span></div>`; }).join(''));
      const n = c.doors.length;
      this.set('dsum', open ? `<span class="chip" style="--c:var(--coral)"><i></i>${open} står åben</span>` : `<span class="chip"><i></i>Alle lukket</span>`);
      this.set('dline', open ? `<b style="color:var(--coral)">${open} ${open > 1 ? 'døre står' : 'dør står'} åben</b><span>${n - open} af ${n} er lukket</span>` : `<b>Alle døre er lukket</b><span>${n} af ${n} er lukket</span>`);
    }
    // freezers
    if (c.freezers.length) this.set('fz', c.freezers.map(f => { const v = this.n(f.entity), ok = v <= f.max, has = Number.isFinite(v);
      const col = !has ? 'var(--mut)' : ok ? 'var(--ice)' : 'var(--red)', lo = f.max - 20, hi = f.max + 12, pos = x => Math.min(100, Math.max(0, (x - lo) / (hi - lo) * 100));
      return `<div class="fzr" style="--c:${col}"><div class="fv big"${has ? ` data-ct="fz:${vesc(f.entity)}" data-v="${v}" data-d="1"` : ''}>${has ? vn(v, 1) : '–'}<small>°C</small></div><div class="fx"><b>${vesc(f.name)}</b><small>Skal være koldere end ${vn(f.max, 0)} °C</small></div>
        <span class="pill">${!has ? 'Ingen måling' : ok ? 'Koldt nok' : 'For varm'}</span><div class="scale" data-gr="clip"><em style="left:${pos(f.max)}%"></em>${has ? `<i data-gr="left" data-k="fzm:${vesc(f.entity)}" style="left:${pos(v)}%"></i>` : ''}</div></div>`; }).join(''));
    // printers
    if (c.printers.length) this.set('prs', c.printers.map(p => { const ink = this.inks(p), low = ink.filter(r => r[3] < 10);
      const word = !ink.length ? 'Ingen målinger' : low.length ? `${low.map(r => r[1]).join(' og ')} snart tom` : 'Blæk nok';
      return `<div class="pr" style="--c:${!ink.length ? 'var(--mut)' : low.length ? 'var(--amber)' : 'var(--emer)'}"><div class="ph2"><b>${vesc(p.name)}</b><span class="pill">${vesc(word)}</span></div>
        <div class="ink">${ink.map(([, l, col, v]) => `<div class="ib${v < 10 ? ' low' : ''}"><span>${vesc(l)}</span><div class="tr"><i data-gr="x" data-k="ink:${vesc(p.prefix)}:${vesc(l)}" style="width:${Number.isFinite(v) ? Math.max(3, Math.min(100, v)) : 0}%;background:${col}"></i></div><em>${Number.isFinite(v) ? Math.round(v) + ' %' : '–'}</em></div>`).join('')}</div></div>`; }).join(''));
    // warnings
    const list = [];
    if (al === 'triggered') list.push(['Alarmen er udløst!', 'Kontrollér huset nu', 'var(--red)']);
    c.doors.forEach(ref => { const s = this.s(ref.entity); if (s?.state === 'on' && Date.now() - new Date(s.last_changed) > 6e5) list.push([`${this.nm(ref)} står åben`, `Åben siden ${this.since(s.last_changed)}`, 'var(--coral)']); });
    if (lk === 'unlocked' && Date.now() - new Date(this.s(c.lock.entity).last_changed) > 9e5) list.push([`${cap(c.lock.definite)} er ikke låst`, `Ulåst siden ${this.since(this.s(c.lock.entity).last_changed)}`, 'var(--amber)']);
    for (const f of c.freezers) { const v = this.n(f.entity); if (v > f.max) list.push([`${f.name} er for varm`, `${vn(v, 1)} °C – skal være koldere end ${vn(f.max, 0)} °C`, 'var(--red)']); }
    for (const p of c.printers) for (const [, l, , v] of this.inks(p)) if (v < 5) list.push([`Printer ${p.name}: blæk snart tomt`, `${l} blæk: ${Math.round(v)} % tilbage`, 'var(--vio)']);
    if (c.ent.pv && this.st(c.ent.pv) === 'unavailable') list.push(['Ingen data fra solcellerne', 'Solcelleanlægget svarer ikke lige nu', 'var(--amber)']);
    this.set('wsum', list.length ? `<span class="chip" style="--c:var(--coral)"><i></i>${list.length} at se på</span>` : '');
    this.$('warn').classList.toggle('calmw', !list.length);
    this.set('als', list.length ? list.map(([t, s, col]) => `<div class="al" style="--c:${col}"><span class="ai">${vi('alert', 18)}</span><div><b>${vesc(t)}</b><small>${vesc(s)}</small></div></div>`).join('')
      : `<div class="calm"><span class="ai">${vi('check', 20)}</span><div><b>Alt er roligt</b><small>Ingen advarsler lige nu</small></div></div>`);
  }
}
