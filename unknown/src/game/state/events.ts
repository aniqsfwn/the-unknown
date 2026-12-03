import type { Clue, Deduction, Insight } from "../../api/client";

export type GameEvent =
  | { type: "CASE_STARTED" }
  | { type: "OBJECT_INSPECTED"; id: string }
  | { type: "DOCUMENT_READ"; id: string }
  | { type: "CLUE_DISCOVERED"; clue: Clue }
  | { type: "DRAWER_OPENED"; id: string }
  | { type: "QUESTION_ASKED"; text: string }
  | { type: "HOST_ANSWERED"; answer: string; insight?: Insight; left: number }
  | { type: "QUESTION_SPENT"; left: number }
  | { type: "HYPOTHESIS_CREATED"; name: string }
  | { type: "HYPOTHESIS_DISCARDED"; name: string }
  | { type: "DEDUCTION_FORMED"; deduction: Deduction }
  | { type: "PUZZLE_SOLVED"; puzzle: string }
  | { type: "PUZZLE_FAILED"; puzzle: string }
  | { type: "HINT_UNLOCKED" }
  | { type: "HINT_USED"; text: string }
  | { type: "GUESS_MADE"; text: string }
  | { type: "WRONG_GUESS"; left: number }
  | { type: "CASE_SOLVED" }
  | { type: "CASE_FAILED" }
  | { type: "CONNECTION_LOST" }
  | { type: "CONNECTION_RESTORED" };

type Listener = (event: GameEvent) => void;

const listeners = new Set<Listener>();

export const bus = {
  on(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  emit(event: GameEvent) {
    listeners.forEach((listener) => listener(event));
  },
};
