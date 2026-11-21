import { ref } from "vue";

export function useDoseConflict() {
  const doseUnitChanged = ref(false);
  const doseNeedsReview = ref(false);

  async function handleConflict(error: unknown, clearQuantity: () => void, reload: () => Promise<void>, onFailure: () => void): Promise<void> {
    if ((error as { response?: { status?: number } }).response?.status !== 409) return;
    clearQuantity();
    doseUnitChanged.value = true;
    doseNeedsReview.value = true;
    try {
      await reload();
    } catch {
      onFailure();
    }
  }

  function consumeReview(): boolean {
    if (!doseNeedsReview.value) return false;
    doseNeedsReview.value = false;
    return true;
  }

  return { doseUnitChanged, doseNeedsReview, handleConflict, consumeReview };
}
