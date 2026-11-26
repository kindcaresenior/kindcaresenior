import { ref } from "vue";
import { defineStore } from "pinia";
import { createRequestScope } from "@/shared/request-scope";
import { createMeasurement, getLatestMeasurement, invalidateMeasurement, type LatestMeasurement, type MeasurementInput } from "./api";

export const useAnthropometryStore = defineStore("anthropometry", () => {
  const latest = ref<LatestMeasurement | null>(null);
  const timezone = ref<string | null>(null);
  const status = ref<"loading" | "ready" | "error">("loading");
  const scope = createRequestScope();
  const residentId = scope.entityId;

  async function load(id: number) {
    const switched = scope.activate(id);
    if (switched) {
      latest.value = null;
      timezone.value = null;
    }
    const isCurrent = scope.beginRead();
    // A refresh of the same resident (after saving) keeps the card on screen
    // instead of flashing the loading state.
    if (switched || status.value !== "ready") status.value = "loading";
    try {
      const result = await getLatestMeasurement(id);
      if (!isCurrent()) return;

      latest.value = result.data;
      timezone.value = result.meta.timezone;
      status.value = "ready";
    } catch {
      if (isCurrent()) status.value = "error";
    }
  }

  async function save(id: number, input: MeasurementInput) {
    await createMeasurement(id, input);
    // A backdated record may not be the latest. Let the API select the pair again.
    if (residentId.value === id) void load(id);
  }

  async function invalidate(id: number, measurementId: number, reason: string, replacement?: MeasurementInput) {
    await invalidateMeasurement(id, measurementId, reason, replacement);
    if (residentId.value === id) void load(id);
  }

  return { latest, timezone, status, residentId, load, save, invalidate };
});
