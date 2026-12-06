import { ref } from "vue";
import { defineStore } from "pinia";
import {
  closeFacility,
  fetchFacility,
  fetchFacilityPage,
  fetchFacilitySummary,
  type Facility,
  type FacilityListMeta,
  type FacilityListParams,
  type FacilitySummary,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export interface FacilityListFilters {
  search: string;
  state: string;
  status: string;
}

const EMPTY_META: FacilityListMeta = {
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 0,
};

export const useFacilitiesStore = defineStore("facilities", () => {
  const items = ref<Facility[]>([]);
  const selected = ref<Facility | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const filters = ref<FacilityListFilters>({ search: "", state: "", status: "" });
  const page = ref(1);
  const meta = ref<FacilityListMeta>({ ...EMPTY_META });
  const summary = ref<FacilitySummary | null>(null);
  const summaryError = ref<string | null>(null);

  // Only the latest request of each kind may update the state: an older
  // response must never overwrite the list (or summary) of the filters
  // selected now.
  let listRequest = 0;
  let summaryRequest = 0;
  // Filters + page of the rows on screen. A failed load for a different
  // query clears the rows, so old rows never sit under new filters or a new
  // page number.
  let loadedQuery: string | null = null;

  const loadAll = async () => {
    const request = ++listRequest;
    const params: FacilityListParams = { ...filters.value, page: page.value };
    const query = JSON.stringify(params);
    loading.value = true;
    error.value = null;
    try {
      let result = await fetchFacilityPage(params);
      if (request !== listRequest) return;
      // A page past the end (facilities removed meanwhile, e.g. while
      // editing) comes back empty: show the last page instead.
      if (result.items.length === 0 && result.meta.current_page > result.meta.last_page) {
        result = await fetchFacilityPage({ ...params, page: result.meta.last_page });
        if (request !== listRequest) return;
      }
      items.value = result.items;
      meta.value = result.meta;
      page.value = result.meta.current_page;
      loadedQuery = JSON.stringify({ ...filters.value, page: page.value });
    } catch (e) {
      if (request !== listRequest) return;
      if (query !== loadedQuery) {
        items.value = [];
        meta.value = { ...EMPTY_META };
        loadedQuery = null;
      }
      error.value = extractApiErrorLocalized(
        translator,
        e,
        "facilities.messages.listFailed",
      );
    } finally {
      if (request === listRequest) loading.value = false;
    }
  };

  const loadSummary = async () => {
    const request = ++summaryRequest;
    summaryError.value = null;
    try {
      const result = await fetchFacilitySummary();
      if (request !== summaryRequest) return;
      summary.value = result;
    } catch (e) {
      if (request !== summaryRequest) return;
      summary.value = null;
      summaryError.value = extractApiErrorLocalized(
        translator,
        e,
        "facilities.messages.summaryFailed",
      );
    }
  };

  /** Changing a filter always restarts the listing on page 1. */
  const setFilters = async (patch: Partial<FacilityListFilters>) => {
    filters.value = { ...filters.value, ...patch };
    page.value = 1;
    await loadAll();
  };

  const clearFilters = () => setFilters({ search: "", state: "", status: "" });

  const setPage = async (next: number) => {
    page.value = next;
    await loadAll();
  };

  const loadOne = async (id: number) => {
    selected.value = await fetchFacility(id);
    return selected.value;
  };

  /**
   * Closes and then reloads the current page plus the summary: a closed
   * facility leaves the list. When it was the last one on the page, the
   * listing steps one page back instead of showing an empty page. A failure
   * throws and leaves the row in place.
   */
  const close = async (id: number) => {
    await closeFacility(id);

    items.value = items.value.filter((item) => item.id !== id);
    await loadAll();
    if (!error.value && items.value.length === 0 && page.value > 1) {
      page.value -= 1;
      await loadAll();
    }
    void loadSummary();
  };

  return {
    items,
    selected,
    loading,
    error,
    filters,
    page,
    meta,
    summary,
    summaryError,
    loadAll,
    loadSummary,
    setFilters,
    clearFilters,
    setPage,
    loadOne,
    close,
  };
});
