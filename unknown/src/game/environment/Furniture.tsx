import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { LAYOUT, STILLS } from "../case/case001";
import { Interactable } from "../interaction/Interactable";
import { found, useGame } from "../state/store";
import { clockFaceTexture, intakePhotoTexture, labelTexture, noiseRoughness, paperTexture, stillTexture, woodTexture } from "../textures/canvas";

export const FONT = {
  ui: `${import.meta.env.BASE_URL}fonts/archivo.woff`,
  bold: `${import.meta.env.BASE_URL}fonts/archivo-bold.woff`,
  serif: `${import.meta.env.BASE_URL}fonts/bodoni.woff`,
  hand: `${import.meta.env.BASE_URL}fonts/caveat.woff`,
};

const Wood = ({ tone = "desk", color }: { tone?: string; color?: string }) => (
  <meshStandardMaterial map={woodTexture(tone)} color={color} roughness={0.55} metalness={0.02} />
);

const Brass = () => <meshStandardMaterial color="#a8864a" metalness={1} roughness={0.32} />;
const DarkMetal = () => <meshStandardMaterial color="#2a2c2f" metalness={0.85} roughness={0.42} />;

const ease = (current: number, target: number, delta: number, speed = 6) => current + (target - current) * Math.min(1, delta * speed);

