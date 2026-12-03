<script setup lang="ts">
const route = useRoute();
const setup = useSetup();
const status = setup.status;

const key = ref("");
const model = ref("");
const keyState = ref<"idle" | "testing" | "ok" | "bad">("idle");
const keyMessage = ref<string | null>(null);
const email = ref("");
const password = ref("");
const otherServer = ref(false);
const host = ref("");
const port = ref("587");
const mailState = ref<"idle" | "testing" | "ok" | "bad">("idle");
const mailMessage = ref<string | null>(null);
const saving = ref(false);
const problem = ref<string | null>(null);

const rejected = computed(() => route.query.reason === "key");
const next = computed(() => safeNext(route.query.next ?? "/login"));

onMounted(async () => {
  const loaded = await setup.load(true);
  model.value = loaded?.model ?? loaded?.default_model ?? "gpt-6-luna";
  email.value = loaded?.email ?? "";
  if (loaded?.mail_host && !guess.value) {
    otherServer.value = true;
    host.value = loaded.mail_host;
    port.value = String(loaded.mail_port ?? 587);
  }
});

watch([key, model], () => {
  keyState.value = "idle";
  keyMessage.value = null;
});
watch([email, password, host, port], () => {
  mailState.value = "idle";
  mailMessage.value = null;
});

const guess = computed(() => status.value?.servers[email.value.trim().toLowerCase().split("@")[1] ?? ""] ?? null);
const savedKeyStands = computed(() => !key.value.trim() && Boolean(status.value?.key_hint) && !rejected.value);
const keyReady = computed(() => keyState.value === "ok" || savedKeyStands.value);
const mailBody = () => ({
  email: email.value.trim(),
  password: password.value,
  host: otherServer.value ? host.value.trim() : "",
  port: otherServer.value ? Number(port.value) || null : null,
});

const testKey = async () => {
  keyState.value = "testing";
  keyMessage.value = null;
  try {
    keyMessage.value = (await apiFetch<{ detail: string }>("/setup/test-key", "POST", { api_key: key.value.trim(), model: model.value.trim() })).detail;
    keyState.value = "ok";
  } catch (error) {
    keyMessage.value = problemFrom(error).message;
    keyState.value = "bad";
  }
};

const testEmail = async () => {
  mailState.value = "testing";
  mailMessage.value = null;
  try {
    mailMessage.value = (await apiFetch<{ detail: string }>("/setup/test-email", "POST", mailBody())).detail;
    mailState.value = "ok";
  } catch (error) {
    mailMessage.value = problemFrom(error).message;
    mailState.value = "bad";
  }
};

