<script setup lang="ts">
const auth = useAuth();
const route = useRoute();
const links = computed(() => [
  { to: GAME_PATH, label: "Play", external: true },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/setup", label: "Settings" },
  auth.user.value ? { to: "/account", label: "Account" } : { to: "/login", label: "Sign in" },
]);
</script>

<template>
  <header class="flex items-center justify-between gap-4 border-b border-white/[0.06] px-4 py-3 sm:px-6">
    <NuxtLink to="/" class="display text-lg uppercase tracking-[0.12em] text-parchment">Twenty Questions</NuxtLink>
    <nav aria-label="Main" class="flex items-center gap-1">
      <NuxtLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        :external="'external' in link && link.external"
        :aria-current="route.path === link.to ? 'page' : undefined"
        :class="['min-h-11 content-center rounded-full px-3 text-sm transition-colors', route.path === link.to ? 'text-tungsten' : 'text-ash hover:text-parchment']"
      >{{ link.label }}</NuxtLink>
      <SoundToggle />
    </nav>
  </header>
</template>
