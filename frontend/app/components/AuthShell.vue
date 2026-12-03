<script setup lang="ts">
import { motion, useReducedMotion } from "motion-v";

defineProps<{ title: string; lead?: string }>();
const reduced = useReducedMotion();
</script>

<template>
  <main class="relative grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
    <div class="relative hidden flex-col items-center justify-center overflow-hidden px-10 lg:flex">
      <div class="absolute inset-x-[20%] top-0 bottom-[30%]"><LightCone mood="idle" /></div>
      <NuxtLink to="/" class="relative flex flex-col items-center text-center" aria-label="Twenty Questions home">
        <HostLens mood="listening" :size="110" />
        <span class="display mt-10 text-7xl uppercase leading-[0.85] tracking-[-0.01em] text-parchment">Twenty</span>
        <span class="display text-4xl uppercase tracking-[0.12em] text-parchment">Questions</span>
      </NuxtLink>
      <p class="display relative mt-6 text-xl italic text-ash">The host never forgets a detective.</p>
    </div>
    <div class="relative flex flex-col justify-center px-6 py-14 sm:px-12">
      <div class="absolute top-4 right-4 flex items-center gap-1">
        <NuxtLink to="/leaderboard" class="min-h-11 content-center rounded-full px-3 text-sm text-ash transition-colors hover:text-parchment">Leaderboard</NuxtLink>
        <SoundToggle />
      </div>
      <motion.div
        class="mx-auto w-full max-w-md"
        :initial="reduced ? false : { opacity: 0, y: 14 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }"
      >
        <NuxtLink to="/" class="display mb-10 block text-2xl uppercase tracking-[0.12em] text-parchment lg:hidden">Twenty Questions</NuxtLink>
        <h1 class="display text-4xl leading-tight text-parchment sm:text-5xl">{{ title }}</h1>
        <p v-if="lead" class="mt-3 text-base leading-relaxed text-ash">{{ lead }}</p>
        <div class="mt-10"><slot /></div>
      </motion.div>
    </div>
  </main>
</template>
