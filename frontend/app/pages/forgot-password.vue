<script setup lang="ts">
definePageMeta({ middleware: "guest" });

const setup = useSetup();
onMounted(() => void setup.load(true));
const resetOn = computed(() => setup.status.value?.reset !== false);
const email = ref("");
const sent = ref<string | null>(null);
const problem = ref<string | null>(null);
const busy = ref(false);

const submit = async () => {
  if (busy.value) return;
  busy.value = true;
  problem.value = null;
  try {
    sent.value = (await apiFetch<{ detail: string }>("/auth/forgot", "POST", { email: email.value })).detail;
  } catch (error) {
    problem.value = problemFrom(error).message;
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <AuthShell title="Forgot your password?" lead="Enter the email you signed up with. We will send you a link to choose a new password.">
    <div v-if="sent" role="status" class="space-y-6">
      <p class="border-l-2 border-tungsten bg-tungsten/10 px-4 py-3 text-parchment">{{ sent }}</p>
      <NuxtLink to="/login" class="inline-grid min-h-12 place-items-center rounded-full border border-parchment/30 px-6 text-sm text-parchment transition-colors hover:border-tungsten hover:text-tungsten">Back to sign in</NuxtLink>
    </div>
    <div v-else-if="!resetOn" role="status" class="space-y-6">
      <p class="border-l-2 border-tungsten bg-tungsten/10 px-4 py-3 text-parchment">Password reset is off. Add an email in Settings.</p>
      <p class="text-sm leading-relaxed text-ash">The game sends reset links from an email address you add in Settings. Without one, a forgotten password can't be recovered.</p>
      <NuxtLink :to="{ path: '/setup', query: { next: '/forgot-password' } }" class="inline-grid min-h-12 place-items-center rounded-full bg-tungsten px-6 text-sm font-semibold text-night">Open Settings</NuxtLink>
    </div>
    <template v-else>
      <form class="space-y-6" novalidate @submit.prevent="submit">
        <FormField v-model="email" label="Email" type="email" autocomplete="email" />
        <ProblemBanner v-if="problem" :message="problem" />
        <button type="submit" :disabled="busy || !email" class="min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-[box-shadow,transform] duration-200 hover:shadow-[0_0_30px_rgba(227,168,87,0.5)] active:scale-[0.98] disabled:opacity-60">
          {{ busy ? "Sending…" : "Send the reset link" }}
        </button>
      </form>
      <p class="mt-8 text-sm text-ash">Remembered it? <NuxtLink to="/login" class="text-tungsten underline-offset-4 hover:underline">Sign in</NuxtLink></p>
    </template>
  </AuthShell>
</template>
