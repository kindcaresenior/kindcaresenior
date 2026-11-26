import { ref } from "vue";
import { defineStore } from "pinia";
import { getLatestVitalSigns, type VitalSigns } from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export type VitalSignsStatus = "idle" | "loading" | "error" | "ready";

/**
 * Aferição mais recente do residente (`/vital-signs/latest`). Vinculado ao
 * residente: resposta de um residente anterior ou de uma leitura antiga é
 * descartada. `status` separa "ainda não carregou" (`idle`/`loading`), "falhou"
 * (`error`) e "carregou" (`ready`, com `latest` nulo = sem aferição).
 */
export const useVitalSignsStore = defineStore("vitalSigns", () => {
  const latest = ref<VitalSigns | null>(null);
  const status = ref<VitalSignsStatus>("idle");
  const error = ref<string | null>(null);
  const scope = createRequestScope();
  const residentId = scope.entityId;

  const setResident = (id: number) => {
    if (!scope.activate(id)) return;
    latest.value = null;
    error.value = null;
    status.value = "idle";
  };

  const load = async (id: number) => {
    setResident(id);
    const current = scope.beginRead();
    status.value = "loading";
    error.value = null;
    try {
      const result = await getLatestVitalSigns(id);
      if (!current()) return;
      latest.value = result;
      status.value = "ready";
    } catch (e) {
      if (!current()) return;
      latest.value = null;
      error.value = extractApiErrorLocalized(translator, e, "vitalSigns.messages.loadError");
      status.value = "error";
    }
  };

  /**
   * Recarrega depois de salvar/excluir uma evolução. Sem leitura anterior
   * (`idle`), não há o que atualizar: a visão geral carrega ao montar.
   */
  const refresh = async () => {
    if (residentId.value === null || status.value === "idle") return;
    await load(residentId.value);
  };

  const reset = () => {
    scope.clear();
    latest.value = null;
    error.value = null;
    status.value = "idle";
  };

  return { latest, status, error, residentId, setResident, load, refresh, reset };
});
