<script setup lang="ts">
import { motion, useReducedMotion } from "motion-v";

const props = withDefaults(defineProps<{ mood: Mood; size?: number }>(), { size: 132 });

type Look = { color: string; pupil: number; twist: number; glow: number; ring: number };

const LOOKS: Record<Mood, Look> = {
  idle: { color: "#e3a857", pupil: 15, twist: 0, glow: 0.45, ring: 0.35 },
  listening: { color: "#7fb6c2", pupil: 21, twist: 10, glow: 0.7, ring: 0.7 },
  thinking: { color: "#7fb6c2", pupil: 9, twist: 40, glow: 0.85, ring: 1 },
  yes: { color: "#ffd9a0", pupil: 26, twist: -12, glow: 1, ring: 0.9 },
  no: { color: "#eadfca", pupil: 11, twist: 22, glow: 0.75, ring: 0.6 },
  sometimes: { color: "#e3a857", pupil: 18, twist: 6, glow: 0.8, ring: 0.7 },
  unclear: { color: "#7fb6c2", pupil: 13, twist: -20, glow: 0.5, ring: 0.4 },
  wrong: { color: "#e0664f", pupil: 10, twist: 30, glow: 0.85, ring: 0.8 },
  won: { color: "#ffd9a0", pupil: 32, twist: -30, glow: 1, ring: 1 },
  lost: { color: "#b8432f", pupil: 6, twist: 45, glow: 0.5, ring: 0.3 },
};

const BLADES = [0, 60, 120, 180, 240, 300];
const TICKS = Array.from({ length: 48 }, (_, index) => index * 7.5);
const reduced = useReducedMotion();
const look = computed(() => LOOKS[props.mood]);
const film = computed(() => ({ duration: reduced.value ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] as const }));
</script>

<template>
  <div class="relative" :style="{ width: `${size}px`, height: `${size}px` }" role="img" :aria-label="hostLabel(mood)">
    <motion.div
      class="absolute inset-[-30%] rounded-full blur-2xl"
      :style="{ background: `radial-gradient(closest-side, ${look.color}, transparent 70%)` }"
      :animate="{ opacity: look.glow * 0.55 }"
      :transition="film"
    />
    <svg viewBox="0 0 200 200" class="relative h-full w-full overflow-visible">
      <defs>
        <radialGradient id="lens-glass" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#2a3140" />
          <stop offset="70%" stop-color="#10141b" />
          <stop offset="100%" stop-color="#07090d" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#0d1016" stroke="#2b3240" stroke-width="1.5" />
      <g class="ring-spin" :data-mood="mood" style="transform-origin: 100px 100px">
        <line
          v-for="angle in TICKS"
          :key="angle"
          x1="100" y1="7" x2="100" :y2="angle % 30 === 0 ? 15 : 11"
          stroke="#3a4252" :stroke-width="angle % 30 === 0 ? 1.6 : 1"
          :transform="`rotate(${angle} 100 100)`"
        />
      </g>
      <motion.circle
        cx="100" cy="100" r="80" fill="none" stroke-width="1.2" stroke-dasharray="3 7"
        :animate="{ stroke: look.color, opacity: look.ring }"
        :transition="film"
      />
      <circle cx="100" cy="100" r="72" fill="url(#lens-glass)" />
      <motion.g
        :style="{ originX: '100px', originY: '100px' }"
        :animate="{ rotate: look.twist }"
        :transition="{ ...film, duration: reduced ? 0 : 0.9 }"
      >
        <path
          v-for="angle in BLADES"
          :key="angle"
          d="M100 28 L128 54 L100 100 Z"
          fill="#151a23" stroke="#2c3442" stroke-width="0.8"
          :transform="`rotate(${angle} 100 100)`"
        />
      </motion.g>
      <motion.circle cx="100" cy="100" :animate="{ r: look.pupil, fill: look.color, opacity: look.glow }" :transition="film" />
      <motion.circle
        cx="100" cy="100" fill="none" stroke-width="1"
        :animate="{ r: look.pupil + 6, stroke: look.color, opacity: look.glow * 0.5 }"
        :transition="film"
      />
      <circle cx="86" cy="84" r="7" fill="#ffffff" opacity="0.08" />
      <circle
        v-if="mood === 'thinking' && !reduced"
        class="lens-orbit"
        cx="100" cy="100" r="88" fill="none" stroke="#7fb6c2" stroke-width="2"
        stroke-dasharray="40 513" stroke-linecap="round"
      />
    </svg>
  </div>
</template>
