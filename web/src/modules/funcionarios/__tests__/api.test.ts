import { describe, it, expect, beforeEach, vi } from "vitest";

const httpGet = vi.fn();
const httpPost = vi.fn();
const httpPut = vi.fn();
const httpDelete = vi.fn();

vi.mock("@/shared/http", () => ({
  default: {
    get: (...args: unknown[]) => httpGet(...args),
    post: (...args: unknown[]) => httpPost(...args),
    put: (...args: unknown[]) => httpPut(...args),
    delete: (...args: unknown[]) => httpDelete(...args),
  },
}));

import * as EmployeeApi from "@/modules/funcionarios/api";

const rawUser = {
  id: 1,
  name: "Test User",
  email: "test@test.com",
  facility_id: 1,
  status: "active",
  photo_url: null,
  roles: ["nurse"],
  created_at: "2024-01-01T00:00:00+00:00",
  updated_at: "2024-01-02T00:00:00+00:00",
};

describe("employee API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listEmployees calls API with correct params", async () => {
    httpGet.mockResolvedValue({ data: { data: [rawUser] } });
    await EmployeeApi.listEmployees(1);
    expect(httpGet).toHaveBeenCalledWith("/users?page=1");
  });

  it("listEmployees defaults to page 1", async () => {
    httpGet.mockResolvedValue({ data: { data: [rawUser] } });
    await EmployeeApi.listEmployees();
    expect(httpGet).toHaveBeenCalledWith("/users?page=1");
  });

  it("createEmployee calls API", async () => {
    httpPost.mockResolvedValue({ data: { data: rawUser } });
    await EmployeeApi.createEmployee({ name: "Test", email: "test@test.com", role: "nurse" });
    expect(httpPost).toHaveBeenCalledWith("/users", { name: "Test", email: "test@test.com", role: "nurse" });
  });

  it("fetchEmployee calls API", async () => {
    httpGet.mockResolvedValue({ data: { data: rawUser } });
    await EmployeeApi.fetchEmployee(1);
    expect(httpGet).toHaveBeenCalledWith("/users/1");
  });

  it("updateEmployee calls API", async () => {
    httpPut.mockResolvedValue({ data: { data: rawUser } });
    await EmployeeApi.updateEmployee(1, { name: "Updated" });
    expect(httpPut).toHaveBeenCalledWith("/users/1", { name: "Updated" });
  });

  it("deleteEmployee calls API", async () => {
    httpDelete.mockResolvedValue(undefined);
    await EmployeeApi.deleteEmployee(1);
    expect(httpDelete).toHaveBeenCalledWith("/users/1");
  });

  it("listEmployees maps the API 'roles' array to the Employee 'role' field", async () => {
    httpGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 2,
            name: "Enfermeira Ana",
            email: "ana@test.com",
            facility_id: 1,
            status: "active",
            photo_url: null,
            roles: ["nurse"],
            created_at: "2024-01-01T00:00:00+00:00",
            updated_at: "2024-01-02T00:00:00+00:00",
          },
          {
            id: 3,
            name: "Cuidador Beto",
            email: "beto@test.com",
            facility_id: 1,
            status: "inactive",
            photo_url: null,
            roles: ["caregiver"],
          },
        ],
      },
    });

    const result = await EmployeeApi.listEmployees(1);
    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toMatchObject({ id: 2, role: "nurse", status: "active", created_at: "2024-01-01T00:00:00+00:00" });
    expect(result.data[1]).toMatchObject({ id: 3, role: "caregiver", status: "inactive" });
    expect(result.data[0].phone).toBeNull();
    expect(result.data[0].birth_date).toBe("");
  });

  it("fetchEmployee maps a single API user to the Employee shape", async () => {
    httpGet.mockResolvedValue({
      data: {
        data: {
          id: 4,
          name: "Cuidador Carla",
          email: "carla@test.com",
          facility_id: 1,
          status: "active",
          photo_url: "https://example.com/carla.jpg",
          roles: ["caregiver"],
        },
      },
    });

    const employee = await EmployeeApi.fetchEmployee(4);
    expect(employee).toMatchObject({
      id: 4,
      name: "Cuidador Carla",
      role: "caregiver",
      status: "active",
      photo_url: "https://example.com/carla.jpg",
    });
  });

  it("preserves non-employee roles so the store can filter them out", async () => {
    httpGet.mockResolvedValue({
      data: {
        data: {
          id: 1,
          name: "Administrador",
          email: "admin@test.com",
          facility_id: 1,
          status: "active",
          photo_url: null,
          roles: ["admin"],
        },
      },
    });

    const employee = await EmployeeApi.fetchEmployee(1);
    expect(employee.role).toBe("admin");
  });
});