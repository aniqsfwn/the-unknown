import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { audio } from "../audio/audio";
import { useGame } from "../state/store";
import { lightning } from "./lightning";

const WARM = new THREE.Color("#ffd2a0");
const ALARM = new THREE.Color("#ff8a70");
const STILL_SHADOW_REFRESH = 0.25;

export const Lighting = () => {
  const pendant = useRef<THREE.SpotLight>(null);
  const flash = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const next = useRef(8);
  const pendantTarget = useMemo(() => new THREE.Object3D(), []);
  const moonTarget = useMemo(() => new THREE.Object3D(), []);
  const moon = useRef<THREE.DirectionalLight>(null);
  const quality = useGame((state) => state.settings.quality);
  const shadowClock = useRef(0);

  useEffect(() => {
    if (pendant.current) pendant.current.target = pendantTarget;
    if (moon.current) moon.current.target = moonTarget;
  }, [pendantTarget, moonTarget]);

  useFrame((state, delta) => {
    shadowClock.current -= delta;
    if (shadowClock.current <= 0) {
      shadowClock.current = STILL_SHADOW_REFRESH;
      state.scene.traverse((object) => {
        const light = object as THREE.Light & { shadow?: THREE.LightShadow };
        if (!light.isLight || !light.castShadow || !light.shadow || object.userData.liveShadow) return;
        light.shadow.autoUpdate = false;
        light.shadow.needsUpdate = true;
      });
    }
    const { phase, view, ending } = useGame.getState();
    const time = state.clock.elapsedTime;
    if (time > next.current && phase !== "menu") {
      next.current = time + 14 + Math.random() * 22;
      lightning.level = 1;
      audio.thunder();
    }
    lightning.level = Math.max(0, lightning.level - delta * (lightning.level > 0.5 ? 2.8 : 1.6));
    const flicker = lightning.level > 0.05 ? lightning.level * (0.6 + Math.random() * 0.4) : 0;
    if (flash.current) flash.current.intensity = flicker * 3.2;
    const left = view?.left ?? 20;
    const alarm = left <= 5 && phase !== "menu" ? (6 - left) / 6 : 0;
    const dim = phase === "final" || (phase === "reveal" && ending === "won") ? 0.25 : phase === "reveal" ? 0.12 : 1;
    if (pendant.current) {
      pendant.current.color.copy(WARM).lerp(ALARM, alarm * 0.45);
      pendant.current.intensity += (30 * dim - pendant.current.intensity) * Math.min(1, delta * 2.5);
    }
    if (ambient.current) ambient.current.intensity += (0.55 * dim - ambient.current.intensity) * Math.min(1, delta * 2);
  });

  const shadowSize = quality === "high" ? 2048 : 1024;

  return (
    <>
      <ambientLight ref={ambient} intensity={0.55} color="#5d6b80" />
      <hemisphereLight args={["#3a4a66", "#2a1a10", 0.7]} />
      <pointLight position={[3.2, 2.2, 1.2]} intensity={4} distance={6} decay={1.8} color="#ffc98a" />
      <pointLight position={[-3.2, 2.3, 0.4]} intensity={3} distance={6} decay={1.8} color="#ffd2a0" />
      <pointLight position={[0, 2.6, 2.6]} intensity={2.2} distance={6} decay={1.8} color="#c8b8a0" />
      <primitive object={moonTarget} position={[0, 0, -0.8]} />
      <directionalLight
        ref={moon}
        position={[9, 4.2, -1.6]}
        intensity={1.8}
        color="#88a6d6"
        castShadow={quality !== "low"}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight ref={flash} position={[9, 5, -1.1]} intensity={0} color="#c8d6ff" />
      <primitive object={pendantTarget} position={[0, 0, 0.4]} />
      <spotLight
        ref={pendant}
        position={[0, 2.36, 0.4]}
        angle={1.05}
        penumbra={0.85}
        intensity={16}
        distance={9}
        decay={1.6}
        color="#ffd2a0"
        castShadow={quality !== "low"}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
      />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.4} color="#ffcf9a" position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[3, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#7d97c4" position={[5, 1.6, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[2, 2, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#6fd0e0" position={[-2.4, 1.8, -2.2]} scale={0.6} />
      </Environment>
    </>
  );
};
