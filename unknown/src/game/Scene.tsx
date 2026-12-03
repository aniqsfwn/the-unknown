import { Sparkles } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { Chamber } from "./chamber/Chamber";
import { CameraRig } from "./cinematics/CameraRig";
import { PostFX } from "./effects/PostFX";
import { Furniture } from "./environment/Furniture";
import { Lighting } from "./environment/Lighting";
import { Room } from "./environment/Room";
import { EvidenceBoard } from "./evidence/EvidenceBoard";
import { Host } from "./host/Host";
import { Hands } from "./player/Hands";
import { Player } from "./player/Player";
import { Beacon } from "./tutorial/Beacon";

export const Scene = () => (
  <>
    <color attach="background" args={["#05070a"]} />
    <fogExp2 attach="fog" args={["#0b0e13", 0.04]} />
    <Lighting />
    <Physics gravity={[0, -9.81, 0]} timeStep="vary">
      <Room />
      <Furniture />
      <EvidenceBoard />
      <Chamber />
      <Host />
      <Player />
    </Physics>
    <Sparkles count={90} scale={[8, 2.8, 6]} position={[0, 1.5, 0]} size={1.6} speed={0.12} opacity={0.35} color="#ffe6c0" noise={0.6} />
    <Beacon />
    <Hands />
    <CameraRig />
    <PostFX />
  </>
);
