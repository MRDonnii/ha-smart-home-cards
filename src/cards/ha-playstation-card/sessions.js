// Turns recorder history into play sessions. Pure functions, so they can be tested without a browser.

export const HOME = "Startskærm";
export const UNKNOWN_GAME = "Tændt";
const OFF = new Set(["Slukket", "Hviletilstand", "off", "standby", "STANDBY"]);
const BLANK = new Set(["unknown", "unavailable", "", "None", undefined, null]);

const rowTime = (r) => (r.lc ?? r.lu) * 1000;

/** The session name of a state: a game, "Startskærm", "Tændt" (on, game unknown), null = off, undefined = no data. */
export function nameOf(state) {
  if (BLANK.has(state)) return undefined;
  if (OFF.has(state)) return null;
  return state === "on" ? UNKNOWN_GAME : state;
}

function toSegments(rows, from, to, bridgeMs) {
  const marks = [];
  for (const r of rows || []) {
    const t = Math.min(to, Math.max(from, rowTime(r)));
    marks.push({ t, name: nameOf(r.s) });
  }
  marks.sort((a, b) => a.t - b.t);
  const raw = marks.map((m, i) => ({ from: m.t, to: marks[i + 1]?.t ?? to, name: m.name })).filter((s) => s.to > s.from);
  // A short hole (Home Assistant restarting, a lost answer) is not a break in the game.
  const out = [];
  raw.forEach((s, i) => {
    const prev = out[out.length - 1];
    const hole = s.name === undefined || s.name === null;
    const limit = s.name === undefined ? bridgeMs : 60000;
    if (hole && prev && raw[i + 1]?.name === prev.name && prev.name && s.to - s.from <= limit) { prev.to = s.to; return; }
    if (hole) { out.push({ ...s, name: null }); return; }
    if (prev && prev.name === s.name && s.from - prev.to < 1000) { prev.to = s.to; return; }
    out.push({ ...s });
  });
  return out.filter((s) => s.name);
}

/**
 * Sessions in [from, to]. `game` is the history of the sensor with the running game. Before its first record (it may be
 * newer than the window) the on/off history in `active` fills in, shown as "Tændt" because the game is not known.
 */
export function buildSessions({ game = [], active = [], live, liveSince, from, to, bridgeMs = 10 * 60000 }) {
  const rows = [...game];
  if (live !== undefined && live !== null) {
    const last = rows.length ? rows.reduce((a, b) => (rowTime(a) > rowTime(b) ? a : b)) : null;
    // The recorder writes with a delay, so the state on screen is added when it is newer.
    if (!last || (last.s !== live && liveSince > rowTime(last))) rows.push({ s: live, lu: (liveSince || to) / 1000 });
  }
  const first = rows.length ? Math.min(...rows.map(rowTime)) : to;
  const older = first > from + 60000 ? toSegments(active, from, first, bridgeMs) : [];
  const list = [...older, ...toSegments(rows, from, to, bridgeMs)];
  return list.filter((s) => s.to - s.from >= 30000);
}

export const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

/** One entry per day, oldest first, with its sessions cut at midnight and the time per game. */
export function splitDays(sessions, now, days) {
  const today = dayStart(now);
  return Array.from({ length: days }, (_, i) => {
    const start = addDays(today, i - days + 1);
    const end = addDays(start, 1);
    const list = sessions
      .filter((s) => s.to > start && s.from < end)
      .map((s) => ({ name: s.name, from: Math.max(s.from, start), to: Math.min(s.to, end) }));
    const per = new Map();
    list.forEach((s) => per.set(s.name, (per.get(s.name) || 0) + s.to - s.from));
    const games = [...per].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);
    return { start, end, sessions: list, games, total: list.reduce((n, s) => n + s.to - s.from, 0) };
  });
}

export function duration(ms) {
  const min = Math.round(ms / 60000);
  if (min < 1) return "under 1 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} t ${m} min` : `${h} t`;
}
