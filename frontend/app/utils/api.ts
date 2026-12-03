export type Who = "you" | "host";
export type Kind = "ask" | "guess" | "hint" | "reveal";
export type Status = "playing" | "won" | "lost";
export type Entry = { who: Who; kind: Kind; text: string };
export type Action = "ask" | "guess";

export type View = {
  id: string;
  category: string;
  history: Entry[];
  used: number;
  max: number;
  left: number;
  status: Status;
  hint_ready: boolean;
  hinted?: boolean;
  hint_after?: number;
  answer: string | null;
};

export type User = { username: string; player_id: string; email: string; created_at: string };

export type Standing = {
  rank: number;
  username: string;
  player_id: string;
  played: number;
  wins: number;
  best: number | null;
  average: number | null;
  score: number;
};

export type Board = { entries: Standing[]; me: Standing | null; players: number; rule: string };

export type Stats = {
  rank: number | null;
  played: number;
  wins: number;
  losses: number;
  best: number | null;
  average: number | null;
  score: number;
};

export type CaseSummary = {
  id: string;
  category: string;
  status: Status;
  used: number;
  hinted: boolean;
  created_at: string;
  finished_at: string | null;
  answer: string | null;
};

export type ProblemKind = "network" | "timeout" | "auth" | "rule" | "input" | "missing" | "busy" | "server" | "shape";

export class Problem extends Error {
  readonly kind: ProblemKind;
  readonly status: number | null;

  constructor(kind: ProblemKind, message: string, status: number | null = null) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export const MIN_LINE = 2;
export const MAX_LINE = 200;
const TIMEOUT_MS = 130_000;

const MESSAGES: Record<ProblemKind, string> = {
  network: "The game server can't be reached. Check that the game window is still open, then try again.",
  timeout: "The host took too long to answer. Try that again.",
  auth: "Your session has ended. Sign in again.",
  rule: "The host refused that move.",
  input: "Check the form and try again.",
  missing: "That case file no longer exists. Open a new case.",
  busy: "Too many attempts. Wait a few minutes, then try again.",
  server: "The game server ran into a problem. Try that again.",
  shape: "The game server sent back something unreadable. Try that again.",
};

const kindFor = (status: number): ProblemKind => {
  if (status === 401) return "auth";
  if (status === 404) return "missing";
  if (status === 409 || status === 403 || status === 400) return "rule";
  if (status === 422) return "input";
  if (status === 429) return "busy";
  if (status === 502 || status === 503 || status === 504) return "network";
  return "server";
};

export const problemFor = (status: number, detail: unknown): Problem => {
  const kind = kindFor(status);
  const said = typeof detail === "string" && detail.length < 300 && kind !== "server" && kind !== "network" ? detail : "";
  return new Problem(kind, said || MESSAGES[kind], status);
};

export const problemFrom = (error: unknown): Problem => {
  if (error instanceof Problem) return error;
  const failure = error as { name?: string; status?: number; statusCode?: number; data?: { detail?: unknown }; message?: string };
  const status = failure?.status ?? failure?.statusCode;
  if (status) return problemFor(status, failure.data?.detail);
  if (failure?.name === "AbortError" || /timeout|aborted/i.test(failure?.message ?? "")) {
    return new Problem("timeout", MESSAGES.timeout);
  }
  return new Problem("network", MESSAGES.network);
};

const isEntry = (value: unknown): value is Entry => {
  const entry = value as Entry;
  return typeof entry === "object" && entry !== null && (entry.who === "you" || entry.who === "host") &&
    typeof entry.kind === "string" && typeof entry.text === "string";
};

export const isView = (value: unknown): value is View => {
  const view = value as View;
  return typeof view === "object" && view !== null && typeof view.id === "string" && typeof view.category === "string" &&
    Array.isArray(view.history) && view.history.every(isEntry) && typeof view.used === "number" &&
    typeof view.max === "number" && typeof view.left === "number" &&
    (view.status === "playing" || view.status === "won" || view.status === "lost") &&
    typeof view.hint_ready === "boolean" && (view.answer === null || typeof view.answer === "string");
};

export const asView = (value: unknown): View => {
  if (!isView(value)) throw new Problem("shape", MESSAGES.shape);
  return value;
};

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export const apiFetch = async <T>(path: string, method: Method = "GET", body?: object): Promise<T> => {
  try {
    return await $fetch<T>(`/api${path}`, { method, body, credentials: "same-origin", timeout: TIMEOUT_MS });
  } catch (error) {
    throw problemFrom(error);
  }
};

export const gameApi = {
  current: async () => {
    const data = await apiFetch<unknown>("/games/current");
    return data === null || data === undefined || data === "" ? null : asView(data);
  },
  create: async () => asView(await apiFetch<unknown>("/games", "POST")),
  get: async (id: string) => asView(await apiFetch<unknown>(`/games/${encodeURIComponent(id)}`)),
  move: async (id: string, action: Action, text: string) =>
    asView(await apiFetch<unknown>(`/games/${encodeURIComponent(id)}/${action}`, "POST", { text })),
  hint: async (id: string) => asView(await apiFetch<unknown>(`/games/${encodeURIComponent(id)}/hint`, "POST")),
  history: async () => (await apiFetch<{ games: CaseSummary[] }>("/games")).games,
};

export const GAME_PATH = "/unknown/";

export const safeNext = (value: unknown): string => {
  const next = Array.isArray(value) ? value[0] : value;
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : GAME_PATH;
};

export const goNext = async (value: unknown) => {
  const next = safeNext(value);
  if (next.startsWith("/unknown")) {
    window.location.assign(next);
    return;
  }
  await navigateTo(next);
};
