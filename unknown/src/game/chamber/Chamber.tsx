import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Sparkles, Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { LAYOUT } from "../case/case001";
import { hologramMaterial } from "../effects/hologram";
import { FONT } from "../environment/Furniture";
import { Interactable } from "../interaction/Interactable";
import { useGame } from "../state/store";
import { SubjectModel } from "./SubjectModel";

const GLASS_HEIGHT = 1.9;

const unknownMaterial = () => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, unrest: { value: 0 }, fade: { value: 1 }, tint: { value: new THREE.Color("#7fd3e0") } },
  vertexShader: `
    uniform float time; uniform float unrest; varying vec3 vNormal; varying vec3 vView;
    float wave(vec3 p){ return sin(p.x * 3.1 + time * 0.9) * sin(p.y * 2.7 - time * 0.7) * sin(p.z * 3.3 + time * 1.1); }
    void main(){
      vec3 p = position;
      float d = wave(p * 1.7) * (0.12 + unrest * 0.12) + wave(p * 4.0 + 2.0) * 0.04;
      p += normal * d;
      vec4 world = modelMatrix * vec4(p, 1.0);
      vNormal = normalize(mat3(modelMatrix) * normal);
      vView = normalize(cameraPosition - world.xyz);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform float fade; uniform vec3 tint; varying vec3 vNormal; varying vec3 vView;
    void main(){
      float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.0);
      vec3 color = vec3(0.012, 0.016, 0.02) + tint * rim * 1.6;
      gl_FragColor = vec4(color, fade);
    }`,
  transparent: true,
});

const WallCounter = () => {
  const view = useGame((state) => state.view);
  const pulse = useRef(0);
  const plate = useRef<THREE.Group>(null);
  useEffect(() => {
    pulse.current = 1;
  }, [view?.left]);
  useFrame((_, delta) => {
    pulse.current = Math.max(0, pulse.current - delta * 1.8);
    if (plate.current) plate.current.scale.setScalar(1 + pulse.current * 0.06);
  });
  const left = view?.left ?? 20;
  const color = left <= 3 ? "#ff5a3c" : left <= 5 ? "#ffa04a" : "#ffcf8a";
  return (
    <group position={LAYOUT.counter}>
      <RoundedBox args={[1.5, 0.42, 0.06]} radius={0.02}>
        <meshStandardMaterial color="#121314" metalness={0.7} roughness={0.35} />
      </RoundedBox>
      <group ref={plate} position={[0, 0, 0.035]}>
        <Text font={FONT.bold} fontSize={0.045} letterSpacing={0.25} color="#8c8474" position={[0, 0.12, 0]} anchorX="center">
          INVESTIGATION REMAINING
        </Text>
        <Text font={FONT.serif} fontSize={0.19} color={color} position={[0, -0.04, 0]} anchorX="center" anchorY="middle" material-toneMapped={false}>
          {`${String(left).padStart(2, "0")} / ${view?.max ?? 20}`}
        </Text>
      </group>
    </group>
  );
};

