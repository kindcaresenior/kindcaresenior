import { onBeforeUnmount, ref, watch, type Ref } from "vue";

/**
 * Posiciona um painel flutuante (`position: fixed`) ao lado de um elemento
 * âncora. Usado pelos tooltips e flyouts da sidebar colapsada: os dois são
 * renderizados via `<Teleport to="body">`, portanto ficam fora do contêiner
 * com `overflow-y-auto` e não são cortados.
 *
 * Não depende de bibliotecas externas — a posição é derivada de
 * `getBoundingClientRect()` da âncora e limitada à viewport (o painel nunca
 * "escapa" pela direita/baixo da tela).
 */
export interface AnchoredFloatingOptions {
  /** Distância horizontal entre a borda direita da âncora e o painel. */
  offset?: number;
  /** Alinhamento vertical do painel em relação à âncora. */
  align?: "top" | "center";
  /** Margem mínima mantida em relação às bordas da viewport. */
  viewportPadding?: number;
}

export interface AnchoredFloatingStyle {
  top: string;
  left: string;
  visibility: "visible" | "hidden";
}

export function useAnchoredFloating(
  getAnchor: () => HTMLElement | null,
  panel: Ref<HTMLElement | null>,
  options: AnchoredFloatingOptions = {},
) {
  const { offset = 12, align = "top", viewportPadding = 8 } = options;

  // Começa invisível para evitar um "flash" na posição 0,0 antes da primeira
  // medição (o painel só é exibido depois de `update()`).
  const style = ref<AnchoredFloatingStyle>({
    top: "0px",
    left: "0px",
    visibility: "hidden",
  });

  function update(): void {
    const anchor = getAnchor();
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const panelEl = panel.value;
    const panelWidth = panelEl?.offsetWidth ?? 0;
    const panelHeight = panelEl?.offsetHeight ?? 0;

    let top =
      align === "center" ? rect.top + rect.height / 2 - panelHeight / 2 : rect.top;

    if (panelHeight > 0) {
      const maxTop = window.innerHeight - panelHeight - viewportPadding;
      top = Math.min(top, maxTop);
    }
    top = Math.max(viewportPadding, top);

    let left = rect.right + offset;
    if (panelWidth > 0) {
      const maxLeft = window.innerWidth - panelWidth - viewportPadding;
      left = Math.min(left, maxLeft);
    }
    left = Math.max(viewportPadding, left);

    style.value = {
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      visibility: "visible",
    };
  }

  let resizeObserver: ResizeObserver | null = null;

  // Recalcula quando o painel monta/desmonta ou muda de tamanho (ex.: fonte
  // carregada depois, texto em outro idioma).
  watch(
    panel,
    (el) => {
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (el && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => update());
        resizeObserver.observe(el);
      }
    },
    { flush: "post" },
  );

  onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    resizeObserver = null;
  });

  return { style, update };
}
