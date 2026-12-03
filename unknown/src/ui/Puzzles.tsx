import { useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../game/audio/audio";
import { STILLS, TERMINAL_FILES } from "../game/case/case001";
import { solvePuzzle } from "../game/state/actions";
import { closeAndLock } from "../game/state/controls";
import { useGame } from "../game/state/store";
import { stillTexture } from "../game/textures/canvas";

const Leave = () => (
  <button type="button" onClick={closeAndLock} className="text-xs text-ash hover:text-parchment"><span className="key mr-1.5">Esc</span>Step back</button>
);

const Drawer = () => {
  const [digits, setDigits] = useState([0, 0, 0, 0]);
  const [failed, setFailed] = useState(0);
  const busy = useGame((state) => state.busy);
  const spin = (index: number, step: number) => {
    audio.lockTick();
    setDigits((current) => current.map((digit, position) => (position === index ? (digit + step + 10) % 10 : digit)));
  };
  const attempt = async () => {
    if ((await solvePuzzle("drawer", digits.join(""))) === "wrong") setFailed((count) => count + 1);
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) {
        audio.lockTick();
        setDigits((current) => [...current.slice(1), Number(event.key)]);
      } else if (event.key === "Enter") {
        event.preventDefault();
        void attempt();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="glass-panel rise-in w-[min(30rem,92vw)] px-8 py-7 text-center">
      <p className="text-xs tracking-[0.3em] text-tungsten uppercase">Locked drawer</p>
      <h2 className="display mt-2 text-3xl text-parchment">A four-wheel combination lock</h2>
      <p className="hand mt-3 text-2xl text-parchment/80">“Lock set to the minute it happened.”</p>
      <div key={failed} className={`mt-6 flex justify-center gap-3 ${failed ? "shake" : ""}`}>
        {digits.map((digit, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <button type="button" aria-label={`Wheel ${index + 1} up`} onClick={() => spin(index, 1)} className="h-8 w-14 rounded-t bg-[#3a2c1c] text-tungsten hover:bg-[#4a3a26]">▲</button>
            <div className="display grid h-16 w-14 place-items-center bg-[linear-gradient(180deg,#6b5330,#c9a35a_45%,#e8c98a_50%,#c9a35a_55%,#6b5330)] text-4xl text-[#1b140c] shadow-inner" aria-live="polite">{digit}</div>
            <button type="button" aria-label={`Wheel ${index + 1} down`} onClick={() => spin(index, -1)} className="h-8 w-14 rounded-b bg-[#3a2c1c] text-tungsten hover:bg-[#4a3a26]">▼</button>
          </div>
        ))}
      </div>
      {failed > 0 && <p role="alert" className="mt-4 text-sm text-ember">The lock doesn't give. When did it happen?</p>}
      <p className="mt-4 text-xs text-ash">Type digits or use the wheels. Enter to try.</p>
      <div className="mt-6 flex items-center justify-center gap-6">
        <button type="button" disabled={busy} onClick={() => void attempt()} className="rounded-full bg-tungsten px-6 py-2.5 text-sm font-semibold text-night disabled:opacity-40">Try the combination</button>
        <Leave />
      </div>
    </div>
  );
};

const Terminal = () => {
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const busy = useGame((state) => state.busy);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    audio.keys(3);
    const timer = window.setTimeout(() => input.current?.focus(), 700);
    return () => window.clearTimeout(timer);
  }, []);
  const visible = TERMINAL_FILES.filter((file) => file.decoy);
  const file = visible.find((item) => item.name === open);
  const retrieve = async () => {
    audio.keys(query.length);
    setMessage("SEARCHING ARCHIVE…");
    const result = await solvePuzzle("terminal", query);
    if (result === "wrong") setMessage(`NO SEALED ANALYSIS FOR "${query.trim().toUpperCase()}".`);
    else if (result === "error") setMessage("ARCHIVE NOT RESPONDING. TRY AGAIN.");
  };
  return (
    <div className="crt rise-in relative w-[min(44rem,94vw)] rounded-[1.4rem] px-8 py-7">
      <p className="text-sm opacity-80">HOLLOW STREET LAB · ANALYSIS ARCHIVE v2.1</p>
      <p className="mt-1 text-sm opacity-60">TERMINAL 3 · USER: VISITING INVESTIGATOR</p>
      <div className="mt-5 grid gap-6 sm:grid-cols-[14rem_1fr]">
        <div>
          <p className="text-xs opacity-60">OPEN FILES</p>
          <ul className="mt-2 space-y-1">
            {visible.map((item) => (
              <li key={item.name}>
                <button type="button" onClick={() => { audio.keys(2); setOpen(item.name); }} className={`w-full text-left text-sm hover:underline ${open === item.name ? "underline" : ""}`}>{item.name}</button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs opacity-60">SEALED: 1 analysis (reference required)</p>
        </div>
        <div className="min-h-40 border-l border-[#8af0b0]/20 pl-5 text-sm whitespace-pre-line">
          {file ? file.decoy : "Select a file, or retrieve a sealed analysis by its case reference."}
        </div>
      </div>
      <form className="mt-6 flex items-center gap-3 border-t border-[#8af0b0]/20 pt-4" onSubmit={(event) => { event.preventDefault(); void retrieve(); }}>
        <label htmlFor="reference" className="text-sm">RETRIEVE REF&gt;</label>
        <input id="reference" ref={input} value={query} maxLength={12} onChange={(event) => setQuery(event.target.value)} autoComplete="off" spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-lg uppercase caret-[#8af0b0] focus:outline-none" />
        <button type="submit" disabled={busy || query.trim().length < 2} className="border border-[#8af0b0]/50 px-3 py-1 text-sm disabled:opacity-40">ENTER</button>
      </form>
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      <div className="mt-5 text-right"><Leave /></div>
    </div>
  );
};

const Stills = () => {
  const [order, setOrder] = useState<string[]>([]);
  const [failed, setFailed] = useState(0);
  const busy = useGame((state) => state.busy);
  const images = useMemo(() => Object.fromEntries(STILLS.map((still, index) => [still.id, (stillTexture(still.id, still.time, index).image as HTMLCanvasElement).toDataURL("image/jpeg", 0.85)])), []);
  const place = (id: string) => {
    audio.paper();
    setOrder((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };
  const file = async () => {
    if ((await solvePuzzle("stills", order.join(","))) === "wrong") {
      setFailed((count) => count + 1);
      setOrder([]);
    }
  };
  return (
    <div className="glass-panel rise-in w-[min(56rem,96vw)] px-8 py-7">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs tracking-[0.3em] text-tungsten uppercase">Security stills · camera 2</p>
          <h2 className="display mt-1 text-3xl text-parchment">Put the night back in order</h2>
        </div>
        <Leave />
      </div>
      <p className="mt-2 text-sm text-ash">Four stills were dropped and shuffled. Click them in the order they were taken. The log only makes sense in sequence.</p>
      <div key={failed} className={`mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 ${failed ? "shake" : ""}`}>
        {STILLS.map((still) => {
          const position = order.indexOf(still.id);
          return (
            <button key={still.id} type="button" onClick={() => place(still.id)} aria-pressed={position >= 0} aria-label={`Still ${still.id}${position >= 0 ? `, placed ${position + 1}` : ""}`}
              className={`relative bg-paper p-1.5 transition-transform hover:-translate-y-1 ${position >= 0 ? "ring-2 ring-tungsten" : ""}`}>
              <img src={images[still.id]} alt={`Security still ${still.id}`} className="w-full" />
              {position >= 0 && <span className="display absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-tungsten text-xl text-night">{position + 1}</span>}
            </button>
          );
        })}
      </div>
      {failed > 0 && <p role="alert" className="mt-3 text-sm text-ember">That sequence doesn't hold together. Look at the time stamps.</p>}
      <div className="mt-5 flex items-center gap-4">
        <button type="button" disabled={order.length !== 4 || busy} onClick={() => void file()} className="rounded-full bg-tungsten px-6 py-2.5 text-sm font-semibold text-night disabled:opacity-40">File the sequence</button>
        <button type="button" onClick={() => setOrder([])} className="text-sm text-ash hover:text-parchment">Clear</button>
      </div>
    </div>
  );
};

export const PuzzlePanel = () => {
  const puzzle = useGame((state) => state.puzzle);
  if (!puzzle) return null;
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/40 px-4">
      {puzzle === "drawer" && <Drawer />}
      {puzzle === "terminal" && <Terminal />}
      {puzzle === "stills" && <Stills />}
    </div>
  );
};
