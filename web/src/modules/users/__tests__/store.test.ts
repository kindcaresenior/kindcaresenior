import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const fetchUsers = vi.fn();

vi.mock("../api", () => ({
  fetchUsers: (...args: unknown[]) => fetchUsers(...args),
  fetchUser: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}));

import { useUsersStore } from "../store";

const user = (id: number, name: string) => ({ id, name, email: `${id}@test.com`, facility_id: id, status: "active", roles: ["nurse"] });

describe("useUsersStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchUsers.mockReset();
  });

  it("keeps only the latest list when an older response arrives last", async () => {
    let resolveFirst!: (value: unknown) => void;
    fetchUsers
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce([user(2, "Unidade B")]);

    const store = useUsersStore();
    const first = store.loadAll(1);
    await store.loadAll(2);
    resolveFirst([user(1, "Unidade A")]);
    await first;

    expect(store.items.map((item) => item.name)).toEqual(["Unidade B"]);
    expect(store.loading).toBe(false);
  });

  it("ignores the failure of an older request", async () => {
    let rejectFirst!: (reason: unknown) => void;
    fetchUsers
      .mockReturnValueOnce(new Promise((_, reject) => { rejectFirst = reject; }))
      .mockResolvedValueOnce([user(2, "Unidade B")]);

    const store = useUsersStore();
    const first = store.loadAll(1);
    await store.loadAll(2);
    rejectFirst(new Error("network"));
    await first;

    expect(store.error).toBeNull();
    expect(store.items).toHaveLength(1);
  });
});
