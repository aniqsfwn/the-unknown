<script setup lang="ts">
definePageMeta({ middleware: "guest" });

const auth = useAuth();
const setup = useSetup();
onMounted(() => void setup.load());
const resetOn = computed(() => setup.status.value?.reset !== false);
const route = useRoute();
const email = ref("");
const password = ref("");
const problem = ref<string | null>(null);
const busy = ref(false);
const notice = computed(() => {
  if (route.query.reset) return "Password changed. Sign in with your new password.";
  if (route.query.expired) return "Your session ended. Sign in again to keep playing.";
  return null;
});

const submit = async () => {
  if (busy.value) return;
  busy.value = true;
  problem.value = null;
  try {
    await auth.login(email.value, password.value);
    sound.click();
    await goNext(route.query.next);
  } catch (error) {
    problem.value = problemFrom(error).message;
    password.value = "";
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <AuthShell title="Sign in" lead="Your cases, your score and your place on the leaderboard are waiting.">
    <p v-if="notice" role="status" class="mb-6 border-l-2 border-tungsten bg-tungsten/10 px-4 py-3 text-sm text-parchment">{{ notice }}</p>
    <form class="space-y-6" novalidate @submit.prevent="submit">
      <FormField v-model="email" label="Email" type="email" autocomplete="email" />
      <FormField v-model="password" label="Password" type="password" autocomplete="current-password" :maxlength="128" />
      <div class="flex justify-end">
        <NuxtLink v-if="resetOn" to="/forgot-password" class="text-sm text-ash underline-offset-4 transition-colors hover:text-parchment hover:underline">Forgot your password?</NuxtLink>
        <p v-else class="text-right text-sm text-ash">Password reset is off. <NuxtLink :to="{ path: '/setup', query: { next: '/login' } }" class="text-tungsten underline-offset-4 hover:underline">Add an email in Settings</NuxtLink></p>
      </div>
      <ProblemBanner v-if="problem" :message="problem" />
      <button type="submit" :disabled="busy" class="min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-[box-shadow,transform] duration-200 hover:shadow-[0_0_30px_rgba(227,168,87,0.5)] active:scale-[0.98] disabled:opacity-60">
        {{ busy ? "Signing in…" : "Sign in" }}
      </button>
    </form>
    <p class="mt-8 text-sm text-ash">
      New here?
      <NuxtLink :to="{ path: '/register', query: route.query.next ? { next: route.query.next } : {} }" class="text-tungsten underline-offset-4 hover:underline">Create an account</NuxtLink>
    </p>
  </AuthShell>
</template>
