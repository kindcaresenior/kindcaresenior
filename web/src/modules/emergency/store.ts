import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { i18n } from "@/i18n";
import type { Translator } from "@/shared/errors";
import {
  createOnCallShifts,
  deleteEmergencyContact,
  deleteOnCallShift,
  fetchCurrentOnCallShift,
  fetchEmergencyContacts,
  fetchOnCallShifts,
  updateOnCallShift,
} from "./api";
import {
  MAX_BULK_SHIFTS,
  SHIFTS_PER_PAGE,
  UPCOMING_SHIFTS_LIMIT,
  UPCOMING_SHIFTS_PAGE_SIZE,
} from "./constants";
import {
  countContactsByType,
  facilityDate,
  facilityDateTime,
  filterContacts,
  findCoverageGaps,
  matchesScope,
  toShiftInput,
  upcomingShifts as selectUpcomingShifts,
  validateShiftDrafts,
} from "./domain";
import { emergencyErrorMessage, parseEmergencyErrors } from "./errors";
import type {
  ContactScopeFilter,
  ContactTypeFilter,
  EmergencyContact,
  OnCallShift,
  OnCallShiftInput,
  ShiftDraft,
  ShiftField,
  ShiftFieldErrors,
} from "./types";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };
const REQUIRED_CODES = ["doctorRequired", "startRequired", "endRequired"];

