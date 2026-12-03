import { api, loginUrl, Problem, type Investigation, type View } from "../../api/client";
import { CASE_FILE, DOCUMENTS, type InteractId } from "../case/case001";
import { LINES, type HostMood } from "../host/lines";
import { bus } from "./events";
import { found, hypothesesKey, loadHypotheses, saveSettings, useGame, type Hypothesis, type Inspection, type PuzzleId, type Quality } from "./store";

const get = () => useGame.getState();
const patch = (value: Parameters<ReturnType<typeof useGame.getState>["set"]>[0]) => get().set(value);
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

let toastId = 0;
let sayKey = 0;
let reconnecting = false;

export const toast = (title: string, text?: string, tone: "clue" | "info" | "warn" | "good" = "info") => {
  const id = ++toastId;
  patch({ toasts: [...get().toasts, { id, title, text, tone }].slice(-4) });
  const life = Math.max(tone === "clue" ? 6000 : 4200, (text?.length ?? 0) * 55);
  window.setTimeout(() => patch({ toasts: get().toasts.filter((item) => item.id !== id) }), life);
};

export const hostSays = (text: string, mood: HostMood) => {
  patch({ hostSay: { key: ++sayKey, text, mood }, hostMood: mood });
};

const reconnect = async () => {
  if (reconnecting) return;
  reconnecting = true;
  patch({ connection: "lost" });
  bus.emit({ type: "CONNECTION_LOST" });
  while (reconnecting) {
    await sleep(3000);
    try {
      const user = await api.me();
      reconnecting = false;
      patch({ connection: "ok", user });
      if (get().phase === "menu") void refreshMenu();
      bus.emit({ type: "CONNECTION_RESTORED" });
      toast("Connection restored", "The Warden is back online.", "good");
    } catch (error) {
      if (error instanceof Problem && error.kind === "auth") {
        window.location.assign(loginUrl());
        return;
      }
    }
  }
};

const handle = (error: unknown): Problem => {
  const problem = error instanceof Problem ? error : new Problem("server", "The lab systems ran into a problem.");
  if (problem.kind === "auth") window.location.assign(loginUrl());
  else if (problem.kind === "network") void reconnect();
  return problem;
};

const gameId = () => get().view?.id ?? "";

const refreshMenu = async () => {
  try {
    const [current, warden] = await Promise.all([api.current(), api.warden().catch(() => null)]);
    patch({ warden, resumable: current && current.status === "playing" ? current : null });
  } catch (error) {
    handle(error);
  }
};

export const boot = async () => {
  try {
    const user = await api.me();
    const [current, warden] = await Promise.all([api.current(), api.warden().catch(() => null)]);
    patch({ user, warden, resumable: current && current.status === "playing" ? current : null, phase: "menu" });
  } catch (error) {
    const problem = handle(error);
    if (problem.kind !== "auth") patch({ phase: "menu" });
  }
};

const enterCase = async (view: View, briefing: boolean) => {
  patch({ phase: "loading", loadingStep: 0, report: null, ending: null });
  const steps = [api.investigation(view.id), sleep(500)];
  patch({ loadingStep: 1 });
  const [investigation] = (await Promise.all(steps)) as [Investigation, unknown];
  patch({ loadingStep: 2 });
  await sleep(450);
  patch({ loadingStep: 3 });
  await sleep(450);
  const askedBefore = view.history.some((entry) => entry.who === "you");
  patch({
    view,
    investigation,
    hypotheses: loadHypotheses(view.id),
    seen: [],
    cabinetOpen: found(investigation, "field_report"),
    hostAwake: askedBefore,
    hostMood: askedBefore ? "idle" : "dormant",
    hostSay: null,
    lastInsight: null,
    inspection: null,
    puzzle: null,
    active: null,
    focus: null,
    loadingStep: 4,
    tour: { active: false, step: 0, stepStarted: 0 },
    phase: briefing ? "briefing" : "explore",
  });
  bus.emit({ type: "CASE_STARTED" });
};

export const startNewCase = async () => {
  try {
    patch({ phase: "loading", loadingStep: 0 });
    await enterCase(await api.create(), true);
  } catch (error) {
    handle(error);
    patch({ phase: "menu" });
    toast("Could not open a case", "The lab systems are not answering. Try again in a moment.", "warn");
  }
};

export const continueCase = async () => {
  const resumable = get().resumable;
  if (!resumable) return startNewCase();
  try {
    await enterCase(await api.view(resumable.id), false);
  } catch (error) {
    handle(error);
    patch({ phase: "menu", resumable: null });
    toast("That case is gone", "Open a new one.", "warn");
  }
};

