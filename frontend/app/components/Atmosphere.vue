<script setup lang="ts">
import { useReducedMotion } from "motion-v";

defineProps<{ tone: Tone }>();

type Mote = { x: number; y: number; size: number; speed: number; sway: number; phase: number; glow: number };

const canvas = ref<HTMLCanvasElement | null>(null);
const reduced = useReducedMotion();
let stop: (() => void) | null = null;

const makeMote = (width: number, height: number, anywhere: boolean): Mote => ({
  x: Math.random() * width,
  y: anywhere ? Math.random() * height : height + 10,
  size: 0.6 + Math.random() * 1.6,
  speed: 4 + Math.random() * 10,
  sway: 6 + Math.random() * 14,
  phase: Math.random() * Math.PI * 2,
  glow: 0.15 + Math.random() * 0.45,
});

const start = () => {
  stop?.();
  const element = canvas.value;
  const context = element?.getContext("2d");
  if (!element || !context || reduced.value) return;
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = performance.now();
  let motes: Mote[] = [];

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    element.width = Math.round(width * ratio);
    element.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    motes = Array.from({ length: 46 }, () => makeMote(width, height, true));
  };

  const draw = (now: number) => {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    context.clearRect(0, 0, width, height);
    for (const mote of motes) {
      mote.y -= mote.speed * seconds;
      mote.phase += seconds * 0.6;
      if (mote.y < -10) Object.assign(mote, makeMote(width, height, false));
      const x = mote.x + Math.sin(mote.phase) * mote.sway;
      const beam = Math.max(0, 1 - Math.abs(x - width / 2) / (width * 0.32));
      context.beginPath();
      context.fillStyle = `rgba(255, 222, 170, ${(mote.glow * (0.25 + beam * 0.75)).toFixed(3)})`;
      context.arc(x, mote.y, mote.size, 0, Math.PI * 2);
      context.fill();
    }
    frame = requestAnimationFrame(draw);
  };

  const visibility = () => {
    cancelAnimationFrame(frame);
    if (document.visibilityState === "visible") {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  };

  resize();
  frame = requestAnimationFrame(draw);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", visibility);
  stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", visibility);
    context.clearRect(0, 0, width, height);
  };
};

onMounted(start);
watch(reduced, start);
onBeforeUnmount(() => stop?.());
</script>

<template>
  <div aria-hidden="true">
    <div class="atmo atmo-base" />
    <div class="atmo atmo-light" :data-tone="tone" />
    <canvas ref="canvas" class="atmo h-full w-full opacity-70" />
    <div class="atmo atmo-vignette" :data-tone="tone" />
    <div class="atmo atmo-grain" />
  </div>
</template>
