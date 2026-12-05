<script setup lang="ts">
import { ref } from "vue";

defineOptions({ inheritAttrs: false });
defineProps<{ showLabel: string; hideLabel: string }>();
const model = defineModel<string>({ required: true });
const visible = ref(false);
</script>

<template>
  <div class="relative">
    <input v-bind="$attrs" v-model="model" :type="visible ? 'text' : 'password'" class="field w-full pr-12 [&::-ms-reveal]:hidden" />
    <button
      type="button"
      class="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-sm text-on-surface-variant hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary"
      :aria-label="visible ? hideLabel : showLabel"
      :data-test="`toggle-${$attrs.name}`"
      @click="visible = !visible"
    >
      <span aria-hidden="true" class="material-symbols-outlined text-[20px]">{{ visible ? "visibility_off" : "visibility" }}</span>
    </button>
  </div>
</template>
