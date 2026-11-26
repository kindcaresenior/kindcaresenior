import { ref } from "vue";

/** Prevent responses from an earlier entity or an earlier read from mutating the current view. */
export function createRequestScope() {
  const entityId = ref<number | null>(null);
  let generation = 0;
  let readVersion = 0;
  function activate(id: number): boolean {
    if (entityId.value === id) return false;
    entityId.value = id;
    generation += 1;
    readVersion += 1;
    return true;
  }
  function snapshot() {
    const current = generation;
    return () => generation === current;
  }
  function beginRead() {
    const current = generation;
    const version = ++readVersion;
    return () => generation === current && readVersion === version;
  }
  function clear() {
    entityId.value = null;
    generation += 1;
    readVersion += 1;
  }
  return { entityId, activate, snapshot, beginRead, clear };
}
