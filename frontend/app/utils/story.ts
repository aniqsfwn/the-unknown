import type { Entry, Kind, View } from "./api";

export type Answer = "yes" | "no" | "sometimes" | "unclear";

export type Moment =
  | { type: "answer"; answer: Answer }
  | { type: "wrong"; guess: string }
  | { type: "hint"; text: string }
  | { type: "won" }
  | { type: "lost" }
  | { type: "none" };

export type Mood = "idle" | "listening" | "thinking" | Answer | "wrong" | "won" | "lost";

export type HintState = "locked" | "ready" | "used" | "closed";

export type Tension = "calm" | "tense" | "critical";

export type Turn = {
  key: string;
  number: number | null;
  kind: Kind;
  question: string | null;
  reply: string;
  answer: Answer | null;
};

const ANSWERS: Answer[] = ["yes", "no", "sometimes", "unclear"];

export const toAnswer = (text: string): Answer => {
  const word = text.trim().toLowerCase().replace(/[^a-z]/g, "");
  return (ANSWERS as string[]).includes(word) ? (word as Answer) : "unclear";
};

export const isOver = (view: View): boolean => view.status !== "playing";

export const momentFor = (before: View, after: View): Moment => {
  if (after.status === "won") return { type: "won" };
  if (after.status === "lost") return { type: "lost" };
  const fresh = after.history.slice(before.history.length);
  const reply = [...fresh].reverse().find((entry) => entry.who === "host");
  if (!reply) return { type: "none" };
  if (reply.kind === "ask") return { type: "answer", answer: toAnswer(reply.text) };
  if (reply.kind === "hint") return { type: "hint", text: reply.text };
  if (reply.kind === "guess") {
    const guess = [...fresh].reverse().find((entry) => entry.who === "you" && entry.kind === "guess");
    return { type: "wrong", guess: guess?.text ?? "" };
  }
  return { type: "none" };
};

export const moodFor = (moment: Moment): Mood => {
  if (moment.type === "answer") return moment.answer;
  if (moment.type === "wrong") return "wrong";
  if (moment.type === "won") return "won";
  if (moment.type === "lost") return "lost";
  return "idle";
};

export const turnsFrom = (history: Entry[]): Turn[] => {
  const turns: Turn[] = [];
  let number = 0;
  let open: Turn | null = null;
  history.forEach((entry, index) => {
    if (entry.who === "you") {
      number += 1;
      open = { key: `t${index}`, number, kind: entry.kind, question: entry.kind === "hint" ? null : entry.text, reply: "", answer: null };
      turns.push(open);
      return;
    }
    if (open && open.kind === entry.kind && open.reply === "") {
      open.reply = entry.text;
      open.answer = entry.kind === "ask" ? toAnswer(entry.text) : null;
      open = null;
      return;
    }
    turns.push({ key: `t${index}`, number: null, kind: entry.kind, question: null, reply: entry.text, answer: null });
  });
  return turns;
};

export const hintUsed = (view: View): boolean =>
  view.hinted ?? view.history.some((entry) => entry.kind === "hint");

export const hintText = (view: View): string | null =>
  view.history.find((entry) => entry.who === "host" && entry.kind === "hint")?.text ?? null;

export const hintStateFor = (view: View): HintState => {
  if (hintUsed(view)) return "used";
  if (isOver(view)) return "closed";
  return view.hint_ready ? "ready" : "locked";
};

export const questionsUntilHint = (view: View): number | null =>
  view.hint_after === undefined ? null : Math.max(view.hint_after - view.used, 0);

export const tensionFor = (view: View): Tension => {
  if (isOver(view)) return "calm";
  if (view.left <= 3) return "critical";
  if (view.left <= 6) return "tense";
  return "calm";
};

export const caseNumber = (id: string): string => id.slice(0, 4).toUpperCase();

export const tallyGroups = (max: number): number[] => {
  const groups: number[] = [];
  for (let start = 0; start < max; start += 5) groups.push(Math.min(5, max - start));
  return groups;
};

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

const HOST_LABELS: Record<Mood, string> = {
  idle: "The host is waiting",
  listening: "The host is listening",
  thinking: "The host is weighing your question",
  yes: "The host answered yes",
  no: "The host answered no",
  sometimes: "The host answered sometimes",
  unclear: "The host could not answer clearly",
  wrong: "The host rejected your guess",
  won: "The host concedes",
  lost: "The host closes the case",
};

export const hostLabel = (mood: Mood): string => HOST_LABELS[mood];

export type Stamp = { key: number; kind: Answer | "wrong" };
