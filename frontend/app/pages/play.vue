<script setup lang="ts">
definePageMeta({ middleware: () => navigateTo("/unknown/", { external: true, replace: true }) });
</script>

<template>
  <div />
</template>
