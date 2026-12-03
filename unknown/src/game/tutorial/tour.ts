import { useEffect } from "react";
import { audio } from "../audio/audio";
import { head, look } from "../player/input";
import { toast } from "../state/actions";
import { bus } from "../state/events";
import { found, useGame } from "../state/store";
import { TOUR, type TourContext } from "./steps";

const DONE_KEY = "unknown-tour-done";
const TICK_MS = 150;

const progress = { flags: new Set<string>(), look: 0, moved: 0, yaw: 0, pitch: 0, x: 0, z: 0 };

export const tourFinished = () => {
  try {
    return window.localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return false;
  }
};

export const resetTour = () => {
  try {
    window.localStorage.removeItem(DONE_KEY);
  } catch {
    return;
  }
};

const remember = () => {
  try {
    window.localStorage.setItem(DONE_KEY, "1");
  } catch {
    return;
  }
};

export const startTour = () => {
  progress.flags.clear();
  progress.look = 0;
  progress.moved = 0;
  progress.yaw = look.yaw;
  progress.pitch = look.pitch;
  progress.x = head.x;
  progress.z = head.z;
  useGame.getState().set({ tour: { active: true, step: 0, stepStarted: performance.now() } });
};

export const endTour = (completed: boolean) => {
  remember();
  useGame.getState().set({ tour: { active: false, step: 0, stepStarted: 0 } });
  if (completed) {
    audio.unlock();
    toast("Guided tour complete", "You know the basics. Your objectives take over from here.", "good");
  }
};

const context = (): TourContext => {
  const state = useGame.getState();
  const asked = progress.flags.has("answered") ||
    (state.view?.history.some((entry) => entry.who === "you" && entry.kind === "ask") ?? false);
  return {
    flags: progress.flags,
    phase: state.phase,
    look: progress.look,
    moved: progress.moved,
    elapsed: performance.now() - state.tour.stepStarted,
    photoFound: found(state.investigation, "intake_photo"),
    asked,
  };
};

const measure = () => {
  const { phase } = useGame.getState();
  const turned = Math.abs(look.yaw - progress.yaw) + Math.abs(look.pitch - progress.pitch);
  const walked = Math.hypot(head.x - progress.x, head.z - progress.z);
  if (phase === "explore") {
    progress.look += Math.min(turned, 0.6);
    if (walked < 1) progress.moved += walked;
  }
  progress.yaw = look.yaw;
  progress.pitch = look.pitch;
  progress.x = head.x;
  progress.z = head.z;
};

const tick = () => {
  const state = useGame.getState();
  if (!state.tour.active || state.phase === "paused") return;
  measure();
  const step = TOUR[state.tour.step];
  if (!step) return endTour(true);
  if (!step.done(context())) return;
  const next = state.tour.step + 1;
  if (next >= TOUR.length) return endTour(true);
  audio.step();
  state.set({ tour: { active: true, step: next, stepStarted: performance.now() } });
};

bus.on((event) => {
  if (!useGame.getState().tour.active) return;
  if (event.type === "DOCUMENT_READ") progress.flags.add(`read:${event.id}`);
  if (event.type === "HOST_ANSWERED") progress.flags.add("answered");
});

useGame.subscribe((state, before) => {
  if (state.tour.active && state.phase !== before.phase) progress.flags.add(`open:${state.phase}`);
});

export const useTour = () => {
  useEffect(() => {
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
};
