<script setup lang="ts">
import { Check, Copy } from "lucide-vue-next";
import type { CaseSummary, Stats, User } from "~/utils/api";

definePageMeta({ middleware: "auth" });

const auth = useAuth();
const stats = ref<Stats | null>(null);
const cases = ref<CaseSummary[] | null>(null);
const problem = ref<string | null>(null);
const copied = ref(false);

const username = ref(auth.user.value?.username ?? "");
const nameBusy = ref(false);
const nameProblem = ref<string | null>(null);
const nameDone = ref<string | null>(null);

const current = ref("");
const next = ref("");
const confirm = ref("");
const passwordTouched = ref(false);
const passwordBusy = ref(false);
const passwordProblem = ref<string | null>(null);
const passwordDone = ref<string | null>(null);

const nextError = computed(() => {
  if (!passwordTouched.value) return null;
  if (next.value.length < 8) return "Use at least 8 characters.";
  if (/^\d+$/.test(next.value) || /^[A-Za-z]+$/.test(next.value)) return "Mix letters with numbers or symbols.";
  return null;
});
const confirmError = computed(() => (passwordTouched.value && confirm.value !== next.value ? "The two passwords do not match." : null));
const since = computed(() => (auth.user.value ? new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(auth.user.value.created_at)) : ""));

const expired = async () => {
  auth.forget();
  await navigateTo({ path: "/login", query: { next: "/account", expired: "1" } });
};

const load = async () => {
  problem.value = null;
  try {
    [stats.value, cases.value] = await Promise.all([apiFetch<Stats>("/account/stats"), gameApi.history()]);
  } catch (error) {
    const found = problemFrom(error);
    if (found.kind === "auth") return expired();
    problem.value = found.message;
  }
};

const copyId = async () => {
  if (!auth.user.value) return;
  try {
    await navigator.clipboard.writeText(auth.user.value.player_id);
    copied.value = true;
    window.setTimeout(() => { copied.value = false; }, 1800);
  } catch {
    copied.value = false;
  }
};

const rename = async () => {
  if (nameBusy.value) return;
  nameBusy.value = true;
  nameProblem.value = null;
  nameDone.value = null;
  try {
    auth.accept((await apiFetch<{ user: User }>("/account/username", "PATCH", { username: username.value.trim() })).user);
    nameDone.value = "Username saved. The leaderboard shows it now.";
  } catch (error) {
    const found = problemFrom(error);
    if (found.kind === "auth") return expired();
    nameProblem.value = found.message;
  } finally {
    nameBusy.value = false;
  }
};

const changePassword = async () => {
  passwordTouched.value = true;
  if (passwordBusy.value || nextError.value || confirmError.value || !current.value) return;
  passwordBusy.value = true;
  passwordProblem.value = null;
  passwordDone.value = null;
  try {
    passwordDone.value = (await apiFetch<{ detail: string }>("/account/password", "POST", { current_password: current.value, new_password: next.value })).detail;
    current.value = next.value = confirm.value = "";
    passwordTouched.value = false;
  } catch (error) {
    const found = problemFrom(error);
    if (found.kind === "auth") return expired();
    passwordProblem.value = found.message;
  } finally {
    passwordBusy.value = false;
  }
};

const signOut = async () => {
  await auth.logout().catch(() => null);
  await navigateTo("/");
};

const outcome = (item: CaseSummary) => (item.status === "won" ? "Solved" : item.status === "lost" ? "Closed" : "Open");
const when = (stamp: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(stamp));

onMounted(load);
</script>

