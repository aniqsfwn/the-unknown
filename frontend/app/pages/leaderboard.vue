<script setup lang="ts">
import { motion, useReducedMotion } from "motion-v";
import type { Board, Standing } from "~/utils/api";

const auth = useAuth();
const reduced = useReducedMotion();
const board = ref<Board | null>(null);
const problem = ref<string | null>(null);

const load = async () => {
  problem.value = null;
  try {
    await auth.load().catch(() => null);
    board.value = await apiFetch<Board>("/leaderboard");
  } catch (error) {
    problem.value = problemFrom(error).message;
  }
};

const mine = (entry: Standing) => board.value?.me?.player_id === entry.player_id;
const meOutside = computed(() => board.value?.me && !board.value.entries.some((entry) => entry.player_id === board.value?.me?.player_id));
onMounted(load);
</script>

<template>
  <div class="min-h-svh">
    <SiteNav />
    <main class="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 class="display text-5xl text-parchment sm:text-6xl">Leaderboard</h1>
      <p class="mt-3 max-w-[60ch] text-ash">{{ board?.rule ?? "Fewer questions, more points." }} Ties go to more wins, then the best single case.</p>

      <div v-if="problem" class="mt-10"><ProblemBanner :message="problem"><button type="button" class="min-h-10 px-2 text-sm text-ash hover:text-parchment" @click="load">Try again</button></ProblemBanner></div>
      <p v-else-if="!board" class="mt-10 text-ash" role="status">Opening the records…</p>
      <div v-else-if="board.entries.length === 0" class="mt-16 flex flex-col items-start gap-6">
        <p class="display text-2xl text-parchment">No case has been closed yet.</p>
        <p class="text-ash">Solve one and the top spot is yours.</p>
        <NuxtLink :to="GAME_PATH" external class="inline-grid min-h-12 place-items-center rounded-full bg-tungsten px-6 text-sm font-semibold text-night">Begin investigation</NuxtLink>
      </div>
      <div v-else class="mt-10 overflow-x-auto">
        <table class="w-full min-w-[560px] border-collapse text-left">
          <caption class="sr-only">Players ranked by score. {{ board.players }} players have finished a case.</caption>
          <thead>
            <tr class="border-b border-white/10 text-xs text-ash">
              <th scope="col" class="w-16 py-3 pr-3 font-normal">Rank</th>
              <th scope="col" class="py-3 pr-3 font-normal">Detective</th>
              <th scope="col" class="py-3 pr-3 text-right font-normal">Score</th>
              <th scope="col" class="py-3 pr-3 text-right font-normal">Wins</th>
              <th scope="col" class="py-3 pr-3 text-right font-normal">Best</th>
              <th scope="col" class="py-3 text-right font-normal">Cases</th>
            </tr>
          </thead>
          <tbody>
            <motion.tr
              v-for="(entry, index) in board.entries"
              :key="entry.player_id"
              :class="['border-b border-white/[0.05]', mine(entry) ? 'bg-tungsten/[0.07]' : '']"
              :initial="reduced ? false : { opacity: 0, y: 8 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ delay: reduced ? 0 : Math.min(index, 12) * 0.05, duration: 0.4 }"
            >
              <td :class="['display py-4 pr-3 tabular-nums', entry.rank <= 3 ? 'text-3xl text-tungsten-hot' : 'text-xl text-ash']">{{ entry.rank }}</td>
              <th scope="row" class="py-4 pr-3 font-normal">
                <span class="block text-parchment">{{ entry.username }}<span v-if="mine(entry)" class="ml-2 text-xs text-tungsten">You</span></span>
                <span class="block text-xs tabular-nums text-ash">{{ entry.player_id }}</span>
              </th>
              <td class="display py-4 pr-3 text-right text-xl tabular-nums text-parchment">{{ entry.score }}</td>
              <td class="py-4 pr-3 text-right tabular-nums text-parchment/90">{{ entry.wins }}</td>
              <td class="py-4 pr-3 text-right tabular-nums text-parchment/90">{{ entry.best ?? "–" }}</td>
              <td class="py-4 text-right tabular-nums text-ash">{{ entry.played }}</td>
            </motion.tr>
          </tbody>
        </table>
        <p v-if="meOutside && board.me" class="mt-6 border-l-2 border-tungsten bg-tungsten/[0.07] px-4 py-3 text-sm text-parchment">
          You are ranked {{ board.me.rank }} of {{ board.players }}, with {{ board.me.score }} points.
        </p>
        <p v-else-if="auth.user.value && !board.me" class="mt-6 text-sm text-ash">Finish a case to appear on the board.</p>
      </div>
    </main>
  </div>
</template>
