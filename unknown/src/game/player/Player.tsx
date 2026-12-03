import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { audio } from "../audio/audio";
import { SPAWN, SPAWN_YAW, type InteractId } from "../case/case001";
import { interactables } from "../interaction/Interactable";
import { useGame } from "../state/store";
import { head, keys, look, PITCH_LIMIT } from "./input";

const WALK = 2.1;
const RUN = 4.0;
const CROUCH = 1.1;
const EYE = 0.78;
const CROUCH_DROP = 0.5;
const REACH = 2.4;
const AIM_SLACK = 0.06;

const bounds = new WeakMap<THREE.Object3D, THREE.Sphere>();
const box = new THREE.Box3();
const toCenter = new THREE.Vector3();
const forward = new THREE.Vector3();

const boundsOf = (object: THREE.Object3D) => {
  let sphere = bounds.get(object);
  if (!sphere) {
    sphere = box.setFromObject(object).getBoundingSphere(new THREE.Sphere());
    bounds.set(object, sphere);
  }
  return sphere;
};

const nearestInView = (camera: THREE.Camera): InteractId | null => {
  camera.getWorldDirection(forward);
  let best: InteractId | null = null;
  let bestScore = 1;
  for (const [id, object] of interactables) {
    const sphere = boundsOf(object);
    toCenter.copy(sphere.center).sub(camera.position);
    const distance = toCenter.length();
    if (distance - sphere.radius * 0.5 > REACH || distance < 0.01) continue;
    const angle = forward.angleTo(toCenter);
    const allowed = Math.atan2(Math.min(sphere.radius, 0.6) * 0.8, distance) + AIM_SLACK;
    const score = angle / allowed;
    if (score < bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
};

export const Player = () => {
  const body = useRef<RapierRigidBody>(null);
  const velocity = useRef(new THREE.Vector3());
  const stride = useRef(0);
  const bobPhase = useRef(0);
  const raycaster = useRef(new THREE.Raycaster());
  const { camera, gl } = useThree();
  const caseId = useGame((state) => state.view?.id);

  useEffect(() => {
    look.yaw = SPAWN_YAW;
    look.pitch = -0.05;
    body.current?.setTranslation({ x: SPAWN[0], y: SPAWN[1], z: SPAWN[2] }, true);
    body.current?.setLinvel({ x: 0, y: 0, z: 0 }, true);
  }, [caseId]);

  useEffect(() => {
    const element = gl.domElement;
    const move = (event: MouseEvent) => {
      if (document.pointerLockElement !== element) return;
      const { settings, phase } = useGame.getState();
      if (phase !== "explore") return;
      const scale = 0.0021 * settings.sensitivity;
      look.yaw -= event.movementX * scale;
      look.pitch -= event.movementY * scale * (settings.invertY ? -1 : 1);
      look.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, look.pitch));
    };
    document.addEventListener("mousemove", move);
    return () => document.removeEventListener("mousemove", move);
  }, [gl]);

  useFrame((_, rawDelta) => {
    const rigid = body.current;
    if (!rigid) return;
    const delta = Math.min(rawDelta, 0.05);
    const state = useGame.getState();
    const active = state.phase === "explore" && state.locked;
    const crouching = active && (keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC"));
    const running = active && !crouching && (keys.has("ShiftLeft") || keys.has("ShiftRight"));
    const input = new THREE.Vector3(
      (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0),
      0,
      (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0),
    );
    if (!active) input.set(0, 0, 0);
    if (input.lengthSq() > 0) input.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), look.yaw);
    const speed = crouching ? CROUCH : running ? RUN : WALK;
    const target = input.multiplyScalar(speed);
    const response = target.lengthSq() > 0 ? 9 : 12;
    velocity.current.lerp(target, 1 - Math.exp(-response * delta));
    const current = rigid.linvel();
    rigid.setLinvel({ x: velocity.current.x, y: current.y, z: velocity.current.z }, true);

    const position = rigid.translation();
    const horizontal = Math.hypot(current.x, current.z);
    head.crouch += ((crouching ? 1 : 0) - head.crouch) * Math.min(1, delta * 8);
    head.speed = horizontal;
    const motion = state.settings.reduceMotion ? 0.25 : 1;
    if (horizontal > 0.2) {
      bobPhase.current += delta * horizontal * (running ? 2.2 : 2.6);
      stride.current += horizontal * delta;
      const strideLength = running ? 0.78 : crouching ? 0.5 : 0.62;
      if (stride.current > strideLength) {
        stride.current = 0;
        audio.footstep(running);
      }
    } else {
      bobPhase.current += delta * 0.9;
    }
    const moving = Math.min(1, horizontal / WALK);
    const bobY = (Math.sin(bobPhase.current * 2) * 0.03 * moving + Math.sin(bobPhase.current * 0.7) * 0.004) * motion;
    const bobX = Math.cos(bobPhase.current) * 0.018 * moving * motion;
    head.bob = bobY;
    const right = new THREE.Vector3(Math.cos(look.yaw), 0, -Math.sin(look.yaw));
    head.x = position.x + right.x * bobX;
    head.y = position.y + EYE - head.crouch * CROUCH_DROP + bobY;
    head.z = position.z + right.z * bobX;
    audio.setListener(head.x, head.y, head.z, -Math.sin(look.yaw), 0, -Math.cos(look.yaw));

    if (state.phase === "explore") {
      raycaster.current.setFromCamera(new THREE.Vector2(0, 0), camera);
      raycaster.current.far = REACH;
      const hits = raycaster.current.intersectObjects([...interactables.values()], true);
      let focus: InteractId | null = null;
      for (let object: THREE.Object3D | null = hits[0]?.object ?? null; object; object = object.parent) {
        if (object.userData.interactId) {
          focus = object.userData.interactId as InteractId;
          break;
        }
      }
      if (!focus && !hits.length) focus = nearestInView(camera);
      if (focus !== state.focus) state.set({ focus });
    } else if (state.focus) state.set({ focus: null });
  }, -2);

  return (
    <RigidBody ref={body} position={SPAWN} colliders={false} enabledRotations={[false, false, false]} linearDamping={0.5} friction={0} ccd>
      <CapsuleCollider args={[0.5, 0.3]} />
    </RigidBody>
  );
};