const FinalConsole = () => {
  const screen = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (screen.current) screen.current.emissiveIntensity = 0.6 + Math.sin(state.clock.elapsedTime * 2) * 0.15;
  });
  return (
    <group position={LAYOUT.final} rotation={[0, 0.45, 0]}>
      <Interactable target="final">
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.22, 1.0, 24]} />
          <meshStandardMaterial color="#2a2522" metalness={0.8} roughness={0.4} />
        </mesh>
        <group position={[0, 1.04, 0]} rotation={[-0.55, 0, 0]}>
          <RoundedBox args={[0.5, 0.06, 0.36]} radius={0.015} castShadow>
            <meshStandardMaterial color="#3b2d22" metalness={0.6} roughness={0.35} />
          </RoundedBox>
          <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.42, 0.28]} />
            <meshStandardMaterial ref={screen} color="#120403" emissive="#8a2a12" emissiveIntensity={0.6} roughness={0.2} />
          </mesh>
          <Text font={FONT.bold} fontSize={0.03} color="#ffb48a" letterSpacing={0.18} position={[0, 0.036, -0.06]} rotation={[-Math.PI / 2, 0, 0]} anchorX="center" material-toneMapped={false}>
            FINAL CONCLUSION
          </Text>
          <Text font={FONT.ui} fontSize={0.018} color="#d8957a" position={[0, 0.036, 0.03]} rotation={[-Math.PI / 2, 0, 0]} anchorX="center" maxWidth={0.36} textAlign="center" material-toneMapped={false}>
            A wrong conclusion costs one question.
          </Text>
        </group>
        <mesh position={[0.2, 1.12, 0.12]} castShadow>
          <sphereGeometry args={[0.035, 16, 16]} />
          <meshStandardMaterial color="#a8864a" metalness={1} roughness={0.25} />
        </mesh>
      </Interactable>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.25, 0.6, 0.25]} position={[0, 0.6, 0]} />
      </RigidBody>
    </group>
  );
};

