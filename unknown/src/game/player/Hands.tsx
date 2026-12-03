import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { bus } from "../state/events";
import { useGame } from "../state/store";
import { intakePhotoTexture, paperTexture } from "../textures/canvas";
import { head, look } from "./input";

const SLEEVE = "#3a2f27";
const GLOVE = "#2a1c15";

const Glove = ({ mirror = 1, grip = 0 }: { mirror?: number; grip?: number }) => (
  <group scale={[mirror, 1, 1]}>
    <RoundedBox args={[0.075, 0.03, 0.09]} radius={0.012} castShadow>
      <meshStandardMaterial color={GLOVE} roughness={0.55} />
    </RoundedBox>
    {[-0.027, -0.009, 0.009, 0.027].map((x, index) => (
      <group key={x} position={[x, 0, -0.045]} rotation={[-0.4 - grip * 1.1, 0, 0]}>
        <mesh position={[0, 0, -0.022 + index * 0.001]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0085, 0.036, 4, 8]} />
          <meshStandardMaterial color={GLOVE} roughness={0.55} />
        </mesh>
      </group>
    ))}
    <group position={[0.045, 0, -0.005]} rotation={[0, -0.7, -0.4]}>
      <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.009, 0.03, 4, 8]} />
        <meshStandardMaterial color={GLOVE} roughness={0.55} />
      </mesh>
    </group>
  </group>
);

const Arm = ({ mirror = 1, watch = false }: { mirror?: number; watch?: boolean }) => (
  <group>
    <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.04, 0.052, 0.32, 14]} />
      <meshStandardMaterial color={SLEEVE} roughness={0.92} />
    </mesh>
    <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.036, 0.036, 0.03, 14]} />
      <meshStandardMaterial color="#d9d2c3" roughness={0.8} />
    </mesh>
    {watch && (
      <group position={[0, 0.035, 0.0]} scale={[mirror, 1, 1]}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.006, 20]} />
          <meshStandardMaterial color="#c49a4a" metalness={1} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.0035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.011, 20]} />
          <meshStandardMaterial color="#efe6d0" roughness={0.3} />
        </mesh>
      </group>
    )}
  </group>
);

const Item = () => {
  const inspection = useGame((state) => state.inspection);
  const texture = useMemo(() => {
    if (!inspection) return null;
    if (inspection.id === "intake_photo") return intakePhotoTexture();
    return paperTexture({ title: inspection.title, body: inspection.text, hand: inspection.style === "handwritten", stamp: inspection.fresh ? "NEW EVIDENCE" : undefined });
  }, [inspection]);
  if (!texture) return null;
  const photo = inspection?.id === "intake_photo";
  return (
    <mesh position={[0, 0, 0]} rotation={[-0.12, 0, 0]}>
      <planeGeometry args={photo ? [0.3, 0.35] : [0.32, 0.43]} />
      <meshStandardMaterial map={texture} roughness={0.85} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.16} />
    </mesh>
  );
};

