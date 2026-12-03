<script setup lang="ts">
const route = useRoute();
const token = ref("");
const state = ref<"checking" | "valid" | "invalid">("checking");
const password = ref("");
const confirm = ref("");
const touched = ref(false);
const problem = ref<string | null>(null);
const busy = ref(false);

const passwordError = computed(() => {
  if (!touched.value) return null;
  if (password.value.length < 8) return "Use at least 8 characters.";
  if (/^\d+$/.test(password.value) || /^[A-Za-z]+$/.test(password.value)) return "Mix letters with numbers or symbols.";
  return null;
});
const confirmError = computed(() => (touched.value && confirm.value !== password.value ? "The two passwords do not match." : null));

onMounted(async () => {
  token.value = typeof route.query.token === "string" ? route.query.token : "";
  window.history.replaceState(window.history.state, "", "/reset-password");
  if (!token.value) {
    state.value = "invalid";
    return;
  }
  try {
    state.value = (await apiFetch<{ valid: boolean }>("/auth/reset/check", "POST", { token: token.value })).valid ? "valid" : "invalid";
  } catch (error) {
    problem.value = problemFrom(error).message;
    state.value = "invalid";
  }
});

const submit = async () => {
  touched.value = true;
  if (busy.value || passwordError.value || confirmError.value) return;
  busy.value = true;
  problem.value = null;
  try {
    await apiFetch("/auth/reset", "POST", { token: token.value, password: password.value });
    useAuth().forget();
    await navigateTo({ path: "/login", query: { reset: "1" } });
  } catch (error) {
    problem.value = problemFrom(error).message;
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <AuthShell title="Choose a new password" :lead="state === 'valid' ? 'This signs you out everywhere else, so only you can get back in.' : undefined">
    <p v-if="state === 'checking'" role="status" class="text-ash">Checking your link…</p>
    <div v-else-if="state === 'invalid'" class="space-y-6">
      <ProblemBanner :message="problem ?? 'This reset link is invalid, already used or has expired. Links work once, for 30 minutes.'" />
      <NuxtLink to="/forgot-password" class="inline-grid min-h-12 place-items-center rounded-full bg-tungsten px-6 text-sm font-semibold text-night">Ask for a new link</NuxtLink>
    </div>
    <form v-else class="space-y-6" novalidate @submit.prevent="submit">
      <FormField v-model="password" label="New password" type="password" autocomplete="new-password" :maxlength="128" hint="At least 8 characters, with letters and numbers or symbols." :error="passwordError" />
      <FormField v-model="confirm" label="Confirm new password" type="password" autocomplete="new-password" :maxlength="128" :error="confirmError" />
      <ProblemBanner v-if="problem" :message="problem" />
      <button type="submit" :disabled="busy" class="min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-[box-shadow,transform] duration-200 hover:shadow-[0_0_30px_rgba(227,168,87,0.5)] active:scale-[0.98] disabled:opacity-60">
        {{ busy ? "Saving…" : "Save the new password" }}
      </button>
    </form>
  </AuthShell>
</template>
