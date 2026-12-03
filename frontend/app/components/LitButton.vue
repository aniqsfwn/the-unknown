<script setup lang="ts">
withDefaults(defineProps<{ busy?: boolean; busyLabel?: string; disabled?: boolean; type?: "button" | "submit" }>(), { type: "button" });
const emit = defineEmits<{ press: [] }>();
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || busy"
    :class="['lit-button group relative flex min-h-14 flex-col items-center justify-center px-8 py-3 text-parchment transition-transform duration-150 active:scale-[0.97] disabled:cursor-wait', busy ? 'is-hot' : '']"
    @click="sound.click(); emit('press')"
  >
    <span class="flex items-center gap-3">
      <span aria-hidden="true" class="lit-dot h-2.5 w-2.5 rounded-full bg-tungsten" />
      <span class="text-sm font-medium uppercase tracking-[0.32em]"><template v-if="busy && busyLabel">{{ busyLabel }}</template><slot v-else /></span>
    </span>
    <span aria-hidden="true" class="lit-filament filament mt-3 block h-px w-full" />
  </button>
</template>
