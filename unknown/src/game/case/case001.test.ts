import { describe, expect, it } from "vitest";
import type { Investigation, View } from "../../api/client";
import { objectives } from "../state/store";
import { CASE_FILE, DOCUMENTS, FOCUS, INTERACTIONS, STILLS, TERMINAL_FILES } from "./case001";

const view = (changes: Partial<View> = {}): View => ({
  id: "abc", category: "animal", history: [], used: 0, max: 20, left: 20, status: "playing",
  hint_ready: false, hinted: false, hint_after: 10, answer: null, ...changes,
});

const investigation = (clues: number, deductions = 0): Investigation => ({
  case: { id: "001", title: "The Unknown", incident: "" },
  sources: [],
  clues: Array.from({ length: clues }, (_, index) => ({ source: `s${index}`, title: "", text: "" })),
  deductions: Array.from({ length: deductions }, () => ({ clues: ["a", "b"] as [string, string], title: "", text: "" })),
  deductions_total: 3,
});

describe("case 001 puzzles agree with the backend answers", () => {
  it("orders the security stills by their timestamps as C, A, D, B", () => {
    const order = [...STILLS].sort((a, b) => a.time.localeCompare(b.time)).map((still) => still.id).join(",");
    expect(order).toBe("C,A,D,B");
  });

  it("leaves the sealed analysis unlisted and puts its reference where the player can find it", () => {
    expect(TERMINAL_FILES.find((file) => file.name.includes("K-47"))?.decoy).toBeNull();
    expect(CASE_FILE.lines.join(" ")).toContain("K-47");
  });

  it("points the drawer combination at the time of the incident", () => {
    expect(DOCUMENTS.clock?.text).toContain("4:17");
    expect(CASE_FILE.lines.join(" ")).toContain("04:17");
  });

  it("gives every focus shot an interaction that exists", () => {
    for (const key of Object.keys(FOCUS)) {
      if (key === "reveal" || key === "final_dark") continue;
      expect(INTERACTIONS).toHaveProperty(key);
    }
  });
});

describe("objectives", () => {
  it("follow the investigation as it progresses", () => {
    const start = objectives({ seen: [], investigation: investigation(0), view: view(), hypotheses: [] });
    expect(start.every((item) => !item.done)).toBe(true);
    const later = objectives({
      seen: ["case_file"],
      investigation: investigation(2, 1),
      view: view({ history: [{ who: "you", kind: "ask", text: "Is it alive?" }, { who: "host", kind: "ask", text: "yes" }] }),
      hypotheses: [{ id: "1", name: "Elephant", support: [], contradict: [], confidence: "low", discarded: false }],
    });
    expect(later.filter((item) => item.done).map((item) => item.key)).toEqual(["look", "evidence", "question", "connect", "hypothesis"]);
    const solved = objectives({ seen: [], investigation: null, view: view({ status: "won" }), hypotheses: [] });
    expect(solved.find((item) => item.key === "conclude")?.done).toBe(true);
  });
});
