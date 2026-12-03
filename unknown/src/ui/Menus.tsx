import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, type CaseSummary } from "../api/client";
import { audio } from "../game/audio/audio";
import { CASE_FILE } from "../game/case/case001";
import { beginInvestigation, continueCase, resume, startNewCase, toMenu } from "../game/state/actions";
import { lockPointer } from "../game/state/controls";
import { saveSettings, useGame, type Quality } from "../game/state/store";
import { endTour, startTour, tourFinished } from "../game/tutorial/tour";
import { HowToPlay } from "./HowToPlay";
import { WardenPanel } from "./WardenPanel";

const startAudio = () => audio.start(useGame.getState().settings);

export const Boot = () => (
  <div className="absolute inset-0 grid place-items-center">
    <p className="pulse-soft text-sm tracking-[0.3em] text-ash uppercase">Contacting the lab…</p>
  </div>
);

const Slider = ({ label, value, onChange, min = 0, max = 1, step = 0.05 }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; step?: number }) => (
  <label className="flex items-center justify-between gap-6 py-2">
    <span className="text-sm text-parchment/90">{label}</span>
    <span className="flex items-center gap-3">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-44 accent-[#e3a857]" />
      <span className="w-10 text-right text-xs tabular-nums text-ash">{Math.round((value / max) * 100)}%</span>
    </span>
  </label>
);

const Toggle = ({ label, value, onChange, note }: { label: string; value: boolean; onChange: (value: boolean) => void; note?: string }) => (
  <label className="flex items-center justify-between gap-6 py-2">
    <span>
      <span className="block text-sm text-parchment/90">{label}</span>
      {note && <span className="block text-xs text-ash">{note}</span>}
    </span>
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className={`relative h-6 w-11 rounded-full transition-colors ${value ? "bg-tungsten" : "bg-white/15"}`}>
      <span className={`absolute top-1 h-4 w-4 rounded-full bg-night transition-all ${value ? "left-6" : "left-1"}`} />
    </button>
  </label>
);

export const SettingsPanel = ({ onBack }: { onBack: () => void }) => {
  const settings = useGame((state) => state.settings);
  const update = (change: Partial<typeof settings>) => saveSettings({ ...settings, ...change });
  return (
    <div className="rise-in w-[min(32rem,92vw)]">
      <h2 className="display text-4xl text-parchment">Settings</h2>
      <div className="mt-6 divide-y divide-white/[0.06]">
        <Slider label="Master volume" value={settings.master} onChange={(master) => update({ master })} />
        <Slider label="Music" value={settings.music} onChange={(music) => update({ music })} />
        <Slider label="Effects" value={settings.sfx} onChange={(sfx) => update({ sfx })} />
        <Toggle label="Warden's voice" value={settings.voice} onChange={(voice) => update({ voice })} note="Uses your system's speech voices." />
        <Toggle label="Subtitles" value={settings.subtitles} onChange={(subtitles) => update({ subtitles })} />
        <Slider label="Mouse sensitivity" value={settings.sensitivity} min={0.2} max={2.5} step={0.05} onChange={(sensitivity) => update({ sensitivity })} />
        <Toggle label="Invert vertical look" value={settings.invertY} onChange={(invertY) => update({ invertY })} />
        <Toggle label="Reduce motion" value={settings.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} note="Less head bob, sway and camera drift." />
        <div className="flex items-center justify-between gap-6 py-3">
          <span className="text-sm text-parchment/90">Graphics quality</span>
          <div className="flex gap-1" role="radiogroup" aria-label="Graphics quality">
            {(["low", "medium", "high"] as Quality[]).map((quality) => (
              <button key={quality} type="button" role="radio" aria-checked={settings.quality === quality} onClick={() => update({ quality })}
                className={`rounded-full px-3 py-1.5 text-xs capitalize transition-colors ${settings.quality === quality ? "bg-tungsten text-night" : "text-ash hover:text-parchment"}`}>
                {quality}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" className="game-button" onClick={onBack}>Back</button>
        <a className="text-sm text-ash underline-offset-4 hover:text-parchment hover:underline" href={`/setup?next=${encodeURIComponent("/unknown/")}`}>Game setup: OpenAI key and email</a>
      </div>
    </div>
  );
};

const CaseFiles = ({ onBack }: { onBack: () => void }) => {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.history().then(setCases).catch(() => setError("The archive is not answering."));
  }, []);
  return (
    <div className="rise-in w-[min(34rem,92vw)]">
      <h2 className="display text-4xl text-parchment">Case files</h2>
      <p className="mt-2 text-sm text-ash">Every case you have opened. Closed cases name their subject.</p>
      {error && <p className="mt-6 text-ember">{error}</p>}
      {!cases && !error && <p className="mt-6 pulse-soft text-ash">Opening the archive…</p>}
      {cases && cases.length === 0 && <p className="mt-6 text-ash">No cases yet.</p>}
      <ol className="scrollbar-thin mt-6 max-h-[50vh] divide-y divide-white/[0.06] overflow-y-auto pr-2">
        {cases?.map((item) => (
          <li key={item.id} className="flex items-center justify-between py-3">
            <span>
              <span className="block text-parchment">Case {item.id.slice(0, 4).toUpperCase()} <span className="ml-2 text-sm capitalize text-ash">{item.category}</span></span>
              <span className="block text-xs text-ash">{new Date(item.created_at).toLocaleString()}</span>
            </span>
            <span className={`text-sm ${item.status === "won" ? "text-tungsten" : item.status === "lost" ? "text-ember" : "text-signal"}`}>
              {item.status === "won" ? "Solved" : item.status === "lost" ? "Unsolved" : "Open"}
              {item.answer && <span className="capitalize">: {item.answer}</span>}
              <span className="ml-2 text-xs text-ash">{item.used} q</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="game-button" onClick={onBack}>Back</button>
        <a className="game-button" href="/leaderboard">Leaderboard</a>
      </div>
    </div>
  );
};

const MenuShell = ({ children }: { children: ReactNode }) => (
  <div className="scrollbar-thin absolute inset-0 flex items-center overflow-y-auto bg-[linear-gradient(90deg,rgba(5,7,10,0.94)_0%,rgba(5,7,10,0.75)_45%,rgba(5,7,10,0.1)_100%)] px-[8vw] py-8">
    {children}
  </div>
);

export const MainMenu = () => {
  const user = useGame((state) => state.user);
  const resumable = useGame((state) => state.resumable);
  const warden = useGame((state) => state.warden);
  const [panel, setPanel] = useState<"main" | "files" | "settings" | "how" | "warden">("main");
  const firstTime = !tourFinished();
  if (panel === "settings") return <MenuShell><SettingsPanel onBack={() => setPanel("main")} /></MenuShell>;
  if (panel === "how") return <MenuShell><HowToPlay onBack={() => setPanel("main")} /></MenuShell>;
  if (panel === "files") return <MenuShell><CaseFiles onBack={() => setPanel("main")} /></MenuShell>;
  if (panel === "warden") return <MenuShell><WardenPanel onBack={() => setPanel("main")} /></MenuShell>;
  return (
    <MenuShell>
      <div className="max-w-xl">
        <p className="slow-in text-xs tracking-[0.4em] text-tungsten uppercase">Case file 001</p>
        <h1 className="display slow-in mt-4 text-[clamp(3.2rem,min(10vw,12.5vh),8.5rem)] leading-[0.85] font-medium tracking-[-0.01em] text-parchment">The Unknown</h1>
        <p className="display slow-in mt-4 text-2xl text-ash italic">An interactive investigation</p>
        <nav className="rise-in mt-[clamp(1.5rem,5vh,3rem)] flex flex-col items-start" aria-label="Main menu">
          {resumable && (
            <button type="button" className="game-button" onClick={() => { startAudio(); void continueCase(); }}>
              Continue case <span className="text-ash normal-case tracking-normal">({resumable.left} questions left)</span>
            </button>
          )}
          <button type="button" className="game-button" onClick={() => { startAudio(); void startNewCase(); }}>{resumable ? "Begin a new case" : "Begin case"}</button>
          <button type="button" className="game-button" onClick={() => setPanel("how")}>How to play</button>
          <button type="button" className="game-button" onClick={() => setPanel("warden")}>The Warden</button>
          <button type="button" className="game-button" onClick={() => setPanel("files")}>Case files</button>
          <button type="button" className="game-button" onClick={() => setPanel("settings")}>Settings</button>
          <a className="game-button" href="/">Quit</a>
        </nav>
        {warden?.active.practice && (
          <div className="rise-in mt-6 max-w-md border-l-2 border-tungsten/60 pl-4">
            <p className="text-sm leading-relaxed text-parchment/85">The Warden is in practice mode. It knows the common questions, but an AI service understands unusual ones too.</p>
            <button type="button" className="mt-1.5 text-sm text-tungsten underline-offset-4 hover:underline" onClick={() => setPanel("warden")}>Set up the Warden</button>
          </div>
        )}
        {firstTime && <p className="rise-in mt-6 max-w-sm text-sm text-parchment/75">New here? Your first case opens with a short guided tour of the lab.</p>}
        {user && <p className="mt-[clamp(1.25rem,4vh,3rem)] text-sm text-ash">Detective <span className="text-parchment">{user.username}</span> · <span className="tabular-nums">{user.player_id}</span></p>}
        {warden && !warden.active.practice && <p className="mt-1 text-xs text-ash">The Warden: {warden.active.label}</p>}
      </div>
    </MenuShell>
  );
};

const LOADING_STEPS = ["Loading environment", "Loading evidence", "Initializing the Warden", "Preparing investigation"];

export const Loading = () => {
  const step = useGame((state) => state.loadingStep);
  return (
    <div className="absolute inset-0 grid place-items-center bg-night">
      <div className="w-[min(28rem,86vw)]">
        <p className="text-xs tracking-[0.4em] text-tungsten uppercase">Case file 001</p>
        <p className="display mt-3 text-3xl text-parchment">Initializing investigation…</p>
        <ul className="mt-8 space-y-2 text-sm">
          {LOADING_STEPS.map((label, index) => (
            <li key={label} className={`flex items-center gap-3 transition-colors ${index < step ? "text-parchment" : index === step ? "text-tungsten pulse-soft" : "text-ash/50"}`}>
              <span className="w-4 text-center">{index < step ? "✓" : index === step ? "›" : "·"}</span>
              {label}…
            </li>
          ))}
        </ul>
        <div className="mt-8 h-px w-full bg-white/10">
          <div className="h-px bg-tungsten transition-all duration-500" style={{ width: `${(step / LOADING_STEPS.length) * 100}%` }} />
        </div>
      </div>
    </div>
  );
};

export const Briefing = () => {
  const view = useGame((state) => state.view);
  const practice = useGame((state) => state.warden?.active.practice ?? false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  const firstTime = !tourFinished();
  if (!view) return null;
  const begin = (tour: boolean) => {
    startAudio();
    beginInvestigation();
    if (tour) startTour();
    else if (firstTime) endTour(false);
    lockPointer();
  };
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/70 px-6">
      <article className="paper rise-in relative w-[min(40rem,94vw)] rotate-[-0.6deg] px-10 py-9">
        <p className="text-xs tracking-[0.3em] text-ink/60 uppercase">Hollow Street Laboratory · Confidential</p>
        <h1 className="display mt-2 text-5xl text-ink">{CASE_FILE.title}: The Unknown</h1>
        <div className="mt-6 space-y-3 text-[0.98rem] leading-relaxed text-ink/90">
          <p>{CASE_FILE.lines[0]}</p>
          <p className="fade-in" style={{ animationDelay: "0.4s" }}>{CASE_FILE.lines[1]}</p>
          <p className="fade-in" style={{ animationDelay: "0.9s" }}>{CASE_FILE.lines[2]}</p>
          <p className="fade-in" style={{ animationDelay: "1.4s" }}>
            Classification: <span className="stamp ml-2 inline-block text-[#8a2418]">{view.category}</span>
          </p>
          <p className="fade-in" style={{ animationDelay: "1.9s" }}>{CASE_FILE.lines[3]}</p>
          <p className="fade-in" style={{ animationDelay: "2.3s" }}>Searching the room costs nothing. Questions, guesses and the hint each cost one of your twenty.</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" disabled={!ready} onClick={() => begin(firstTime)} className="inline-flex min-h-12 items-center rounded-full bg-ink px-7 text-sm tracking-[0.2em] text-paper uppercase transition-opacity disabled:opacity-30">
            {firstTime ? "Begin with a guided tour" : "Begin investigation"}
          </button>
          <button type="button" disabled={!ready} onClick={() => begin(!firstTime)} className="text-sm text-ink/70 underline-offset-4 transition-opacity hover:text-ink hover:underline disabled:opacity-30">
            {firstTime ? "Skip the tour" : "Take the guided tour"}
          </button>
        </div>
        {firstTime && <p className="mt-3 text-xs text-ink/60">First time here? The tour shows you the controls, the evidence, the Warden and the board in about three minutes.</p>}
        {practice && <p className="mt-3 text-xs text-ink/60">The Warden is in practice mode and may miss unusual questions. To connect an AI service, press Esc and choose The Warden.</p>}
      </article>
    </div>
  );
};

export const PauseMenu = () => {
  const [panel, setPanel] = useState<"main" | "settings" | "how" | "warden">("main");
  const from = useGame((state) => state.pausedFrom);
  const touring = useGame((state) => state.tour.active);
  const openedAt = useRef(performance.now());
  const back = () => {
    resume();
    if (from === "explore" || !from) lockPointer();
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || performance.now() - openedAt.current < 350) return;
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      if (panel !== "main") setPanel("main");
      else back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/65 backdrop-blur-[2px]">
      {panel === "settings" ? (
        <SettingsPanel onBack={() => setPanel("main")} />
      ) : panel === "how" ? (
        <HowToPlay onBack={() => setPanel("main")} />
      ) : panel === "warden" ? (
        <WardenPanel onBack={() => setPanel("main")} />
      ) : (
        <div className="rise-in text-center">
          <h2 className="display text-6xl text-parchment">Paused</h2>
          <nav className="mt-10 flex flex-col items-center gap-1" aria-label="Pause menu">
            <button type="button" className="game-button" onClick={back} autoFocus>Resume</button>
            <button type="button" className="game-button" onClick={() => useGame.getState().set({ phase: "notebook", active: "notebook", pausedFrom: null })}>Case notes</button>
            <button type="button" className="game-button" onClick={() => setPanel("how")}>How to play</button>
            {touring && <button type="button" className="game-button" onClick={() => { endTour(false); back(); }}>Skip guided tour</button>}
            <button type="button" className="game-button" onClick={() => setPanel("warden")}>The Warden</button>
            <button type="button" className="game-button" onClick={() => setPanel("settings")}>Settings</button>
            <button type="button" className="game-button" onClick={() => void startNewCase()}>Restart case</button>
            <button type="button" className="game-button" onClick={() => void toMenu()}>Main menu</button>
          </nav>
          <p className="mt-8 text-xs text-ash">Restarting opens a new case with a new subject. Your current case stays in your case files.</p>
        </div>
      )}
    </div>
  );
};
