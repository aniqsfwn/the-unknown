<script setup lang="ts">
import { Volume2, VolumeX } from "lucide-vue-next";

const muted = ref(true);
onMounted(() => {
  muted.value = sound.muted;
});
const toggle = () => {
  muted.value = !muted.value;
  sound.setMuted(muted.value);
  if (!muted.value) sound.click();
};
</script>

<template>
  <button
    type="button"
    :aria-pressed="!muted"
    :aria-label="muted ? 'Turn sound on' : 'Turn sound off'"
    class="grid h-11 w-11 place-items-center rounded-full text-ash transition-colors hover:bg-white/5 hover:text-parchment"
    @click="toggle"
  >
    <VolumeX v-if="muted" aria-hidden="true" class="h-5 w-5" :stroke-width="1.5" />
    <Volume2 v-else aria-hidden="true" class="h-5 w-5" :stroke-width="1.5" />
  </button>
</template>
