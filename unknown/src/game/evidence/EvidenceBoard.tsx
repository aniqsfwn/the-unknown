import { useMemo } from "react";
import { Line, Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { LAYOUT } from "../case/case001";
import { FONT } from "../environment/Furniture";
import { Interactable } from "../interaction/Interactable";
import { useGame } from "../state/store";
import { corkTexture, intakePhotoTexture, woodTexture } from "../textures/canvas";

const WIDTH = 2.5;
const HEIGHT = 1.45;

const SLOTS: Record<string, [number, number, number]> = {
  intake_photo: [-0.92, 0.36, -0.05],
  field_report: [-0.3, 0.42, 0.04],
  lab_analysis: [0.32, 0.38, -0.03],
  witness_statement: [0.92, 0.34, 0.05],
  movement_log: [-0.62, -0.12, 0.03],
};

const ANSWER_COLORS: Record<string, string> = { yes: "#1f6a3a", no: "#8a2418", sometimes: "#8a6a10", unclear: "#2f5470" };

const Pin = ({ color = "#b8231c" }: { color?: string }) => (
  <mesh position={[0, 0.0, 0.02]}>
    <sphereGeometry args={[0.014, 12, 12]} />
    <meshStandardMaterial color={color} roughness={0.3} metalness={0.2} />
  </mesh>
);

const Card = ({ position, rotation, title, text, empty, tone = "#eee6d2" }: { position: [number, number, number]; rotation: number; title: string; text: string; empty?: boolean; tone?: string }) => (
  <group position={[position[0], position[1], 0.025]} rotation={[0, 0, rotation]}>
    <mesh castShadow receiveShadow>
      <planeGeometry args={[0.5, 0.36]} />
      <meshStandardMaterial color={empty ? "#a89a80" : tone} roughness={0.92} />
    </mesh>
    <group position={[0, 0.16, 0]}>
      <Pin color={empty ? "#6b6258" : undefined} />
    </group>
    {empty ? (
      <>
        <Text font={FONT.serif} fontSize={0.11} color="#4a3f31" position={[0, 0.035, 0.002]} anchorX="center" anchorY="middle">?</Text>
        <Text font={FONT.serif} fontSize={0.034} color="#2e261d" position={[0, -0.075, 0.002]} anchorX="center" anchorY="middle" maxWidth={0.44}>{title}</Text>
        <Text font={FONT.ui} fontSize={0.017} color="#4a3f31" position={[0, -0.125, 0.002]} anchorX="center" anchorY="middle" letterSpacing={0.18}>NOT FOUND YET</Text>
      </>
    ) : (
      <Text font={FONT.serif} fontSize={0.036} color="#1a1612" position={[-0.22, 0.12, 0.002]} anchorX="left" anchorY="top" maxWidth={0.44}>
        {title}
      </Text>
    )}
    {!empty && (
      <Text font={FONT.ui} fontSize={0.019} lineHeight={1.3} color="#2a241c" position={[-0.22, 0.07, 0.002]} anchorX="left" anchorY="top" maxWidth={0.44}>
        {text}
      </Text>
    )}
  </group>
);

export const EvidenceBoard = () => {
  const investigation = useGame((state) => state.investigation);
  const view = useGame((state) => state.view);
  const cork = corkTexture();
  const frame = woodTexture("frame", [58, 36, 22]);

  const qa = useMemo(() => {
    if (!view) return [];
    const pairs: { question: string; answer: string }[] = [];
    view.history.forEach((entry, index) => {
      const reply = view.history[index + 1];
      if (entry.who === "you" && entry.kind === "ask" && reply?.who === "host") pairs.push({ question: entry.text, answer: reply.text });
    });
    return pairs.slice(-10);
  }, [view]);

  const clues = investigation?.clues ?? [];
  const deductions = investigation?.deductions ?? [];
  const sources = investigation?.sources ?? [];

  return (
    <group position={LAYOUT.board} rotation={[0, Math.PI / 2, 0]}>
      <Interactable target="board">
        <mesh receiveShadow>
          <planeGeometry args={[WIDTH, HEIGHT]} />
          <meshStandardMaterial map={cork} roughness={0.95} />
        </mesh>
        {[[0, HEIGHT / 2 + 0.03, WIDTH + 0.12, 0.06], [0, -HEIGHT / 2 - 0.03, WIDTH + 0.12, 0.06]].map(([x, y, w, h], index) => (
          <mesh key={index} position={[x, y, 0.02]} castShadow>
            <boxGeometry args={[w, h, 0.05]} />
            <meshStandardMaterial map={frame} roughness={0.5} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[(side * (WIDTH + 0.06)) / 2, 0, 0.02]} castShadow>
            <boxGeometry args={[0.06, HEIGHT + 0.12, 0.05]} />
            <meshStandardMaterial map={frame} roughness={0.5} />
          </mesh>
        ))}
        <group position={[0.62, -0.14, 0.02]}>
          <mesh>
            <planeGeometry args={[0.78, 0.3]} />
            <meshStandardMaterial color="#f1ead8" roughness={0.9} />
          </mesh>
          <Text font={FONT.serif} fontSize={0.045} color="#1a1612" position={[-0.36, 0.1, 0.002]} anchorX="left" anchorY="top">
            Case 001 · The Unknown
          </Text>
          <Text font={FONT.ui} fontSize={0.022} color="#3a3128" position={[-0.36, 0.02, 0.002]} anchorX="left" anchorY="top" maxWidth={0.72}>
            {`Classification: ${view?.category ?? "unknown"}\nQuestions remaining: ${view?.left ?? 20} of ${view?.max ?? 20}`}
          </Text>
          <group position={[0, 0.14, 0]}><Pin color="#2a5a8a" /></group>
        </group>
        {sources.map((source, index) => {
          const clue = clues.find((item) => item.source === source.id);
          const slot = SLOTS[source.id] ?? [0, 0, 0];
          return (
            <Card key={source.id} position={slot} rotation={slot[2] + (index % 2 ? 0.02 : -0.02)} title={clue?.title ?? source.title} text={clue?.text ?? ""} empty={!clue} />
          );
        })}
        {clues.some((clue) => clue.source === "intake_photo") && (
          <group position={[-1.04, -0.02, 0.03]} rotation={[0, 0, 0.08]}>
            <mesh>
              <planeGeometry args={[0.22, 0.26]} />
              <meshStandardMaterial map={intakePhotoTexture()} roughness={0.5} />
            </mesh>
            <group position={[0, 0.11, 0]}><Pin color="#c9a040" /></group>
          </group>
        )}
        {deductions.map((deduction, index) => {
          const a = SLOTS[deduction.clues[0]];
          const b = SLOTS[deduction.clues[1]];
          if (!a || !b) return null;
          const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.3 - index * 0.05];
          return (
            <group key={deduction.title}>
              <Line points={[[a[0], a[1] + 0.16, 0.05], [mid[0], mid[1] + 0.12, 0.05], [b[0], b[1] + 0.16, 0.05]]} color="#c0201a" lineWidth={2.2} />
              <group position={[mid[0], mid[1], 0.04]} rotation={[0, 0, (index - 1) * 0.04]}>
                <mesh>
                  <planeGeometry args={[0.42, 0.2]} />
                  <meshStandardMaterial color="#f4d9a6" roughness={0.9} />
                </mesh>
                <Text font={FONT.hand} fontSize={0.04} color="#7a1610" position={[-0.19, 0.08, 0.002]} anchorX="left" anchorY="top">
                  {deduction.title}
                </Text>
                <Text font={FONT.hand} fontSize={0.03} color="#2a1a14" position={[-0.19, 0.035, 0.002]} anchorX="left" anchorY="top" maxWidth={0.38} lineHeight={1.1}>
                  {deduction.text}
                </Text>
                <group position={[0, 0.09, 0]}><Pin color="#c0201a" /></group>
              </group>
            </group>
          );
        })}
        {qa.map((item, index) => {
          const column = index % 5;
          const row = Math.floor(index / 5);
          return (
            <group key={`${index}-${item.question}`} position={[-1.0 + column * 0.31 + 0.62 * 0, -0.42 - row * 0.2, 0.025]} rotation={[0, 0, (index % 3 - 1) * 0.025]}>
              <mesh>
                <planeGeometry args={[0.28, 0.17]} />
                <meshStandardMaterial color="#f6f1e2" roughness={0.9} />
              </mesh>
              <Text font={FONT.ui} fontSize={0.016} color="#2a241c" position={[-0.125, 0.07, 0.002]} anchorX="left" anchorY="top" maxWidth={0.25} lineHeight={1.15}>
                {item.question}
              </Text>
              <Text font={FONT.bold} fontSize={0.03} color={ANSWER_COLORS[item.answer] ?? "#333"} position={[0.125, -0.06, 0.002]} anchorX="right" anchorY="bottom" letterSpacing={0.1}>
                {item.answer.toUpperCase()}
              </Text>
            </group>
          );
        })}
      </Interactable>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[WIDTH / 2, HEIGHT / 2, 0.05]} position={[0, 0, 0.05]} />
      </RigidBody>
    </group>
  );
};
