import { describe, expect, it } from "vitest";
import { isView, problemFor, safeNext, type View } from "../app/utils/api";
import { hintStateFor, momentFor, questionsUntilHint, tallyGroups, tensionFor, toAnswer, turnsFrom } from "../app/utils/story";

const base: View = {
  id: "abcd1234", category: "animal", history: [], used: 0, max: 20, left: 20,
  status: "playing", hint_ready: false, hinted: false, hint_after: 10, answer: null,
};

const after = (changes: Partial<View>): View => ({ ...base, ...changes });

describe("toAnswer", () => {
  it("keeps the four host words and turns anything else into unclear", () => {
    expect(toAnswer("yes")).toBe("yes");
    expect(toAnswer(" Sometimes. ")).toBe("sometimes");
    expect(toAnswer("maybe")).toBe("unclear");
  });
});

describe("momentFor", () => {
  it("reads a host answer", () => {
    const next = after({ used: 1, left: 19, history: [
      { who: "you", kind: "ask", text: "Does it have a trunk?" }, { who: "host", kind: "ask", text: "yes" }] });
    expect(momentFor(base, next)).toEqual({ type: "answer", answer: "yes" });
  });

  it("reads a wrong guess while the game goes on", () => {
    const next = after({ used: 1, left: 19, history: [
      { who: "you", kind: "guess", text: "penguin" }, { who: "host", kind: "guess", text: "No, that is not it." }] });
    expect(momentFor(base, next)).toEqual({ type: "wrong", guess: "penguin" });
  });

  it("trusts the server status for a win or a loss", () => {
    expect(momentFor(base, after({ status: "won", answer: "elephant" }))).toEqual({ type: "won" });
    expect(momentFor(base, after({ status: "lost", answer: "elephant" }))).toEqual({ type: "lost" });
  });

  it("reads a hint", () => {
    const next = after({ hinted: true, history: [
      { who: "you", kind: "hint", text: "Hint, please." }, { who: "host", kind: "hint", text: "It is grey." }] });
    expect(momentFor(base, next)).toEqual({ type: "hint", text: "It is grey." });
  });
});

describe("turnsFrom", () => {
  it("pairs each move with its reply and numbers the moves", () => {
    const turns = turnsFrom([
      { who: "you", kind: "ask", text: "Is it big?" }, { who: "host", kind: "ask", text: "no" },
      { who: "you", kind: "hint", text: "Hint, please." }, { who: "host", kind: "hint", text: "It is sweet." },
      { who: "host", kind: "reveal", text: "Out of questions. It was the banana." },
    ]);
    expect(turns.map((turn) => [turn.number, turn.kind, turn.question, turn.reply, turn.answer])).toEqual([
      [1, "ask", "Is it big?", "no", "no"],
      [2, "hint", null, "It is sweet.", null],
      [null, "reveal", null, "Out of questions. It was the banana.", null],
    ]);
  });
});

describe("hint and tension", () => {
  it("follows the server's hint flags", () => {
    expect(hintStateFor(base)).toBe("locked");
    expect(hintStateFor(after({ used: 10, left: 10, hint_ready: true }))).toBe("ready");
    expect(hintStateFor(after({ hinted: true }))).toBe("used");
    expect(hintStateFor(after({ status: "lost" }))).toBe("closed");
    expect(questionsUntilHint(after({ used: 7 }))).toBe(3);
    expect(questionsUntilHint({ ...base, hint_after: undefined })).toBeNull();
  });

  it("gets tense near the end", () => {
    expect(tensionFor(after({ left: 12 }))).toBe("calm");
    expect(tensionFor(after({ left: 5 }))).toBe("tense");
    expect(tensionFor(after({ left: 2 }))).toBe("critical");
  });

  it("splits twenty marks into four groups of five", () => {
    expect(tallyGroups(20)).toEqual([5, 5, 5, 5]);
  });
});

describe("api checks", () => {
  it("rejects a response that is not a game view", () => {
    expect(isView(base)).toBe(true);
    expect(isView({ ...base, status: "paused" })).toBe(false);
    expect(isView({ detail: "boom" })).toBe(false);
  });

  it("maps server codes to readable problems", () => {
    expect(problemFor(409, "You have already used your hint.").message).toBe("You have already used your hint.");
    expect(problemFor(404, "x").kind).toBe("missing");
    expect(problemFor(401, "Sign in to continue.").kind).toBe("auth");
    expect(problemFor(502, "Bad gateway").kind).toBe("network");
    expect(problemFor(429, "Too many").message).toBe("Too many");
    expect(problemFor(500, "Traceback ...").message).not.toContain("Traceback");
  });
});

describe("safeNext", () => {
  it("only follows paths inside this site", () => {
    expect(safeNext("/leaderboard")).toBe("/leaderboard");
    expect(safeNext("//evil.example")).toBe("/unknown/");
    expect(safeNext("https://evil.example")).toBe("/unknown/");
    expect(safeNext(String.raw`/\evil.example`)).toBe("/unknown/");
    expect(safeNext(undefined)).toBe("/unknown/");
  });
});
