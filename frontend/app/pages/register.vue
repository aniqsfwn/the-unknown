<script setup lang="ts">
import { motion, useReducedMotion } from "motion-v";

definePageMeta({ middleware: "guest" });

const USERNAME = /^[A-Za-z0-9_.-]{3,20}$/;

const auth = useAuth();
const route = useRoute();
const reduced = useReducedMotion();
const username = ref("");
const email = ref("");
const password = ref("");
const confirm = ref("");
const problem = ref<string | null>(null);
const busy = ref(false);
const issued = ref(false);
const touched = ref(false);

const usernameError = computed(() => (touched.value && !USERNAME.test(username.value.trim()) ? "Use 3 to 20 letters, numbers, dots, dashes or underscores." : null));
const passwordError = computed(() => {
  if (!touched.value) return null;
  if (password.value.length < 8) return "Use at least 8 characters.";
  if (/^\d+$/.test(password.value) || /^[A-Za-z]+$/.test(password.value)) return "Mix letters with numbers or symbols.";
  return null;
});
const confirmError = computed(() => (touched.value && confirm.value !== password.value ? "The two passwords do not match." : null));

const submit = async () => {
  touched.value = true;
  if (busy.value || usernameError.value || passwordError.value || confirmError.value) return;
  busy.value = true;
  problem.value = null;
  try {
    await auth.register(email.value, username.value.trim(), password.value);
    sound.unlock();
    issued.value = true;
  } catch (error) {
    problem.value = problemFrom(error).message;
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <AuthShell :title="issued ? 'Credentials issued' : 'Create an account'" :lead="issued ? 'Every detective gets an ID nobody else has. This one is yours.' : 'Pick a username for the leaderboard. You can change it later.'">
    <motion.div
      v-if="issued && auth.user.value"
      class="relative overflow-hidden rounded-2xl border border-tungsten/30 bg-slate/70 p-7"
      :initial="reduced ? false : { opacity: 0, rotateX: 40, y: 20 }"
      :animate="{ opacity: 1, rotateX: 0, y: 0 }"
      :transition="{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }"
    >
      <div class="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[radial-gradient(closest-side,rgba(227,168,87,0.25),transparent)]" aria-hidden="true" />
      <p class="text-xs text-ash">Detective</p>
      <p class="display mt-1 text-4xl text-parchment">{{ auth.user.value.username }}</p>
      <p class="mt-6 text-xs text-ash">In-game ID</p>
      <p class="display mt-1 whitespace-nowrap text-2xl tabular-nums tracking-[0.12em] text-tungsten-hot sm:text-3xl">{{ auth.user.value.player_id }}</p>
      <button type="button" class="mt-8 min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-shadow hover:shadow-[0_0_30px_rgba(227,168,87,0.5)]" @click="goNext(route.query.next)">
        Begin your first case
      </button>
    </motion.div>
    <template v-else>
      <form class="space-y-6" novalidate @submit.prevent="submit">
        <FormField v-model="username" label="Username" autocomplete="username" :maxlength="20" hint="3 to 20 letters, numbers, dots, dashes or underscores." :error="usernameError" />
        <FormField v-model="email" label="Email" type="email" autocomplete="email" hint="Used to sign in and to reset your password. Never shown to other players." />
        <FormField v-model="password" label="Password" type="password" autocomplete="new-password" :maxlength="128" hint="At least 8 characters, with letters and numbers or symbols." :error="passwordError" />
        <FormField v-model="confirm" label="Confirm password" type="password" autocomplete="new-password" :maxlength="128" :error="confirmError" />
        <ProblemBanner v-if="problem" :message="problem" />
        <button type="submit" :disabled="busy" class="min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-[box-shadow,transform] duration-200 hover:shadow-[0_0_30px_rgba(227,168,87,0.5)] active:scale-[0.98] disabled:opacity-60">
          {{ busy ? "Creating your account…" : "Create account" }}
        </button>
      </form>
      <p class="mt-8 text-sm text-ash">
        Already have an account?
        <NuxtLink :to="{ path: '/login', query: route.query.next ? { next: route.query.next } : {} }" class="text-tungsten underline-offset-4 hover:underline">Sign in</NuxtLink>
      </p>
    </template>
  </AuthShell>
</template>