const Desk = () => {
  const drawer = useRef<THREE.Group>(null);
  const open = useGame((state) => found(state.investigation, "witness_statement"));
  useFrame((_, delta) => {
    if (drawer.current) drawer.current.position.x = ease(drawer.current.position.x, open ? -0.32 : 0, delta, 4);
  });
  const noteTexture = paperTexture({ title: "note", body: "Sealed.\nLock = the minute\nit happened.\n— K.", hand: true, width: 384, height: 384, seed: 5 });
  return (
    <group position={LAYOUT.desk}>
      <RoundedBox args={[0.84, 0.05, 1.96]} radius={0.012} position={[0, 0.765, 0.95]} castShadow receiveShadow>
        <Wood />
      </RoundedBox>
      <mesh position={[0.05, 0.795, 0.95]} receiveShadow>
        <boxGeometry args={[0.5, 0.004, 0.9]} />
        <meshStandardMaterial color="#1f3b2c" roughness={0.9} />
      </mesh>
      {[[-0.36, 0.0], [0.36, 0.0], [0.36, 1.9]].map(([x, z], index) => (
        <mesh key={index} position={[x, 0.37, z]} castShadow>
          <boxGeometry args={[0.06, 0.74, 0.06]} />
          <Wood tone="leg" />
        </mesh>
      ))}
      <mesh position={[0.0, 0.37, 1.5]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.74, 0.72]} />
        <Wood tone="pedestal" color="#cbb8a6" />
      </mesh>
      {[0.2, 0.45].map((y) => (
        <group key={y} position={[-0.395, y, 1.5]}>
          <RoundedBox args={[0.03, 0.2, 0.64]} radius={0.008} castShadow>
            <Wood tone="front" />
          </RoundedBox>
          <mesh position={[-0.03, 0.02, 0]}>
            <boxGeometry args={[0.02, 0.02, 0.14]} />
            <Brass />
          </mesh>
        </group>
      ))}
      <Interactable target="drawer">
        <group ref={drawer} position={[-0.395, 0.655, 1.5]}>
          <RoundedBox args={[0.03, 0.17, 0.64]} radius={0.008} castShadow>
            <Wood tone="front" />
          </RoundedBox>
          <mesh position={[0.3, -0.06, 0]}>
            <boxGeometry args={[0.6, 0.02, 0.6]} />
            <Wood tone="inner" color="#9a8070" />
          </mesh>
          <mesh position={[0.32, -0.035, 0.05]} rotation={[-Math.PI / 2, 0, 0.3]}>
            <planeGeometry args={[0.3, 0.38]} />
            <meshStandardMaterial map={paperTexture({ title: "Witness statement", body: "Statement taken 04:40.\nSigned, night guard.\n\n[sealed]", seed: 9 })} roughness={0.9} />
          </mesh>
          <mesh position={[-0.025, 0, 0.17]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.025, 28]} />
            <Brass />
          </mesh>
          {[-0.022, 0, 0.022].map((offset, index) => (
            <mesh key={index} position={[-0.04, offset, 0.17]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.009, 0.009, 0.012, 12]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
        </group>
      </Interactable>
      <Interactable target="seal_note" position={[-0.416, 0.655, 1.38]} rotation={[0, -Math.PI / 2, 0.06]}>
        <mesh>
          <planeGeometry args={[0.16, 0.13]} />
          <meshStandardMaterial map={noteTexture} roughness={0.95} />
        </mesh>
      </Interactable>
      <Interactable target="terminal" position={[0.15, 0.79, 0.62]}>
        <Terminal3D />
      </Interactable>
      <mesh position={[-0.22, 0.802, 0.62]} castShadow>
        <boxGeometry args={[0.18, 0.022, 0.46]} />
        <meshStandardMaterial color="#c9c2b0" roughness={0.6} />
      </mesh>
      {Array.from({ length: 4 }, (_, row) => (
        <mesh key={row} position={[-0.27 + row * 0.035, 0.816, 0.62]}>
          <boxGeometry args={[0.025, 0.008, 0.42]} />
          <meshStandardMaterial color="#8d8676" roughness={0.7} />
        </mesh>
      ))}
      <Interactable target="case_file" position={[-0.12, 0.802, 1.12]} rotation={[0, 0.18, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.012, 0.34]} />
          <meshStandardMaterial color="#c79b52" roughness={0.85} />
        </mesh>
        <mesh position={[-0.06, 0.007, 0.06]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <planeGeometry args={[0.22, 0.06]} />
          <meshStandardMaterial map={labelTexture("CASE 001 · K-47", { background: "#efe6cf" })} roughness={0.9} />
        </mesh>
      </Interactable>
      <Interactable target="intake_photo" position={[-0.22, 0.8, 1.5]} rotation={[-Math.PI / 2, 0, -1.4]}>
        <mesh castShadow receiveShadow>
          <planeGeometry args={[0.17, 0.2]} />
          <meshStandardMaterial map={intakePhotoTexture()} roughness={0.5} />
        </mesh>
      </Interactable>
      <group position={[-0.06, 0.805, 1.68]} rotation={[0, 0.8, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.05, 0.007, 12, 32]} />
          <Brass />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.048, 32]} />
          <meshPhysicalMaterial color="#cfe3ff" transparent opacity={0.25} roughness={0} clearcoat={1} />
        </mesh>
        <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.011, 0.013, 0.11, 12]} />
          <meshStandardMaterial color="#2a1a10" roughness={0.5} />
        </mesh>
      </group>
      <Interactable target="notebook" position={[-0.18, 0.8, 0.12]} rotation={[0, -0.25, 0]}>
        <RoundedBox args={[0.17, 0.022, 0.23]} radius={0.006} castShadow>
          <meshStandardMaterial color="#4a2418" roughness={0.65} />
        </RoundedBox>
        <mesh position={[0.06, 0.016, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.004, 0.004, 0.18, 8]} />
          <meshStandardMaterial color="#c9a040" roughness={0.5} />
        </mesh>
      </Interactable>
      <group position={[0.22, 0.79, 0.12]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.036, 0.1, 24]} />
          <meshStandardMaterial color="#e9e1d0" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.036, 24]} />
          <meshStandardMaterial color="#1c0f08" roughness={0.1} />
        </mesh>
      </group>
      <DeskLamp />
    </group>
  );
};

