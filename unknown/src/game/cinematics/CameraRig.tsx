import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FOCUS, type FocusPose } from "../case/case001";
import { head, look } from "../player/input";
import { useGame, type Phase } from "../state/store";

const FOCUS_PHASES: Phase[] = ["host", "puzzle", "board", "final", "reveal"];

const smooth = (value: number) => value * value * (3 - 2 * value);

export const CameraRig = () => {
  const { camera } = useThree();
  const weight = useRef(0);
  const pose = useRef<FocusPose | null>(null);
  const headQuat = useRef(new THREE.Quaternion());
  const focusQuat = useRef(new THREE.Quaternion());
  const matrix = useRef(new THREE.Matrix4());
  const euler = useRef(new THREE.Euler(0, 0, 0, "YXZ"));
  const push = useRef(0);

  useFrame((state, delta) => {
    const { phase, active, ending, settings } = useGame.getState();
    if (phase === "boot" || phase === "menu" || phase === "loading") {
      const t = state.clock.elapsedTime * 0.05;
      camera.position.set(Math.sin(t) * 2.2 + 0.4, 1.75 + Math.sin(t * 1.7) * 0.08, 1.6 + Math.cos(t) * 0.8);
      camera.lookAt(-0.6, 1.25, -2.3);
      weight.current = 0;
      return;
    }
    const wants = FOCUS_PHASES.includes(phase) || (phase === "paused" && weight.current > 0.5);
    let target: FocusPose | undefined;
    if (phase === "reveal") target = FOCUS.reveal;
    else if (active) target = FOCUS[active];
    if (wants && target) pose.current = target;
    const goal = wants && pose.current ? 1 : 0;
    const rate = phase === "reveal" ? 0.45 : 2.2;
    weight.current += (goal - weight.current) * Math.min(1, delta * rate * (goal ? 1.4 : 2.4));
    if (Math.abs(weight.current - goal) < 0.002) weight.current = goal;

    const tilt = settings.reduceMotion ? 0 : head.speed * 0.004 * Math.sin(state.clock.elapsedTime * 2.6);
    euler.current.set(look.pitch, look.yaw, tilt);
    headQuat.current.setFromEuler(euler.current);

    if (weight.current === 0 || !pose.current) {
      camera.position.set(head.x, head.y, head.z);
      camera.quaternion.copy(headQuat.current);
      push.current = 0;
      return;
    }
    const focus = pose.current;
    push.current = phase === "reveal" && ending === "won" ? Math.min(1, push.current + delta * 0.08) : Math.max(0, push.current - delta * 0.5);
    const from = new THREE.Vector3(...focus.position);
    const to = new THREE.Vector3(...focus.target);
    from.lerp(to, push.current * 0.35);
    const breathe = settings.reduceMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.9) * 0.008;
    from.y += breathe;
    matrix.current.lookAt(from, to, new THREE.Vector3(0, 1, 0));
    focusQuat.current.setFromRotationMatrix(matrix.current);
    const amount = smooth(weight.current);
    camera.position.set(head.x, head.y, head.z).lerp(from, amount);
    camera.quaternion.copy(headQuat.current).slerp(focusQuat.current, amount);
  }, -1);

  return null;
};
