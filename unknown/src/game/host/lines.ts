export type HostMood = "dormant" | "idle" | "listening" | "thinking" | "yes" | "no" | "sometimes" | "unclear" | "stern" | "pleased" | "dark";

const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

export const HOST_NAME = "Warden";

export const LINES = {
  wake: () => "Investigator. I have been waiting. Ask, and I will answer. One word, no more.",
  greet: () => pick(["Ask.", "I am listening.", "Go on, investigator.", "Your question?"]),
  answer: (answer: string) => {
    if (answer === "yes") return pick(["Yes.", "Yes.", "Yes. Write that down."]);
    if (answer === "no") return pick(["No.", "No.", "No. Look elsewhere."]);
    if (answer === "sometimes") return pick(["Sometimes.", "Sometimes. It depends."]);
    return pick(["Unclear. Ask it another way.", "I cannot answer that cleanly."]);
  },
  pressure: (left: number) => {
    if (left === 5) return "Five questions remain. Choose them carefully.";
    if (left === 3) return "Three left. Your evidence should be doing more of the work now.";
    if (left === 1) return "One question left. After that, the chamber decides.";
    return null;
  },
  hintIntro: () => "You have earned one clue. Listen carefully.",
  confirm: () => "Are you certain?",
  wrong: () => pick(["That conclusion does not fit the evidence.", "No. The evidence says otherwise.", "Wrong. Return to the evidence."]),
  victory: () => "Correct. You saw what the sensors could not.",
  failure: () => "Your questions are spent. The chamber stays closed.",
  idle: () => pick(["The evidence is patient. So am I.", "You have not asked me anything.", "Everything you need is in this room."]),
  busy: () => "Hold on. My line to the lab systems is unstable.",
  offline: () => "My connection to the AI service failed. That question was not counted.",
};
