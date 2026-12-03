import { useEffect, useRef, useState } from "react";
import { QUESTION_STARTERS } from "../game/case/case001";
import { HOST_NAME, LINES } from "../game/host/lines";
import { ask, closeOverlay, conclude, deduce, hostSays, requestHint } from "../game/state/actions";
import { closeAndLock } from "../game/state/controls";
import { useGame } from "../game/state/store";

const MIN = 2;
const MAX = 200;

export const InspectPanel = () => {
  const inspection = useGame((state) => state.inspection);
  if (!inspection) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3 md:inset-x-auto md:inset-y-0 md:right-0 md:w-[min(30rem,46vw)] md:items-center md:p-0 md:pr-8">
      <article className="paper rise-in scrollbar-thin pointer-events-auto max-h-[58vh] w-full overflow-y-auto px-6 py-5 md:max-h-[86vh] md:rotate-[0.6deg] md:px-8 md:py-7">
        {inspection.fresh && (
          <p className="stamp mb-4 inline-block text-xs text-[#8a2418]">New evidence</p>
        )}
        <h2 className={`${inspection.style === "handwritten" ? "hand text-4xl" : "display text-3xl"} text-ink`}>{inspection.title}</h2>
        <div className={`mt-4 space-y-3 whitespace-pre-line leading-relaxed text-ink/90 ${inspection.style === "handwritten" ? "hand text-2xl" : "text-[0.98rem]"}`}>
          {inspection.text}
        </div>
        {inspection.fresh && <p className="mt-5 text-xs text-ink/60">Added to your notebook and pinned to the evidence board.</p>}
        <button type="button" onClick={closeAndLock} className="mt-6 inline-flex items-center gap-2 text-sm text-ink/70 hover:text-ink">
          <span className="key !border-ink/40 !bg-transparent !text-ink">E</span> Put it back
        </button>
      </article>
    </div>
  );
};

