import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { Scene } from "./game/Scene";
import { boot, lowerQuality } from "./game/state/actions";
import { lockPointer, useControls } from "./game/state/controls";
import { useGame } from "./game/state/store";
import { useTour } from "./game/tutorial/tour";
import { Interface } from "./ui/Interface";

export const App = () => {
  useControls();
  useTour();
  const quality = useGame((state) => state.settings.quality);
  useEffect(() => {
    void boot();
  }, []);
  const [detail, setDetail] = useState(1);
  const struggling = useRef(0);
  const [low, high] = quality === "high" ? [0.85, 1.5] : quality === "medium" ? [0.7, 1.1] : [0.6, 0.85];
  const dpr = Math.max(low, Math.min(window.devicePixelRatio || 1, high) * detail);
  return (
    <div className="fixed inset-0 bg-[#05070a]">
      <Canvas
        shadows={quality === "low" ? false : "percentage"}
        flat
        dpr={dpr}
        camera={{ fov: 68, near: 0.03, far: 40, position: [0.4, 1.7, 2] }}
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
        }}
        onPointerDown={() => {
          if (useGame.getState().phase === "explore") lockPointer();
        }}
      >
        <PerformanceMonitor bounds={() => [40, 58]} step={0.2} factor={1} onChange={({ factor }) => setDetail(Math.round((0.55 + 0.45 * factor) * 20) / 20)}
          onIncline={() => { struggling.current = 0; }}
          onDecline={({ factor, fps }) => {
            if (factor > 0.05 || fps >= 30) return;
            struggling.current += 1;
            if (struggling.current < 3) return;
            struggling.current = 0;
            lowerQuality();
          }} />
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
      <Interface />
    </div>
  );
};
