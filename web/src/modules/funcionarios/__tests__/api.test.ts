import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/shared/http", () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue(undefined),
  },
}));

import * as EmployeeApi from "@/modules/funcionarios/api";

describe("employee API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listEmployees calls API with correct params", async () => {
    await EmployeeApi.listEmployees(1);
    expect((await import("@/shared/http")).default.get).toHaveBeenCalledWith("/users?page=1");
  });

  it("listEmployees defaults to page 1", async () => {
    await EmployeeApi.listEmployees();
    expect((await import("@/shared/http")).default.get).toHaveBeenCalledWith("/users?page=1");
  });

  it("createEmployee calls API", async () => {
    await EmployeeApi.createEmployee({ name: "Test", email: "test@test.com", role: "nurse" });
    expect((await import("@/shared/http")).default.post).toHaveBeenCalledWith("/users", { name: "Test", email: "test@test.com", role: "nurse" });
  });

  it("fetchEmployee calls API", async () => {
    await EmployeeApi.fetchEmployee(1);
    expect((await import("@/shared/http")).default.get).toHaveBeenCalledWith("/users/1");
  });

  it("updateEmployee calls API", async () => {
    await EmployeeApi.updateEmployee(1, { name: "Updated" });
    expect((await import("@/shared/http")).default.put).toHaveBeenCalledWith("/users/1", { name: "Updated" });
  });

  it("deleteEmployee calls API", async () => {
    await EmployeeApi.deleteEmployee(1);
    expect((await import("@/shared/http")).default.delete).toHaveBeenCalledWith("/users/1");
  });
});