const DeskLamp = () => {
  const quality = useGame((state) => state.settings.quality);
  const target = useMemo(() => new THREE.Object3D(), []);
  const light = useRef<THREE.SpotLight>(null);
  useLayoutEffect(() => {
    if (light.current) light.current.target = target;
  }, [target]);
  return (
    <group position={[0.25, 0.79, 1.78]}>
      <primitive object={target} position={[-0.35, 0, -0.45]} />
      <mesh castShadow>
        <cylinderGeometry args={[0.08, 0.09, 0.025, 32]} />
        <Brass />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[0, 0, 0.18]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.4, 10]} />
        <Brass />
      </mesh>
      <group position={[-0.06, 0.42, -0.04]} rotation={[0.35, 0, 0.55]}>
        <mesh castShadow>
          <coneGeometry args={[0.1, 0.13, 32, 1, true]} />
          <meshStandardMaterial color="#1d3a2e" metalness={0.5} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.04, 0]}>
          <sphereGeometry args={[0.03, 16, 16]} />
          <meshStandardMaterial color="#fff2d0" emissive="#ffd9a0" emissiveIntensity={6} toneMapped={false} />
        </mesh>
      </group>
      <spotLight ref={light} position={[-0.08, 0.38, -0.06]} angle={0.75} penumbra={0.65} intensity={9} distance={4} decay={2} color="#ffcf8f" castShadow={quality === "high"} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
    </group>
  );
};

export const terminalScreen = { element: null as HTMLDivElement | null };

const Terminal3D = () => {
  const glow = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (glow.current) glow.current.emissiveIntensity = 0.7 + Math.sin(state.clock.elapsedTime * 50) * 0.03;
  });
  return (
    <group rotation={[0, -Math.PI / 2, 0]}>
      <RoundedBox args={[0.46, 0.36, 0.42]} radius={0.03} position={[0, 0.25, 0.05]} castShadow>
        <meshStandardMaterial color="#cfc6b0" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0.25, 0.262]}>
        <planeGeometry args={[0.36, 0.27]} />
        <meshStandardMaterial ref={glow} color="#03120a" emissive="#0f5a34" emissiveIntensity={0.7} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.05, 0.0]} castShadow>
        <boxGeometry args={[0.3, 0.06, 0.3]} />
        <meshStandardMaterial color="#bdb39b" roughness={0.6} />
      </mesh>
    </group>
  );
};

