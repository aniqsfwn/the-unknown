import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { audio, voice } from "../audio/audio";
import { LAYOUT } from "../case/case001";
import { hologramMaterial } from "../effects/hologram";
import { FONT } from "../environment/Furniture";
import { Interactable } from "../interaction/Interactable";
import { bus } from "../state/events";
import { useGame } from "../state/store";
import type { HostMood } from "./lines";

type Look = { eye: string; holo: string; eyeHeight: number; glow: number; tilt: number; glitch: number; halo: number };

const LOOKS: Record<HostMood, Look> = {
  dormant: { eye: "#0b1a1d", holo: "#3fa9b8", eyeHeight: 0.15, glow: 0, tilt: 0, glitch: 0, halo: 0.05 },
  idle: { eye: "#8ff3ff", holo: "#59c9d8", eyeHeight: 1, glow: 1, tilt: 0, glitch: 0, halo: 0.25 },
  listening: { eye: "#b8f8ff", holo: "#6fdcea", eyeHeight: 1.15, glow: 1.3, tilt: 0.05, glitch: 0, halo: 0.4 },
  thinking: { eye: "#5fd7ea", holo: "#4fb8d0", eyeHeight: 0.5, glow: 1.1, tilt: -0.06, glitch: 0.15, halo: 2.4 },
  yes: { eye: "#ffd9a0", holo: "#f0c27a", eyeHeight: 1.1, glow: 1.6, tilt: 0, glitch: 0, halo: 0.5 },
  no: { eye: "#f2ece0", holo: "#9cc6d0", eyeHeight: 0.45, glow: 1.2, tilt: 0, glitch: 0, halo: 0.3 },
  sometimes: { eye: "#e8c07a", holo: "#a6cfa8", eyeHeight: 0.85, glow: 1.2, tilt: 0.16, glitch: 0, halo: 0.4 },
  unclear: { eye: "#7fd3e0", holo: "#57aab8", eyeHeight: 0.7, glow: 0.8, tilt: -0.12, glitch: 1, halo: 0.6 },
  stern: { eye: "#ff9a6a", holo: "#d98a6a", eyeHeight: 0.55, glow: 1.4, tilt: 0, glitch: 0.05, halo: 0.2 },
  pleased: { eye: "#ffe4b0", holo: "#f2cf8a", eyeHeight: 1.0, glow: 1.8, tilt: 0.08, glitch: 0, halo: 0.8 },
  dark: { eye: "#200808", holo: "#5a2020", eyeHeight: 0.2, glow: 0.15, tilt: -0.05, glitch: 0.2, halo: 0.05 },
};

const pedestalProfile = [
  [0.0, 0], [0.52, 0], [0.54, 0.04], [0.48, 0.1], [0.36, 0.18], [0.3, 0.5], [0.27, 0.82], [0.34, 0.9], [0.36, 0.96], [0.0, 0.96],
].map(([x, y]) => new THREE.Vector2(x, y));

const Counter = () => {
  const left = useGame((state) => state.view?.left ?? 20);
  const group = useRef<THREE.Group>(null);
  const flip = useRef(0);
  useEffect(() => {
    flip.current = 1;
  }, [left]);
  useFrame((_, delta) => {
    flip.current = Math.max(0, flip.current - delta * 3);
    if (group.current) group.current.scale.y = 1 - Math.sin(flip.current * Math.PI) * 0.8;
  });
  const color = left <= 3 ? "#ff6a4a" : left <= 5 ? "#ffb36a" : "#f3e3c0";
  return (
    <group position={[0, 0.62, 0.3]} rotation={[-0.18, 0, 0]}>
      <mesh>
        <boxGeometry args={[0.26, 0.15, 0.02]} />
        <meshStandardMaterial color="#0e0f10" roughness={0.4} />
      </mesh>
      <group ref={group} position={[0, 0.012, 0.012]}>
        <Text font={FONT.serif} fontSize={0.085} color={color} anchorX="center" anchorY="middle" material-toneMapped={false}>
          {String(left).padStart(2, "0")}
        </Text>
      </group>
      <Text font={FONT.bold} fontSize={0.016} color="#9b9080" position={[0, -0.058, 0.012]} anchorX="center" letterSpacing={0.2}>
        QUESTIONS LEFT
      </Text>
    </group>
  );
};

