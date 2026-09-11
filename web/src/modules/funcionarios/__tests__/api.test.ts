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

const rawEmployee = {
  id: 1,
  user_id: 9,
  name: "Test Employee",
  email: "test@test.com",
  cpf: "52998224725",
  phone: "(11) 99999-9999",
  birth_date: "1988-08-15",
  admission_date: "2024-02-01",
  status: "active",
  registry: "CBO 5162-10",
  position: { id: 2, name: "Enfermeiro" },
  wing: { id: 3, name: "Ala A", type: "wing", floor: "Térreo" },
  access: { id: 9, email: "test@test.com", role: "nurse" },
  facility_id: 1,
  photo_url: null,
  created_at: "2024-01-01T00:00:00+00:00",
  updated_at: "2024-01-02T00:00:00+00:00",
};

describe("employee API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listEmployees calls API with correct params", async () => {
    httpGet.mockResolvedValue({ data: { data: [rawEmployee] } });
    await EmployeeApi.listEmployees(1);
    expect(httpGet).toHaveBeenCalledWith("/employees?page=1");
  });

  it("listEmployees defaults to page 1", async () => {
    httpGet.mockResolvedValue({ data: { data: [rawEmployee] } });
    await EmployeeApi.listEmployees();
    expect(httpGet).toHaveBeenCalledWith("/employees?page=1");
  });

  it("createEmployee calls API", async () => {
    httpPost.mockResolvedValue({ data: { data: rawEmployee } });
    await EmployeeApi.createEmployee({
      name: "Test",
      email: "test@test.com",
      cpf: "52998224725",
      position_id: 2,
    });
    expect(httpPost).toHaveBeenCalledWith("/employees", {
      name: "Test",
      email: "test@test.com",
      cpf: "52998224725",
      position_id: 2,
    });
  });

  it("fetchEmployee calls API", async () => {
    httpGet.mockResolvedValue({ data: { data: rawEmployee } });
    await EmployeeApi.fetchEmployee(1);
    expect(httpGet).toHaveBeenCalledWith("/employees/1");
  });

  it("updateEmployee calls API", async () => {
    httpPut.mockResolvedValue({ data: { data: rawEmployee } });
    await EmployeeApi.updateEmployee(1, { name: "Updated" });
    expect(httpPut).toHaveBeenCalledWith("/employees/1", { name: "Updated" });
  });

  it("deleteEmployee calls API", async () => {
    httpDelete.mockResolvedValue(undefined);
    await EmployeeApi.deleteEmployee(1);
    expect(httpDelete).toHaveBeenCalledWith("/employees/1");
  });

  it("maps the API payload to the Employee shape", async () => {
    httpGet.mockResolvedValue({ data: { data: rawEmployee } });

    const employee = await EmployeeApi.fetchEmployee(1);

    expect(employee).toMatchObject({
      id: 1,
      user_id: 9,
      name: "Test Employee",
      cpf: "52998224725",
      status: "active",
      phone: "(11) 99999-9999",
      birth_date: "1988-08-15",
      admission_date: "2024-02-01",
      position: { id: 2, name: "Enfermeiro" },
      wing: { id: 3, name: "Ala A", type: "wing", floor: "Térreo" },
      access: { id: 9, email: "test@test.com", role: "nurse" },
    });
  });

  it("maps list values to the Employee shape with fallbacks", async () => {
    httpGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 2,
            user_id: null,
            name: "Cuidador Beto",
            email: "beto@test.com",
            cpf: null,
            phone: null,
            birth_date: null,
            admission_date: null,
            status: "inactive",
            registry: null,
            position: null,
            wing: null,
            access: null,
            facility_id: 1,
            photo_url: null,
            created_at: "2024-01-01T00:00:00+00:00",
            updated_at: "2024-01-02T00:00:00+00:00",
          },
        ],
      },
    });

    const result = await EmployeeApi.listEmployees(1);
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      id: 2,
      user_id: null,
      status: "inactive",
      phone: null,
      birth_date: "",
      admission_date: null,
      position: null,
      wing: null,
      access: null,
      cpf: null,
    });
  });

  it("falls back to safe values for unknown enum fields", async () => {
    httpGet.mockResolvedValue({
      data: { data: { ...rawEmployee, status: "on_vacation" } },
    });

    const employee = await EmployeeApi.fetchEmployee(1);

    expect(employee.status).toBe("active");
  });

  it("updateEmployeePhoto posts multipart form data", async () => {
    httpPost.mockResolvedValue({ data: { photo_url: "https://example.com/foto.jpg" } });
    const file = new File(["x"], "foto.jpg", { type: "image/jpeg" });

    const result = await EmployeeApi.updateEmployeePhoto(1, file);

    expect(httpPost).toHaveBeenCalledWith(
      "/employees/1/photo",
      expect.any(FormData),
      expect.objectContaining({ headers: { "Content-Type": "multipart/form-data" } }),
    );
    expect(result).toBe("https://example.com/foto.jpg");
  });

  it("deleteEmployeePhoto calls API", async () => {
    httpDelete.mockResolvedValue(undefined);
    await EmployeeApi.deleteEmployeePhoto(1);
    expect(httpDelete).toHaveBeenCalledWith("/employees/1/photo");
  });

  describe("positions catalog", () => {
    it("listEmployeePositions requests active-only by default", async () => {
      httpGet.mockResolvedValue({
        data: {
          data: [
            { id: 1, name: "Cuidador", description: null, status: "active" },
            { id: 2, name: "Enfermeiro", description: null, status: "active" },
          ],
        },
      });
      const positions = await EmployeeApi.listEmployeePositions();
      expect(httpGet).toHaveBeenCalledWith("/employee-positions?active=true");
      expect(positions).toHaveLength(2);
      expect(positions[1]).toMatchObject({ id: 2, name: "Enfermeiro" });
    });

    it("createEmployeePosition posts the payload", async () => {
      httpPost.mockResolvedValue({ data: { data: { id: 5, name: "Fisioterapeuta" } } });
      const created = await EmployeeApi.createEmployeePosition({ name: "Fisioterapeuta" });
      expect(httpPost).toHaveBeenCalledWith("/employee-positions", { name: "Fisioterapeuta" });
      expect(created).toMatchObject({ id: 5, name: "Fisioterapeuta" });
    });
  });

  describe("wings", () => {
    it("listWings maps to Wing shape", async () => {
      httpGet.mockResolvedValue({
        data: {
          data: [
            { id: 1, facility_id: 1, name: "Ala A", description: null, floor: "Térreo", type: "wing", status: "active" },
            { id: 2, facility_id: 1, name: "Posto Central", description: null, floor: null, type: "care_station", status: "active" },
          ],
        },
      });
      const wings = await EmployeeApi.listWings();
      expect(httpGet).toHaveBeenCalledWith("/wings");
      expect(wings[0]).toMatchObject({ id: 1, name: "Ala A", floor: "Térreo", type: "wing", status: "active" });
      expect(wings[1]).toMatchObject({ id: 2, type: "care_station" });
    });

    it("createWing posts the payload and maps the result", async () => {
      httpPost.mockResolvedValue({
        data: { data: { id: 4, facility_id: 1, name: "Ala D", description: null, floor: "1º Andar", type: "wing", status: "active" } },
      });
      const created = await EmployeeApi.createWing({ name: "Ala D", floor: "1º Andar" });
      expect(httpPost).toHaveBeenCalledWith("/wings", { name: "Ala D", floor: "1º Andar" });
      expect(created).toMatchObject({ id: 4, name: "Ala D", floor: "1º Andar", status: "active" });
    });
  });
});