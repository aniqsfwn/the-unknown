export type Status = "playing" | "won" | "lost";
export type Entry = { who: "you" | "host"; kind: "ask" | "guess" | "hint" | "reveal"; text: string };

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

export type Insight = { kind: "sharp" | "steady" | "broad" | "compound" | "repeat"; line: string };
export type AskResult = View & { insight?: Insight };
export type User = { username: string; player_id: string; email: string; created_at: string };
export type SourceInfo = { id: string; title: string; kind: "free" | "puzzle"; puzzle: string | null; found: boolean };
export type Clue = { source: string; title: string; text: string; at?: string };
export type Deduction = { clues: [string, string]; title: string; text: string };

export type Investigation = {
  case: { id: string; title: string; incident: string };
  sources: SourceInfo[];
  clues: Clue[];
  deductions: Deduction[];
  deductions_total: number;
};

export type Report = {
  status: Status;
  answer: string;
  used: number;
  max: number;
  hinted: boolean;
  wrong_guesses: number;
  clues_found: number;
  clues_total: number;
  puzzles_solved: number;
  puzzles_total: number;
  deductions: number;
  deductions_total: number;
  questions_asked: number;
  score: number;
  rank: string | null;
  points: number;
  clues: Clue[];
  deduction_list: Deduction[];
};

export type CaseSummary = { id: string; category: string; status: Status; used: number; created_at: string; answer: string | null };

export type WardenProvider = {
  id: string;
  name: string;
  key: "none" | "required" | "optional";
  address: "none" | "optional" | "required";
  default_address?: string;
  key_url?: string;
  about: string;
};

export type WardenStatus = {
  mine: { provider: string; model: string; base_url: string; key_hint: string | null; key_lost: boolean; updated_at: string } | null;
  active: { label: string; practice: boolean; source: "you" | "computer" };
  computer: { label: string; practice: boolean };
  models: CatalogModel[];
  providers: WardenProvider[];
};

export type CatalogModel = {
  id: string;
  name: string;
  note: string;
  input_price: number;
  output_price: number;
  cost_per_game: number | null;
  seconds_per_question: number | null;
};

export type WardenChoice = { provider: string; model?: string; api_key?: string; base_url?: string };

export type ProblemKind = "network" | "auth" | "rule" | "input" | "missing" | "warden" | "server";

export class Problem extends Error {
  readonly kind: ProblemKind;
  readonly code: string | null;
  readonly source: string | null;

  constructor(kind: ProblemKind, message: string, code: string | null = null, source: string | null = null) {
    super(message);
    this.kind = kind;
    this.code = code;
    this.source = source;
  }
}

const MESSAGES: Record<ProblemKind, string> = {
  network: "Host connection lost.",
  auth: "Your session has ended. Sign in again.",
  rule: "That is not possible right now.",
  input: "Write 2 to 200 characters.",
  missing: "This case file no longer exists.",
  warden: "The Warden could not answer.",
  server: "The lab systems ran into a problem.",
};

const kindFor = (status: number): ProblemKind => {
  if (status === 401) return "auth";
  if (status === 404) return "missing";
  if (status === 409 || status === 400 || status === 403 || status === 429) return "rule";
  if (status === 422) return "input";
  if (status === 424) return "warden";
  if (status >= 502 && status <= 504) return "network";
  return "server";
};

const request = async <T>(path: string, method = "GET", body?: object): Promise<T> => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 130_000);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new Problem("network", MESSAGES.network);
  } finally {
    window.clearTimeout(timer);
  }
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const kind = kindFor(response.status);
    const body = (data ?? {}) as { detail?: unknown; code?: unknown; source?: unknown };
    const text = (value: unknown) => (typeof value === "string" ? value : null);
    throw new Problem(kind, typeof body.detail === "string" && kind !== "server" && kind !== "network" ? body.detail : MESSAGES[kind],
      text(body.code), text(body.source));
  }
  return data as T;
};

const game = (id: string) => `/games/${encodeURIComponent(id)}`;

export const api = {
  me: async () => (await request<{ user: User }>("/auth/me")).user,
  current: () => request<View | null>("/games/current"),
  create: () => request<View>("/games", "POST"),
  view: (id: string) => request<View>(game(id)),
  ask: (id: string, text: string) => request<AskResult>(`${game(id)}/ask`, "POST", { text }),
  guess: (id: string, text: string) => request<View>(`${game(id)}/guess`, "POST", { text }),
  hint: (id: string) => request<View>(`${game(id)}/hint`, "POST"),
  investigation: (id: string) => request<Investigation>(`${game(id)}/investigation`),
  inspect: (id: string, source: string, answer?: string) =>
    request<{ clue: Clue; investigation: Investigation }>(`${game(id)}/inspect`, "POST", { source, answer: answer ?? null }),
  deduce: (id: string, first: string, second: string) =>
    request<{ deduction: Deduction | null; detail: string | null; investigation: Investigation }>(`${game(id)}/deduce`, "POST", { first, second }),
  report: (id: string) => request<Report>(`${game(id)}/report`),
  history: async () => (await request<{ games: CaseSummary[] }>("/games")).games,
  warden: () => request<WardenStatus>("/warden"),
  saveWarden: (choice: WardenChoice) => request<WardenStatus>("/warden", "PUT", choice),
  clearWarden: () => request<WardenStatus>("/warden", "DELETE"),
  wardenModels: async (choice: WardenChoice) => (await request<{ models: string[] }>("/warden/models", "POST", choice)).models,
};

export const loginUrl = () => `/login?next=${encodeURIComponent("/unknown/")}`;
