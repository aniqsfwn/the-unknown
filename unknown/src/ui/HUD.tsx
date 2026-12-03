import { useEffect, useState } from "react";
import { INTERACTIONS, OBJECTIVES } from "../game/case/case001";
import { HOST_NAME } from "../game/host/lines";
import { lockPointer } from "../game/state/controls";
import { objectives, useGame } from "../game/state/store";

const Counter = () => {
  const view = useGame((state) => state.view);
  const left = view?.left ?? 20;
  const tone = left <= 3 ? "text-ember" : left <= 5 ? "text-tungsten" : "text-parchment";
  return (
    <div className="pointer-events-none absolute top-4 right-4 text-right sm:top-5 sm:right-6" aria-live="polite">
      <p className="hidden text-[0.65rem] tracking-[0.28em] text-ash uppercase sm:block">Investigation remaining</p>
      <p key={left} className={`display tick text-3xl tabular-nums sm:text-4xl ${tone}`}>
        {String(left).padStart(2, "0")}
        <span className="text-lg text-ash"> / {view?.max ?? 20}</span>
      </p>
    </div>
  );
};

const Objective = () => {
  const state = useGame();
  const next = objectives(state).find((item) => !item.done);
  const text = OBJECTIVES.find((item) => item.key === next?.key)?.text;
  if (!text) return null;
  return (
    <div className="pointer-events-none absolute top-4 left-4 max-w-[calc(100%-8rem)] sm:top-5 sm:left-6 sm:max-w-sm">
      <p className="text-[0.65rem] tracking-[0.28em] text-ash uppercase">Objective</p>
      <p key={text} className="display rise-in text-lg text-parchment sm:text-xl">{text}</p>
    </div>
  );
};

const Prompt = () => {
  const focus = useGame((state) => state.focus);
  const phase = useGame((state) => state.phase);
  const busy = useGame((state) => state.busy);
  if (phase !== "explore") return null;
  const info = focus ? INTERACTIONS[focus] : null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className={`rounded-full transition-all duration-200 ${info ? "h-3 w-3 border border-tungsten-hot bg-tungsten/30" : "h-1.5 w-1.5 bg-parchment/70"}`} />
      {info && (
        <div className="fade-in absolute top-[calc(50%+1.6rem)] flex items-center gap-2 text-sm tracking-[0.12em] text-parchment uppercase">
          <span className="key">E</span>
          <span className={info.important ? "text-tungsten-hot" : ""}>{busy ? "…" : `${info.verb} ${info.label}`}</span>
        </div>
      )}
    </div>
  );
};

const Toasts = () => {
  const toasts = useGame((state) => state.toasts);
  return (
    <div className="pointer-events-none absolute top-28 right-6 flex w-80 flex-col gap-2">
      {toasts.map((toast) => (
        <div key={toast.id} role="status" className={`rise-in glass-panel border-l-2 px-4 py-3 ${toast.tone === "clue" ? "border-l-tungsten" : toast.tone === "warn" ? "border-l-ember" : toast.tone === "good" ? "border-l-signal" : "border-l-ash"}`}>
          <p className={`text-xs tracking-[0.2em] uppercase ${toast.tone === "clue" ? "text-tungsten-hot" : "text-parchment"}`}>{toast.title}</p>
          {toast.text && <p className="mt-1 text-sm leading-snug text-parchment/85">{toast.text}</p>}
        </div>
      ))}
    </div>
  );
};

export const Subtitles = () => {
  const say = useGame((state) => state.hostSay);
  const enabled = useGame((state) => state.settings.subtitles);
  const phase = useGame((state) => state.phase);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!say) return;
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), Math.max(3200, say.text.length * 75));
    return () => window.clearTimeout(timer);
  }, [say]);
  if (!enabled || !say || !visible) return null;
  return (
    <div className={`pointer-events-none absolute inset-x-0 flex justify-center px-6 ${phase === "host" ? "bottom-[calc(16rem+5vh)]" : phase === "final" ? "top-[16%]" : "bottom-[22%]"}`} aria-live="polite">
      <p key={say.key} className="fade-in max-w-3xl rounded bg-black/55 px-5 py-2 text-center text-lg leading-snug text-parchment">
        <span className="mr-2 text-sm tracking-[0.2em] text-signal uppercase">{HOST_NAME}</span>
        {say.text}
      </p>
    </div>
  );
};

const Tension = () => {
  const left = useGame((state) => state.view?.left ?? 20);
  if (left > 5) return null;
  const strength = (6 - left) / 6;
  return (
    <div
      className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
      style={{ boxShadow: `inset 0 0 ${120 + strength * 120}px rgba(184, 50, 30, ${0.15 + strength * 0.3})` }}
    />
  );
};

const Controls = () => {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setShow(false), 22000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute bottom-6 left-6 hidden flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ash md:flex">
      {[["WASD", "Move"], ["Shift", "Run"], ["Ctrl", "Crouch"], ["E", "Interact"], ["Tab", "Notebook"], ["F", "Flashlight"], ["Esc", "Pause"]].map(([key, label]) => (
        <span key={key} className="flex items-center gap-1.5"><span className="key">{key}</span>{label}</span>
      ))}
    </div>
  );
};

const Resume = () => {
  const phase = useGame((state) => state.phase);
  const locked = useGame((state) => state.locked);
  if (phase !== "explore" || locked) return null;
  return (
    <button type="button" className="fade-in absolute inset-0 grid place-items-center bg-black/35" onClick={lockPointer}>
      <span className="glass-panel rounded px-8 py-5 text-center">
        <span className="display block text-2xl text-parchment">Click to continue the investigation</span>
        <span className="mt-2 block text-sm text-ash">The mouse looks around. Press Esc any time to pause.</span>
      </span>
    </button>
  );
};

export const HUD = () => {
  const phase = useGame((state) => state.phase);
  const touring = useGame((state) => state.tour.active);
  const quiet = phase === "reveal" || phase === "notebook";
  return (
    <div className="pointer-events-none absolute inset-0">
      <Tension />
      {!quiet && !touring && <Objective />}
      {!quiet && <Counter />}
      <Prompt />
      <Toasts />
      <Subtitles />
      {phase === "explore" && !touring && <Controls />}
      <div className="pointer-events-auto"><Resume /></div>
    </div>
  );
};
