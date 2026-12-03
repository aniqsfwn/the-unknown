<script setup lang="ts">
import { Eye, EyeOff } from "lucide-vue-next";

const props = withDefaults(defineProps<{
  label: string;
  type?: "text" | "email" | "password";
  autocomplete?: string;
  hint?: string;
  error?: string | null;
  maxlength?: number;
  required?: boolean;
}>(), { type: "text", required: true, maxlength: 254 });

const model = defineModel<string>({ required: true });
const id = useId();
const shown = ref(false);
const inputType = computed(() => (props.type === "password" && shown.value ? "text" : props.type));
const described = computed(() => [props.hint ? `${id}-hint` : "", props.error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined);
</script>

<template>
  <div class="space-y-1.5">
    <label :for="id" class="block text-sm text-parchment/90">{{ label }}</label>
    <div :class="['flex items-center border-b-2 transition-colors duration-200 focus-within:border-signal', error ? 'border-ember/70' : 'border-white/15']">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :autocomplete="autocomplete"
        :maxlength="maxlength"
        :required="required"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="described"
        spellcheck="false"
        class="min-w-0 flex-1 bg-transparent py-2.5 text-base text-parchment placeholder:text-ash/50 focus:outline-none"
      >
      <button
        v-if="type === 'password'"
        type="button"
        :aria-label="shown ? 'Hide password' : 'Show password'"
        :aria-pressed="shown"
        class="grid h-10 w-10 place-items-center text-ash transition-colors hover:text-parchment"
        @click="shown = !shown"
      >
        <EyeOff v-if="shown" aria-hidden="true" class="h-4 w-4" />
        <Eye v-else aria-hidden="true" class="h-4 w-4" />
      </button>
    </div>
    <p v-if="error" :id="`${id}-error`" class="text-xs text-ember">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-xs text-ash">{{ hint }}</p>
  </div>
</template>
