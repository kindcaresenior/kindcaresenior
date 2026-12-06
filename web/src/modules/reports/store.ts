import { reactive } from "vue";
import { defineStore } from "pinia";
import {
  downloadReportCsv,
  fetchAdherenceReport,
  fetchNutritionReport,
  fetchOccupancyReport,
  fetchStockReport,
  type AdherenceFilters,
  type FilterValue,
  type MedicationAdherenceReport,
  type NutritionFilters,
  type NutritionReport,
  type OccupancyFilters,
  type OccupancyReport,
  type ReportSlug,
  type StockFilters,
  type StockReport,
} from "./api";
import { DEFAULT_PERIOD_DAYS } from "./constants";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { toIsoDateInput } from "@/shared/utils";
import { i18n } from "@/i18n";

// Store não pode chamar `useTranslator()` (exige componente ativo); a instância
// global do vue-i18n é a mesma que `useI18n()` devolve dentro do componente, então
// o texto sai já traduzido para o `ref`.
// Arrow functions: `i18n.global.t` depende do `this` do composer, então não
// pode ser desreferenciado e guardado direto.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

/** Período padrão: últimos N dias, terminando hoje (espelha o backend). */
function defaultPeriod(
  days: number = DEFAULT_PERIOD_DAYS,
): { from: string; to: string } {
  const today = new Date();
  const from = new Date(today);
  from.setDate(today.getDate() - (days - 1));
  return { from: toIsoDateInput(from), to: toIsoDateInput(today) };
}

/**
 * Uma fatia por relatório: `data`/`loading`/`error` + filtros aplicados + o
 * download de CSV.
 *
 * Criada com `reactive()` de propósito: o estado do store é `reactive`, então
 * refs aninhadas seriam desembrulhadas em runtime mas continuariam `Ref` no
 * tipo — um mismatch que quebra o TypeScript. Com `reactive()` o tipo e o
 * runtime batem: `occupancy.data` é `OccupancyReport | null`.
 */
function createReportSlice<T, F extends object>(
  slug: ReportSlug,
  fetcher: (filters: F) => Promise<T>,
  defaults: F,
  /**
   * Monta os parâmetros de cada carga ou exportação a partir dos filtros.
   * Não altera `filters`: a tela observa esse objeto e voltaria à página 1.
   */
  requestParams: (filters: F) => F = (filters) => filters,
) {
  return reactive({
    data: null as T | null,
    loading: false,
    error: null as string | null,
    filters: { ...defaults } as F,
    exporting: false,
    exportError: null as string | null,

    async load() {
      this.loading = true;
      this.error = null;
      try {
        this.data = await fetcher(requestParams(this.filters));
      } catch (e) {
        this.data = null;
        this.error = extractApiErrorLocalized(
          translator,
          e,
          "reports.states.error",
        );
      } finally {
        this.loading = false;
      }
    },

    /** Mescla um patch parcial nos filtros; quem chama decide quando recarregar. */
    patchFilters(patch: Partial<F>) {
      this.filters = { ...this.filters, ...patch };
    },

    resetFilters() {
      this.filters = { ...defaults };
    },

    async exportCsv() {
      this.exporting = true;
      this.exportError = null;
      try {
        await downloadReportCsv(slug, requestParams(this.filters) as Record<string, FilterValue>);
      } catch (e) {
        this.exportError = extractApiErrorLocalized(
          translator,
          e,
          "reports.states.exportError",
        );
        throw e;
      } finally {
        this.exporting = false;
      }
    },
  });
}

// ─── Store ───────────────────────────────────────────────────────────

export const useReportsStore = defineStore("reportsModule", () => {
  const period = defaultPeriod();

  /**
   * Ocupação e adesão só aceitam período (+ filtros específicos).
   *
   * O estoque ignora o período nas linhas (é um snapshot), mas o
   * `DateRangeRequest` do backend usa as datas para validar e nomear o CSV.
   * Como a tela não tem filtro de período, as datas são as de hoje no momento
   * de cada carga ou exportação: uma sessão aberta de um dia para o outro não
   * nomeia o CSV com a data anterior (TASK-763). Não omitimos as datas porque
   * o default da API usa o dia em UTC, não o do fuso do sistema.
   */
  const occupancy = createReportSlice<OccupancyReport, OccupancyFilters>(
    "occupancy",
    fetchOccupancyReport,
    { ...period },
  );

  const adherence = createReportSlice<
    MedicationAdherenceReport,
    AdherenceFilters
  >("medication-adherence", fetchAdherenceReport, { ...period, status: [] });

  const stock = createReportSlice<StockReport, StockFilters>(
    "stock",
    fetchStockReport,
    {
      ...period,
      below_minimum: false,
      controlled: false,
      expiring_in_days: undefined,
      search: "",
    },
    (filters) => ({ ...filters, ...defaultPeriod() }),
  );

  const nutrition = createReportSlice<NutritionReport, NutritionFilters>(
    "nutrition",
    fetchNutritionReport,
    { ...period, diet_type: "", meal_type: "" },
  );

  const slices = [occupancy, adherence, stock, nutrition];

  /** Volta todos os filtros ao default (sem recarregar). */
  function resetAllFilters() {
    for (const slice of slices) slice.resetFilters();
  }

  return {
    occupancy,
    adherence,
    stock,
    nutrition,
    resetAllFilters,
  };
});

export type ReportsStore = ReturnType<typeof useReportsStore>;
