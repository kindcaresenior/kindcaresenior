// Shared by the caregiver and clinical nutrition screens (TASK-727b, TASK-728a):
// whole-house resident loading and batched allergy lookups.
import { listResidents, type Resident } from "@/modules/residentes/api";
import { listAllergyNames, type AllergyName } from "@/modules/allergies/api";

// A lista de residentes vem paginada (20/página); o cuidador precisa ver a
// casa inteira, então consomemos todas as páginas com um teto defensivo. O
// teto não muda (TASK-727b): quando a carga para nele, a tela avisa.
export const MAX_RESIDENT_PAGES = 20;

// `GET /api/allergies` answers up to 100 residents per call.
const ALLERGY_BATCH_SIZE = 100;

export interface Paged<T> {
  items: T[];
  // Stopped at the page cap with pages still left.
  truncated: boolean;
}

// Pages are offset-based (newest first): an admission during the load shifts
// a resident from the end of one page to the start of the next. Keep the first
// occurrence of each id, so a row never repeats and an allergy batch never
// sends the same id twice (the API rejects that with 422).
export async function fetchAllResidents(): Promise<Paged<Resident>> {
  const all: Resident[] = [];
  const seen = new Set<number>();
  let page = 1;
  for (;;) {
    const result = await listResidents(page);
    for (const resident of result.data) {
      if (seen.has(resident.id)) continue;
      seen.add(resident.id);
      all.push(resident);
    }
    if (page >= result.last_page) return { items: all, truncated: false };
    if (page >= MAX_RESIDENT_PAGES) return { items: all, truncated: true };
    page++;
  }
}

// A batch that does not answer in time counts as a network failure, so
// "Tentar novamente" can ask it again instead of leaving cards pending.
export const ALLERGY_BATCH_TIMEOUT_MS = 15_000;

export interface AllergyBatchResult {
  // Residents the API answered, with their (possibly empty) list.
  names: Map<number, AllergyName[]>;
  // Failed in a way worth retrying as it is (no answer, timeout, 5xx, 429).
  failed: boolean;
  // A resident was left out of the answer, or the batch was refused (4xx):
  // the list itself may be out of date, so retrying the same ids would not help.
  stale: boolean;
}

function isTransient(error: unknown): boolean {
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === undefined || status >= 500 || status === 429;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function toBatches(residentIds: number[]): number[][] {
  const batches: number[][] = [];
  for (let i = 0; i < residentIds.length; i += ALLERGY_BATCH_SIZE) {
    batches.push(residentIds.slice(i, i + ALLERGY_BATCH_SIZE));
  }
  return batches;
}

export async function fetchAllergyBatch(batch: number[]): Promise<AllergyBatchResult> {
  const result: AllergyBatchResult = { names: new Map(), failed: false, stale: false };
  let data: Record<string, AllergyName[]>;
  try {
    data = await withTimeout(listAllergyNames(batch), ALLERGY_BATCH_TIMEOUT_MS);
  } catch (error) {
    if (isTransient(error)) result.failed = true;
    else result.stale = true;
    return result;
  }
  for (const id of batch) {
    const list = Object.prototype.hasOwnProperty.call(data, String(id))
      ? data[String(id)]
      : undefined;
    // Only an explicit list for this id means "checked".
    if (Array.isArray(list)) result.names.set(id, list);
    else result.stale = true;
  }
  return result;
}
