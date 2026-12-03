import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { interactables } from "../interaction/Interactable";
import { useGame } from "../state/store";
import { TOUR } from "./steps";

const LIFT = 0.36;
const SIZE = 1.8;

export const Beacon = () => {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const box = useMemo(() => new THREE.Box3(), []);
  const anchor = useMemo(() => new THREE.Vector3(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffcf8a", transparent: true, depthTest: false, toneMapped: false }), []);
  const ringMaterial = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffcf8a", transparent: true, depthTest: false, toneMapped: false, side: THREE.DoubleSide }), []);
  const lastTarget = useRef<string | null>(null);

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    const { tour, phase, settings } = useGame.getState();
    const target = tour.active && phase === "explore" ? TOUR[tour.step]?.target : undefined;
    const object = target ? interactables.get(target) : undefined;
    if (!object) {
      material.opacity = Math.max(0, material.opacity - delta * 4);
      ringMaterial.opacity = material.opacity * 0.6;
      node.visible = material.opacity > 0.01;
      return;
    }
    if (lastTarget.current !== target) {
      lastTarget.current = target ?? null;
      box.setFromObject(object);
      box.getCenter(anchor);
      anchor.y = box.max.y + LIFT;
      material.opacity = 0;
    }
    const time = state.clock.elapsedTime;
    const bob = settings.reduceMotion ? 0 : Math.sin(time * 2.4) * 0.05;
    node.visible = true;
    node.position.set(anchor.x, anchor.y + bob, anchor.z);
    node.quaternion.copy(state.camera.quaternion);
    material.opacity = Math.min(0.95, material.opacity + delta * 3);
    const pulse = settings.reduceMotion ? 0.5 : (time * 0.8) % 1;
    if (ring.current) ring.current.scale.setScalar(0.6 + pulse * 0.9);
    ringMaterial.opacity = material.opacity * (1 - pulse) * 0.7;
  });

  return (
    <group ref={group} visible={false} renderOrder={999} scale={SIZE}>
      <mesh material={material} position={[0, 0.02, 0]} rotation={[0, 0, Math.PI]} renderOrder={999}>
        <coneGeometry args={[0.05, 0.1, 3]} />
      </mesh>
      <mesh material={material} position={[0, 0.12, 0]} renderOrder={999}>
        <circleGeometry args={[0.022, 20]} />
      </mesh>
      <mesh ref={ring} material={ringMaterial} position={[0, 0.06, 0]} renderOrder={999}>
        <ringGeometry args={[0.09, 0.105, 40]} />
      </mesh>
    </group>
  );
};