const Chair = () => (
  <group position={[3.05, 0, 1.0]} rotation={[0, Math.PI / 2 + 0.25, 0]}>
    <RoundedBox args={[0.46, 0.06, 0.46]} radius={0.02} position={[0, 0.47, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#3a2116" roughness={0.6} />
    </RoundedBox>
    <RoundedBox args={[0.46, 0.5, 0.05]} radius={0.02} position={[0, 0.78, -0.21]} castShadow>
      <meshStandardMaterial color="#3a2116" roughness={0.6} />
    </RoundedBox>
    {[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([x, z], index) => (
      <mesh key={index} position={[x, 0.22, z]} castShadow>
        <cylinderGeometry args={[0.018, 0.015, 0.44, 8]} />
        <Wood tone="leg" />
      </mesh>
    ))}
  </group>
);

const Cabinet = () => {
  const drawer = useRef<THREE.Group>(null);
  const open = useGame((state) => state.cabinetOpen);
  useFrame((_, delta) => {
    if (drawer.current) drawer.current.position.x = ease(drawer.current.position.x, open ? 0.36 : 0, delta, 4);
  });
  const metal = noiseRoughness("cabinet", 120, 60);
  return (
    <group position={LAYOUT.cabinet}>
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1.36, 0.52]} />
        <meshStandardMaterial color="#3d4a45" metalness={0.6} roughness={0.5} roughnessMap={metal} />
      </mesh>
      {[0.2, 0.52, 0.84].map((y) => (
        <group key={y} position={[0.305, y, 0]}>
          <mesh>
            <boxGeometry args={[0.02, 0.28, 0.48]} />
            <meshStandardMaterial color="#45534d" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0.02, 0.06, 0]}>
            <boxGeometry args={[0.02, 0.025, 0.12]} />
            <DarkMetal />
          </mesh>
        </group>
      ))}
      <Interactable target="cabinet">
        <group ref={drawer} position={[0.305, 1.16, 0]}>
          <mesh>
            <boxGeometry args={[0.02, 0.28, 0.48]} />
            <meshStandardMaterial color="#45534d" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0.02, 0.06, 0]}>
            <boxGeometry args={[0.02, 0.025, 0.12]} />
            <DarkMetal />
          </mesh>
          <mesh position={[0.015, -0.03, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.14, 0.05]} />
            <meshStandardMaterial map={labelTexture("FIELD", { width: 256, height: 96 })} roughness={0.9} />
          </mesh>
          <mesh position={[-0.28, -0.12, 0]}>
            <boxGeometry args={[0.55, 0.02, 0.44]} />
            <meshStandardMaterial color="#323c38" metalness={0.5} roughness={0.5} />
          </mesh>
          {[-0.12, 0, 0.12].map((z, index) => (
            <mesh key={index} position={[-0.28 + index * 0.03, -0.0, z * 0.5]} rotation={[0, 0, 0.08]}>
              <boxGeometry args={[0.4, 0.22, 0.008]} />
              <meshStandardMaterial color={index === 1 ? "#d8a95a" : "#c69a52"} roughness={0.85} />
            </mesh>
          ))}
        </group>
      </Interactable>
      <group position={[0, 1.36, 0]}>
        <mesh position={[0.05, 0.08, 0.1]} castShadow>
          <boxGeometry args={[0.34, 0.16, 0.26]} />
          <meshStandardMaterial color="#b08955" roughness={0.9} />
        </mesh>
        <mesh position={[-0.05, 0.03, -0.14]} rotation={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.28, 0.06, 0.2]} />
          <meshStandardMaterial color="#8d6b42" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
};

const Books = () => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const count = 96;
  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const palette = ["#5a1e17", "#2c3d2f", "#1f2b3e", "#6b4a1f", "#3b2a22", "#7a6a4e", "#2a2a2a", "#4d2338"];
    let index = 0;
    let seed = 3;
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (const shelfY of [0.12, 0.62, 1.12, 1.62]) {
      let x = -0.98;
      while (x < 0.95 && index < count) {
        const width = 0.03 + random() * 0.035;
        const height = 0.24 + random() * 0.14;
        const lean = random() < 0.08 ? 0.25 : 0;
        if (random() < 0.12) {
          x += 0.12;
          continue;
        }
        matrix.compose(
          new THREE.Vector3(x + width / 2, shelfY + height / 2, -0.02 + random() * 0.04),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)),
          new THREE.Vector3(width, height, 0.2 + random() * 0.06),
        );
        instance.setMatrixAt(index, matrix);
        instance.setColorAt(index, color.set(palette[Math.floor(random() * palette.length)]));
        x += width + 0.004;
        index += 1;
      }
    }
    instance.count = index;
    instance.instanceMatrix.needsUpdate = true;
    if (instance.instanceColor) instance.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.75} />
    </instancedMesh>
  );
};

const Shelves = () => (
  <group position={LAYOUT.shelves} rotation={[0, Math.PI, 0]}>
    <mesh position={[0, 1.05, -0.16]} receiveShadow>
      <boxGeometry args={[2.1, 2.1, 0.02]} />
      <Wood tone="shelfback" color="#7a6656" />
    </mesh>
    {[-1.04, 1.04].map((x) => (
      <mesh key={x} position={[x, 1.05, 0]} castShadow>
        <boxGeometry args={[0.04, 2.1, 0.34]} />
        <Wood tone="shelf" />
      </mesh>
    ))}
    {[0.1, 0.6, 1.1, 1.6, 2.08].map((y) => (
      <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.06, 0.035, 0.34]} />
        <Wood tone="shelf" />
      </mesh>
    ))}
    <Books />
    {[[0.55, 0.62], [-0.6, 1.12]].map(([x, y], index) => (
      <mesh key={index} position={[x, y + 0.14, 0]} castShadow>
        <boxGeometry args={[0.36, 0.26, 0.28]} />
        <meshStandardMaterial color="#a8834f" roughness={0.95} />
      </mesh>
    ))}
    <mesh position={[0.7, 1.75, 0]} castShadow>
      <sphereGeometry args={[0.11, 32, 24]} />
      <meshStandardMaterial color="#3a5a6a" roughness={0.5} metalness={0.1} />
    </mesh>
  </group>
);