<template>
  <div class="min-h-svh">
    <SiteNav />
    <main v-if="auth.user.value" class="mx-auto grid max-w-5xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div class="space-y-10">
        <section aria-labelledby="card-title" class="relative overflow-hidden rounded-2xl border border-tungsten/25 bg-slate/70 p-7">
          <div class="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,rgba(227,168,87,0.22),transparent)]" aria-hidden="true" />
          <h1 id="card-title" class="text-xs text-ash">Detective</h1>
          <p class="display mt-1 break-words text-4xl text-parchment">{{ auth.user.value.username }}</p>
          <p class="mt-6 text-xs text-ash">In-game ID</p>
          <div class="mt-1 flex items-center gap-2">
            <p class="display whitespace-nowrap text-2xl tabular-nums tracking-[0.12em] text-tungsten-hot sm:text-3xl">{{ auth.user.value.player_id }}</p>
            <button type="button" :aria-label="copied ? 'Copied' : 'Copy your in-game ID'" class="grid h-10 w-10 place-items-center rounded-full text-ash transition-colors hover:bg-white/5 hover:text-parchment" @click="copyId">
              <Check v-if="copied" aria-hidden="true" class="h-4 w-4 text-tungsten" />
              <Copy v-else aria-hidden="true" class="h-4 w-4" />
            </button>
          </div>
          <p class="mt-6 text-sm text-ash">{{ auth.user.value.email }}</p>
          <p class="text-sm text-ash">On the case since {{ since }}</p>
        </section>

        <section aria-labelledby="stats-title">
          <h2 id="stats-title" class="display text-2xl text-parchment">Record</h2>
          <ProblemBanner v-if="problem" class="mt-4" :message="problem" />
          <dl v-else class="mt-4 grid grid-cols-3 gap-x-4 gap-y-6">
            <div><dt class="text-xs text-ash">Rank</dt><dd class="display text-3xl tabular-nums text-tungsten-hot">{{ stats?.rank ?? "–" }}</dd></div>
            <div><dt class="text-xs text-ash">Score</dt><dd class="display text-3xl tabular-nums text-parchment">{{ stats?.score ?? 0 }}</dd></div>
            <div><dt class="text-xs text-ash">Best case</dt><dd class="display text-3xl tabular-nums text-parchment">{{ stats?.best ?? "–" }}</dd></div>
            <div><dt class="text-xs text-ash">Solved</dt><dd class="display text-2xl tabular-nums text-parchment">{{ stats?.wins ?? 0 }}</dd></div>
            <div><dt class="text-xs text-ash">Closed</dt><dd class="display text-2xl tabular-nums text-parchment">{{ stats?.losses ?? 0 }}</dd></div>
            <div><dt class="text-xs text-ash">Average</dt><dd class="display text-2xl tabular-nums text-parchment">{{ stats?.average ?? "–" }}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="cases-title">
          <div class="flex items-baseline justify-between">
            <h2 id="cases-title" class="display text-2xl text-parchment">Recent cases</h2>
            <NuxtLink :to="GAME_PATH" external class="text-sm text-tungsten underline-offset-4 hover:underline">Play</NuxtLink>
          </div>
          <p v-if="cases && cases.length === 0" class="mt-4 text-sm text-ash">No cases yet. Your first one is a click away.</p>
          <ol v-else-if="cases" class="mt-4 divide-y divide-white/[0.06]">
            <li v-for="item in cases" :key="item.id" class="flex items-center justify-between gap-4 py-3">
              <div class="min-w-0">
                <p class="text-parchment">
                  Case {{ caseNumber(item.id) }}
                  <span class="ml-2 text-sm capitalize text-ash">{{ item.category }}</span>
                </p>
                <p class="text-xs text-ash">{{ when(item.created_at) }}</p>
              </div>
              <div class="text-right">
                <p :class="['text-sm', item.status === 'won' ? 'text-tungsten' : item.status === 'lost' ? 'text-ember' : 'text-signal']">
                  {{ outcome(item) }}<template v-if="item.answer">: <span class="capitalize">{{ item.answer }}</span></template>
                </p>
                <p class="text-xs tabular-nums text-ash">{{ plural(item.used, "question") }}</p>
              </div>
            </li>
          </ol>
        </section>
      </div>

      <div class="space-y-12">
        <section aria-labelledby="name-title">
          <h2 id="name-title" class="display text-2xl text-parchment">Username</h2>
          <p class="mt-1 text-sm text-ash">This is the name other players see on the leaderboard. Your in-game ID never changes.</p>
          <form class="mt-6 space-y-5" novalidate @submit.prevent="rename">
            <FormField v-model="username" label="Username" autocomplete="username" :maxlength="20" hint="3 to 20 letters, numbers, dots, dashes or underscores." :error="nameProblem" />
            <p v-if="nameDone" role="status" class="text-sm text-tungsten">{{ nameDone }}</p>
            <button type="submit" :disabled="nameBusy || username.trim() === auth.user.value.username" class="min-h-12 rounded-full bg-tungsten px-6 text-sm font-semibold text-night transition-[box-shadow,opacity] hover:shadow-[0_0_24px_rgba(227,168,87,0.45)] disabled:opacity-40">
              {{ nameBusy ? "Saving…" : "Save username" }}
            </button>
          </form>
        </section>

        <section aria-labelledby="password-title">
          <h2 id="password-title" class="display text-2xl text-parchment">Change password</h2>
          <p class="mt-1 text-sm text-ash">Any other device signed in to your account is signed out.</p>
          <form class="mt-6 space-y-5" novalidate @submit.prevent="changePassword">
            <FormField v-model="current" label="Current password" type="password" autocomplete="current-password" :maxlength="128" />
            <FormField v-model="next" label="New password" type="password" autocomplete="new-password" :maxlength="128" hint="At least 8 characters, with letters and numbers or symbols." :error="nextError" />
            <FormField v-model="confirm" label="Confirm new password" type="password" autocomplete="new-password" :maxlength="128" :error="confirmError" />
            <ProblemBanner v-if="passwordProblem" :message="passwordProblem" />
            <p v-if="passwordDone" role="status" class="text-sm text-tungsten">{{ passwordDone }}</p>
            <button type="submit" :disabled="passwordBusy" class="min-h-12 rounded-full bg-tungsten px-6 text-sm font-semibold text-night transition-[box-shadow,opacity] hover:shadow-[0_0_24px_rgba(227,168,87,0.45)] disabled:opacity-40">
              {{ passwordBusy ? "Saving…" : "Change password" }}
            </button>
          </form>
        </section>

        <section aria-labelledby="out-title" class="border-t border-white/[0.06] pt-8">
          <h2 id="out-title" class="sr-only">Sign out</h2>
          <div class="flex flex-wrap gap-3">
            <NuxtLink :to="{ path: '/setup', query: { next: '/account' } }" class="inline-grid min-h-12 place-items-center rounded-full border border-parchment/25 px-6 text-sm text-parchment transition-colors hover:border-tungsten hover:text-tungsten">Game settings: key and email</NuxtLink>
            <button type="button" class="min-h-12 rounded-full border border-parchment/25 px-6 text-sm text-parchment transition-colors hover:border-ember hover:text-ember" @click="signOut">Sign out</button>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
