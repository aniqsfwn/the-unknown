<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{ error: NuxtError }>();
const missing = computed(() => props.error.statusCode === 404);
</script>

<template>
  <div class="relative">
    <Atmosphere tone="calm" />
    <main class="relative flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <HostLens mood="unclear" :size="96" />
      <h1 class="display mt-10 text-5xl text-parchment">{{ missing ? "No such file" : "Something went wrong" }}</h1>
      <p class="mt-4 max-w-md text-ash">
        {{ missing ? "There is no page at this address. The case you want may be in another drawer." : "The page hit a problem it could not recover from." }}
      </p>
      <button type="button" class="mt-10 min-h-12 rounded-full bg-tungsten px-6 text-sm font-semibold text-night" @click="clearError({ redirect: '/' })">Back to the title</button>
    </main>
  </div>
</template>
