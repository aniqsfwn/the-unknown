import { useEffect, useState } from "react";
import { found, useGame } from "../game/state/store";
import { TOUR } from "../game/tutorial/steps";

const Keys = ({ keys }: { keys: [string, string][] }) => (
  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ash">
    {keys.map(([key, label]) => (
      <span key={key} className="flex items-center gap-1.5"><span className="key">{key}</span>{label}</span>
    ))}
  </div>
);

const useHalfway = () => {
  const phase = useGame((state) => state.phase);
  const inspection = useGame((state) => state.inspection?.id);
  const photoFound = useGame((state) => found(state.investigation, "intake_photo"));
  const step = useGame((state) => TOUR[state.tour.step]);
  if (!step?.next) return false;
  if (step.id === "case_file") return phase === "inspect" && inspection === "case_file";
  if (step.id === "photo") return phase === "inspect" && photoFound;
  if (step.id === "notebook") return phase === "notebook";
  return false;
};

export const TourCard = () => {
  const tour = useGame((state) => state.tour);
  const phase = useGame((state) => state.phase);
  const halfway = useHalfway();
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (tour.step === 0) return;
    setFlash(true);
    const timer = window.setTimeout(() => setFlash(false), 900);
    return () => window.clearTimeout(timer);
  }, [tour.step]);
  if (!tour.active) return null;
  const step = TOUR[tour.step];
  if (!step || phase === "paused" || phase === "reveal" || phase === "report") return null;
  const text = halfway && step.next ? step.next : step.body;
  if (phase === "notebook" || phase === "puzzle" || phase === "final") {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-center px-4" role="status" aria-live="polite">
        <p className="fade-in rounded-full border border-tungsten/40 bg-black/80 px-4 py-1.5 text-xs text-parchment">
          <span className="mr-2 tracking-[0.2em] text-tungsten uppercase">Guided tour</span>{text}
        </p>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute top-4 left-4 w-[min(24rem,calc(100vw-9rem))] sm:top-5 sm:left-6" role="status" aria-live="polite">
      <div key={tour.step} className="glass-panel rise-in border-l-2 border-l-tungsten px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.65rem] tracking-[0.28em] text-tungsten uppercase">Guided tour · {tour.step + 1} of {TOUR.length}</p>
          <div className="flex gap-1" aria-hidden="true">
            {TOUR.map((item, index) => (
              <span key={item.id} className={`h-1.5 w-1.5 rounded-full ${index < tour.step ? "bg-tungsten" : index === tour.step ? "bg-tungsten-hot" : "bg-white/15"}`} />
            ))}
          </div>
        </div>
        {flash && <p className="mt-2 text-xs text-signal">✓ Done</p>}
        <h2 className="display mt-1 text-2xl text-parchment">{step.title}</h2>
        <p key={text} className="fade-in mt-1.5 text-sm leading-relaxed text-parchment/85">{text}</p>
        {step.keys && <Keys keys={step.keys} />}
        <p className="mt-3 text-[0.7rem] text-ash">Skip the tour any time from the pause menu (Esc).</p>
      </div>
    </div>
  );
};
