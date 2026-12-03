import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import type { InteractId } from "../case/case001";
import { useGame } from "../state/store";

export const interactables = new Map<InteractId, THREE.Object3D>();

type Highlight = { material: THREE.MeshStandardMaterial; base: THREE.Color };

const GLOW = new THREE.Color("#3d2a12");

export const Interactable = ({ target: id, children, ...props }: { target: InteractId; children: ReactNode } & Omit<ThreeElements["group"], "id" | "children">) => {
  const ref = useRef<THREE.Group>(null);
  const highlights = useRef<Highlight[]>([]);
  const level = useRef(0);

  useEffect(() => {
    const group = ref.current;
    if (!group) return;
    group.userData.interactId = id;
    interactables.set(id, group);
    const list: Highlight[] = [];
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const material = mesh.material as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial || material.emissive.getHex() !== 0) return;
      const own = material.clone();
      mesh.material = own;
      list.push({ material: own, base: own.emissive.clone() });
    });
    highlights.current = list;
    return () => {
      interactables.delete(id);
    };
  }, [id]);

  useFrame((_, delta) => {
    const focused = useGame.getState().focus === id;
    const target = focused ? 1 : 0;
    if (Math.abs(level.current - target) < 0.001) return;
    level.current += (target - level.current) * Math.min(1, delta * 10);
    for (const { material, base } of highlights.current) material.emissive.copy(base).lerp(GLOW, level.current);
  });

  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  );
};
