import { create } from "zustand";
import type { Insight, Investigation, Report, User, View, WardenStatus } from "../../api/client";
import type { InteractId, ObjectiveKey } from "../case/case001";
import type { HostMood } from "../host/lines";

export type Phase =
  | "boot" | "menu" | "loading" | "briefing" | "explore" | "inspect" | "host" | "puzzle" | "notebook" | "board"
  | "final" | "reveal" | "report" | "paused";

export type PuzzleId = "drawer" | "terminal" | "stills";

export type Inspection = {
  id: InteractId;
  title: string;
  text: string;
  style: "document" | "photo" | "handwritten" | "clue";
  fresh?: boolean;
};

export type Confidence = "low" | "medium" | "high";

export type Hypothesis = {
  id: string;
  name: string;
  support: string[];
  contradict: string[];
  confidence: Confidence;
  discarded: boolean;
};

export type Quality = "low" | "medium" | "high";

export type Settings = {
  master: number;
  music: number;
  sfx: number;
  voice: boolean;
  subtitles: boolean;
  sensitivity: number;
  invertY: boolean;
  quality: Quality;
  reduceMotion: boolean;
};

export type Toast = { id: number; title: string; text?: string; tone: "clue" | "info" | "warn" | "good" };
export type HostSay = { key: number; text: string; mood: HostMood };
export type Ending = "won" | "lost" | null;
export type Tour = { active: boolean; step: number; stepStarted: number };

const SETTINGS_KEY = "unknown-settings";

const INTEGRATED_GPU = /intel|swiftshader|llvmpipe|mali|adreno|powervr|radeon\(tm\) graphics|vega \d+ graphics/i;

const startingQuality = (): Quality => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const renderer = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return INTEGRATED_GPU.test(renderer) ? "medium" : "high";
  } catch {
    return "medium";
  }
};

const defaultSettings = (): Settings => ({
  master: 0.8,
  music: 0.5,
  sfx: 0.8,
  voice: true,
  subtitles: true,
  sensitivity: 1,
  invertY: false,
  quality: typeof window !== "undefined" ? startingQuality() : "high",
  reduceMotion: typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
});

const loadSettings = (): Settings => {
  try {
    return { ...defaultSettings(), ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return defaultSettings();
  }
};

export const hypothesesKey = (gameId: string) => `unknown-hypotheses-${gameId}`;

export const loadHypotheses = (gameId: string): Hypothesis[] => {
  try {
    return JSON.parse(window.localStorage.getItem(hypothesesKey(gameId)) ?? "[]");
  } catch {
    return [];
  }
};

type GameState = {
  phase: Phase;
  pausedFrom: Phase | null;
  user: User | null;
  view: View | null;
  investigation: Investigation | null;
  report: Report | null;
  ending: Ending;
  focus: InteractId | null;
  active: InteractId | null;
  inspection: Inspection | null;
  puzzle: PuzzleId | null;
  hostAwake: boolean;
  hostMood: HostMood;
  hostSay: HostSay | null;
  lastInsight: Insight | null;
  toasts: Toast[];
  hypotheses: Hypothesis[];
  seen: InteractId[];
  cabinetOpen: boolean;
  torch: boolean;
  settings: Settings;
  connection: "ok" | "lost";
  busy: boolean;
  locked: boolean;
  resumable: View | null;
  warden: WardenStatus | null;
  loadingStep: number;
  tour: Tour;
  set: (patch: Partial<GameState>) => void;
};

export const useGame = create<GameState>((set) => ({
  phase: "boot",
  pausedFrom: null,
  user: null,
  view: null,
  investigation: null,
  report: null,
  ending: null,
  focus: null,
  active: null,
  inspection: null,
  puzzle: null,
  hostAwake: false,
  hostMood: "dormant",
  hostSay: null,
  lastInsight: null,
  toasts: [],
  hypotheses: [],
  seen: [],
  cabinetOpen: false,
  torch: true,
  settings: loadSettings(),
  connection: "ok",
  busy: false,
  locked: false,
  resumable: null,
  warden: null,
  loadingStep: 0,
  tour: { active: false, step: 0, stepStarted: 0 },
  set: (patch) => set(patch),
}));

export const saveSettings = (settings: Settings) => {
  useGame.getState().set({ settings });
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
};

export const found = (investigation: Investigation | null, source: string) =>
  investigation?.sources.find((item) => item.id === source)?.found ?? false;

export const objectives = (state: Pick<GameState, "seen" | "investigation" | "view" | "hypotheses">): { key: ObjectiveKey; done: boolean }[] => {
  const asked = state.view?.history.some((entry) => entry.who === "you" && entry.kind === "ask") ?? false;
  return [
    { key: "look", done: state.seen.length > 0 },
    { key: "evidence", done: (state.investigation?.clues.length ?? 0) >= 2 },
    { key: "question", done: asked },
    { key: "connect", done: (state.investigation?.deductions.length ?? 0) >= 1 },
    { key: "hypothesis", done: state.hypotheses.some((item) => !item.discarded) },
    { key: "conclude", done: state.view?.status === "won" },
  ];
};

export const isOverlayPhase = (phase: Phase) =>
  phase === "inspect" || phase === "host" || phase === "puzzle" || phase === "notebook" || phase === "board" || phase === "final";
