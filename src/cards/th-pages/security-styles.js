// Styles of th-security-card (added after the shared page styles in styles.js). Same look as th-energy-card: dark
// glass tiles, light big numbers, a soft glow in the alarm colour and large touch targets.
export const SECURITY_CSS = `
.t{padding:clamp(18px,1.6vw,24px);animation:none}
.hd{font-size:10.5px}.hd .ic{width:28px;height:28px}
.pill{display:inline-flex;align-items:center;justify-content:center;padding:7px 13px;border-radius:99px;font-size:12.5px;font-weight:600;white-space:nowrap;color:var(--c);
  background:color-mix(in srgb,var(--c) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 32%,transparent)}
/* alarm */
.hero{--acc:var(--c,var(--emer));--c:var(--ice);display:flex;flex-direction:column}
.hero.trig{animation:tin .9s both,alm 1.1s ease-in-out infinite}@keyframes alm{50%{box-shadow:0 0 0 1px var(--red),0 0 50px -6px var(--red)}}
.aur{position:absolute;inset:-25%;z-index:-1;filter:blur(56px);opacity:.6;pointer-events:none}
.aur i{position:absolute;width:52%;height:62%;border-radius:50%;animation:float 24s ease-in-out infinite;transition:background 2s}
.aur i:nth-child(1){left:6%;top:12%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 55%,transparent),transparent 65%)}
.aur i:nth-child(2){right:4%;bottom:6%;background:radial-gradient(circle,rgba(232,195,126,.22),transparent 65%);animation-delay:-9s;animation-duration:30s}
@keyframes float{33%{transform:translate(8%,6%) scale(1.1)}66%{transform:translate(-6%,-4%) scale(.92)}}
.htop{display:flex;align-items:center;justify-content:space-between;gap:12px}
.kick{font-size:10.5px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
#achip{--c:inherit;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}
.hmain{display:grid;grid-template-columns:auto minmax(0,1fr);gap:24px;align-items:center;margin-top:18px}
.sh{position:relative;width:104px;height:104px;border-radius:32px;display:grid;place-items:center;color:var(--c);
  background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--c) 26%,transparent),color-mix(in srgb,var(--c) 7%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 35%,transparent),0 18px 40px -22px var(--c)}
.sh::before,.sh::after{content:"";position:absolute;inset:-7px;border-radius:38px;border:1px solid color-mix(in srgb,var(--c) 40%,transparent);animation:rng2 3.2s ease-out infinite}
.sh::after{animation-delay:1.6s}@keyframes rng2{from{opacity:.9;transform:scale(.92)}to{opacity:0;transform:scale(1.22)}}
.hero .st{font-size:clamp(28px,2.8vw,42px);font-weight:300;letter-spacing:-.03em;line-height:1.08}
.hero .sub{color:var(--mut);font-size:14px;line-height:1.45;margin-top:8px}.hero .sub b{color:var(--ink);font-weight:600}
.hero .sub span{display:block;font-size:12.5px;color:var(--faint);margin-top:4px}
.arm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:auto;padding-top:22px}
.arm button{appearance:none;border:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;min-height:104px;padding:14px 8px;border-radius:20px;text-align:center;
  background:rgba(10,12,18,.38);box-shadow:inset 0 0 0 1px var(--hair);transition:background .35s,box-shadow .35s,transform .2s}
.arm button:hover{background:rgba(255,255,255,.07)}.arm button:active{transform:scale(.97)}
.arm .bi{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:var(--mut);background:rgba(255,255,255,.06);transition:all .35s}
.arm b{font-size:16px;font-weight:600}.arm small{font-size:11.5px;color:var(--mut);line-height:1.3}
.arm button.on{background:color-mix(in srgb,var(--c) 17%,rgba(10,12,18,.4));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 60%,transparent),0 14px 30px -18px var(--c)}
.arm button.on b{color:var(--c)}.arm button.on .bi{color:#0b1118;background:var(--c);box-shadow:0 0 18px -4px var(--c)}
/* lock */
.lockc{--acc:var(--c,var(--emer));display:flex;flex-direction:column}
.lk{display:flex;flex-direction:column;align-items:center;gap:14px;margin:4px 0 18px;text-align:center}
.lockbtn{appearance:none;border:0;cursor:pointer;flex:none;width:116px;height:116px;border-radius:50%;display:grid;place-items:center;color:var(--c);
  background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--c) 30%,transparent),color-mix(in srgb,var(--c) 7%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 40%,transparent),0 20px 40px -20px var(--c);transition:transform .3s}
.lockbtn:active{transform:scale(.94)}
.lockc .st{font-size:28px;font-weight:300;letter-spacing:-.02em;color:var(--c)}.lockc .sub{color:var(--mut);font-size:13px;margin-top:4px}
.act{appearance:none;border:0;cursor:pointer;margin-top:auto;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;padding:12px 16px;border-radius:17px;
  font-size:15px;font-weight:600;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px var(--hair);transition:background .25s,transform .2s}
.act:hover{background:rgba(255,255,255,.1)}.act:active{transform:scale(.98)}
.act.go{color:#0b1a12;background:linear-gradient(135deg,#9af0c6,#5fd69b);box-shadow:0 12px 28px -14px rgba(107,227,168,.8)}
@media(max-width:1100px){.lk{flex-direction:row;text-align:left;gap:18px;margin:0 0 16px}.lockbtn{width:84px;height:84px}}
@media(max-width:600px){.hmain{gap:18px}.sh{width:76px;height:76px;border-radius:24px}.sh::before,.sh::after{border-radius:30px}.sh svg{width:34px;height:34px}
  .arm{gap:8px}.arm button{min-height:98px;padding:12px 6px}}
/* doors */
.doors{--acc:var(--emer)}
.line{display:flex;flex-direction:column;gap:3px;margin:-2px 0 14px}.line b{font-size:22px;font-weight:400;letter-spacing:-.01em}.line span{font-size:13px;color:var(--mut)}
.drs{display:grid;gap:8px}
.dr{--c:var(--emer);display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;min-height:68px;padding:12px 14px;border-radius:18px;
  background:rgba(10,12,18,.34);box-shadow:inset 0 0 0 1px var(--hair);transition:background .4s,box-shadow .4s}
.dr .ic{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent)}
.dr b{display:block;font-size:16px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dr small{display:block;font-size:12.5px;color:var(--mut);margin-top:3px}
.dr.open{--c:var(--coral);background:color-mix(in srgb,var(--coral) 9%,rgba(10,12,18,.34));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--coral) 38%,transparent)}
.dr.off{--c:var(--mut)}
.dr.long{animation:alm2 1.8s infinite}@keyframes alm2{50%{box-shadow:inset 0 0 0 1px var(--red),0 0 24px -8px var(--red)}}
/* right column */
.stack{grid-column:span 12;display:grid;gap:8px;align-content:start;min-width:0}.stack>.t{grid-column:auto}
.stack.wide{grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))}
@media(min-width:1101px){.stack.half{grid-column:span 6}}
/* warnings */
.wrn{--acc:var(--coral)}.wrn.calmw{--acc:var(--emer)}
.alerts{display:grid;gap:8px}
.al,.calm{--c:var(--emer);display:flex;gap:14px;align-items:center;min-height:64px;padding:12px 14px;border-radius:18px;background:color-mix(in srgb,var(--c) 9%,rgba(10,12,18,.3));
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}
.ai{flex:none;width:40px;height:40px;border-radius:13px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
.al b,.calm b{display:block;color:var(--ink);font-size:15px;font-weight:500}.al small,.calm small{display:block;color:var(--mut);font-size:12.5px;margin-top:3px}
/* freezers */
.frz{--acc:var(--ice)}.fzs{display:grid;gap:8px}
.fzr{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 16px;align-items:center;padding:14px 16px 16px;border-radius:18px;background:rgba(10,12,18,.34);box-shadow:inset 0 0 0 1px var(--hair)}
.fv{font-size:40px;color:var(--c);white-space:nowrap}.fv small{font-size:.4em;font-weight:500;color:var(--mut);margin-left:4px;letter-spacing:0}
.fx b{display:block;font-size:16px;font-weight:500}.fx small{display:block;font-size:12.5px;color:var(--mut);margin-top:3px}
.scale{grid-column:1/-1;position:relative;height:8px;margin-top:12px;border-radius:8px;
  background:linear-gradient(90deg,rgba(142,209,255,.55),rgba(142,209,255,.3) 55%,rgba(255,210,122,.45) 63%,rgba(255,107,125,.6))}
.scale em{position:absolute;top:-4px;bottom:-4px;width:2px;border-radius:2px;background:rgba(255,255,255,.55);transform:translateX(-50%)}
.scale i{position:absolute;top:50%;width:16px;height:16px;border-radius:50%;background:#fff;transform:translate(-50%,-50%);box-shadow:0 0 0 3px var(--c),0 0 16px var(--c)}
@media(max-width:600px){.fzr{grid-template-columns:auto minmax(0,1fr)}.fzr .pill{grid-column:1/-1;justify-self:start;margin-top:6px}}
/* printers */
.prs{--acc:var(--vio)}
.pl{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.pr{padding:14px 16px;border-radius:18px;background:rgba(10,12,18,.34);box-shadow:inset 0 0 0 1px var(--hair);min-width:0}
.ph2{display:flex;align-items:center;justify-content:space-between;gap:10px}.ph2 b{font-size:16px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ink{display:grid;gap:9px;margin-top:14px}
.ib{display:grid;grid-template-columns:64px minmax(0,1fr) 46px;gap:10px;align-items:center;font-size:13px;color:var(--mut)}
.ib .tr{height:8px;border-radius:8px;background:rgba(255,255,255,.07);overflow:hidden}.ib .tr i{display:block;height:100%;border-radius:8px;transition:width 1.4s cubic-bezier(.16,1,.3,1)}
.ib em{font-style:normal;text-align:right;color:var(--ink)}.ib.low em,.ib.low span{color:var(--amber);font-weight:600}
`;
