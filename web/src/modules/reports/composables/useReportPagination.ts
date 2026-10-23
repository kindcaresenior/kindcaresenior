import { computed, ref, watch, type ComputedRef, type Ref } from "vue";

/**
 * Paginação local dos relatórios.
 *
 * Os endpoints devolvem a lista inteira (o estoque é um snapshot e a ocupação
 * devolve todos os residentes do período), então paginar no cliente é o mesmo
 * padrão de `UserListView` — paginar no servidor exigiria um contrato novo.
 *
 * O estado é local de cada tela: trocar de relatório ou de filtro recomeça na
 * página 1 (`reset()`/`watch` da view).
 */
export const DEFAULT_PAGE_SIZE = 10;

export interface ReportPaginationOptions {
  pageSize?: number;
  /**
   * Seção para onde a tela volta ao trocar de página. Em mobile os controles
   * ficam no fim da lista; sem isso o usuário troca de página e continua
   * vendo o rodapé.
   */
  scrollTarget?: Ref<HTMLElement | null>;
}

export function useReportPagination<T>(
  rows: ComputedRef<T[]>,
  options: ReportPaginationOptions = {},
) {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
  const page = ref(1);

  const total = computed(() => rows.value.length);
  const totalPages = computed(() =>
    Math.max(1, Math.ceil(total.value / pageSize)),
  );

  const paged = computed(() => {
    const start = (page.value - 1) * pageSize;
    return rows.value.slice(start, start + pageSize);
  });

  const rangeStart = computed(() =>
    total.value === 0 ? 0 : (page.value - 1) * pageSize + 1,
  );
  const rangeEnd = computed(() => Math.min(page.value * pageSize, total.value));

  /** Falso quando tudo cabe em uma página — a view esconde os controles. */
  const hasPagination = computed(() => total.value > pageSize);

  // Se a lista encolher (filtro mais restritivo), não deixa a página órfã.
  watch(totalPages, (value) => {
    if (page.value > value) page.value = value;
  });

  function reset() {
    page.value = 1;
  }

  function goToPage(next: number) {
    if (next < 1 || next > totalPages.value || next === page.value) return;

    page.value = next;

    const section = options.scrollTarget?.value;
    if (section && typeof section.scrollIntoView === "function") {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return {
    pageSize,
    page,
    total,
    totalPages,
    paged,
    rangeStart,
    rangeEnd,
    hasPagination,
    reset,
    goToPage,
  };
}
