import { useMemo } from "react";
import * as THREE from "three";

type Props = { name: string; material: THREE.Material };

const Tube = ({ points, radius, material }: { points: [number, number, number][]; radius: number; material: THREE.Material }) => {
  const geometry = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), 48, radius, 12, false), [points, radius]);
  return <mesh geometry={geometry} material={material} />;
};

const Elephant = ({ material }: { material: THREE.Material }) => (
  <group scale={0.85}>
    <mesh position={[0, 0.55, 0]} scale={[0.55, 0.38, 0.32]} material={material}><sphereGeometry args={[1, 32, 24]} /></mesh>
    <mesh position={[0.5, 0.72, 0]} scale={[0.24, 0.24, 0.22]} material={material}><sphereGeometry args={[1, 24, 16]} /></mesh>
    {[[-0.32, 0.16], [0.3, 0.16], [-0.32, -0.16], [0.3, -0.16]].map(([x, z], index) => (
      <mesh key={index} position={[x, 0.18, z]} material={material}><cylinderGeometry args={[0.09, 0.1, 0.42, 16]} /></mesh>
    ))}
    {[-1, 1].map((side) => (
      <mesh key={side} position={[0.45, 0.75, side * 0.2]} rotation={[0, side * 0.5, 0]} scale={[0.04, 0.2, 0.18]} material={material}><sphereGeometry args={[1, 16, 12]} /></mesh>
    ))}
    <Tube points={[[0.7, 0.68, 0], [0.85, 0.5, 0], [0.82, 0.25, 0], [0.92, 0.12, 0]]} radius={0.045} material={material} />
  </group>
);

const Penguin = ({ material }: { material: THREE.Material }) => (
  <group>
    <mesh position={[0, 0.42, 0]} scale={[0.26, 0.4, 0.22]} material={material}><sphereGeometry args={[1, 32, 24]} /></mesh>
    <mesh position={[0, 0.88, 0]} scale={0.14} material={material}><sphereGeometry args={[1, 24, 16]} /></mesh>
    <mesh position={[0, 0.86, 0.15]} rotation={[Math.PI / 2, 0, 0]} material={material}><coneGeometry args={[0.03, 0.1, 12]} /></mesh>
    {[-1, 1].map((side) => (
      <mesh key={side} position={[side * 0.26, 0.45, 0]} rotation={[0, 0, side * 0.25]} scale={[0.04, 0.24, 0.1]} material={material}><sphereGeometry args={[1, 12, 12]} /></mesh>
    ))}
  </group>
);

const Pizza = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.5, 0]} rotation={[-0.5, 0, 0]}>
    <mesh material={material}><cylinderGeometry args={[0.55, 0.55, 0.04, 48]} /></mesh>
    <mesh material={material}><torusGeometry args={[0.55, 0.04, 12, 48]} /></mesh>
    {Array.from({ length: 8 }, (_, index) => (
      <mesh key={index} rotation={[0, (index / 8) * Math.PI * 2, 0]} position={[0, 0.03, 0]} material={material}><boxGeometry args={[1.08, 0.005, 0.006]} /></mesh>
    ))}
    {Array.from({ length: 9 }, (_, index) => (
      <mesh key={`t${index}`} position={[Math.cos(index * 2.4) * 0.3, 0.04, Math.sin(index * 2.4) * 0.3]} material={material}><cylinderGeometry args={[0.06, 0.06, 0.02, 16]} /></mesh>
    ))}
  </group>
);

const Banana = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.25, 0]}>
    <Tube points={[[-0.45, 0.55, 0], [-0.2, 0.2, 0], [0.15, 0.12, 0], [0.42, 0.42, 0]]} radius={0.09} material={material} />
    <mesh position={[-0.47, 0.6, 0]} material={material}><cylinderGeometry args={[0.025, 0.03, 0.12, 8]} /></mesh>
  </group>
);

