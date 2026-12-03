import { useState } from "react";
import { resetTour, tourFinished } from "../game/tutorial/tour";

const CONTROLS: [string, string][] = [
  ["W A S D", "Walk"],
  ["Mouse", "Look around (click the view first)"],
  ["Shift", "Run"],
  ["Ctrl", "Crouch"],
  ["E", "Examine, use, talk; press again to put things down"],
  ["Tab", "Open or close your notebook"],
  ["F", "Flashlight on or off"],
  ["Esc", "Pause, or step back from a panel"],
];

const RULES: { title: string; text: string }[] = [
  { title: "Your goal", text: "Something appeared in the containment chamber during a blackout. Work out what it is, then name it at the console beside the chamber." },
  { title: "Searching is free", text: "Walk the room and examine anything that lights up when you look at it. Five pieces of evidence are hidden around the lab, and finding them never costs a question." },
  { title: "Twenty questions", text: "The Warden, the hologram by the chamber, knows the answer. It replies yes, no, sometimes or unclear. Every question costs one of your twenty, and so does a wrong conclusion." },
  { title: "One clue", text: "After ten questions the Warden offers one clue. It costs a question too." },
  { title: "Locked evidence", text: "Three pieces are sealed away: a desk drawer, the lab terminal and the security stills. Something elsewhere in the room tells you how to open each one." },
  { title: "Board and notebook", text: "Everything you find is pinned to the evidence board and written into your notebook. At the board, connect two clues that explain each other to make a deduction. In the notebook, write hypotheses and weigh the evidence for and against them." },
  { title: "Winning", text: "Name the subject correctly before your questions run out. Your rank rewards questions saved, evidence found, puzzles solved and deductions made." },
];

const TIPS = [
  "Read the evidence before you spend questions on things it already tells you.",
  "Start broad (is it alive, was it made by people), then narrow down.",
  "One question at a time: two questions in one sentence can't be answered.",
  "Write your guesses in the notebook as hypotheses before you commit.",
];

export const HowToPlay = ({ onBack }: { onBack: () => void }) => {
  const [finished, setFinished] = useState(tourFinished());
  return (
    <div className="glass-panel rise-in scrollbar-thin max-h-[88vh] w-[min(48rem,94vw)] overflow-y-auto rounded-sm px-8 py-7">
      <h2 className="display text-4xl text-parchment">How to play</h2>
      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_15rem]">
        <div className="space-y-4">
          {RULES.map((rule) => (
            <section key={rule.title}>
              <h3 className="text-xs tracking-[0.22em] text-tungsten uppercase">{rule.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-parchment/85">{rule.text}</p>
            </section>
          ))}
        </div>
        <div className="space-y-6">
          <section>
            <h3 className="text-xs tracking-[0.22em] text-tungsten uppercase">Controls</h3>
            <dl className="mt-2 space-y-2 text-sm">
              {CONTROLS.map(([key, label]) => (
                <div key={key} className="flex items-start gap-2">
                  <dt><span className="key whitespace-nowrap">{key}</span></dt>
                  <dd className="text-parchment/80">{label}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h3 className="text-xs tracking-[0.22em] text-tungsten uppercase">Tips</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-parchment/80">
              {TIPS.map((tip) => <li key={tip}>{tip}</li>)}
            </ul>
          </section>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-white/[0.08] pt-5">
        <button type="button" className="game-button" onClick={onBack}>Back</button>
        {finished ? (
          <button type="button" className="text-sm text-ash underline-offset-4 hover:text-parchment hover:underline" onClick={() => { resetTour(); setFinished(false); }}>
            Show the guided tour on my next case
          </button>
        ) : (
          <p className="text-sm text-ash">The guided tour is offered when you begin your next case.</p>
        )}
      </div>
    </div>
  );
};
