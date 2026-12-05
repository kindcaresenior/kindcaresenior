import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createEmployee,
  deleteEmployee,
  fetchEmployee,
  listEmployees,
  updateEmployee,
  type EmployeeListFilters,
} from "./api";
import type { Employee, EmployeePayload } from "./types";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useEmployeeStore = defineStore("employees", () => {
  const employees = ref<Employee[]>([]);
  const currentEmployee = ref<Employee | null>(null);
  const pagination = ref({
    page: 1,
    total: 0,
    per_page: 20,
    last_page: 0,
  });
  const loading = ref(false);
  const error = ref<string | null>(null);
  // Facility chosen by an admin in the list; null lists the user's own.
  const facilityId = ref<number | null>(null);

  // Only the latest list request may update the state: an older response
  // must never replace the list of the facility, search, filters or page
  // selected now. Every list request goes through here.
  let loadRequest = 0;

  const loadAll = async (page: number = 1, filters: EmployeeListFilters = {}) => {
    const request = ++loadRequest;
    loading.value = true;
    error.value = null;
    try {
      const result = await listEmployees(page, facilityId.value, filters);
      if (request !== loadRequest) return;
      employees.value = result.data;
      pagination.value = {
        page: result.current_page ?? page,
        total: result.total || 0,
        per_page: result.per_page || 20,
        last_page: result.last_page || 1,
      };
    } catch (e) {
      if (request !== loadRequest) return;
      error.value = extractApiErrorLocalized(translator, e, "employees.messages.loadError");
    } finally {
      if (request === loadRequest) loading.value = false;
    }
  };

  const fetchOne = async (id: number) => {
    loading.value = true;
    error.value = null;
    try {
      const employee = await fetchEmployee(id);
      currentEmployee.value = employee;
      return employee;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "employees.messages.loadOneError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const create = async (payload: EmployeePayload) => {
    loading.value = true;
    error.value = null;
    try {
      const employee = await createEmployee(payload);
      employees.value.unshift(employee);
      currentEmployee.value = employee;
      return employee;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "employees.messages.createError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (id: number, payload: EmployeePayload) => {
    loading.value = true;
    error.value = null;
    try {
      const employee = await updateEmployee(id, payload);
      const index = employees.value.findIndex((e) => e.id === id);
      if (index !== -1) {
        employees.value[index] = employee;
      }
      currentEmployee.value = employee;
      return employee;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "employees.messages.updateError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const remove = async (id: number) => {
    loading.value = true;
    error.value = null;
    try {
      await deleteEmployee(id);
      employees.value = employees.value.filter((e) => e.id !== id);
      if (currentEmployee.value?.id === id) {
        currentEmployee.value = null;
      }
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "employees.messages.deleteError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const clearCurrent = () => {
    currentEmployee.value = null;
  };

  return {
    employees,
    currentEmployee,
    pagination,
    facilityId,
    loading,
    error,
    loadAll,
    fetchOne,
    create,
    update,
    remove,
    clearCurrent,
  };
});