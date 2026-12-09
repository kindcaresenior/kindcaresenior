<script setup lang="ts">
import { computed } from "vue";
import { LEGAL_LINKS, type LegalLinkId } from "../constants";

// Link of a legal clause: another page of the system opens in the same tab,
// an outside address in a new one.
const props = defineProps<{ to: string; label: string }>();

const target = computed(() => LEGAL_LINKS[props.to as LegalLinkId]);
</script>

<template>
  <a
    v-if="typeof target === 'string'"
    :href="target"
    target="_blank"
    rel="noopener noreferrer"
    class="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
    :data-link="to"
    data-test="legal-link"
  >
    {{ label }}
  </a>
  <RouterLink
    v-else-if="target"
    :to="target"
    class="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
    :data-link="to"
    data-test="legal-link"
  >
    {{ label }}
  </RouterLink>
</template>