export const HostPanel = () => {
  const view = useGame((state) => state.view);
  const busy = useGame((state) => state.busy);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => input.current?.focus(), 600);
    return () => window.clearTimeout(timer);
  }, []);
  if (!view) return null;
  const submit = () => {
    const question = text.trim();
    if (question.length < MIN) {
      setError(`Write at least ${MIN} characters.`);
      return;
    }
    setError(null);
    setText("");
    void ask(question);
    window.setTimeout(() => input.current?.focus(), 50);
  };
  const untilHint = Math.max(0, (view.hint_after ?? 10) - view.used);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-6 pb-8">
      <div className="glass-panel rise-in pointer-events-auto w-[min(44rem,96vw)] rounded-sm px-6 py-5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs tracking-[0.28em] text-signal uppercase">Questioning the {HOST_NAME}</p>
          <p className="text-xs text-ash">{view.left} of {view.max} left · each question costs one</p>
        </div>
        <form className="mt-3 flex items-center gap-3 border-b border-signal/40 pb-2 focus-within:border-signal" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <span className="text-signal">›</span>
          <label htmlFor="host-question" className="sr-only">Your question for the Warden</label>
          <input
            id="host-question"
            ref={input}
            value={text}
            maxLength={MAX}
            disabled={busy || view.status !== "playing"}
            onChange={(event) => { setText(event.target.value); setError(null); }}
            placeholder={busy ? "The Warden is considering…" : "Ask a yes or no question"}
            autoComplete="off"
            className="display min-w-0 flex-1 bg-transparent py-2 text-2xl text-parchment placeholder:text-ash/50 focus:outline-none"
          />
          <span className="text-xs tabular-nums text-ash">{text.length}/{MAX}</span>
          <button type="submit" disabled={busy || !text.trim()} className="rounded-full bg-signal px-5 py-2 text-sm font-semibold text-night disabled:opacity-35">Ask</button>
        </form>
        {error && <p role="alert" className="mt-2 text-xs text-ember">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Question starters">
          {QUESTION_STARTERS.map((starter) => (
            <button key={starter.label} type="button" disabled={busy} onClick={() => { setText(starter.text); input.current?.focus(); }}
              className="rounded-full border border-white/10 px-3 py-1 text-xs text-ash transition-colors hover:border-signal/50 hover:text-parchment">
              {starter.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/[0.06] pt-3">
          {view.hinted ? (
            <p className="text-xs text-ash">You have used your clue.</p>
          ) : view.hint_ready ? (
            <button type="button" disabled={busy} onClick={() => void requestHint()} className="rounded-full border border-tungsten/60 px-4 py-1.5 text-xs text-tungsten-hot hover:bg-tungsten/10">
              Ask for your one clue (costs a question)
            </button>
          ) : (
            <p className="text-xs text-ash">The Warden offers one clue after {view.hint_after ?? 10} questions. {untilHint} to go.</p>
          )}
          <button type="button" onClick={closeAndLock} className="text-xs text-ash hover:text-parchment"><span className="key mr-1.5">Esc</span>Step away</button>
        </div>
      </div>
    </div>
  );
};

export const BoardPanel = () => {
  const investigation = useGame((state) => state.investigation);
  const busy = useGame((state) => state.busy);
  const [picked, setPicked] = useState<string[]>([]);
  if (!investigation) return null;
  const toggle = (source: string) => setPicked((current) => (current.includes(source) ? current.filter((item) => item !== source) : [...current, source].slice(-2)));
  const connect = async () => {
    if (picked.length !== 2) return;
    await deduce(picked[0], picked[1]);
    setPicked([]);
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3 md:inset-x-auto md:inset-y-0 md:right-0 md:w-[min(26rem,40vw)] md:items-center md:p-0 md:pr-6">
      <div className="glass-panel rise-in scrollbar-thin pointer-events-auto max-h-[60vh] w-full overflow-y-auto px-6 py-6 md:max-h-[90vh]">
        <p className="text-xs tracking-[0.28em] text-tungsten uppercase">Evidence board</p>
        <h2 className="display mt-1 text-3xl text-parchment">Connect the evidence</h2>
        <p className="mt-2 text-sm text-ash">Pick two pieces of evidence that you think explain each other. If they connect, a deduction is pinned between them.</p>
        {investigation.clues.length < 2 ? (
          <p className="mt-6 text-sm text-parchment/80">You need at least two pieces of evidence. {investigation.clues.length} found so far.</p>
        ) : (
          <ul className="mt-5 space-y-2">
            {investigation.clues.map((clue) => (
              <li key={clue.source}>
                <button type="button" aria-pressed={picked.includes(clue.source)} onClick={() => toggle(clue.source)}
                  className={`w-full rounded-sm border px-4 py-2.5 text-left text-sm transition-colors ${picked.includes(clue.source) ? "border-ember bg-oxblood/20 text-parchment" : "border-white/10 text-parchment/80 hover:border-white/30"}`}>
                  {clue.title}
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" disabled={picked.length !== 2 || busy} onClick={() => void connect()} className="mt-5 w-full rounded-full bg-oxblood py-2.5 text-sm font-semibold text-parchment disabled:opacity-35">
          {busy ? "Thinking…" : "Connect with red string"}
        </button>
        <p className="mt-4 text-xs text-ash">{investigation.deductions.length} of {investigation.deductions_total} deductions made.</p>
        <button type="button" onClick={closeAndLock} className="mt-4 text-xs text-ash hover:text-parchment"><span className="key mr-1.5">Esc</span>Step back</button>
      </div>
    </div>
  );
};

export const FinalPanel = () => {
  const view = useGame((state) => state.view);
  const hypotheses = useGame((state) => state.hypotheses);
  const busy = useGame((state) => state.busy);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<"choose" | "confirm" | "wrong">("choose");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => input.current?.focus(), 900);
    return () => window.clearTimeout(timer);
  }, []);
  if (!view) return null;
  const order = { high: 0, medium: 1, low: 2 };
  const picks = hypotheses.filter((item) => !item.discarded).sort((a, b) => order[a.confidence] - order[b.confidence]);
  const propose = () => {
    if (text.trim().length < MIN) return;
    setStage("confirm");
    hostSays(LINES.confirm(), "stern");
  };
  const confirm = async () => {
    const result = await conclude(text.trim());
    if (result === "wrong") {
      setStage("wrong");
      window.setTimeout(() => closeOverlay(), 2600);
    } else if (result === "error") setStage("choose");
  };
  return (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_50%_50%,rgba(3,4,6,0.78)_0%,rgba(3,4,6,0.55)_45%,rgba(0,0,0,0.85)_100%)]">
      <div className="rise-in w-[min(36rem,92vw)] text-center">
        <p className="text-xs tracking-[0.4em] text-ember uppercase">Final conclusion</p>
        {stage === "choose" && (
          <>
            <h2 className="display mt-3 text-5xl text-parchment">What is the unknown subject?</h2>
            <form className="mx-auto mt-8 flex max-w-md items-center gap-3 border-b-2 border-ember/60 pb-2 focus-within:border-tungsten" onSubmit={(event) => { event.preventDefault(); propose(); }}>
              <label htmlFor="conclusion" className="sr-only">Your conclusion</label>
              <input id="conclusion" ref={input} value={text} maxLength={MAX} onChange={(event) => setText(event.target.value)} placeholder="Name it" autoComplete="off"
                className="display min-w-0 flex-1 bg-transparent py-2 text-center text-3xl text-parchment placeholder:text-ash/40 focus:outline-none" />
            </form>
            {picks.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <span className="w-full text-xs text-ash">Your hypotheses</span>
                {picks.map((item) => (
                  <button key={item.id} type="button" onClick={() => setText(item.name)} className="rounded-full border border-white/15 px-3 py-1 text-sm text-parchment/90 hover:border-tungsten">
                    {item.name} <span className="text-xs text-ash">{item.confidence}</span>
                  </button>
                ))}
              </div>
            )}
            <p className="mt-6 text-sm text-ash">A wrong conclusion costs one question. You have {view.left} left.</p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" disabled={text.trim().length < MIN} onClick={propose} className="rounded-full bg-ember px-6 py-2.5 text-sm font-semibold text-night disabled:opacity-35">Submit conclusion</button>
              <button type="button" onClick={closeAndLock} className="rounded-full px-5 py-2.5 text-sm text-ash hover:text-parchment">Not yet</button>
            </div>
          </>
        )}
        {stage === "confirm" && (
          <>
            <p className="display mt-6 text-2xl text-ash italic">The Warden turns toward you.</p>
            <h2 className="display mt-3 text-6xl text-parchment">“Are you certain?”</h2>
            <p className="mt-4 text-lg text-parchment/80">Your conclusion: <span className="text-tungsten-hot capitalize">{text.trim()}</span></p>
            <div className="mt-8 flex justify-center gap-3">
              <button type="button" disabled={busy} onClick={() => void confirm()} className="rounded-full bg-tungsten px-7 py-2.5 text-sm font-semibold text-night disabled:opacity-40">{busy ? "…" : "I am certain"}</button>
              <button type="button" disabled={busy} onClick={() => setStage("choose")} className="rounded-full px-5 py-2.5 text-sm text-ash hover:text-parchment">Reconsider</button>
            </div>
          </>
        )}
        {stage === "wrong" && (
          <div className="shake">
            <h2 className="display mt-4 text-5xl text-ember">Incorrect</h2>
            <p className="mt-3 text-lg text-parchment/85">That conclusion does not fit the evidence.</p>
            <p className="mt-2 text-sm text-ash">{view.left} questions remain. Return to the evidence.</p>
          </div>
        )}
      </div>
    </div>
  );
};
