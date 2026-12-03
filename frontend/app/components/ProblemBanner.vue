<script setup lang="ts">
defineProps<{ message: string }>();
</script>

<template>
  <div role="alert" class="flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 border-ember bg-oxblood/10 px-4 py-3 text-sm text-parchment">
    <span>{{ message }}</span>
    <slot />
  </div>
</template>