export const beginInvestigation = () => patch({ phase: "explore" });

export const markSeen = (id: InteractId) => {
  if (!get().seen.includes(id)) patch({ seen: [...get().seen, id] });
  bus.emit({ type: "OBJECT_INSPECTED", id });
};

const showInspection = (inspection: Inspection) => {
  patch({ inspection, active: inspection.id, phase: "inspect" });
  bus.emit({ type: "DOCUMENT_READ", id: inspection.id });
};

const revealClue = async (id: InteractId, source: string, style: Inspection["style"], answer?: string) => {
  const already = found(get().investigation, source);
  const result = await api.inspect(gameId(), source, answer);
  patch({ investigation: result.investigation });
  if (!already) bus.emit({ type: "CLUE_DISCOVERED", clue: result.clue });
  showInspection({ id, title: result.clue.title, text: result.clue.text, style, fresh: !already });
};

export const interact = async (id: InteractId) => {
  const state = get();
  if (state.busy || state.phase !== "explore" || !state.view) return;
  markSeen(id);
  if (id === "host") return openHost();
  if (id === "board") return patch({ phase: "board", active: "board" });
  if (id === "notebook") return patch({ phase: "notebook", active: "notebook" });
  if (id === "final") return patch({ phase: "final", active: "final" });
  if (id === "terminal") return openPuzzle("terminal");
  if (id === "case_file") {
    return showInspection({
      id, title: CASE_FILE.title, style: "document",
      text: [...CASE_FILE.lines.slice(0, 2), `Classification: ${state.view.category}.`, ...CASE_FILE.lines.slice(2)].join("\n\n"),
    });
  }
  const fixed = DOCUMENTS[id];
  if (fixed) return showInspection({ id, title: fixed.title, text: fixed.text, style: fixed.hand ? "handwritten" : "document" });
  patch({ busy: true });
  try {
    if (id === "intake_photo") await revealClue(id, "intake_photo", "photo");
    else if (id === "cabinet") {
      patch({ cabinetOpen: true });
      bus.emit({ type: "DRAWER_OPENED", id });
      await sleep(550);
      await revealClue(id, "field_report", "clue");
    } else if (id === "drawer") {
      if (found(state.investigation, "witness_statement")) await revealClue(id, "witness_statement", "clue");
      else openPuzzle("drawer");
    } else if (id === "stills") {
      if (found(state.investigation, "movement_log")) await revealClue(id, "movement_log", "clue");
      else openPuzzle("stills");
    }
  } catch (error) {
    const problem = handle(error);
    if (problem.kind !== "network") toast("Nothing there", problem.message, "warn");
  } finally {
    patch({ busy: false });
  }
};

const openPuzzle = (puzzle: PuzzleId) => {
  const active: Record<PuzzleId, InteractId> = { drawer: "drawer", terminal: "terminal", stills: "stills" };
  patch({ phase: "puzzle", puzzle, active: active[puzzle] });
};

const PUZZLE_SOURCE: Record<PuzzleId, string> = { drawer: "witness_statement", terminal: "lab_analysis", stills: "movement_log" };

export type PuzzleResult = "solved" | "wrong" | "busy" | "error";

export const solvePuzzle = async (puzzle: PuzzleId, answer: string): Promise<PuzzleResult> => {
  if (get().busy) return "busy";
  patch({ busy: true });
  try {
    const result = await api.inspect(gameId(), PUZZLE_SOURCE[puzzle], answer);
    patch({ investigation: result.investigation });
    bus.emit({ type: "PUZZLE_SOLVED", puzzle });
    if (puzzle === "drawer") bus.emit({ type: "DRAWER_OPENED", id: "drawer" });
    bus.emit({ type: "CLUE_DISCOVERED", clue: result.clue });
    await sleep(puzzle === "drawer" ? 900 : 500);
    const id: InteractId = puzzle === "drawer" ? "drawer" : puzzle === "terminal" ? "terminal" : "stills";
    patch({ puzzle: null });
    showInspection({ id, title: result.clue.title, text: result.clue.text, style: "clue", fresh: true });
    return "solved";
  } catch (error) {
    const problem = handle(error);
    if (problem.kind === "rule") {
      bus.emit({ type: "PUZZLE_FAILED", puzzle });
      return "wrong";
    }
    toast("The lock did not respond", problem.message, "warn");
    return "error";
  } finally {
    patch({ busy: false });
  }
};

