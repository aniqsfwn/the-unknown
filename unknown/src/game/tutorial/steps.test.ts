import { describe, expect, it } from "vitest";
import { INTERACTIONS } from "../case/case001";
import { LOOK_GOAL, MOVE_GOAL, TOUR, type TourContext } from "./steps";

const base = (): TourContext => ({
  flags: new Set(), phase: "explore", look: 0, moved: 0, elapsed: 0, photoFound: false, asked: false,
});

const play: Record<string, (context: TourContext) => void> = {
  look: (context) => { context.look = LOOK_GOAL; },
  move: (context) => { context.moved = MOVE_GOAL; },
  case_file: (context) => { context.flags.add("read:case_file"); context.phase = "explore"; },
  photo: (context) => { context.photoFound = true; context.phase = "explore"; },
  notebook: (context) => { context.flags.add("open:notebook"); context.phase = "explore"; },
  warden: (context) => { context.flags.add("open:host"); context.phase = "host"; },
  ask: (context) => { context.asked = true; },
  leave: (context) => { context.phase = "explore"; },
  board: (context) => { context.flags.add("open:board"); context.phase = "board"; },
  locked: (context) => { context.phase = "explore"; context.elapsed = 9500; },
  conclude: (context) => { context.elapsed = 10500; },
};

describe("guided tour", () => {
  it("has an action for every step, and every waypoint is a real object", () => {
    for (const step of TOUR) {
      expect(play).toHaveProperty(step.id);
      if (step.target) expect(INTERACTIONS).toHaveProperty(step.target);
    }
  });

  it("does not finish a step before the player does it", () => {
    const context = base();
    context.phase = "host";
    for (const step of TOUR) {
      if (step.id === "leave") continue;
      expect(step.done({ ...context, phase: step.id === "locked" || step.id === "conclude" ? "explore" : context.phase }), step.id).toBe(false);
    }
  });

  it("finishes every step once the player has done it, in order", () => {
    const context = base();
    for (const step of TOUR) {
      context.elapsed = 0;
      play[step.id](context);
      expect(step.done(context), step.id).toBe(true);
    }
  });

  it("waits for the player to put a document down before moving on", () => {
    const reading = { ...base(), flags: new Set(["read:case_file"]), phase: "inspect" as const };
    const caseFile = TOUR.find((step) => step.id === "case_file")!;
    expect(caseFile.started?.(reading)).toBe(true);
    expect(caseFile.done(reading)).toBe(false);
    expect(caseFile.done({ ...reading, phase: "explore" })).toBe(true);
  });
});
