import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { LAYOUT, ROOM } from "../case/case001";
import { floorTexture, labelTexture, noiseRoughness, panelTexture, wallpaperTexture, woodTexture } from "../textures/canvas";
import { lightning } from "./lightning";

const W = ROOM.width / 2;
const D = ROOM.depth / 2;
const H = ROOM.height;
const WAINSCOT = 1.0;
const WINDOW = { z: LAYOUT.window[2], y: LAYOUT.window[1], width: 1.5, height: 1.6 };

const rainShader = {
  uniforms: { time: { value: 0 }, flash: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec2 vUv; uniform float time; uniform float flash;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main(){
      vec3 sky = mix(vec3(0.015,0.02,0.035), vec3(0.05,0.07,0.1), vUv.y);
      vec2 grid = vec2(vUv.x * 90.0, vUv.y * 3.0 + time * 1.6);
      vec2 id = floor(grid);
      float drop = step(0.93, hash(id)) * smoothstep(0.0, 0.1, fract(grid.y)) * (1.0 - fract(grid.y));
      float streak = drop * smoothstep(0.5, 0.0, abs(fract(grid.x) - 0.5));
      vec2 bokehUv = vUv * vec2(6.0, 3.0);
      vec2 bid = floor(bokehUv);
      float light = step(0.72, hash(bid + 3.0)) * smoothstep(0.42, 0.0, length(fract(bokehUv) - 0.5)) * (vUv.y < 0.45 ? 1.0 : 0.0);
      vec3 city = light * mix(vec3(1.0,0.7,0.35), vec3(0.6,0.8,1.0), hash(bid)) * 0.55;
      vec3 color = sky + city + streak * vec3(0.35,0.4,0.48) + flash * vec3(0.55,0.6,0.75);
      gl_FragColor = vec4(color, 1.0);
    }`,
};

const Wall = ({ position, rotation, width, height = H }: { position: [number, number, number]; rotation: number; width: number; height?: number }) => {
  const wallpaper = useMemo(() => {
    const texture = wallpaperTexture().clone();
    texture.repeat.set(width / 1.4, (height - WAINSCOT) / 1.4);
    texture.needsUpdate = true;
    return texture;
  }, [width, height]);
  const panel = useMemo(() => {
    const texture = panelTexture().clone();
    texture.repeat.set(width / 1.2, 1);
    texture.needsUpdate = true;
    return texture;
  }, [width]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, WAINSCOT + (height - WAINSCOT) / 2, 0]} receiveShadow>
        <planeGeometry args={[width, height - WAINSCOT]} />
        <meshStandardMaterial map={wallpaper} roughness={0.88} />
      </mesh>
      <mesh position={[0, WAINSCOT / 2, 0.012]} receiveShadow>
        <planeGeometry args={[width, WAINSCOT]} />
        <meshStandardMaterial map={panel} roughness={0.6} />
      </mesh>
      <mesh position={[0, WAINSCOT + 0.025, 0.035]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.05, 0.05]} />
        <meshStandardMaterial color="#3b2416" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.07, 0.03]} receiveShadow>
        <boxGeometry args={[width, 0.14, 0.04]} />
        <meshStandardMaterial color="#24160d" roughness={0.5} />
      </mesh>
      <mesh position={[0, height - 0.06, 0.04]}>
        <boxGeometry args={[width, 0.12, 0.08]} />
        <meshStandardMaterial color="#2a2219" roughness={0.6} />
      </mesh>
    </group>
  );
};

const RainWindow = () => {
  const material = useRef<THREE.ShaderMaterial>(null);
  useFrame((state) => {
    if (!material.current) return;
    material.current.uniforms.time.value = state.clock.elapsedTime;
    material.current.uniforms.flash.value = lightning.level;
  });
  const frameColor = "#2b1d13";
  const { z, y, width, height } = WINDOW;
  return (
    <group position={[W, y, z]}>
      <mesh position={[0.25, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[width + 0.4, height + 0.4]} />
        <shaderMaterial ref={material} args={[rainShader]} />
      </mesh>
      <mesh position={[0.02, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[width, height]} />
        <meshPhysicalMaterial color="#9fb4c8" transparent opacity={0.06} roughness={0.08} metalness={0} envMapIntensity={0.25} />
      </mesh>
      {[[0, height / 2 + 0.04, width + 0.16, 0.09], [0, -height / 2 - 0.04, width + 0.16, 0.09], [0, 0, 0.05, height], [0, -height / 2 - 0.1, width + 0.34, 0.07]].map(([oy, py, w, h], index) => (
        <mesh key={index} position={[index === 3 ? -0.06 : 0, py + oy, 0]} castShadow>
          <boxGeometry args={[index === 3 ? 0.2 : 0.08, h, w]} />
          <meshStandardMaterial color={frameColor} roughness={0.55} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0, (side * (width + 0.08)) / 2]} castShadow>
          <boxGeometry args={[0.08, height + 0.16, 0.08]} />
          <meshStandardMaterial color={frameColor} roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, height * 0.18, 0]} castShadow>
        <boxGeometry args={[0.05, 0.04, width]} />
        <meshStandardMaterial color={frameColor} roughness={0.55} />
      </mesh>
    </group>
  );
};

const RightWall = () => {
  const { z, y, width, height } = WINDOW;
  const left = z - width / 2 - 0.08;
  const right = z + width / 2 + 0.08;
  const bottom = y - height / 2 - 0.1;
  const top = y + height / 2 + 0.08;
  return (
    <group>
      <Wall position={[W, 0, (left - D) / 2]} rotation={-Math.PI / 2} width={left + D} />
      <Wall position={[W, 0, (right + D) / 2]} rotation={-Math.PI / 2} width={D - right} />
      <group position={[W, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, bottom / 2, 0]} receiveShadow>
          <planeGeometry args={[right - left, bottom]} />
          <meshStandardMaterial map={panelTexture()} roughness={0.6} />
        </mesh>
        <mesh position={[0, (top + H) / 2, 0]} receiveShadow>
          <planeGeometry args={[right - left, H - top]} />
          <meshStandardMaterial map={wallpaperTexture()} roughness={0.88} />
        </mesh>
      </group>
      <RainWindow />
    </group>
  );
};

const Door = () => {
  const wood = woodTexture("door", [62, 38, 24]);
  return (
    <group position={LAYOUT.door} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 1.05, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.98, 2.1, 0.06]} />
        <meshStandardMaterial map={wood} roughness={0.5} />
      </mesh>
      {[0.55, 1.5].map((py) => (
        <mesh key={py} position={[0, py, -0.06]}>
          <boxGeometry args={[0.7, py > 1 ? 0.8 : 0.7, 0.02]} />
          <meshStandardMaterial map={wood} roughness={0.45} color="#d8c8b8" />
        </mesh>
      ))}
      <mesh position={[0.38, 1.0, -0.1]} castShadow>
        <sphereGeometry args={[0.035, 16, 16]} />
        <meshStandardMaterial color="#b08a4a" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.8, -0.075]}>
        <planeGeometry args={[0.42, 0.1]} />
        <meshStandardMaterial map={labelTexture("LAB 3 · K-47", { background: "#a8894f", color: "#1b140c" })} metalness={0.6} roughness={0.35} />
      </mesh>
      {[-0.53, 0.53].map((px) => (
        <mesh key={px} position={[px, 1.08, -0.03]}>
          <boxGeometry args={[0.08, 2.24, 0.09]} />
          <meshStandardMaterial color="#21150d" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 2.2, -0.03]}>
        <boxGeometry args={[1.14, 0.08, 0.09]} />
        <meshStandardMaterial color="#21150d" roughness={0.5} />
      </mesh>
    </group>
  );
};

export const Room = () => {
  const floor = floorTexture();
  const floorRough = noiseRoughness("floor", 150, 80);
  const ceilingRough = noiseRoughness("ceiling", 220, 40);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        <meshStandardMaterial map={floor} roughnessMap={floorRough} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]}>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        <meshStandardMaterial color="#2b2a27" roughnessMap={ceilingRough} roughness={0.95} />
      </mesh>
      {[-1.5, 1.5].map((px) => (
        <mesh key={px} position={[px * 1.5, H - 0.07, 0]} castShadow>
          <boxGeometry args={[0.16, 0.14, ROOM.depth]} />
          <meshStandardMaterial color="#201a14" roughness={0.7} />
        </mesh>
      ))}
      <Wall position={[0, 0, -D]} rotation={0} width={ROOM.width} />
      <Wall position={[0, 0, D]} rotation={Math.PI} width={ROOM.width} />
      <Wall position={[-W, 0, 0]} rotation={Math.PI / 2} width={ROOM.depth} />
      <RightWall />
      <Door />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.3, 0.006, 0.6]} receiveShadow>
        <planeGeometry args={[3.6, 2.4]} />
        <meshStandardMaterial color="#3c1715" roughness={0.97} map={noiseRoughness("rug", 120, 90)} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.3, 0.004, 0.6]} receiveShadow>
        <planeGeometry args={[3.76, 2.56]} />
        <meshStandardMaterial color="#7a5a2c" roughness={0.9} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[W, 0.1, D]} position={[0, -0.1, 0]} />
        <CuboidCollider args={[W, 0.1, D]} position={[0, H + 0.1, 0]} />
        <CuboidCollider args={[W, H / 2, 0.1]} position={[0, H / 2, -D - 0.1]} />
        <CuboidCollider args={[W, H / 2, 0.1]} position={[0, H / 2, D + 0.1]} />
        <CuboidCollider args={[0.1, H / 2, D]} position={[-W - 0.1, H / 2, 0]} />
        <CuboidCollider args={[0.1, H / 2, D]} position={[W + 0.1, H / 2, 0]} />
      </RigidBody>
    </group>
  );
};
