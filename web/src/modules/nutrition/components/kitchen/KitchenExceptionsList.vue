<script setup lang="ts">
import { useLocale } from "@/i18n";
import type { KitchenException } from "../../api";

// Mapa de substituições/exceções por leito (TASK-308). O backend já agrupa por
// residente; aqui só listamos. Substituição vem destacada (badge) e as
// observações só aparecem quando existem — sem inventar texto clínico.
defineProps<{ exceptions: KitchenException[] }>();

const { t } = useLocale();
</script>

<template>
  <section data-test="kitchen-exceptions">
    <p
      v-if="exceptions.length === 0"
      class="body-md text-on-surface-variant bg-surface-container-lowest rounded-md shadow-sm p-8 text-center"
      data-test="kitchen-exceptions-empty"
    >
      {{ t("nutrition.kitchen.exceptions.empty") }}
    </p>

    <ul v-else class="space-y-4">
      <li
        v-for="exception in exceptions"
        :key="exception.resident_id"
        class="bg-surface-container-lowest rounded-md shadow-sm border-l-8 border-tertiary-container p-5"
        data-test="kitchen-exception-card"
      >
        <header class="flex flex-wrap items-center gap-3 mb-3">
          <span
            v-if="exception.room"
            class="badge-muted label-md whitespace-nowrap"
            data-test="kitchen-exception-room"
          >
            {{ t("nutrition.kitchen.exceptions.room", { room: exception.room }) }}
          </span>
          <h3 class="title-sm text-on-surface truncate" data-test="kitchen-exception-resident">
            {{ exception.resident_name }}
          </h3>
        </header>

        <dl class="flex flex-wrap gap-x-6 gap-y-1 body-sm mb-3">
          <div class="flex gap-1.5">
            <dt class="text-on-surface-variant">
              {{ t("nutrition.kitchen.summary.byDiet") }}:
            </dt>
            <dd class="text-on-surface font-medium">
              {{ t(`nutrition.kitchen.dietTypes.${exception.diet_type}`) }}
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-on-surface-variant">
              {{ t("nutrition.kitchen.labels.thickening") }}:
            </dt>
            <dd class="text-on-surface font-medium">
              {{ t(`nutrition.kitchen.thickeningLevels.${exception.thickening_level}`) }}
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-on-surface-variant">
              {{ t("nutrition.kitchen.labels.route") }}:
            </dt>
            <dd class="text-on-surface font-medium">
              {{ t(`nutrition.kitchen.routes.${exception.route}`) }}
            </dd>
          </div>
        </dl>

        <ul class="space-y-2">
          <li
            v-for="(entry, index) in exception.exceptions"
            :key="index"
            class="rounded-lg border border-outline-variant/40 bg-surface-container-low p-3 space-y-1"
            data-test="kitchen-exception-entry"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="label-sm"
                :class="entry.is_substitution ? 'badge-warning' : 'badge-muted'"
                :data-test="entry.is_substitution ? 'kitchen-entry-substitution' : 'kitchen-entry-adjustment'"
              >
                {{
                  entry.is_substitution
                    ? t("nutrition.kitchen.labels.substitutions")
                    : t(`nutrition.kitchen.mealType.types.${entry.meal_type}`)
                }}
              </span>
              <span v-if="entry.item_description" class="body-md text-on-surface">
                {{
                  entry.is_substitution
                    ? t("nutrition.kitchen.exceptions.substitution", {
                        item: entry.item_description,
                      })
                    : t("nutrition.kitchen.exceptions.item", {
                        item: entry.item_description,
                      })
                }}
              </span>
            </div>
            <p
              v-if="entry.preparation_notes"
              class="body-sm text-on-surface-variant"
              data-test="kitchen-entry-preparation"
            >
              {{ t("nutrition.kitchen.exceptions.preparationNote", { note: entry.preparation_notes }) }}
            </p>
            <p
              v-if="entry.caregiver_instructions"
              class="body-sm text-secondary font-medium"
              data-test="kitchen-entry-instructions"
            >
              {{ t("nutrition.kitchen.exceptions.caregiverInstructions", { instruction: entry.caregiver_instructions }) }}
            </p>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>
