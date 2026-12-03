export type Tone = "calm" | "tense" | "critical" | "won" | "lost";

export const useTone = () => useState<Tone>("atmosphere-tone", () => "calm");
