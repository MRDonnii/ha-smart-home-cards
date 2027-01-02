// What a day looks like when there is a medicine list: everything ticked, something missing, only the box opened, or
// nothing at all. Without a list the card falls back to the openings alone (stats.js).
import { dayKey, addDays } from "./stats.js";
import { progress, SLOTS } from "./intake.js";

const inWords = (p) => SLOTS.filter((s) => p[s.key].total).map((s) => `${s.label} ${p[s.key].done} af ${p[s.key].total}`).join(" · ");

/** full | part | opened | missed | pending (today, nothing yet) | off (before tracking or in the future) */
export function dayState(key, { log, start, today, taken, medicines }) {
  if (key > today) return "off";
  const p = progress(taken?.[key], medicines);
  if (p.complete) return "full";
  if (p.any) return "part";
  if (log[key]?.length) return "opened";
  if (key === today) return key < start ? "off" : "pending";
  return key <= start ? "off" : "missed";
}

/** Days with something taken, and how many of them had every fixed dose. Today only counts once something is there. */
export function tally(keys, ctx) {
  let days = 0, taken = 0, full = 0;
  for (const k of keys) {
    const s = dayState(k, ctx);
    if (s === "off" || s === "pending") continue;
    days++;
    if (s !== "missed") taken++;
    if (s === "full") full++;
  }
  return { days, taken, full };
}

const slotDone = (key, slot, ctx) => { const p = progress(ctx.taken?.[key], ctx.medicines)[slot]; return p.total > 0 && p.done === p.total; };

/** Mornings in a row with every morning dose; a morning that is still open today does not break the run. */
export function fullMornings(now, ctx) {
  const done = slotDone(ctx.today, "morgen", ctx);
  if (!done && now.getHours() >= 14) return 0;
  let d = done ? now : addDays(now, -1), n = 0;
  while (n < 400 && slotDone(dayKey(d), "morgen", ctx)) { n++; d = addDays(d, -1); }
  return n;
}

export function todayHeadline(now, ctx) {
  const p = progress(ctx.taken?.[ctx.today], ctx.medicines);
  const opened = ctx.log[ctx.today] || [];
  if (p.complete) return { tone: "ok", icon: "mdi:check-bold", title: "Alt taget i dag", sub: inWords(p) };
  const morningDone = p.morgen.done === p.morgen.total;
  if (now.getHours() < 14) {
    if (morningDone && p.morgen.total) return { tone: "ok", icon: "mdi:check-bold", title: "Morgenmedicin taget", sub: inWords(p) };
    return { tone: "wait", icon: "mdi:pill", title: "Morgenmedicin mangler", sub: opened.length ? `Kassen åbnet kl. ${opened[opened.length - 1]} – husk at krydse af` : inWords(p) };
  }
  // The day tracking began: nothing is "forgotten" yet.
  if (ctx.today === ctx.start && !p.any) return { tone: "later", icon: "mdi:pill", title: "Klar til at tælle", sub: "Kryds af, hvad du har taget i dag" };
  if (!morningDone) return { tone: "miss", icon: "mdi:alert", title: "Morgenmedicin mangler", sub: inWords(p) };
  return { tone: "wait", icon: "mdi:pill", title: "Aftenmedicin mangler", sub: inWords(p) };
}
