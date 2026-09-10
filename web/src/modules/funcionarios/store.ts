import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createEmployee,
  deleteEmployee,
  fetchEmployee,
  listEmployees,
  updateEmployee
} from "./api";
import type { Employee, EmployeePayload } from "./types";
import { extractApiError } from "@/shared/errors";

const EMPLOYEE_ROLES = ["nurse", "caregiver"] as const;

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

  const loadAll = async (page: number = 1) => {
    loading.value = true;
    error.value = null;
    try {
      const result = await listEmployees(page);
      employees.value = result.data.filter((e) =>
        EMPLOYEE_ROLES.includes(e.role as typeof EMPLOYEE_ROLES[number]),
      );
      pagination.value = {
        page: result.current_page ?? page,
        total: result.total || 0,
        per_page: result.per_page || 20,
        last_page: result.last_page || 1,
      };
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar funcionários");
    } finally {
      loading.value = false;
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
      error.value = extractApiError(e, "Erro ao carregar funcionário");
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
      error.value = extractApiError(e, "Erro ao criar funcionário");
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
      error.value = extractApiError(e, "Erro ao atualizar funcionário");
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
      error.value = extractApiError(e, "Erro ao excluir funcionário");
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