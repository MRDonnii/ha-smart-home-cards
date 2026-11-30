// Rulletekst hvor tekst ellers bliver kortet af (Claude AI, 2026-11-30; bruger: "hvis teksten er for lang … så skal teksten
// stå og rulle frem og tilbage i stedet for … alle steder i header-kortet").
//
// attachAutoMarquee(host, root) finder selv alle tekstfelter i `root`, der står på én linje og klipper deres indhold
// (white-space: nowrap + overflow: hidden/clip, typisk med text-overflow: ellipsis). Er teksten for lang, lægges den i
// et spor, der glider frem og tilbage med en pause i hver ende; passer den, står den stille. En MutationObserver følger
// kortets egne opdateringer (fx uret hvert sekund) og en ResizeObserver bredden. Stilen for et element aflæses kun én
// gang (WeakMap), så et ur der tikker koster næsten intet.
//
// Sporet får klassen am-track og matches aldrig selv igen, så indholdet aldrig pakkes ind flere gange (se
// "Kort der vokser over tid": en marquee-vælger, der ramte sine egne spor, fik kort til at vokse over minutter).

// Rullende tekst venstrestilles: centreret tekst, der er bredere end feltet, skubbes ellers ud til begge sider, så
// starten og slutningen aldrig kom til syne ("der mangler et F i starten … og noget af enden").
const CSS = `.am-on{text-overflow:clip!important;text-align:left!important;justify-content:flex-start!important}.am-track{display:inline-block;max-width:none;white-space:nowrap;vertical-align:top}
.am-on>.am-track{animation:am-slide var(--am-dur,8s) ease-in-out infinite alternate;will-change:transform}
@keyframes am-slide{0%,16%{transform:translateX(0)}84%,100%{transform:translateX(calc(-1 * var(--am-dist,0px)))}}
@media (prefers-reduced-motion:reduce){.am-on>.am-track{animation:none}.am-on{text-overflow:ellipsis!important}}`;

const SKIP = new Set(["STYLE", "SCRIPT", "SVG", "svg", "CANVAS", "IMG", "VIDEO", "HA-ICON", "INPUT", "TEXTAREA", "SELECT", "BUTTON-GROUP"]);

/** Kan dette element klippe tekst på én linje? (aflæses én gang pr. element) */
function isClipper(el, cache) {
  let v = cache.get(el);
  if (v !== undefined) return v;
  v = false;
  if (!SKIP.has(el.tagName) && !el.classList.contains("am-track")) {
    const cs = getComputedStyle(el);
    if ((cs.whiteSpace === "nowrap" || cs.whiteSpace === "pre") && (cs.overflowX === "hidden" || cs.overflowX === "clip")) {
      // Kun tekstfelter: alle børn er inline (ingen blokke/flex inde i), ellers er det en beholder.
      v = [...el.children].every((c) => c.classList.contains("am-track") || /^inline/.test(getComputedStyle(c).display));
    }
  }
  cache.set(el, v);
  return v;
}

function measure(el) {
  if (!el.isConnected || !el.textContent.trim()) return;
  let track = el.firstElementChild;
  const wrapped = !!track && track.classList.contains("am-track") && el.childNodes.length === 1;
  const cs = getComputedStyle(el);
  const avail = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  if (avail <= 0) return;
  const over = wrapped ? track.scrollWidth - avail : el.scrollWidth - el.clientWidth;
  if (over > 1) {
    if (!wrapped) {
      track = document.createElement("am-track"); // eget tagnavn: kortenes regler for span (fx "skjul span i beskeden") må ikke ramme sporet
      track.className = "am-track";
      while (el.firstChild) track.appendChild(el.firstChild);
      el.appendChild(track);
    }
    const dist = Math.ceil(track.scrollWidth - avail);
    if (dist <= 1) return void el.classList.remove("am-on");
    el.style.setProperty("--am-dist", `${dist}px`);
    el.style.setProperty("--am-dur", `${Math.max(6, 4 + dist / 18).toFixed(1)}s`);
    el.classList.add("am-on");
  } else if (el.classList.contains("am-on")) {
    el.classList.remove("am-on");
  }
}

export function attachAutoMarquee(host, root, { delay = 250 } = {}) {
  if (!root) return null;
  if (host._autoMarquee) {
    host._autoMarquee.run();
    return host._autoMarquee;
  }
  const cache = new WeakMap();
  let timer = 0;
  let busy = false;
  const scan = () => {
    timer = 0;
    busy = true;
    try {
      if (!root.querySelector("style[data-am]")) {
        const s = document.createElement("style");
        s.dataset.am = "";
        s.textContent = CSS;
        root.appendChild(s);
      }
      for (const el of root.querySelectorAll("*")) if (isClipper(el, cache)) measure(el);
    } finally {
      mo.takeRecords(); // vores egne ændringer skal ikke udløse en ny runde
      busy = false;
    }
  };
  const run = () => {
    if (!timer) timer = setTimeout(scan, delay);
  };
  const mo = new MutationObserver(() => {
    if (!busy) run();
  });
  mo.observe(root, { childList: true, subtree: true, characterData: true });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(run) : null;
  ro?.observe(host);
  host._autoMarquee = {
    run,
    stop() {
      clearTimeout(timer);
      mo.disconnect();
      ro?.disconnect();
      host._autoMarquee = null;
    },
  };
  run();
  return host._autoMarquee;
}
