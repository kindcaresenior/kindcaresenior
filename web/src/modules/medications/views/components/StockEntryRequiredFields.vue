<script setup lang="ts">
import { useTranslator } from "@/i18n";

/**
 * The three required fields of a stock entry (lot, expiration date and
 * destination storage location), shared by the stock entry screen and the
 * medication create form so both keep the same labels, rules and look.
 */
defineProps<{
  lotNumber: string;
  expirationDate: string;
  storageLocationId: number;
  locations: Array<{ id: number; name: string }>;
  loading?: boolean;
  /** Translated message when loading the locations failed; shows a retry action. */
  loadError?: string | null;
  errors?: { lot_number?: string; expiration_date?: string; storage_location?: string };
}>();

const emit = defineEmits<{
  "update:lotNumber": [value: string];
  "update:expirationDate": [value: string];
  "update:storageLocationId": [value: number];
  retry: [];
}>();

const { t } = useTranslator();
</script>

<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="flex flex-col gap-1.5">
        <label for="stock-batch" class="text-sm font-semibold text-on-surface">
          {{ t("medications.stockEntry.batchNumberLabel") }}
          <span class="text-error">*</span>
        </label>
        <input
          id="stock-batch"
          :value="lotNumber"
          type="text"
          required
          :placeholder="t('medications.stockEntry.batchNumberPlaceholder')"
          data-test="field-batch"
          class="w-full bg-surface-container-lowest text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-outline-variant"
          @input="emit('update:lotNumber', ($event.target as HTMLInputElement).value)"
        />
        <p v-if="errors?.lot_number" class="text-xs text-error">
          {{ errors.lot_number }}
        </p>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="stock-expiration" class="text-sm font-semibold text-on-surface">
          {{ t("medications.stockEntry.expirationDateLabel") }}
          <span class="text-error">*</span>
        </label>
        <input
          id="stock-expiration"
          :value="expirationDate"
          type="date"
          required
          data-test="field-expiration"
          class="w-full bg-surface-container-lowest text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-outline-variant"
          @input="emit('update:expirationDate', ($event.target as HTMLInputElement).value)"
        />
        <p v-if="errors?.expiration_date" class="text-xs text-error">
          {{ errors.expiration_date }}
        </p>
      </div>
    </div>

    <div class="flex flex-col gap-1.5">
      <label for="stock-location" class="text-sm font-semibold text-on-surface">
        {{ t("medications.stockEntry.storageLocationLabel") }}
        <span class="text-error">*</span>
      </label>
      <div
        v-if="loadError"
        class="rounded-xl p-4 bg-error-container text-on-error-container body-sm flex items-center justify-between gap-3"
        role="alert"
        data-test="storage-locations-error"
      >
        <span>{{ loadError }}</span>
        <button
          type="button"
          class="font-semibold underline shrink-0"
          data-test="btn-retry-locations"
          @click="emit('retry')"
        >
          {{ t("common.actions.retry") }}
        </button>
      </div>
      <div
        v-else-if="locations.length === 0 && !loading"
        class="rounded-xl p-4 bg-surface-container text-on-surface-variant body-sm"
        data-test="no-storage-locations"
      >
        <div class="flex items-start gap-2">
          <span class="material-symbols-outlined text-[18px]">warning</span>
          <span>
            {{ t("medications.stockEntry.noStorageLocations") }}
            <RouterLink
              :to="{ name: 'storage-locations' }"
              class="text-primary hover:underline font-semibold"
            >
              {{ t("medications.stockEntry.noStorageLocationsAction") }}
            </RouterLink>
          </span>
        </div>
      </div>
      <div v-else class="relative">
        <span
          class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
          >shelves</span
        >
        <select
          id="stock-location"
          :value="storageLocationId"
          data-test="field-location"
          :required="true"
          class="w-full bg-surface-container-lowest text-on-surface text-sm pl-11 pr-10 py-3 rounded-xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary border border-outline-variant"
          @change="emit('update:storageLocationId', Number(($event.target as HTMLSelectElement).value))"
        >
          <option :value="0" disabled>
            {{ t("medications.stockEntry.locationPlaceholder") }}
          </option>
          <option v-for="loc in locations" :key="loc.id" :value="loc.id">
            {{ loc.name }}
          </option>
        </select>
        <span
          class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
          >expand_more</span
        >
      </div>
      <p v-if="errors?.storage_location" class="text-xs text-error">
        {{ errors.storage_location }}
      </p>
    </div>
  </div>
</template>