export const useEmergencyStore = defineStore("emergency", () => {
  // ---- Contatos -----------------------------------------------------------

  const contacts = ref<EmergencyContact[]>([]);
  const contactsLoading = ref(false);
  const contactsError = ref<string | null>(null);
  const typeFilter = ref<ContactTypeFilter>("all");
  const scopeFilter = ref<ContactScopeFilter>("all");

  const visibleContacts = computed(() =>
    filterContacts(contacts.value, typeFilter.value, scopeFilter.value),
  );
  const contactCounts = computed(() =>
    countContactsByType(contacts.value.filter((c) => matchesScope(c, scopeFilter.value))),
  );

  async function loadContacts(): Promise<void> {
    contactsLoading.value = true;
    contactsError.value = null;
    try {
      contacts.value = await fetchEmergencyContacts();
    } catch (error) {
      contactsError.value = emergencyErrorMessage(
        translator,
        error,
        "emergency.contacts.loadError",
      );
    } finally {
      contactsLoading.value = false;
    }
  }

  function clearContactFilters(): void {
    typeFilter.value = "all";
    scopeFilter.value = "all";
  }

  /** Devolve a mensagem de erro, ou `null` quando o contato foi excluído. */
  async function removeContact(id: number): Promise<string | null> {
    try {
      await deleteEmergencyContact(id);
      contacts.value = contacts.value.filter((contact) => contact.id !== id);
      return null;
    } catch (error) {
      return emergencyErrorMessage(translator, error, "emergency.contacts.deleteError");
    }
  }

  // ---- Plantão vigente e próximos -----------------------------------------

  const currentShift = ref<OnCallShift | null>(null);
  const upcomingShifts = ref<OnCallShift[]>([]);
  const onCallLoading = ref(false);
  const onCallError = ref<string | null>(null);

  let summaryRequest = 0;

  /** Períodos já encerrados hoje também voltam da API: lê até achar os próximos. */
  async function fetchUpcomingShifts(current: OnCallShift | null): Promise<OnCallShift[]> {
    const now = facilityDateTime();
    const loaded: OnCallShift[] = [];
    let upcoming: OnCallShift[] = [];
    let nextPage = 1;
    let last = 1;

    do {
      const result = await fetchOnCallShifts({
        from: now.slice(0, 10),
        page: nextPage,
        per_page: UPCOMING_SHIFTS_PAGE_SIZE,
      });
      loaded.push(...result.data);
      last = result.meta.last_page;
      nextPage += 1;
      upcoming = selectUpcomingShifts(loaded, current, now);
    } while (upcoming.length < UPCOMING_SHIFTS_LIMIT && nextPage <= last);

    return upcoming;
  }

  async function loadOnCallSummary(): Promise<void> {
    const request = ++summaryRequest;
    onCallLoading.value = true;
    onCallError.value = null;
    try {
      const current = await fetchCurrentOnCallShift();
      const upcoming = await fetchUpcomingShifts(current);
      if (request !== summaryRequest) return;
      currentShift.value = current;
      upcomingShifts.value = upcoming;
    } catch (error) {
      if (request !== summaryRequest) return;
      currentShift.value = null;
      upcomingShifts.value = [];
      onCallError.value = emergencyErrorMessage(translator, error, "emergency.onCallNow.loadError");
    } finally {
      if (request === summaryRequest) onCallLoading.value = false;
    }
  }

  // ---- Lista de plantão ---------------------------------------------------

  const shifts = ref<OnCallShift[]>([]);
  const shiftsLoading = ref(false);
  const shiftsError = ref<string | null>(null);
  const shiftsFrom = ref(facilityDate());
  const shiftsTo = ref("");
  const page = ref(1);
  const lastPage = ref(1);
  const doctors = ref<EmergencyContact[]>([]);
  const doctorsLoading = ref(false);
  const doctorsError = ref<string | null>(null);
  let shiftsRequest = 0;

  async function loadShifts(targetPage = page.value): Promise<void> {
    const request = ++shiftsRequest;
    shiftsLoading.value = true;
    shiftsError.value = null;
    try {
      const result = await fetchOnCallShifts({
        from: shiftsFrom.value || undefined,
        to: shiftsTo.value || undefined,
        page: targetPage,
        per_page: SHIFTS_PER_PAGE,
      });
      if (request !== shiftsRequest) return;

      // A última página pode ter ficado vazia depois de uma exclusão.
      if (result.data.length === 0 && targetPage > 1) {
        await loadShifts(Math.max(1, Math.min(targetPage - 1, result.meta.last_page)));
        return;
      }

      shifts.value = result.data;
      page.value = result.meta.current_page;
      lastPage.value = result.meta.last_page;
    } catch (error) {
      if (request === shiftsRequest) {
        shiftsError.value = emergencyErrorMessage(translator, error, "emergency.onCall.loadError");
      }
    } finally {
      if (request === shiftsRequest) shiftsLoading.value = false;
    }
  }

  async function loadCurrentShift(): Promise<void> {
    try {
      currentShift.value = await fetchCurrentOnCallShift();
    } catch {
      // Sem o vigente, a lista continua útil: só não mostra o selo "Agora".
      currentShift.value = null;
    }
  }

  async function loadDoctors(): Promise<void> {
    doctorsLoading.value = true;
    doctorsError.value = null;
    try {
      doctors.value = await fetchEmergencyContacts({ type: "on_call_doctor" });
    } catch (error) {
      doctorsError.value = emergencyErrorMessage(translator, error, "emergency.onCall.doctorsError");
    } finally {
      doctorsLoading.value = false;
    }
  }

  async function loadOnCallList(canManage: boolean): Promise<void> {
    if (canManage && drafts.value.length === 0) appendDraft();
    await Promise.all([
      loadShifts(1),
      loadCurrentShift(),
      canManage ? loadDoctors() : Promise.resolve(),
    ]);
  }

  async function refreshShifts(): Promise<void> {
    await Promise.all([loadShifts(), loadCurrentShift()]);
  }

  async function updateShift(id: number, payload: Partial<OnCallShiftInput>): Promise<void> {
    await updateOnCallShift(id, payload);
    await refreshShifts();
  }

  async function removeShift(id: number): Promise<string | null> {
    try {
      await deleteOnCallShift(id);
      await refreshShifts();
      return null;
    } catch (error) {
      return emergencyErrorMessage(translator, error, "emergency.onCall.deleteError");
    }
  }

  // ---- Montar lista -------------------------------------------------------

  const drafts = ref<ShiftDraft[]>([]);
  const draftsAttempted = ref(false);
  const savingDrafts = ref(false);
  const draftsError = ref<string | null>(null);
  const serverDraftErrors = ref<Record<number, Partial<Record<ShiftField, string>>>>({});
  let nextDraftKey = 1;

  const canAddDraft = computed(() => drafts.value.length < MAX_BULK_SHIFTS);
  const allDraftErrors = computed(() => validateShiftDrafts(drafts.value, shifts.value));

  /** "Obrigatório" só aparece depois da tentativa de salvar. */
  const draftErrors = computed(() => {
    const visible: Record<number, ShiftFieldErrors> = {};

    for (const [key, errors] of Object.entries(allDraftErrors.value)) {
      visible[Number(key)] = Object.fromEntries(
        Object.entries(errors).filter(
          ([, code]) => draftsAttempted.value || !REQUIRED_CODES.includes(code),
        ),
      );
    }

    return visible;
  });

  const coverageGaps = computed(() =>
    findCoverageGaps([
      ...shifts.value,
      ...drafts.value.filter((draft) => {
        const errors = allDraftErrors.value[draft.key];
        return !errors?.starts_at && !errors?.ends_at;
      }),
    ]),
  );

  function appendDraft(): void {
    const previous = drafts.value[drafts.value.length - 1];
    drafts.value.push({
      key: nextDraftKey++,
      emergency_contact_id: null,
      starts_at: previous?.ends_at ?? "",
      ends_at: "",
    });
  }

  // Enquanto a lista é enviada ela fica travada: a resposta substitui os rascunhos.
  function addDraft(): void {
    if (!savingDrafts.value && canAddDraft.value) appendDraft();
  }

  function removeDraft(key: number): void {
    if (savingDrafts.value) return;
    drafts.value = drafts.value.filter((draft) => draft.key !== key);
    delete serverDraftErrors.value[key];
    if (drafts.value.length === 0) appendDraft();
  }

  function updateDraft(key: number, field: ShiftField, value: string | number | null): void {
    if (savingDrafts.value) return;
    const draft = drafts.value.find((item) => item.key === key);
    if (!draft) return;

    if (field === "emergency_contact_id") draft.emergency_contact_id = value as number | null;
    else draft[field] = String(value ?? "");

    if (serverDraftErrors.value[key]) delete serverDraftErrors.value[key][field];
  }

  async function saveDrafts(): Promise<boolean> {
    if (savingDrafts.value) return false;

    draftsAttempted.value = true;
    draftsError.value = null;
    serverDraftErrors.value = {};

    const hasClientErrors = Object.values(allDraftErrors.value).some(
      (errors) => Object.keys(errors).length > 0,
    );
    if (hasClientErrors) {
      draftsError.value = translator.t("emergency.onCall.fixDrafts");
      return false;
    }

    savingDrafts.value = true;
    const sent = [...drafts.value];
    try {
      await createOnCallShifts(sent.map(toShiftInput));
      drafts.value = [];
      draftsAttempted.value = false;
      appendDraft();
      await refreshShifts();
      return true;
    } catch (error) {
      const parsed = parseEmergencyErrors(translator, error, "emergency.onCall.saveError");
      for (const [index, fields] of Object.entries(parsed.shifts)) {
        const draft = sent[Number(index)];
        if (draft) serverDraftErrors.value[draft.key] = fields;
      }
      draftsError.value =
        [...parsed.general, ...Object.values(parsed.fields)].join(" ") ||
        translator.t("emergency.onCall.fixDrafts");
      return false;
    } finally {
      savingDrafts.value = false;
    }
  }

  return {
    contacts,
    contactsLoading,
    contactsError,
    typeFilter,
    scopeFilter,
    visibleContacts,
    contactCounts,
    loadContacts,
    clearContactFilters,
    removeContact,
    currentShift,
    upcomingShifts,
    onCallLoading,
    onCallError,
    loadOnCallSummary,
    shifts,
    shiftsLoading,
    shiftsError,
    shiftsFrom,
    shiftsTo,
    page,
    lastPage,
    doctors,
    doctorsLoading,
    doctorsError,
    loadShifts,
    loadDoctors,
    loadOnCallList,
    updateShift,
    removeShift,
    drafts,
    savingDrafts,
    draftsError,
    serverDraftErrors,
    canAddDraft,
    draftErrors,
    coverageGaps,
    addDraft,
    removeDraft,
    updateDraft,
    saveDrafts,
  };
});