export const Chamber = () => {
  const glass = useRef<THREE.Group>(null);
  const entity = useRef<THREE.Mesh>(null);
  const subject = useRef<THREE.Group>(null);
  const rings = useRef<THREE.MeshStandardMaterial[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const reveal = useRef<THREE.SpotLight>(null);
  const progress = useRef(0);
  const unknown = useMemo(unknownMaterial, []);
  const holo = useMemo(() => hologramMaterial("#ffd9a0", 1.8), []);
  const ending = useGame((state) => state.ending);
  const phase = useGame((state) => state.phase);
  const answer = useGame((state) => (state.view?.status === "won" ? state.view.answer : null));
  const revealTarget = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (reveal.current) reveal.current.target = revealTarget;
  }, [revealTarget]);

  useEffect(() => {
    if (phase === "loading" || phase === "briefing") progress.current = 0;
  }, [phase]);

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    const { view } = useGame.getState();
    const won = ending === "won" && (phase === "reveal" || phase === "report");
    const lost = ending === "lost" && (phase === "reveal" || phase === "report");
    if (won) progress.current = Math.min(1, progress.current + delta * 0.16);
    const p = progress.current;
    const open = THREE.MathUtils.smoothstep(p, 0.12, 0.45);
    const dissolve = THREE.MathUtils.smoothstep(p, 0.25, 0.5);
    const appear = THREE.MathUtils.smoothstep(p, 0.42, 0.8);
    if (glass.current) glass.current.position.y = -open * (GLASS_HEIGHT - 0.05);
    const toEntity = new THREE.Vector3(LAYOUT.chamber[0], 1.25, LAYOUT.chamber[2]).sub(state.camera.position).normalize();
    const facing = toEntity.dot(state.camera.getWorldDirection(new THREE.Vector3()));
    unknown.uniforms.time.value = time;
    unknown.uniforms.unrest.value += ((facing < 0.4 ? 1 : 0.15) + (lost ? 0.6 : 0) - unknown.uniforms.unrest.value) * Math.min(1, delta * 2);
    unknown.uniforms.fade.value = 1 - dissolve;
    unknown.uniforms.tint.value.set(lost ? "#ff5a3c" : "#7fd3e0");
    if (entity.current) {
      entity.current.visible = dissolve < 0.99;
      entity.current.position.y = 1.2 + Math.sin(time * 0.7) * 0.05;
      entity.current.rotation.y += delta * 0.15;
      entity.current.scale.setScalar(0.42 * (1 - dissolve * 0.6) * (1 + Math.sin(time * 2.2) * 0.015));
    }
    holo.uniforms.time.value = time;
    holo.uniforms.opacity.value = appear;
    if (subject.current) {
      subject.current.visible = appear > 0.001;
      subject.current.rotation.y += delta * 0.35;
      subject.current.scale.setScalar(0.6 + appear * 0.4);
    }
    const left = view?.left ?? 20;
    const ringColor = lost ? "#ff3a20" : won ? "#ffd9a0" : left <= 5 ? "#ff8a50" : "#5fd0e0";
    for (const ring of rings.current) {
      ring.emissive.set(ringColor);
      ring.emissiveIntensity = lost ? 1.5 + Math.sin(time * 5) * 0.8 : 2.2 + Math.sin(time * 1.3) * 0.3;
    }
    if (light.current) {
      light.current.color.set(ringColor);
      light.current.intensity = (lost ? 2.5 : 1.4) + appear * 4;
    }
    if (reveal.current) reveal.current.intensity = appear * 30;
  });

  const ringRef = (material: THREE.MeshStandardMaterial | null) => {
    if (material && !rings.current.includes(material)) rings.current.push(material);
  };

  return (
    <group>
      <group position={LAYOUT.chamber}>
        <Interactable target="chamber">
          <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.0, 0.34, 64]} />
            <meshStandardMaterial color="#1c1e20" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.345, 0]}>
            <torusGeometry args={[0.82, 0.012, 8, 96]} />
            <meshStandardMaterial ref={ringRef} color="#000" emissive="#5fd0e0" emissiveIntensity={2} toneMapped={false} />
          </mesh>
          <mesh position={[0, 2.33, 0]} castShadow>
            <cylinderGeometry args={[0.98, 0.95, 0.28, 64]} />
            <meshStandardMaterial color="#1c1e20" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.8, 0.014, 8, 96]} />
            <meshStandardMaterial ref={ringRef} color="#000" emissive="#5fd0e0" emissiveIntensity={2} toneMapped={false} />
          </mesh>
          {[0, 1, 2, 3].map((index) => (
            <mesh key={index} position={[Math.cos((index / 4) * Math.PI * 2 + 0.4) * 0.9, 1.26, Math.sin((index / 4) * Math.PI * 2 + 0.4) * 0.9]} castShadow>
              <boxGeometry args={[0.06, 1.9, 0.06]} />
              <meshStandardMaterial color="#2a2c2f" metalness={0.85} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.34 + GLASS_HEIGHT / 2, 0]}>
            <cylinderGeometry args={[0.8, 0.8, GLASS_HEIGHT, 24]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </Interactable>
        <group ref={glass} position={[0, 0, 0]}>
          <mesh position={[0, 0.34 + GLASS_HEIGHT / 2, 0]}>
            <cylinderGeometry args={[0.78, 0.78, GLASS_HEIGHT, 64, 1, true]} />
            <meshPhysicalMaterial color="#b9d6e0" transparent opacity={0.16} roughness={0.04} metalness={0} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} envMapIntensity={1.4} />
          </mesh>
        </group>
        <mesh ref={entity} position={[0, 1.2, 0]} scale={0.42} material={unknown}>
          <icosahedronGeometry args={[1, 24]} />
        </mesh>
        <Sparkles count={40} scale={[1.2, 1.6, 1.2]} position={[0, 1.25, 0]} size={2.2} speed={0.25} opacity={0.5} color="#8fe6f2" />
        <group ref={subject} position={[0, 0.36, 0]} visible={false}>
          {answer && <SubjectModel name={answer} material={holo} />}
        </group>
        <pointLight ref={light} position={[0, 0.7, 0.6]} distance={3.5} decay={1.6} intensity={1.4} color="#5fd0e0" />
        <primitive object={revealTarget} position={[0, 0.9, 0]} />
        <spotLight ref={reveal} position={[0, 2.15, 0.9]} angle={0.6} penumbra={0.6} intensity={0} distance={5} color="#ffe2b8" />
        <RigidBody type="fixed" colliders={false}>
          <CylinderCollider args={[1.25, 1.0]} position={[0, 1.25, 0]} />
        </RigidBody>
      </group>
      <WallCounter />
      <FinalConsole />
    </group>
  );
};