export const closeOverlay = () => {
  const phase = get().phase;
  if (phase === "reveal" || phase === "report") return;
  patch({ phase: "explore", active: null, inspection: null, puzzle: null });
  if (get().hostAwake && phase === "host") patch({ hostMood: "idle" });
};

export const openHost = () => {
  const state = get();
  patch({ phase: "host", active: "host" });
  if (!state.hostAwake) {
    patch({ hostAwake: true, hostMood: "idle" });
    window.setTimeout(() => hostSays(LINES.wake(), "idle"), 900);
  } else hostSays(LINES.greet(), "listening");
};

const afterMove = (before: View, after: View) => {
  patch({ view: after });
  if (after.left < before.left) bus.emit({ type: "QUESTION_SPENT", left: after.left });
  if (!before.hint_ready && after.hint_ready) {
    bus.emit({ type: "HINT_UNLOCKED" });
    toast("The Warden will give you one clue", "Ask for it at the Warden when you need it.", "good");
  }
};

export const ask = async (text: string) => {
  const state = get();
  if (state.busy || !state.view) return;
  patch({ busy: true, hostMood: "thinking" });
  bus.emit({ type: "QUESTION_ASKED", text });
  const before = state.view;
  try {
    const [result] = await Promise.all([api.ask(before.id, text), sleep(state.settings.reduceMotion ? 200 : 900)]);
    const reply = [...result.history].reverse().find((entry) => entry.who === "host" && entry.kind === "ask")?.text ?? "unclear";
    const answer = ["yes", "no", "sometimes", "unclear"].includes(reply) ? reply : "unclear";
    afterMove(before, result);
    patch({ lastInsight: result.insight ?? null });
    bus.emit({ type: "HOST_ANSWERED", answer, insight: result.insight, left: result.left });
    hostSays(LINES.answer(answer), answer as HostMood);
    if (result.status === "lost") return endCase("lost");
    const pressure = LINES.pressure(result.left);
    const follow = pressure ?? (result.insight && result.insight.kind !== "steady" ? result.insight.line : null);
    if (follow) window.setTimeout(() => get().phase === "host" && hostSays(follow, pressure ? "stern" : (answer as HostMood)), 1900);
  } catch (error) {
    const problem = handle(error);
    if (problem.kind === "warden" && problem.code === "key" && problem.source === "computer") {
      hostSays(LINES.offline(), "unclear");
      toast("OpenAI refused the key", "It may be revoked or out of credit. Opening the game settings so you can paste a working key.", "warn");
      window.setTimeout(() => window.location.assign(`/setup?reason=key&next=${encodeURIComponent("/unknown/")}`), 3500);
    } else if (problem.kind === "warden") {
      hostSays(LINES.offline(), "unclear");
      toast("AI service problem", `${problem.message} Change the AI service in the pause menu: Esc, then The Warden.`, "warn");
    } else hostSays(problem.kind === "network" ? LINES.busy() : problem.message, "unclear");
  } finally {
    patch({ busy: false });
  }
};

export const requestHint = async () => {
  const state = get();
  if (state.busy || !state.view) return;
  patch({ busy: true, hostMood: "thinking" });
  const before = state.view;
  try {
    const result = await api.hint(before.id);
    afterMove(before, result);
    const hint = [...result.history].reverse().find((entry) => entry.who === "host" && entry.kind === "hint")?.text ?? "";
    hostSays(LINES.hintIntro(), "stern");
    window.setTimeout(() => hostSays(hint, "pleased"), 2200);
    bus.emit({ type: "HINT_USED", text: hint });
    if (result.status === "lost") window.setTimeout(() => endCase("lost"), 4200);
  } catch (error) {
    hostSays(handle(error).message, "unclear");
  } finally {
    patch({ busy: false });
  }
};

export const conclude = async (text: string): Promise<"won" | "wrong" | "lost" | "error"> => {
  const state = get();
  if (state.busy || !state.view) return "error";
  patch({ busy: true });
  bus.emit({ type: "GUESS_MADE", text });
  const before = state.view;
  try {
    const result = await api.guess(before.id, text);
    afterMove(before, result);
    if (result.status === "won") {
      endCase("won");
      return "won";
    }
    if (result.status === "lost") {
      endCase("lost");
      return "lost";
    }
    bus.emit({ type: "WRONG_GUESS", left: result.left });
    hostSays(LINES.wrong(), "stern");
    return "wrong";
  } catch (error) {
    const problem = handle(error);
    toast("The conclusion was not recorded", problem.message, "warn");
    return "error";
  } finally {
    patch({ busy: false });
  }
};

