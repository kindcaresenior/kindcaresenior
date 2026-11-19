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

import * as WingApi from "@/modules/wings/api";

const rawWing = { id: 3, facility_id: 1, name: "Ala C", description: "Leste", floor: "2º Andar", type: "wing", status: "inactive" };

describe("wings api", () => {
  beforeEach(() => vi.clearAllMocks());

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
      const wings = await WingApi.listWings();
      expect(httpGet).toHaveBeenCalledWith("/wings");
      expect(wings[0]).toMatchObject({ id: 1, name: "Ala A", floor: "Térreo", type: "wing", status: "active" });
      expect(wings[1]).toMatchObject({ id: 2, type: "care_station" });
    });

    it("createWing posts the payload and maps the result", async () => {
      httpPost.mockResolvedValue({
        data: { data: { id: 4, facility_id: 1, name: "Ala D", description: null, floor: "1º Andar", type: "wing", status: "active" } },
      });
      const created = await WingApi.createWing({ name: "Ala D", floor: "1º Andar" });
      expect(httpPost).toHaveBeenCalledWith("/wings", { name: "Ala D", floor: "1º Andar" });
      expect(created).toMatchObject({ id: 4, name: "Ala D", floor: "1º Andar", status: "active" });
    });
  });

  it("listWings sends facility_id when one is given", async () => {
    httpGet.mockResolvedValue({ data: { data: [] } });
    await WingApi.listWings(7);
    expect(httpGet).toHaveBeenCalledWith("/wings", { params: { facility_id: 7 } });
  });

  it("fetchWing, updateWing and deactivateWing call the wing endpoints", async () => {
    httpGet.mockResolvedValue({ data: { data: rawWing } });
    httpPut.mockResolvedValue({ data: { data: { ...rawWing, name: "Ala C2" } } });
    httpDelete.mockResolvedValue({});

    expect(await WingApi.fetchWing(3)).toMatchObject({ id: 3, status: "inactive", description: "Leste" });
    expect(await WingApi.updateWing(3, { name: "Ala C2" })).toMatchObject({ name: "Ala C2" });
    await WingApi.deactivateWing(3);

    expect(httpGet).toHaveBeenCalledWith("/wings/3");
    expect(httpPut).toHaveBeenCalledWith("/wings/3", { name: "Ala C2" });
    expect(httpDelete).toHaveBeenCalledWith("/wings/3");
  });
});
