import type { InteractId } from "../case/case001";
import type { Phase } from "../state/store";

export type TourContext = {
  flags: Set<string>;
  phase: Phase;
  look: number;
  moved: number;
  elapsed: number;
  photoFound: boolean;
  asked: boolean;
};

export type TourStep = {
  id: string;
  title: string;
  body: string;
  next?: string;
  keys?: [string, string][];
  target?: InteractId;
  started?: (context: TourContext) => boolean;
  done: (context: TourContext) => boolean;
};

export const LOOK_GOAL = 1.1;
export const MOVE_GOAL = 2.2;

export const TOUR: TourStep[] = [
  {
    id: "look",
    title: "Look around",
    body: "Move the mouse to look around the lab.",
    keys: [["Mouse", "Look"]],
    done: ({ look }) => look >= LOOK_GOAL,
  },
  {
    id: "move",
    title: "Walk",
    body: "Walk with W A S D. Hold Shift to run, Ctrl to crouch.",
    keys: [["W A S D", "Walk"], ["Shift", "Run"], ["Ctrl", "Crouch"]],
    done: ({ moved }) => moved >= MOVE_GOAL,
  },
  {
    id: "case_file",
    title: "Read the case file",
    body: "Every case starts with its file. It's on the desk under the window. Look at it and press E.",
    next: "Note the reference K-47; you will need it. Press E again to put the file down.",
    keys: [["E", "Interact"]],
    target: "case_file",
    started: ({ flags }) => flags.has("read:case_file"),
    done: ({ flags, phase }) => flags.has("read:case_file") && phase !== "inspect",
  },
  {
    id: "photo",
    title: "Examine evidence",
    body: "The intake photograph beside the file is evidence. Examine it. Searching the room never costs a question.",
    next: "Evidence goes into your notebook and onto the evidence board. Press E to put it down.",
    keys: [["E", "Examine"]],
    target: "intake_photo",
    started: ({ photoFound }) => photoFound,
    done: ({ photoFound, phase }) => photoFound && phase !== "inspect",
  },
  {
    id: "notebook",
    title: "Open your notebook",
    body: "Press Tab to open your notebook. It keeps your evidence, every answer, and your hypotheses.",
    next: "Write a hypothesis here whenever you have a guess. Press Tab to close the notebook.",
    keys: [["Tab", "Notebook"]],
    started: ({ flags }) => flags.has("open:notebook"),
    done: ({ flags, phase }) => flags.has("open:notebook") && phase !== "notebook",
  },
  {
    id: "warden",
    title: "Meet the Warden",
    body: "The hologram beside the chamber is the Warden. It knows what the subject is. Walk up to it and press E.",
    keys: [["E", "Question"]],
    target: "host",
    done: ({ flags }) => flags.has("open:host"),
  },
  {
    id: "ask",
    title: "Ask a question",
    body: "Type a question with a yes or no answer and press Enter. Each one costs one of your twenty questions, so start broad.",
    done: ({ asked }) => asked,
  },
  {
    id: "leave",
    title: "Step away",
    body: "Press Esc to step away from the Warden, then click to keep exploring.",
    keys: [["Esc", "Step away"]],
    done: ({ phase }) => phase === "explore",
  },
  {
    id: "board",
    title: "The evidence board",
    body: "The cork board on the left wall holds everything you've found. Open it. Later, connect two clues that explain each other to make a deduction.",
    keys: [["E", "Review"]],
    target: "board",
    done: ({ flags }) => flags.has("open:board"),
  },
  {
    id: "locked",
    title: "Locked evidence",
    body: "Three pieces of evidence are sealed: a desk drawer, the lab terminal and the security stills. Clues elsewhere in the room open them.",
    done: ({ elapsed, phase }) => elapsed > 9000 && phase === "explore",
  },
  {
    id: "conclude",
    title: "Name the subject",
    body: "When you're sure, use the console beside the chamber to name the subject. A wrong answer costs a question. Good luck, investigator.",
    target: "final",
    done: ({ elapsed, phase, flags }) => (elapsed > 10000 && phase === "explore") || flags.has("open:final"),
  },
];
