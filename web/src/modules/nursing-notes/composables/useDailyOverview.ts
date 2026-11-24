import { computed, ref } from "vue";
import { getDailyOverview, type DailyOverview, type DailyOverviewItem } from "../api";
import { extractApiErrorLocalized } from "@/shared/errors";
import { useTranslator } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

/**
 * Estado do painel da Evolução Diária: guarda a resposta de `daily-overview`, o
 * carregamento/erro e o `reload()`. Uma recarga mais nova descarta a resposta de
 * uma anterior que chegue atrasada.
 */
export function useDailyOverview() {
  const items = ref<DailyOverviewItem[]>([]);
  const meta = ref<DailyOverview["meta"] | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const scope = createRequestScope();
  const translator = useTranslator();

  async function reload() {
    const current = scope.beginRead();
    loading.value = true;
    error.value = null;
    try {
      const result = await getDailyOverview();
      if (!current()) return;
      items.value = result.data;
      meta.value = result.meta;
    } catch (e) {
      if (current()) {
        error.value = extractApiErrorLocalized(translator, e, "nursingNotes.daily.loadError");
      }
    } finally {
      if (current()) loading.value = false;
    }
  }

  // Na primeira carga não há o que mostrar; nas recargas a lista antiga continua visível.
  const initialLoading = computed(() => loading.value && meta.value === null);

  return { items, meta, loading, initialLoading, error, reload };
}
