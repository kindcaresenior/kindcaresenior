import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

/**
 * Width in CSS pixels of the element that holds a chart's SVG (TASK-724e).
 *
 * The SVG viewBox uses this width, so one SVG unit is one pixel: axis labels
 * keep their font size on a phone instead of shrinking with the card. Where
 * `ResizeObserver` does not exist (unit tests) the fallback width is kept.
 */
export function useChartWidth(element: Ref<HTMLElement | null>, fallback: number): Ref<number> {
  const width = ref(fallback);
  let observer: ResizeObserver | undefined;

  function measure(value: number) {
    if (value > 0) width.value = Math.round(value);
  }

  onMounted(() => {
    if (!element.value || typeof ResizeObserver === "undefined") return;
    measure(element.value.clientWidth);
    observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    observer.observe(element.value);
  });
  onBeforeUnmount(() => observer?.disconnect());

  return width;
}
