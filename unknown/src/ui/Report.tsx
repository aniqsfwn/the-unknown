import { useEffect, useRef } from "react";
import { startNewCase, toMenu } from "../game/state/actions";
import { useGame } from "../game/state/store";

const RANK_NOTE: Record<string, string> = {
  S: "Exemplary. Few questions, every lead followed.",
  A: "Sharp work. The evidence did most of the talking.",
  B: "Solid. Some questions could have been spared.",
  C: "Solved, but the hard way.",
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div>
    <dt className="text-xs tracking-[0.2em] text-ash uppercase">{label}</dt>
    <dd className="display mt-1 text-3xl text-parchment tabular-nums">{value}</dd>
  </div>
);

export const Report = () => {
  const report = useGame((state) => state.report);
  const hypotheses = useGame((state) => state.hypotheses);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
  }, [report]);
  if (!report) return null;
  const won = report.status === "won";
  const missed = report.clues_total - report.clues_found;
  return (
    <div className="scrollbar-thin absolute inset-0 overflow-y-auto bg-[linear-gradient(180deg,rgba(5,7,10,0.55),rgba(5,7,10,0.96)_40%)]">
      <div className="mx-auto max-w-5xl px-8 py-14">
        <p className={`text-xs tracking-[0.4em] uppercase ${won ? "text-tungsten" : "text-ember"}`}>Case 001 · The Unknown</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-8">
          <div>
            <h1 className={`display slow-in text-7xl ${won ? "text-tungsten-hot" : "text-parchment"}`}>{won ? "Case solved" : "Case unsolved"}</h1>
            <p className="display mt-3 text-2xl text-ash italic">{won ? "The subject was" : "The subject, which you did not name, was"}</p>
            <p className="display rise-in mt-1 text-6xl tracking-[0.06em] text-parchment uppercase">{report.answer}</p>
          </div>
          {won && report.rank && (
            <div className="rise-in text-center">
              <p className="text-xs tracking-[0.3em] text-ash uppercase">Investigator rank</p>
              <p className="display text-[9rem] leading-none text-tungsten-hot">{report.rank}</p>
              <p className="max-w-[16rem] text-sm text-parchment/80">{RANK_NOTE[report.rank]}</p>
            </div>
          )}
        </div>
        <dl className="mt-12 grid grid-cols-2 gap-8 border-y border-white/10 py-8 sm:grid-cols-4">
          <Stat label="Questions used" value={`${report.used} / ${report.max}`} />
          <Stat label="Evidence found" value={`${report.clues_found} / ${report.clues_total}`} />
          <Stat label="Puzzles solved" value={`${report.puzzles_solved} / ${report.puzzles_total}`} />
          <Stat label="Deductions" value={`${report.deductions} / ${report.deductions_total}`} />
          <Stat label="Wrong conclusions" value={report.wrong_guesses} />
          <Stat label="Clue used" value={report.hinted ? "Yes" : "No"} />
          <Stat label="Hypotheses" value={hypotheses.length} />
          <Stat label={won ? "Leaderboard points" : "Questions asked"} value={won ? `+${report.points}` : report.questions_asked} />
        </dl>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="display text-3xl text-parchment">{won ? "The evidence that led you there" : "What you had"}</h2>
            {report.clues.length === 0 && <p className="mt-3 text-ash">No evidence was examined.</p>}
            <ul className="mt-4 space-y-4">
              {report.clues.map((clue) => (
                <li key={clue.source}>
                  <p className="text-sm tracking-[0.15em] text-tungsten uppercase">{clue.title}</p>
                  <p className="mt-1 text-parchment/85">{clue.text}</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="display text-3xl text-parchment">{won ? "Your reasoning" : "What you missed"}</h2>
            {report.deduction_list.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {report.deduction_list.map((deduction) => (
                  <li key={deduction.title}><span className="hand text-2xl text-tungsten-hot">{deduction.title}:</span> <span className="text-parchment/85">{deduction.text}</span></li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-ash">No deductions were pinned to the board.</p>
            )}
            {!won && missed > 0 && <p className="mt-4 text-parchment/80">{missed} piece{missed === 1 ? "" : "s"} of evidence stayed unexamined. The room held more than the Warden did.</p>}
            {won && <p className="mt-4 text-sm text-ash">Investigation score {report.score}. Rank rewards questions saved, evidence found, puzzles solved and deductions made, and costs wrong conclusions and the clue.</p>}
          </section>
        </div>
        <nav className="sticky bottom-0 -mx-8 mt-12 flex flex-wrap gap-2 border-t border-white/10 bg-night/90 px-8 py-4 backdrop-blur-sm" aria-label="After the case">
          <button ref={first} type="button" className="game-button" onClick={() => void startNewCase()}>{won ? "New case" : "Restart case"}</button>
          <button type="button" className="game-button" onClick={() => void toMenu()}>Main menu</button>
          <a className="game-button" href="/leaderboard">Leaderboard</a>
        </nav>
      </div>
    </div>
  );
};
