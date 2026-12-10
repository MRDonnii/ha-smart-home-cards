// Is the afterheat control model learning? The afterheat climate entity (integration 0.9.0-beta.27+) carries
// model_state ('learning' | 'uncertain' | 'ready'), learning_progress (0..100) and a plain Danish learning_text.
// Older integrations have none of these and the card then shows nothing. An optional entity
// (entities.afterheat_learning: state = percent, attributes model_state/text) is the fallback.
export type AfterheatModelState = "learning" | "uncertain" | "ready";

export interface AfterheatModel {
  state: AfterheatModelState;
  /** 0..100 while learning, else null. */
  progress: number | null;
  /** Short state word: "Lærer", "Usikker" or "Klar". */
  word: string;
  /** Plain Danish text from the controller, or a default. */
  text: string;
}

const WORDS: Record<AfterheatModelState, string> = { learning: "Lærer", uncertain: "Usikker", ready: "Klar" };
const DEFAULT_TEXT: Record<AfterheatModelState, string> = {
  learning: "Lærer anlægget at kende",
  uncertain: "Styringen er usikker lige nu",
  ready: "Styringen kender anlægget",
};

function finite(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

function stateOf(value: unknown): AfterheatModelState | null {
  const text = typeof value === "string" ? value.trim().toLowerCase() : "";
  return text === "learning" || text === "uncertain" || text === "ready" ? text : null;
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/**
 * The model block from the climate attributes, falling back to the optional learning sensor
 * (state = percent, attributes model_state/text). Null when there is no data, so nothing is shown.
 */
export function afterheatModelOf(
  attributes: Record<string, unknown> | undefined,
  fallback?: { state?: unknown; attributes?: Record<string, unknown> } | null,
): AfterheatModel | null {
  let state = stateOf(attributes?.model_state);
  let progress = finite(attributes?.learning_progress);
  let text = textOf(attributes?.learning_text);
  if (state === null && fallback) {
    state = stateOf(fallback.attributes?.model_state);
    progress = finite(fallback.state);
    text = textOf(fallback.attributes?.text) ?? textOf(fallback.attributes?.learning_text);
  }
  if (state === null) return null;
  return {
    state,
    progress: state === "learning" && progress !== null ? clampPercent(progress) : null,
    word: WORDS[state],
    text: text ?? DEFAULT_TEXT[state],
  };
}