export const Hands = () => {
  const { camera, scene } = useThree();
  const rig = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const item = useRef<THREE.Group>(null);
  const torch = useRef<THREE.SpotLight>(null);
  const lens = useRef<THREE.MeshStandardMaterial>(null);
  const reach = useRef(0);
  const hold = useRef(0);
  const last = useRef({ yaw: look.yaw, pitch: look.pitch });
  const sway = useRef(new THREE.Vector2());
  const torchTarget = useMemo(() => new THREE.Object3D(), []);
  const quality = useGame((state) => state.settings.quality);

  useEffect(() => {
    scene.add(camera);
    return () => {
      scene.remove(camera);
    };
  }, [camera, scene]);

  useEffect(() => {
    if (torch.current) torch.current.target = torchTarget;
  }, [torchTarget]);

  useEffect(() => bus.on((event) => {
    if (event.type === "OBJECT_INSPECTED") reach.current = 1;
  }), []);

  useFrame((state, delta) => {
    const { phase, torch: torchOn, settings } = useGame.getState();
    const visible = phase !== "menu" && phase !== "loading" && phase !== "boot" && phase !== "briefing" && phase !== "report";
    if (rig.current) rig.current.visible = visible;
    const holding = phase === "inspect" ? 1 : 0;
    hold.current += (holding - hold.current) * Math.min(1, delta * 6);
    reach.current = Math.max(0, reach.current - delta * 2.4);
    const reachCurve = Math.sin(Math.min(1, 1 - reach.current) * Math.PI) * (reach.current > 0 ? 1 : 0);
    const dyaw = look.yaw - last.current.yaw;
    const dpitch = look.pitch - last.current.pitch;
    last.current = { yaw: look.yaw, pitch: look.pitch };
    const motion = settings.reduceMotion ? 0.3 : 1;
    sway.current.x += (Math.max(-0.05, Math.min(0.05, dyaw * 0.6)) * motion - sway.current.x) * Math.min(1, delta * 8);
    sway.current.y += (Math.max(-0.05, Math.min(0.05, dpitch * 0.6)) * motion - sway.current.y) * Math.min(1, delta * 8);
    const breathe = Math.sin(state.clock.elapsedTime * 1.4) * 0.004 * motion;
    const bob = head.bob * 0.6;
    const away = phase === "host" || phase === "puzzle" || phase === "board" || phase === "final" || phase === "reveal" || phase === "notebook" ? 1 : 0;
    if (right.current) {
      const base = new THREE.Vector3(0.21, -0.24 - away * 0.25, -0.4);
      const reachTo = new THREE.Vector3(0.07, -0.12, -0.62);
      const holdAt = new THREE.Vector3(0.17, -0.2, -0.38);
      const position = base.clone().lerp(reachTo, reachCurve).lerp(holdAt, hold.current);
      right.current.position.set(position.x + sway.current.x, position.y + bob + breathe + sway.current.y, position.z);
      right.current.rotation.set(0.05 + reachCurve * 0.3 + hold.current * 0.5, 0.12 - hold.current * 0.5, -hold.current * 0.3);
    }
    if (left.current) {
      left.current.visible = hold.current > 0.02;
      left.current.position.set(-0.17 + sway.current.x, -0.2 - (1 - hold.current) * 0.3 + bob + sway.current.y, -0.38);
      left.current.rotation.set(0.5, 0.5, 0.3);
    }
    if (item.current) {
      item.current.visible = hold.current > 0.02;
      item.current.position.set(sway.current.x * 0.5, -0.06 - (1 - hold.current) * 0.4 + breathe, -0.42);
    }
    const lit = torchOn && hold.current < 0.5 && visible;
    if (torch.current) torch.current.intensity += ((lit ? 7 : 0) - torch.current.intensity) * Math.min(1, delta * 12);
    if (lens.current) lens.current.emissiveIntensity = lit ? 4 : 0.1;
  }, -0.5);

  return createPortal(
    <group ref={rig}>
      <group ref={right}>
        <Arm watch={false} />
        <group position={[0, 0.0, 0]}>
          <Glove grip={0.8} />
        </group>
        <group position={[0.0, 0.018, -0.05]} rotation={[0, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.17, 18]} />
            <meshStandardMaterial color="#5c5f63" metalness={0.9} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.026, 0.017, 0.05, 20]} />
            <meshStandardMaterial color="#6c6f73" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.126]}>
            <circleGeometry args={[0.022, 20]} />
            <meshStandardMaterial ref={lens} color="#fff6dc" emissive="#ffe7b8" emissiveIntensity={4} toneMapped={false} />
          </mesh>
          <primitive object={torchTarget} position={[0, -0.25, -3]} />
          <spotLight
            ref={torch}
            position={[0, 0, -0.13]}
            angle={0.42}
            penumbra={0.55}
            intensity={7}
            distance={8}
            decay={1.7}
            color="#fff1d6"
            castShadow={quality === "high"}
            userData={{ liveShadow: true }}
            shadow-mapSize={[512, 512]}
            shadow-bias={-0.0006}
          />
        </group>
      </group>
      <group ref={left}>
        <group scale={[-1, 1, 1]}>
          <Arm mirror={-1} watch />
        </group>
        <Glove mirror={-1} grip={0.3} />
      </group>
      <group ref={item}>
        <Item />
      </group>
    </group>,
    camera,
  );
};