export const Host = () => {
  const root = useRef<THREE.Group>(null);
  const figure = useRef<THREE.Group>(null);
  const headGroup = useRef<THREE.Group>(null);
  const leftEye = useRef<THREE.Mesh>(null);
  const rightEye = useRef<THREE.Mesh>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const eyeMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#000", emissive: "#8ff3ff", emissiveIntensity: 5, toneMapped: false }), []);
  const cloak = useMemo(() => hologramMaterial("#59c9d8"), []);
  const haloMaterial = useMemo(() => hologramMaterial("#59c9d8", 1.6), []);
  const beam = useMemo(() => hologramMaterial("#59c9d8", 0.35), []);
  const state = useRef({ wake: 0, blink: 0, nextBlink: 3, speakUntil: 0, glitch: 0, color: new THREE.Color("#59c9d8"), eye: new THREE.Color("#8ff3ff"), eyeHeight: 1, tilt: 0, yaw: 0, pitch: 0, spin: 0 });
  const profile = useMemo(() => new THREE.LatheGeometry(pedestalProfile, 48), []);

  useEffect(() => {
    let previousAwake = useGame.getState().hostAwake;
    const unsubscribe = useGame.subscribe((current) => {
      if (current.hostAwake && !previousAwake) audio.hostWake();
      previousAwake = current.hostAwake;
    });
    const unsay = useGame.subscribe((current, before) => {
      if (current.hostSay && current.hostSay.key !== before.hostSay?.key) {
        state.current.speakUntil = performance.now() / 1000 + Math.min(6, 0.6 + current.hostSay.text.length * 0.055);
        audio.speak(current.hostSay.text);
      }
    });
    const off = bus.on((event) => {
      if (event.type === "WRONG_GUESS" || event.type === "PUZZLE_FAILED") state.current.glitch = 1;
    });
    return () => {
      unsubscribe();
      unsay();
      off();
    };
  }, []);

  useFrame((frame, delta) => {
    const now = frame.clock.elapsedTime;
    const store = useGame.getState();
    const mood = store.hostAwake ? store.hostMood : "dormant";
    const look = LOOKS[mood];
    const s = state.current;
    s.wake += ((store.hostAwake ? 1 : 0) - s.wake) * Math.min(1, delta * 1.4);
    s.color.lerp(new THREE.Color(look.holo), Math.min(1, delta * 4));
    s.eye.lerp(new THREE.Color(look.eye), Math.min(1, delta * 6));
    s.eyeHeight += (look.eyeHeight - s.eyeHeight) * Math.min(1, delta * 8);
    s.tilt += (look.tilt - s.tilt) * Math.min(1, delta * 4);
    s.glitch = Math.max(look.glitch, s.glitch - delta * 1.5);
    s.spin += delta * (look.halo + 0.1);
    const flickerIn = s.wake < 0.98 && store.hostAwake ? (Math.random() < 0.3 ? 0.3 : 1) : 1;
    const presence = s.wake * flickerIn;

    if (now > s.nextBlink) {
      s.blink = 1;
      s.nextBlink = now + 2.5 + Math.random() * 4;
    }
    s.blink = Math.max(0, s.blink - delta * 9);
    const blinkScale = 1 - Math.sin(s.blink * Math.PI) * 0.9;

    const camera = frame.camera.position;
    const hostWorld = new THREE.Vector3(LAYOUT.host[0], 1.85, LAYOUT.host[2]);
    const toCamera = camera.clone().sub(hostWorld);
    const targetYaw = Math.atan2(toCamera.x, toCamera.z);
    const targetPitch = Math.max(-0.4, Math.min(0.4, -Math.atan2(toCamera.y, Math.hypot(toCamera.x, toCamera.z))));
    s.yaw += (targetYaw - s.yaw) * Math.min(1, delta * (store.hostAwake ? 2.2 : 0.3));
    s.pitch += (targetPitch - s.pitch) * Math.min(1, delta * 2.2);

    for (const material of [cloak, haloMaterial, beam]) {
      material.uniforms.time.value = now;
      material.uniforms.color.value.copy(s.color);
      material.uniforms.opacity.value = presence * (mood === "dark" ? 0.25 : 1);
      material.uniforms.glitch.value = s.glitch;
    }
    eyeMaterial.emissive.copy(s.eye);
    eyeMaterial.emissiveIntensity = (2 + look.glow * 4) * presence + 0.2;

    if (figure.current) {
      figure.current.position.y = 1.15 + Math.sin(now * 0.8) * 0.025 + (1 - s.wake) * -0.35;
      figure.current.rotation.y = s.yaw * 0.35;
      if (s.glitch > 0.3) figure.current.position.x = (Math.random() - 0.5) * 0.03 * s.glitch;
      else figure.current.position.x = 0;
    }
    if (headGroup.current) {
      headGroup.current.rotation.set(s.pitch + Math.sin(now * 0.6) * 0.03, s.yaw * 0.65, s.tilt + Math.sin(now * 0.45) * 0.02);
    }
    const speaking = voice.speaking || performance.now() / 1000 < s.speakUntil;
    if (mouth.current) mouth.current.scale.set(speaking ? 0.7 + Math.random() * 0.9 : 1, speaking ? 1 + Math.random() * 2.2 : 1, 1);
    for (const eye of [leftEye.current, rightEye.current]) if (eye) eye.scale.y = s.eyeHeight * blinkScale;
    if (halo.current) halo.current.rotation.z = s.spin;
    if (light.current) light.current.intensity = (0.4 + look.glow * 1.6) * presence * (speaking ? 1.2 : 1);
    if (light.current) light.current.color.copy(s.color);
    if (root.current) root.current.visible = true;
  });

  return (
    <group position={LAYOUT.host} ref={root}>
      <Interactable target="host">
        <mesh geometry={profile} castShadow receiveShadow>
          <meshStandardMaterial color="#5a4a32" metalness={0.85} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.965, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.012, 48]} />
          <meshStandardMaterial color="#0c1416" metalness={0.4} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.975, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.08, 0.12, 48]} />
          <meshBasicMaterial color="#7fe6f2" toneMapped={false} />
        </mesh>
        <Counter />
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[0.2, 0.1, 1.05, 32, 1, true]} />
          <primitive object={beam} attach="material" />
        </mesh>
        <group ref={figure} position={[0, 1.15, 0]}>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.17, 0.3, 0.68, 48, 8, true]} />
            <primitive object={cloak} attach="material" />
          </mesh>
          <mesh position={[0, 0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.012, 12, 48]} />
            <primitive object={haloMaterial} attach="material" />
          </mesh>
          <group ref={headGroup} position={[0, 0.88, 0]}>
            <mesh scale={[0.15, 0.2, 0.13]} castShadow>
              <sphereGeometry args={[1, 48, 32]} />
              <meshPhysicalMaterial color="#e9e2d4" roughness={0.28} metalness={0.05} clearcoat={1} clearcoatRoughness={0.15} sheen={0.4} />
            </mesh>
            <mesh position={[0, -0.02, -0.02]} scale={[0.14, 0.18, 0.12]}>
              <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI]} />
              <meshStandardMaterial color="#0d1214" roughness={0.6} side={THREE.BackSide} />
            </mesh>
            <mesh ref={leftEye} position={[-0.052, 0.025, 0.118]} rotation={[0, -0.25, 0.12]} material={eyeMaterial}>
              <boxGeometry args={[0.055, 0.012, 0.01]} />
            </mesh>
            <mesh ref={rightEye} position={[0.052, 0.025, 0.118]} rotation={[0, 0.25, -0.12]} material={eyeMaterial}>
              <boxGeometry args={[0.055, 0.012, 0.01]} />
            </mesh>
            <mesh ref={mouth} position={[0, -0.085, 0.112]} material={eyeMaterial}>
              <boxGeometry args={[0.05, 0.004, 0.01]} />
            </mesh>
            <mesh position={[0, 0.12, 0.08]} rotation={[0.6, 0, 0]}>
              <boxGeometry args={[0.004, 0.06, 0.004]} />
              <meshStandardMaterial color="#b08a4a" metalness={1} roughness={0.3} />
            </mesh>
            <group ref={halo} position={[0, 0.02, -0.14]}>
              <mesh>
                <torusGeometry args={[0.28, 0.006, 8, 96]} />
                <primitive object={haloMaterial} attach="material" />
              </mesh>
              {Array.from({ length: 12 }, (_, index) => (
                <mesh key={index} position={[Math.cos((index / 12) * Math.PI * 2) * 0.28, Math.sin((index / 12) * Math.PI * 2) * 0.28, 0]} rotation={[0, 0, (index / 12) * Math.PI * 2]}>
                  <boxGeometry args={[0.035, 0.008, 0.008]} />
                  <primitive object={haloMaterial} attach="material" />
                </mesh>
              ))}
            </group>
          </group>
          <pointLight ref={light} position={[0, 0.85, 0.35]} distance={3.2} decay={1.8} intensity={1.5} color="#59c9d8" />
        </group>
      </Interactable>
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider args={[0.6, 0.5]} position={[0, 0.6, 0]} />
      </RigidBody>
    </group>
  );
};
