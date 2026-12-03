import { useMemo, useState } from "react";
import { CASE_FILE, OBJECTIVES } from "../game/case/case001";
import { addHypothesis, toggleEvidence, updateHypothesis } from "../game/state/actions";
import { closeAndLock } from "../game/state/controls";
import { objectives, useGame, type Confidence } from "../game/state/store";

type Tab = "case" | "evidence" | "questions" | "hypotheses" | "deductions";

const TABS: { key: Tab; label: string }[] = [
  { key: "case", label: "Case" },
  { key: "evidence", label: "Evidence" },
  { key: "questions", label: "Questions" },
  { key: "hypotheses", label: "Hypotheses" },
  { key: "deductions", label: "Deductions" },
];

const ANSWER_TONE: Record<string, string> = { yes: "text-[#1f6a3a]", no: "text-[#8a2418]", sometimes: "text-[#8a6a10]", unclear: "text-[#2f5470]" };

const Hypotheses = () => {
  const hypotheses = useGame((state) => state.hypotheses);
  const clues = useGame((state) => state.investigation?.clues ?? []);
  const [name, setName] = useState("");
  const [showDiscarded, setShowDiscarded] = useState(false);
  const shown = hypotheses.filter((item) => showDiscarded || !item.discarded);
  return (
    <div>
      <p className="text-sm text-ink/70">Write down what you think the subject might be, then weigh each piece of evidence for or against it. Nothing here is checked until you make your final conclusion.</p>
      <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); addHypothesis(name); setName(""); }}>
        <label htmlFor="new-hypothesis" className="sr-only">New hypothesis</label>
        <input id="new-hypothesis" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="It might be a…" className="hand min-w-0 flex-1 border-b-2 border-ink/30 bg-transparent text-2xl text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none" />
        <button type="submit" disabled={!name.trim()} className="rounded-full bg-ink px-4 text-sm text-paper disabled:opacity-30">Add</button>
      </form>
      <div className="mt-5 space-y-4">
        {shown.length === 0 && <p className="hand text-2xl text-ink/50">No hypotheses yet.</p>}
        {shown.map((item) => {
          const support = item.support.length;
          const against = item.contradict.length;
          return (
            <div key={item.id} className={`border-l-4 pl-4 ${item.discarded ? "border-ink/20 opacity-55" : against > support ? "border-[#8a2418]" : "border-[#1f6a3a]"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className={`hand text-3xl text-ink ${item.discarded ? "line-through" : ""}`}>{item.name}</p>
                <div className="flex items-center gap-1 text-xs">
                  {(["low", "medium", "high"] as Confidence[]).map((level) => (
                    <button key={level} type="button" aria-pressed={item.confidence === level} onClick={() => updateHypothesis(item.id, { confidence: level })}
                      className={`rounded-full px-2 py-0.5 capitalize ${item.confidence === level ? "bg-ink text-paper" : "text-ink/60 hover:text-ink"}`}>{level}</button>
                  ))}
                  <button type="button" onClick={() => updateHypothesis(item.id, { discarded: !item.discarded })} className="ml-2 text-ink/60 underline-offset-2 hover:text-ink hover:underline">
                    {item.discarded ? "Restore" : "Discard"}
                  </button>
                </div>
              </div>
              <p className="text-xs text-ink/60">{support} supporting · {against} against</p>
              {clues.length > 0 ? (
                <ul className="mt-2 space-y-1">
                  {clues.map((clue) => {
                    const forIt = item.support.includes(clue.source);
                    const againstIt = item.contradict.includes(clue.source);
                    return (
                      <li key={clue.source} className="flex items-center gap-2 text-sm text-ink/85">
                        <button type="button" aria-label={`${clue.title} supports ${item.name}`} aria-pressed={forIt} onClick={() => toggleEvidence(item.id, clue.source, "support")}
                          className={`grid h-6 w-6 place-items-center rounded border ${forIt ? "border-[#1f6a3a] bg-[#1f6a3a] text-paper" : "border-ink/30 text-ink/50"}`}>✓</button>
                        <button type="button" aria-label={`${clue.title} contradicts ${item.name}`} aria-pressed={againstIt} onClick={() => toggleEvidence(item.id, clue.source, "contradict")}
                          className={`grid h-6 w-6 place-items-center rounded border ${againstIt ? "border-[#8a2418] bg-[#8a2418] text-paper" : "border-ink/30 text-ink/50"}`}>✗</button>
                        {clue.title}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-ink/50">Find evidence to weigh against this.</p>
              )}
            </div>
          );
        })}
      </div>
      {hypotheses.some((item) => item.discarded) && (
        <button type="button" onClick={() => setShowDiscarded(!showDiscarded)} className="mt-4 text-xs text-ink/60 underline-offset-2 hover:underline">
          {showDiscarded ? "Hide discarded" : "Show discarded"}
        </button>
      )}
    </div>
  );
};

export const Notebook = () => {
  const [tab, setTab] = useState<Tab>("case");
  const state = useGame();
  const { view, investigation } = state;
  const progress = objectives(state);
  const pairs = useMemo(() => {
    if (!view) return [];
    const list: { question: string; answer: string; kind: string }[] = [];
    view.history.forEach((entry, index) => {
      const reply = view.history[index + 1];
      if (entry.who === "you" && reply?.who === "host") list.push({ question: entry.kind === "hint" ? "Asked for a clue" : entry.text, answer: reply.text, kind: entry.kind });
    });
    return list;
  }, [view]);
  if (!view) return null;
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/70 px-4">
      <div className="paper ruled rise-in relative flex h-[min(46rem,90vh)] w-[min(60rem,96vw)] flex-col rounded-sm">
        <div className="absolute inset-y-0 left-12 w-px bg-[#b8432f]/40" aria-hidden="true" />
        <header className="flex items-center justify-between gap-4 border-b border-ink/15 py-4 pr-6 pl-16">
          <h2 className="hand text-4xl text-ink">Case notes</h2>
          <nav className="flex flex-wrap gap-1" aria-label="Notebook sections" role="tablist">
            {TABS.map((item) => (
              <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)}
                className={`rounded-full px-3 py-1.5 text-sm ${tab === item.key ? "bg-ink text-paper" : "text-ink/70 hover:text-ink"}`}>{item.label}</button>
            ))}
          </nav>
          <button type="button" onClick={closeAndLock} className="text-sm text-ink/70 hover:text-ink"><span className="key !border-ink/40 !bg-transparent !text-ink">Tab</span> Close</button>
        </header>
        <div className="scrollbar-thin flex-1 overflow-y-auto py-6 pr-8 pl-16">
          {tab === "case" && (
            <div className="space-y-6">
              <section>
                <h3 className="display text-2xl text-ink">Case 001 · The Unknown</h3>
                <p className="mt-2 text-ink/85">{CASE_FILE.lines[1]}</p>
                <p className="mt-2 text-ink/85">Classification: <strong className="capitalize">{view.category}</strong>. Reference K-47.</p>
                <p className="mt-2 text-ink/85">Questions remaining: <strong>{view.left}</strong> of {view.max}. {view.hinted ? "Clue used." : view.hint_ready ? "The Warden will give you one clue." : `One clue unlocks after ${view.hint_after ?? 10} questions.`}</p>
              </section>
              <section>
                <h3 className="display text-2xl text-ink">Objectives</h3>
                <ul className="mt-2 space-y-1">
                  {OBJECTIVES.map((objective) => {
                    const done = progress.find((item) => item.key === objective.key)?.done;
                    return <li key={objective.key} className={`hand text-2xl ${done ? "text-ink/40 line-through" : "text-ink"}`}>{done ? "✓ " : "○ "}{objective.text}</li>;
                  })}
                </ul>
              </section>
              <section>
                <h3 className="display text-2xl text-ink">How to work this case</h3>
                <p className="mt-2 text-ink/80">Searching the room is free. Some evidence is locked behind something you need to work out. Questions, wrong conclusions and the clue each cost one of your twenty. Broad questions first, then narrow ones.</p>
              </section>
            </div>
          )}
          {tab === "evidence" && (
            <div className="space-y-5">
              <p className="text-sm text-ink/70">{investigation?.clues.length ?? 0} of {investigation?.sources.length ?? 5} pieces of evidence found.</p>
              {investigation?.clues.map((clue) => (
                <article key={clue.source}>
                  <h3 className="display text-xl text-ink">{clue.title}</h3>
                  <p className="mt-1 leading-relaxed text-ink/85">{clue.text}</p>
                </article>
              ))}
              {investigation?.sources.filter((source) => !source.found).map((source) => (
                <p key={source.id} className="hand text-2xl text-ink/45">{source.kind === "puzzle" ? "Something here is still locked away…" : "Something in this room hasn't been examined yet…"}</p>
              ))}
            </div>
          )}
          {tab === "questions" && (
            <ol className="space-y-3">
              {pairs.length === 0 && <p className="hand text-2xl text-ink/50">You haven't asked the Warden anything yet.</p>}
              {pairs.map((pair, index) => (
                <li key={index} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-3">
                  <span className="display text-ink/50 tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                  <span className="text-ink/90">{pair.kind === "guess" ? <>Concluded: <em className="capitalize">{pair.question}</em></> : pair.question}</span>
                  <span className={`text-sm font-semibold tracking-wide uppercase ${pair.kind === "ask" ? ANSWER_TONE[pair.answer] ?? "" : "text-ink/70 normal-case"}`}>
                    {pair.kind === "ask" ? pair.answer : pair.kind === "guess" ? (pair.answer.startsWith("No") ? "Wrong" : "Correct") : pair.answer}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {tab === "hypotheses" && <Hypotheses />}
          {tab === "deductions" && (
            <div className="space-y-4">
              <p className="text-sm text-ink/70">Connect evidence at the board on the left wall. {investigation?.deductions.length ?? 0} of {investigation?.deductions_total ?? 3} found.</p>
              {investigation?.deductions.map((deduction) => (
                <article key={deduction.title}>
                  <h3 className="hand text-3xl text-[#7a1610]">{deduction.title}</h3>
                  <p className="text-ink/85">{deduction.text}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
