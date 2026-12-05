import { expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: http }));

import { listLinkedMedications, reassignStorageLocation } from "../api";

it("collects linked medications across catalog pages without excluding discontinued or zero-stock items", async () => {
  const first = { id: 1, storage_location_id: 10, stock_quantity: "2.50", status: "active" };
  const second = { id: 2, storage_location_id: 10, stock_quantity: "0.00", status: "discontinued" };
  http.get
    .mockResolvedValueOnce({ data: { data: [first], meta: { last_page: 2 } } })
    .mockResolvedValueOnce({
      data: { data: [second, { id: 3, storage_location_id: 20 }], meta: { last_page: 2 } },
    });

  const medications = await listLinkedMedications(10);
  expect(medications).toMatchObject([
    { ...first, stock_quantity: 2.5 },
    { ...second, stock_quantity: 0 },
  ]);
  expect(http.get.mock.calls).toEqual([
    ["/medications", { params: { page: 1 } }],
    ["/medications", { params: { page: 2 } }],
  ]);
});

it("posts the selected medication IDs and destination to the source cabinet", async () => {
  const payload = { target_storage_location_id: 20, medication_ids: [1, 2] };
  const response = { moved_count: 2, linked_medications_count: 1 };
  http.post.mockResolvedValueOnce({ data: response });

  expect(await reassignStorageLocation(10, payload)).toEqual(response);
  expect(http.post).toHaveBeenCalledExactlyOnceWith("/storage-locations/10/reassign", payload);
});