const Bicycle = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.38, 0]} scale={0.75}>
    {[-0.55, 0.55].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        <mesh material={material}><torusGeometry args={[0.36, 0.025, 10, 48]} /></mesh>
        {Array.from({ length: 8 }, (_, index) => (
          <mesh key={index} rotation={[0, 0, (index / 8) * Math.PI]} material={material}><boxGeometry args={[0.7, 0.006, 0.006]} /></mesh>
        ))}
      </group>
    ))}
    <Tube points={[[-0.55, 0, 0], [-0.1, 0.0, 0], [0.4, 0.45, 0]]} radius={0.025} material={material} />
    <Tube points={[[-0.1, 0, 0], [-0.25, 0.48, 0], [0.4, 0.45, 0]]} radius={0.025} material={material} />
    <Tube points={[[0.55, 0, 0], [0.45, 0.35, 0], [0.4, 0.62, 0]]} radius={0.025} material={material} />
    <mesh position={[0.4, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={material}><cylinderGeometry args={[0.02, 0.02, 0.45, 8]} /></mesh>
    <mesh position={[-0.27, 0.53, 0]} scale={[0.14, 0.03, 0.06]} material={material}><sphereGeometry args={[1, 12, 8]} /></mesh>
  </group>
);

const Guitar = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.2, 0]} rotation={[0, 0, -0.35]}>
    <mesh position={[0, 0.22, 0]} scale={[0.27, 0.27, 0.09]} material={material}><sphereGeometry args={[1, 32, 16]} /></mesh>
    <mesh position={[0, 0.52, 0]} scale={[0.21, 0.2, 0.085]} material={material}><sphereGeometry args={[1, 32, 16]} /></mesh>
    <mesh position={[0, 0.3, 0.09]} material={material}><torusGeometry args={[0.07, 0.01, 8, 32]} /></mesh>
    <mesh position={[0, 0.98, 0]} material={material}><boxGeometry args={[0.07, 0.7, 0.04]} /></mesh>
    <mesh position={[0, 1.38, 0]} material={material}><boxGeometry args={[0.11, 0.14, 0.04]} /></mesh>
    {[-0.02, -0.007, 0.007, 0.02].map((x) => (
      <mesh key={x} position={[x, 0.75, 0.05]} material={material}><boxGeometry args={[0.002, 1.1, 0.002]} /></mesh>
    ))}
  </group>
);

const Umbrella = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.15, 0]}>
    <mesh position={[0, 1.0, 0]} material={material}><coneGeometry args={[0.65, 0.35, 8, 1, true]} /></mesh>
    <mesh position={[0, 0.55, 0]} material={material}><cylinderGeometry args={[0.012, 0.012, 1.0, 8]} /></mesh>
    <Tube points={[[0, 0.07, 0], [0, -0.02, 0], [0.08, -0.06, 0], [0.13, 0.0, 0]]} radius={0.016} material={material} />
    {Array.from({ length: 8 }, (_, index) => (
      <mesh key={index} position={[Math.cos((index / 8) * Math.PI * 2) * 0.33, 0.98, Math.sin((index / 8) * Math.PI * 2) * 0.33]} rotation={[0, -(index / 8) * Math.PI * 2, 0.5]} material={material}><boxGeometry args={[0.7, 0.004, 0.004]} /></mesh>
    ))}
  </group>
);

const Pyramid = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.05, 0]}>
    <mesh position={[0, 0.48, 0]} rotation={[0, Math.PI / 4, 0]} material={material}><coneGeometry args={[0.75, 0.95, 4, 6]} /></mesh>
    {[0.2, 0.4, 0.6].map((y) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, Math.PI / 4]} material={material}><torusGeometry args={[0.75 * (1 - y / 0.95), 0.004, 4, 4]} /></mesh>
    ))}
  </group>
);

const Moon = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0.75, 0]}>
    <mesh material={material}><icosahedronGeometry args={[0.55, 6]} /></mesh>
    {[[0.2, 0.25, 0.47], [-0.3, -0.1, 0.44], [0.05, -0.3, 0.46], [-0.1, 0.35, 0.4]].map(([x, y, z], index) => (
      <mesh key={index} position={[x, y, z]} material={material}><torusGeometry args={[0.07 + index * 0.02, 0.008, 8, 24]} /></mesh>
    ))}
  </group>
);

const Telescope = ({ material }: { material: THREE.Material }) => (
  <group position={[0, 0, 0]}>
    <group position={[0, 0.95, 0]} rotation={[0, 0, 0.6]}>
      <mesh material={material}><cylinderGeometry args={[0.08, 0.1, 1.1, 24]} /></mesh>
      <mesh position={[0, 0.58, 0]} material={material}><cylinderGeometry args={[0.11, 0.11, 0.08, 24]} /></mesh>
      <mesh position={[0, -0.6, 0]} material={material}><cylinderGeometry args={[0.03, 0.03, 0.15, 12]} /></mesh>
    </group>
    {[0, 2.1, 4.2].map((angle) => (
      <mesh key={angle} position={[Math.cos(angle) * 0.18, 0.45, Math.sin(angle) * 0.18]} rotation={[Math.sin(angle) * 0.35, 0, -Math.cos(angle) * 0.35]} material={material}><cylinderGeometry args={[0.012, 0.012, 0.95, 8]} /></mesh>
    ))}
  </group>
);

const MODELS: Record<string, (props: { material: THREE.Material }) => React.JSX.Element> = {
  elephant: Elephant, penguin: Penguin, pizza: Pizza, banana: Banana, bicycle: Bicycle,
  guitar: Guitar, umbrella: Umbrella, pyramid: Pyramid, moon: Moon, telescope: Telescope,
};

export const SubjectModel = ({ name, material }: Props) => {
  const Model = MODELS[name.toLowerCase()];
  if (Model) return <Model material={material} />;
  return (
    <mesh position={[0, 0.7, 0]} material={material}>
      <icosahedronGeometry args={[0.45, 2]} />
    </mesh>
  );
};
