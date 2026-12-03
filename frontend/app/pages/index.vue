<script setup lang="ts">
import { motion, useReducedMotion } from "motion-v";

const auth = useAuth();
const reduced = useReducedMotion();
const problem = ref<string | null>(null);
const wait = (seconds: number) => (reduced.value ? 0 : seconds);

onMounted(async () => {
  try {
    await auth.load();
  } catch (error) {
    problem.value = problemFrom(error).message;
  }
});
</script>

<template>
  <main class="relative flex min-h-svh flex-col items-center justify-center px-6 py-16 text-center">
    <div class="absolute top-4 right-4"><SoundToggle /></div>
    <motion.div :initial="{ opacity: 0, scale: reduced ? 1 : 0.85 }" :animate="{ opacity: 1, scale: 1 }" :transition="{ duration: wait(1.6), ease: [0.22, 1, 0.36, 1] }">
      <HostLens mood="idle" :size="88" />
    </motion.div>
    <h1 class="display mt-10 flex flex-col font-medium leading-[0.82]">
      <motion.span
        class="sweep-text text-[clamp(4.5rem,17vw,13rem)] uppercase tracking-[-0.02em]"
        :initial="{ opacity: 0, y: reduced ? 0 : 24, filter: 'blur(10px)' }"
        :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
        :transition="{ delay: wait(0.4), duration: wait(1.4), ease: [0.22, 1, 0.36, 1] }"
      >Twenty</motion.span>
      <motion.span
        class="sweep-text text-[clamp(2.6rem,9.6vw,7.4rem)] uppercase tracking-[0.12em]"
        :initial="{ opacity: 0, y: reduced ? 0 : 24, filter: 'blur(10px)' }"
        :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
        :transition="{ delay: wait(0.75), duration: wait(1.4), ease: [0.22, 1, 0.36, 1] }"
      >Questions</motion.span>
    </h1>
    <motion.p class="display mt-8 text-xl italic text-ash sm:text-2xl" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :transition="{ delay: wait(1.6), duration: wait(1) }">
      <template v-if="auth.user.value">Welcome back, {{ auth.user.value.username }}. The mystery is waiting.</template>
      <template v-else>The mystery is waiting.</template>
    </motion.p>
    <motion.div class="mt-12 flex flex-col items-center gap-5" :initial="{ opacity: 0, y: reduced ? 0 : 10 }" :animate="{ opacity: 1, y: 0 }" :transition="{ delay: wait(2.1), duration: wait(0.8) }">
      <LitButton @press="navigateTo(GAME_PATH, { external: true })">Begin investigation</LitButton>
      <nav aria-label="More" class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
        <template v-if="auth.user.value">
          <span class="px-2 text-ash">Detective <span class="tabular-nums text-parchment">{{ auth.user.value.player_id }}</span></span>
          <NuxtLink to="/account" class="min-h-11 content-center rounded-full px-3 text-ash transition-colors hover:text-parchment">Account</NuxtLink>
        </template>
        <template v-else>
          <NuxtLink to="/login" class="min-h-11 content-center rounded-full px-3 text-ash transition-colors hover:text-parchment">Sign in</NuxtLink>
          <NuxtLink to="/register" class="min-h-11 content-center rounded-full px-3 text-ash transition-colors hover:text-parchment">Create an account</NuxtLink>
        </template>
        <NuxtLink to="/leaderboard" class="min-h-11 content-center rounded-full px-3 text-ash transition-colors hover:text-parchment">Leaderboard</NuxtLink>
      </nav>
    </motion.div>
    <div v-if="problem" class="mt-10 max-w-md text-left"><ProblemBanner :message="problem" /></div>
  </main>
</template>