const SecurityTable = () => {
  const screen = useRef<THREE.ShaderMaterial>(null);
  useFrame((state) => {
    if (screen.current) screen.current.uniforms.time.value = state.clock.elapsedTime;
  });
  const solved = useGame((state) => found(state.investigation, "movement_log"));
  const shader = useMemo(() => ({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float time;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
      void main(){
        vec2 uv = vUv;
        float n = hash(floor(uv * vec2(160.0, 120.0)));
        float glass = smoothstep(0.02, 0.0, abs(abs(uv.x - 0.5) - 0.22)) * step(0.15, uv.y) * step(uv.y, 0.85);
        float blob = smoothstep(0.22, 0.0, length((uv - vec2(0.5 + sin(time * 0.4) * 0.03, 0.45)) * vec2(1.0, 0.8)));
        float scan = 0.85 + 0.15 * sin(uv.y * 400.0 + time * 8.0);
        vec3 color = vec3(0.55, 0.7, 0.6) * (n * 0.25 + glass * 0.5 + blob * 0.45) * scan;
        gl_FragColor = vec4(color, 1.0);
      }`,
  }), []);
  return (
    <group position={LAYOUT.securityTable}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.04, 0.66]} />
        <Wood tone="sec" />
      </mesh>
      {[[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]].map(([x, z], index) => (
        <mesh key={index} position={[x, 0.36, z]} castShadow>
          <boxGeometry args={[0.04, 0.72, 0.04]} />
          <DarkMetal />
        </mesh>
      ))}
      <Interactable target="monitor" position={[0.25, 0.76, -0.12]} rotation={[0, -0.55, 0]}>
        <RoundedBox args={[0.4, 0.32, 0.34]} radius={0.025} position={[0, 0.2, 0]} castShadow>
          <meshStandardMaterial color="#2b2b2b" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 0.2, 0.172]}>
          <planeGeometry args={[0.3, 0.23]} />
          <shaderMaterial ref={screen} args={[shader]} />
        </mesh>
        <pointLight position={[0, 0.2, 0.35]} color="#8fc9a8" intensity={0.25} distance={1.4} />
      </Interactable>
      <Interactable target="stills" position={[-0.18, 0.765, 0.12]}>
        {STILLS.map((still, index) => (
          <mesh key={still.id} position={[-0.21 + index * 0.14, solved ? 0.002 * index : 0.001 * index, (index % 2) * 0.03]} rotation={[-Math.PI / 2, 0, (index - 1.5) * 0.12]} receiveShadow castShadow>
            <planeGeometry args={[0.12, 0.1]} />
            <meshStandardMaterial map={stillTexture(still.id, still.time, index)} roughness={0.45} />
          </mesh>
        ))}
      </Interactable>
      <Interactable target="newspaper" position={[0.32, 0.765, 0.18]} rotation={[-Math.PI / 2, 0, 0.35]}>
        <mesh receiveShadow>
          <planeGeometry args={[0.26, 0.34]} />
          <meshStandardMaterial map={paperTexture({ title: "Hollow Street Gazette", body: "LAB GOES DARK FOR NINETY SECONDS\n\nEvery light on Hollow Street flickered at once early on Tuesday...", seed: 31 })} roughness={0.9} />
        </mesh>
      </Interactable>
    </group>
  );
};

const WallClock = () => {
  const hour = (4 + 17 / 60) / 12;
  const minute = 17 / 60;
  return (
    <Interactable target="clock" position={LAYOUT.clock}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.05, 48]} />
        <meshStandardMaterial color="#3a2a1c" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <circleGeometry args={[0.23, 48]} />
        <meshStandardMaterial map={clockFaceTexture()} roughness={0.4} />
      </mesh>
      <mesh position={[Math.sin(hour * Math.PI * 2) * 0.06, Math.cos(hour * Math.PI * 2) * 0.06, 0.034]} rotation={[0, 0, -hour * Math.PI * 2]}>
        <boxGeometry args={[0.014, 0.13, 0.004]} />
        <meshStandardMaterial color="#141210" />
      </mesh>
      <mesh position={[Math.sin(minute * Math.PI * 2) * 0.09, Math.cos(minute * Math.PI * 2) * 0.09, 0.038]} rotation={[0, 0, -minute * Math.PI * 2]}>
        <boxGeometry args={[0.009, 0.19, 0.004]} />
        <meshStandardMaterial color="#141210" />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <circleGeometry args={[0.012, 16]} />
        <Brass />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <ringGeometry args={[0.23, 0.26, 48]} />
        <Brass />
      </mesh>
    </Interactable>
  );
};

const CoatRack = () => (
  <group position={LAYOUT.coat}>
    <mesh position={[0, 0.9, 0]} castShadow>
      <cylinderGeometry args={[0.02, 0.025, 1.8, 12]} />
      <Wood tone="rack" />
    </mesh>
    <mesh position={[0, 0.02, 0]} castShadow>
      <cylinderGeometry args={[0.2, 0.22, 0.04, 24]} />
      <Wood tone="rack" />
    </mesh>
    <Interactable target="coat">
      <mesh position={[0.02, 1.25, 0.02]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 0.95, 20, 1, true]} />
        <meshStandardMaterial color="#5a4a3a" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.02, 1.74, 0.02]} castShadow>
        <sphereGeometry args={[0.1, 16, 12]} />
        <meshStandardMaterial color="#5a4a3a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.86, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.1, 24]} />
        <meshStandardMaterial color="#1e1a16" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.81, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.012, 32]} />
        <meshStandardMaterial color="#1e1a16" roughness={0.7} />
      </mesh>
    </Interactable>
  </group>
);

const Radiator = () => (
  <group position={[4.36, 0, LAYOUT.window[2]]}>
    {Array.from({ length: 9 }, (_, index) => (
      <RoundedBox key={index} args={[0.12, 0.55, 0.06]} radius={0.02} position={[0, 0.38, -0.36 + index * 0.09]} castShadow>
        <meshStandardMaterial color="#c4bba6" metalness={0.3} roughness={0.5} />
      </RoundedBox>
    ))}
  </group>
);

const PendantLamp = () => (
  <group position={[0, 3.2, 0.4]}>
    <mesh position={[0, -0.35, 0]}>
      <cylinderGeometry args={[0.004, 0.004, 0.7, 6]} />
      <meshStandardMaterial color="#111" />
    </mesh>
    <mesh position={[0, -0.78, 0]} castShadow>
      <coneGeometry args={[0.26, 0.2, 40, 1, true]} />
      <meshStandardMaterial color="#2d3a33" metalness={0.6} roughness={0.35} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, -0.84, 0]}>
      <sphereGeometry args={[0.05, 16, 16]} />
      <meshStandardMaterial color="#fff3d6" emissive="#ffdca8" emissiveIntensity={4} toneMapped={false} />
    </mesh>
  </group>
);

const SecurityCamera = () => {
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const head = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (led.current) led.current.emissiveIntensity = Math.sin(state.clock.elapsedTime * 3) > 0.6 ? 6 : 0.2;
    if (head.current) head.current.rotation.y = 0.75 + Math.sin(state.clock.elapsedTime * 0.25) * 0.35;
  });
  return (
    <group position={[-4.3, 2.92, -3.3]}>
      <mesh>
        <boxGeometry args={[0.08, 0.08, 0.08]} />
        <DarkMetal />
      </mesh>
      <group ref={head} position={[0.05, -0.08, 0.05]}>
        <mesh rotation={[0.35, 0, 0]} position={[0, 0, 0.08]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.24]} />
          <meshStandardMaterial color="#d8d4ca" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.05, 0.21]}>
          <sphereGeometry args={[0.012, 12, 12]} />
          <meshStandardMaterial ref={led} color="#ff2a1a" emissive="#ff2a1a" emissiveIntensity={4} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};

const Cables = () => {
  const tubes = useMemo(() => [
    [[-2.35, 0.02, -2.25], [-1.6, 0.02, -2.0], [-0.9, 0.02, -2.3]],
    [[1.45, 0.02, -1.55], [0.9, 0.02, -1.8], [0.6, 0.02, -2.2]],
    [[0.2, 0.02, -3.3], [1.4, 0.02, -3.35], [2.9, 0.02, -3.2], [3.4, 0.02, -2.9]],
  ].map((points) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), 40, 0.018, 8, false)), []);
  return (
    <group>
      {tubes.map((geometry, index) => (
        <mesh key={index} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color="#141414" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

const Boxes = () => (
  <group position={[-3.95, 0, 1.45]}>
    <mesh position={[0, 0.2, 0]} rotation={[0, 0.2, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.5, 0.4, 0.4]} />
      <meshStandardMaterial color="#9c7a4b" roughness={0.95} />
    </mesh>
    <mesh position={[0.05, 0.52, -0.02]} rotation={[0, -0.15, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.4, 0.24, 0.34]} />
      <meshStandardMaterial color="#a8865a" roughness={0.95} />
    </mesh>
    <mesh position={[0.26, 0.52, -0.02]} rotation={[0, Math.PI / 2 - 0.15, 0]}>
      <planeGeometry args={[0.2, 0.07]} />
      <meshStandardMaterial map={labelTexture("ARCHIVE 03", { width: 256, height: 96 })} roughness={0.9} />
    </mesh>
  </group>
);

const Colliders = () => (
  <RigidBody type="fixed" colliders={false}>
    <CuboidCollider args={[0.44, 0.42, 1.0]} position={[3.85, 0.42, 0.95]} />
    <CuboidCollider args={[0.26, 0.45, 0.26]} position={[3.05, 0.45, 1.0]} />
    <CuboidCollider args={[0.32, 0.7, 0.28]} position={[LAYOUT.cabinet[0], 0.7, LAYOUT.cabinet[2]]} />
    <CuboidCollider args={[0.3, 0.35, 0.25]} position={[-3.95, 0.35, 1.45]} />
    <CuboidCollider args={[1.1, 1.05, 0.2]} position={[LAYOUT.shelves[0], 1.05, LAYOUT.shelves[2]]} />
    <CuboidCollider args={[0.57, 0.4, 0.35]} position={[LAYOUT.securityTable[0], 0.4, LAYOUT.securityTable[2]]} />
    <CuboidCollider args={[0.1, 0.4, 0.45]} position={[4.36, 0.4, LAYOUT.window[2]]} />
    <CylinderCollider args={[0.9, 0.22]} position={[LAYOUT.coat[0], 0.9, LAYOUT.coat[2]]} />
  </RigidBody>
);

export const Furniture = () => (
  <group>
    <Desk />
    <Chair />
    <Cabinet />
    <Shelves />
    <SecurityTable />
    <WallClock />
    <CoatRack />
    <Radiator />
    <PendantLamp />
    <SecurityCamera />
    <Cables />
    <Boxes />
    <Colliders />
    <Text font={FONT.serif} fontSize={0.001} position={[0, -10, 0]}>.</Text>
  </group>
);