const save = async (skipEmail: boolean) => {
  if (!keyReady.value || saving.value) return;
  saving.value = true;
  problem.value = null;
  try {
    status.value = await apiFetch<SetupStatus>("/setup", "PUT", {
      api_key: key.value.trim(), model: model.value.trim(), skip_email: skipEmail, ...(skipEmail ? {} : mailBody()),
    });
    key.value = "";
    password.value = "";
    await goNext(next.value);
  } catch (error) {
    problem.value = problemFrom(error).message;
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <AuthShell :title="status?.done ? 'Game settings' : 'Before you play'" lead="The Warden answers with your own OpenAI key. It stays on this computer and is never shown again.">
    <p v-if="rejected" role="alert" class="mb-6 border-l-2 border-ember bg-ember/10 px-4 py-3 text-sm text-parchment">
      OpenAI refused the saved key (it may be revoked or out of credit). Paste a working key to keep playing.
    </p>
    <p v-if="status?.key_from === 'environment'" class="mb-6 border-l-2 border-signal bg-signal/10 px-4 py-3 text-sm text-parchment">
      A key is set in this computer's .env file, and it takes priority over the one saved here.
    </p>
    <form class="space-y-8" novalidate @submit.prevent="save(false)">
      <section class="space-y-3">
        <FormField v-model="key" label="OpenAI API key" type="password" autocomplete="off" :maxlength="400" :required="!status?.key_hint"
          :hint="status?.key_hint ? `Saved key ${status.key_hint}. Leave this empty to keep it.` : undefined" />
        <div class="flex flex-wrap items-center justify-between gap-3 text-sm">
          <a :href="status?.key_url ?? 'https://platform.openai.com/api-keys'" target="_blank" rel="noopener noreferrer" class="text-tungsten underline-offset-4 hover:underline">Where do I get a key?</a>
          <button type="button" :disabled="keyState === 'testing' || (!key.trim() && !status?.key_hint)" class="min-h-10 rounded-full border border-parchment/30 px-4 text-parchment transition-colors hover:border-tungsten hover:text-tungsten disabled:opacity-40" @click="testKey">
            {{ keyState === "testing" ? "Testing…" : "Test key" }}
          </button>
        </div>
        <p v-if="keyMessage" role="status" :class="['text-sm', keyState === 'ok' ? 'text-signal' : 'text-ember']">{{ keyMessage }}</p>
        <details class="text-sm text-ash">
          <summary class="cursor-pointer select-none hover:text-parchment">Advanced</summary>
          <label class="mt-3 block space-y-1.5">
            <span class="block text-sm text-parchment/90">Model</span>
            <select v-model="model" class="w-full border-b-2 border-white/15 bg-night py-2.5 text-base text-parchment focus:border-signal focus:outline-none">
              <option v-for="item in status?.models ?? []" :key="item.id" :value="item.id">
                {{ item.name }}: {{ costLabel(item) }}{{ item.note ? ` (${item.note.toLowerCase()})` : "" }}
              </option>
            </select>
            <span class="block text-xs text-ash">Costs are averages from our 20-game test and are charged to your OpenAI account. Changing the model needs a new key test.</span>
          </label>
        </details>
      </section>

      <section class="space-y-4 border-t border-white/[0.08] pt-6">
        <div>
          <h2 class="text-sm tracking-[0.2em] text-tungsten uppercase">Email for password reset (optional)</h2>
          <p class="mt-1 text-sm leading-relaxed text-ash">Without an email, a forgotten password can't be recovered.</p>
        </div>
        <FormField v-model="email" label="Email address" type="email" autocomplete="email" :required="false" hint="Reset emails are sent from this address." />
        <FormField v-model="password" label="Email app password" type="password" autocomplete="off" :required="false" :maxlength="200"
          hint="Only needed for Forgot password. This is an app password, not your normal email password. Gmail: Google Account, Security, 2-Step Verification, App passwords." />
        <p v-if="email.includes('@') && !otherServer" class="text-sm text-ash">
          <template v-if="guess">Mail server: <span class="text-parchment">{{ guess.host }}</span>, port {{ guess.port }}. </template>
          <template v-else>Your provider isn't recognised. </template>
          <button type="button" class="text-tungsten underline-offset-4 hover:underline" @click="otherServer = true">Other provider</button>
        </p>
        <div v-if="otherServer" class="grid grid-cols-[1fr_6rem] gap-4">
          <FormField v-model="host" label="Mail server" :required="false" :maxlength="253" hint="For example smtp.example.com" />
          <FormField v-model="port" label="Port" :required="false" :maxlength="5" />
        </div>
        <div class="flex justify-end">
          <button type="button" :disabled="mailState === 'testing' || !email.includes('@')" class="min-h-10 rounded-full border border-parchment/30 px-4 text-sm text-parchment transition-colors hover:border-tungsten hover:text-tungsten disabled:opacity-40" @click="testEmail">
            {{ mailState === "testing" ? "Sending…" : "Test email" }}
          </button>
        </div>
        <p v-if="mailMessage" role="status" :class="['text-sm', mailState === 'ok' ? 'text-signal' : 'text-ember']">{{ mailMessage }}</p>
      </section>

      <ProblemBanner v-if="problem" :message="problem" />
      <div class="space-y-3">
        <button type="submit" :disabled="!keyReady || saving" class="min-h-12 w-full rounded-full bg-tungsten text-sm font-semibold text-night transition-[box-shadow,transform] duration-200 hover:shadow-[0_0_30px_rgba(227,168,87,0.5)] active:scale-[0.98] disabled:opacity-50">
          {{ saving ? "Saving…" : "Save and play" }}
        </button>
        <button type="button" :disabled="!keyReady || saving" class="min-h-11 w-full rounded-full border border-parchment/25 text-sm text-parchment transition-colors hover:border-tungsten hover:text-tungsten disabled:opacity-40" @click="save(true)">
          Skip email
        </button>
        <p v-if="!keyReady" class="text-center text-xs text-ash">Press Test key first. Save and play unlocks when the key works.</p>
      </div>
    </form>
  </AuthShell>
</template>
