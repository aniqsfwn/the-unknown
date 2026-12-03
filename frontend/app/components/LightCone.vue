<script setup lang="ts">
const props = defineProps<{ mood: Mood }>();

const COLORS: Partial<Record<Mood, string>> = {
  listening: "#7fb6c2", thinking: "#7fb6c2", unclear: "#7fb6c2", wrong: "#b8432f", lost: "#b8432f", yes: "#ffd9a0", won: "#ffd9a0",
};
const LEVELS: Partial<Record<Mood, number>> = { idle: 0.55, listening: 0.7, thinking: 0.85, yes: 1, won: 1, lost: 0.45, unclear: 0.5 };

const style = computed(() => ({ opacity: LEVELS[props.mood] ?? 0.75, "--cone": COLORS[props.mood] ?? "#e3a857" }));
</script>

<template>
  <div class="cone pointer-events-none absolute inset-x-0 top-0 bottom-[8%]" :data-mood="mood" :style="style" aria-hidden="true" />
</template>
