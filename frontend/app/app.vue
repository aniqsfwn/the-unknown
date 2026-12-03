<script setup lang="ts">
import { MotionConfig } from "motion-v";

const tone = useTone();
</script>

<template>
  <MotionConfig reduced-motion="user">
    <Atmosphere :tone="tone" />
    <div class="relative">
      <NuxtPage />
    </div>
  </MotionConfig>
</template>
