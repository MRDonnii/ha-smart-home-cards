// Pure date logic for ha-medicine-card. A log is { "YYYY-MM-DD": ["HH:MM", …] } in local time.
export const WEEKDAYS = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
export const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => { const [y, m, d] = String(k).split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function cleanLog(raw) {
  const log = {};
  if (!raw || typeof raw !== "object") return log;
  for (const [day, times] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(times)) continue;
    const ok = times.filter((t) => /^\d{2}:\d{2}$/.test(t)).sort();
    if (ok.length) log[day] = ok;
  }
  return log;
}

/** First day that counts: when tracking began, or an earlier day that has an entry. */
export function startDay(log, start, today) {
  const days = Object.keys(log).concat(/^\d{4}-\d{2}-\d{2}$/.test(start || "") ? [start] : []).sort();
  return days[0] || today;
}

export const inMorning = (t, from = 4, until = 12) => { const h = Number(String(t).slice(0, 2)); return h >= from && h < until; };

/** morning | later | missed | pending (today, nothing yet) | off (before tracking or in the future) */
export function dayStatus(key, { log, start, today, from = 4, until = 12 }) {
  const times = log[key] || [];
  if (key > today || key < start) return "off";
  if (times.some((t) => inMorning(t, from, until))) return "morning";
  if (times.length) return "later";
  // The day tracking began is never "forgotten": the box may have been used before the sensor was on it.
  return key === today ? "pending" : key === start ? "off" : "missed";
}

/** Days taken / days that count in a list of day keys. Today only counts once something is registered. */
export function summary(keys, ctx) {
  let days = 0, taken = 0, morning = 0;
  for (const k of keys) {
    const s = dayStatus(k, ctx);
    if (s === "off" || s === "pending") continue;
    days++;
    if (s === "morning") { morning++; taken++; } else if (s === "later") taken++;
  }
  return { days, taken, morning };
}

export function weekKeys(now) {
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)));
}

export function monthKeys(year, month) {
  const n = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => dayKey(new Date(year, month, i + 1)));
}

/** Mornings in a row up to today; a morning that has not happened yet does not break the run. */
export function morningStreak(now, ctx) {
  let d = dayStatus(ctx.today, ctx) === "morning" ? now : addDays(now, -1), n = 0;
  if (dayStatus(ctx.today, ctx) !== "morning" && now.getHours() >= (ctx.until ?? 12)) return 0;
  while (n < 400 && dayStatus(dayKey(d), ctx) === "morning") { n++; d = addDays(d, -1); }
  return n;
}

export function headline(now, ctx) {
  const times = ctx.log[ctx.today] || [];
  const count = times.length === 1 ? "1 gang i dag" : `${times.length} gange i dag`;
  const status = dayStatus(ctx.today, ctx);
  if (status === "morning") {
    const first = times.find((t) => inMorning(t, ctx.from, ctx.until));
    return { tone: "ok", icon: "mdi:check-bold", title: "Taget i morges", sub: `Kl. ${first} · ${count}` };
  }
  if (status === "later") return { tone: "later", icon: "mdi:clock-alert-outline", title: "Ikke taget i morges", sub: `Taget kl. ${times[times.length - 1]} · ${count}` };
  if (ctx.today === ctx.start && now.getHours() >= (ctx.until ?? 12)) return { tone: "later", icon: "mdi:pill", title: "Klar til at tælle", sub: "Næste åbning af kassen står her" };
  if (now.getHours() < (ctx.until ?? 12)) return { tone: "wait", icon: "mdi:pill", title: "Ikke taget endnu", sub: "Husk morgenmedicinen" };
  return { tone: "miss", icon: "mdi:alert", title: "Ikke taget i dag", sub: "Kassen har ikke været åbnet" };
}