const endCase = (ending: "won" | "lost") => {
  patch({ phase: "reveal", ending, active: null, inspection: null, puzzle: null, hostAwake: true });
  if (ending === "won") {
    bus.emit({ type: "CASE_SOLVED" });
    hostSays(LINES.victory(), "pleased");
  } else {
    bus.emit({ type: "CASE_FAILED" });
    hostSays(LINES.failure(), "dark");
  }
  window.setTimeout(() => void showReport(), ending === "won" ? 9500 : 6000);
};

const waitingForReport = () => {
  const phase = get().phase;
  return phase === "reveal" || (phase === "paused" && get().pausedFrom === "reveal");
};

export const showReport = async () => {
  const id = gameId();
  for (let attempt = 0; waitingForReport() && gameId() === id; attempt += 1) {
    try {
      const report = await api.report(id);
      if (waitingForReport() && gameId() === id) patch({ report, phase: "report", pausedFrom: null, resumable: null });
      return;
    } catch (error) {
      const problem = handle(error);
      if (problem.kind === "missing" || problem.kind === "auth") return;
      if (attempt === 1) toast("Waiting for the lab", "Your debrief will appear as soon as the connection is back.", "info");
      await sleep(3000);
    }
  }
};

export const deduce = async (first: string, second: string) => {
  if (get().busy) return;
  patch({ busy: true });
  const known = new Set(get().investigation?.deductions.map((item) => item.title));
  try {
    const result = await api.deduce(gameId(), first, second);
    patch({ investigation: result.investigation });
    if (result.deduction && known.has(result.deduction.title)) toast("Already on the board", `${result.deduction.title} is pinned there already.`, "info");
    else if (result.deduction) {
      bus.emit({ type: "DEDUCTION_FORMED", deduction: result.deduction });
      toast(`Deduction: ${result.deduction.title}`, result.deduction.text, "clue");
    } else toast("No connection", result.detail ?? undefined, "info");
  } catch (error) {
    toast("No connection", handle(error).message, "info");
  } finally {
    patch({ busy: false });
  }
};

const storeHypotheses = (hypotheses: Hypothesis[]) => {
  patch({ hypotheses });
  try {
    window.localStorage.setItem(hypothesesKey(gameId()), JSON.stringify(hypotheses));
  } catch {
    return;
  }
};

export const addHypothesis = (name: string) => {
  const clean = name.trim().slice(0, 40);
  if (!clean) return;
  storeHypotheses([...get().hypotheses, { id: `${Date.now()}`, name: clean, support: [], contradict: [], confidence: "low", discarded: false }]);
  bus.emit({ type: "HYPOTHESIS_CREATED", name: clean });
};

export const updateHypothesis = (id: string, change: Partial<Hypothesis>) => {
  const before = get().hypotheses.find((item) => item.id === id);
  storeHypotheses(get().hypotheses.map((item) => (item.id === id ? { ...item, ...change } : item)));
  if (before && change.discarded === true) bus.emit({ type: "HYPOTHESIS_DISCARDED", name: before.name });
};

export const toggleEvidence = (id: string, source: string, side: "support" | "contradict") => {
  const item = get().hypotheses.find((hypothesis) => hypothesis.id === id);
  if (!item) return;
  const other = side === "support" ? "contradict" : "support";
  const list = item[side].includes(source) ? item[side].filter((entry) => entry !== source) : [...item[side], source];
  updateHypothesis(id, { [side]: list, [other]: item[other].filter((entry) => entry !== source) });
};

const SIMPLER: Record<Quality, Quality | null> = { high: "medium", medium: "low", low: null };

export const lowerQuality = () => {
  const { settings } = get();
  const next = SIMPLER[settings.quality];
  if (!next) return;
  saveSettings({ ...settings, quality: next });
  toast("Graphics lowered", `Quality set to ${next} to keep the game smooth. You can change it in Settings.`, "info");
};

export const pause = () => {
  const phase = get().phase;
  if (phase === "paused" || phase === "menu" || phase === "loading" || phase === "boot" || phase === "report") return;
  patch({ pausedFrom: phase, phase: "paused" });
};

export const resume = () => patch({ phase: get().pausedFrom ?? "explore", pausedFrom: null });

export const toMenu = async () => {
  patch({ phase: "menu", pausedFrom: null });
  try {
    const current = await api.current();
    patch({ resumable: current && current.status === "playing" ? current : null });
  } catch (error) {
    handle(error);
  }
};
