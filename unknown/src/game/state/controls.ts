import { useEffect } from "react";
import { audio } from "../audio/audio";
import { closeOverlay, interact, pause } from "./actions";
import { isOverlayPhase, useGame } from "./store";

export const canvasElement = () => document.querySelector("canvas");

export const lockPointer = () => {
  const canvas = canvasElement();
  if (!canvas || document.pointerLockElement === canvas) return;
  try {
    const result = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    result?.catch?.(() => undefined);
  } catch {
    return;
  }
};

export const closeAndLock = () => {
  closeOverlay();
  lockPointer();
};

export const useControls = () => {
  useEffect(() => {
    const change = () => {
      const locked = document.pointerLockElement === canvasElement();
      const { phase } = useGame.getState();
      useGame.getState().set({ locked });
      if (!locked && phase === "explore") pause();
    };
    const unsubscribe = useGame.subscribe((state, before) => {
      if (state.phase !== before.phase && state.phase !== "explore" && document.pointerLockElement) document.exitPointerLock();
      if (state.settings !== before.settings) audio.apply(state.settings);
    });
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select")) {
        if (event.key === "Escape") (event.target as HTMLElement).blur();
        return;
      }
      const state = useGame.getState();
      if (event.code === "KeyE") {
        if (state.phase === "explore" && state.focus) void interact(state.focus);
        else if (state.phase === "inspect") closeAndLock();
      } else if (event.code === "Tab" || event.code === "KeyN") {
        event.preventDefault();
        if (state.phase === "explore") state.set({ phase: "notebook", active: "notebook" });
        else if (state.phase === "notebook") closeAndLock();
      } else if (event.code === "KeyF" && state.phase === "explore") {
        state.set({ torch: !state.torch });
        audio.click();
      } else if (event.code === "Escape") {
        if (isOverlayPhase(state.phase)) closeOverlay();
        else if (state.phase === "explore") pause();
      }
    };
    document.addEventListener("pointerlockchange", change);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerlockchange", change);
      window.removeEventListener("keydown", key);
      unsubscribe();
    };
  }, []);
};
