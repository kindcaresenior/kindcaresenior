<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import { fetchFacilities, type Facility } from "../api";

// Facility picker shown only to admins (TASK-709).
// `disabled`: mostra a unidade sem permitir a troca (ex.: ala já criada, TASK-741).
const props = defineProps<{ id: string; modelValue: number | null; disabled?: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: number | null] }>();

const { t } = useLocale();
const facilities = ref<Facility[]>([]);
const loadError = ref(false);

async function load() {
  loadError.value = false;
  try {
    facilities.value = await fetchFacilities();
  } catch {
    loadError.value = true;
  }
}

function onChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", value ? Number(value) : null);
}

onMounted(load);
</script>

<template>
  <div>
    <label class="field-label" :for="props.id">{{ t("facilities.select.label") }}</label>
    <select
      :id="props.id"
      class="field"
      :value="props.modelValue ?? ''"
      :disabled="props.disabled"
      data-test="facility-select"
      @change="onChange"
    >
      <option v-if="props.modelValue === null" value="" disabled />
      <option v-for="facility in facilities" :key="facility.id" :value="facility.id">{{ facility.name }}</option>
    </select>
    <p v-if="loadError" role="alert" class="mt-1 body-sm text-error" data-test="facility-select-error">
      {{ t("facilities.select.loadError") }}
      <button type="button" class="underline min-h-11" @click="load">{{ t("common.actions.retry") }}</button>
    </p>
  </div>
</template>
