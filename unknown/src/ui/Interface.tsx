import type { ReactNode } from "react";
import { useGame, type Phase } from "../game/state/store";
import { HUD } from "./HUD";
import { Boot, Briefing, Loading, MainMenu, PauseMenu } from "./Menus";
import { Notebook } from "./Notebook";
import { BoardPanel, FinalPanel, HostPanel, InspectPanel } from "./Panels";
import { PuzzlePanel } from "./Puzzles";
import { Report } from "./Report";
import { TourCard } from "./Tour";

const OUTSIDE: Phase[] = ["boot", "menu", "loading", "briefing", "report"];

const Connection = () => {
  const connection = useGame((state) => state.connection);
  if (connection === "ok") return null;
  return (
    <div role="alert" className="fade-in absolute inset-x-0 top-0 flex justify-center pt-4">
      <div className="glass-panel border-l-2 border-l-ember px-5 py-3 text-center">
        <p className="text-sm tracking-[0.25em] text-ember uppercase">Host connection lost</p>
        <p className="pulse-soft mt-1 text-xs text-parchment/80">Trying to reconnect… If it doesn't come back, check that the game window (Play The Unknown) is still open.</p>
      </div>
    </div>
  );
};

const Layer = ({ children }: { children: ReactNode }) => <div className="pointer-events-auto absolute inset-0">{children}</div>;

export const Interface = () => {
  const phase = useGame((state) => state.phase);
  return (
    <div className="pointer-events-none absolute inset-0">
      {phase === "boot" && <Layer><Boot /></Layer>}
      {phase === "menu" && <Layer><MainMenu /></Layer>}
      {phase === "loading" && <Layer><Loading /></Layer>}
      {phase === "briefing" && <Layer><Briefing /></Layer>}
      {!OUTSIDE.includes(phase) && <HUD />}
      {phase === "inspect" && <InspectPanel />}
      {phase === "host" && <HostPanel />}
      {phase === "notebook" && <Layer><Notebook /></Layer>}
      {phase === "board" && <BoardPanel />}
      {phase === "puzzle" && <Layer><PuzzlePanel /></Layer>}
      {phase === "final" && <Layer><FinalPanel /></Layer>}
      {phase === "paused" && <Layer><PauseMenu /></Layer>}
      {phase === "report" && <Layer><Report /></Layer>}
      <TourCard />
      <Connection />
    </div>
  );
};
